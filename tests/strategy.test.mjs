import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {recommend} from '../src/engine/strategy.mjs';
const c=rank=>({rank:String(rank),suit:'♠'});
const all=['hit','stand','double','split','surrender'];
const advice=(ranks,up,settings={},actions=all,extra={})=>recommend({cards:ranks.map(c),...extra},c(up),settings,actions)?.action;
const charts=['reference-charts','additional-charts'].flatMap(name=>JSON.parse(fs.readFileSync(new URL(`./fixtures/${name}.json`,import.meta.url))));
const codes={H:'hit',S:'stand',D:'double',DS:'double',P:'split',RH:'surrender',RS:'surrender',RP:'surrender'};
for(const chart of charts)test(`independent reference chart: ${chart.settings.decks} decks ${chart.settings.soft17}`,()=>{
 let cells=0;
 for(const row of chart.rows){
  const ranks=row.section==='pair'?row.hand.split(',').map(r=>r==='T'?'10':r):row.section==='soft'?row.hand.split(','):row.hand==='18+'?['10','8']:(()=>{const n=Number(row.hand);return n<=11?['2',String(n-2)]:['10',String(n-10)];})();
  for(let i=0;i<10;i++){
   const up=i===9?'A':String(i+2);
   assert.equal(advice(ranks,up,chart.settings),codes[row.cells[i]],`${row.section} ${row.hand} vs ${up}`);cells++;
   const fallback={D:'hit',DS:'stand',RH:'hit',RS:'stand',RP:'split'}[row.cells[i]]||codes[row.cells[i]];
   assert.equal(advice(ranks,up,chart.settings,['hit','stand','split']),fallback,`fallback ${row.section} ${row.hand} vs ${up}`);
  }
 }
 assert.equal(cells,chart.rows.length*10);assert.ok(cells>=320);
});
test('rule deviations and legal fallbacks',()=>{
 assert.equal(advice(['A',7],2,{soft17:'H17'}),'double');
 assert.equal(advice(['A',7],2,{decks:1,soft17:'H17'}),'stand');
 assert.equal(advice(['A',3],4,{decks:2,soft17:'H17'}),'double');
 assert.equal(advice([2,2],3,{doubleAfterSplit:false}),'hit');
 assert.equal(advice([2,2],3,{decks:1,doubleAfterSplit:false}),'split');
 assert.equal(advice([6,6],2,{doubleAfterSplit:false}),'hit');
 assert.equal(advice([6,6],2,{decks:2,doubleAfterSplit:false}),'split');
 assert.equal(advice([2,2],3,{decks:2,doubleAfterSplit:false}),'hit');
 assert.equal(advice([7,7],'A',{decks:1,soft17:'H17'}),'surrender');
 assert.equal(advice(['A',7],6,{},['hit','stand']),'stand');
 assert.equal(advice([5,6],6,{},['hit','stand']),'hit');
 assert.equal(advice([8,8],6,{},['hit','stand']),'stand');
 assert.equal(advice([8,8],10,{},['hit','stand','surrender']),'surrender');
 assert.equal(advice([10,6],10,{},['hit','stand']),'hit');
 assert.equal(advice([10,6],10,{},['hit','stand','surrender'],{fromSplit:true}),'hit');
 assert.equal(advice([10,6],10,{lateSurrender:false}),'hit');
 assert.equal(advice([10,10],6),'stand');
 assert.equal(advice(['A',10],6,{},['stand']),'stand');
 assert.equal(advice([10,6],10,{},[]),undefined);
});
test('no-peek all-bets-lose protects additional wagers and uses late surrender',()=>{
 const s={dealerPeek:false,lateSurrender:false};
 assert.equal(advice([5,6],10,s),'hit');
 assert.equal(advice([5,6],'A',s),'hit');
 assert.equal(advice([8,8],10,s),'hit');
 assert.equal(advice([8,8],'A',s),'hit');
 assert.equal(advice(['A','A'],10,s),'split');
 assert.equal(advice(['A','A'],'A',s),'hit');
 assert.equal(advice([8,8],10,{dealerPeek:false}),'surrender');
 assert.equal(advice([5,6],9,s),'double');
});
test('all configured rule combinations produce deterministic legal recommendations',()=>{
 for(const decks of [1,2,4,6,8])for(const soft17 of ['S17','H17'])for(const doubleAfterSplit of [false,true])for(const dealerPeek of [false,true])for(const lateSurrender of [false,true])for(const payout of ['3:2','6:5']){
  const settings={decks,soft17,doubleAfterSplit,dealerPeek,lateSurrender,payout};
  for(const a of ['A',2,3,4,5,6,7,8,9,10,'J'])for(const b of ['A',2,3,4,5,6,7,8,9,10])for(const up of ['A',2,3,4,5,6,7,8,9,10]){
   const legal=['hit','stand'];if(a===b)legal.push('split');legal.push('double');if(lateSurrender)legal.push('surrender');
   const value=advice([a,b],up,settings,legal);assert.ok(legal.includes(value));
   assert.equal(value,advice([a,b],up,{...settings,payout:payout==='3:2'?'6:5':'3:2'},legal));
  }
 }
});
