import test from 'node:test';
import assert from 'node:assert/strict';
import {recommend} from '../src/engine/strategy.mjs';

// Independent infinite-deck expectation oracle: enumerate all ten card values,
// recursively integrate dealer outcomes, and maximize player continuation EV.
// No production strategy tables or scoring helpers are used here.
const values=[1,2,3,4,5,6,7,8,9,10];
const prob=v=>v===10?4/13:1/13;
function add(total,soft,v){let t=total+v,s=soft;if(v===1&&t+10<=21){t+=10;s=true;}if(t>21&&s){t-=10;s=false;}return [t,s];}
function oracle(up,h17,peek){
 const dealerMemo=new Map();
 function dealer(t,s){
  const key=`${t}/${s}`;if(dealerMemo.has(key))return dealerMemo.get(key);
  if(t>21||t>=17&&!(t===17&&s&&h17))return {[t>21?'bust':t]:1};
  const result={};for(const v of values)for(const [out,p] of Object.entries(dealer(...add(t,s,v))))result[out]=(result[out]||0)+prob(v)*p;
  dealerMemo.set(key,result);return result;
 }
 const excluded=peek?(up===11?10:up===10?1:0):0;
 const dist={};let bj=0;
 for(const v of values){if(v===excluded)continue;const p=prob(v)/(1-prob(excluded)*(excluded!==0));if(up+ (v===1?11:v)===21){bj+=p;continue;}
  for(const [out,chance] of Object.entries(dealer(...add(up,up===11,v))))dist[out]=(dist[out]||0)+p*chance;
 }
 const stand=t=>t>21?-1:Object.entries(dist).reduce((sum,[out,p])=>sum+p*(out==='bust'||t>Number(out)?1:t===Number(out)?0:-1),-bj);
 const memo=new Map();
 function continuation(t,s){if(t>=21)return stand(t);const key=`${t}/${s}`;if(memo.has(key))return memo.get(key);const result=Math.max(stand(t),hit(t,s));memo.set(key,result);return result;}
 function hit(t,s){return values.reduce((ev,v)=>ev+prob(v)*continuation(...add(t,s,v)),0);}
 return (t,s)=>({stand:stand(t),hit:hit(t,s),double:2*values.reduce((ev,v)=>ev+prob(v)*stand(add(t,s,v)[0]),0),surrender:-(1+bj)/2});
}
const c=rank=>({rank:String(rank),suit:'♠'});
test('hard/soft multi-deck chart agrees with independently integrated expectations',()=>{
 for(const soft17 of ['S17','H17'])for(const dealerPeek of [true,false])for(const up of [2,3,4,5,6,7,8,9,10,11]){
  const ev=oracle(up,soft17==='H17',dealerPeek);
  for(const soft of [false,true])for(let total=soft?13:5;total<=20;total++){
   const ranks=soft?['A',total-11]:total<=11?[2,total-2]:[10,total-10];
   const legal=['hit','stand','double','surrender'];
   const rec=recommend({cards:ranks.map(c)},c(up===11?'A':up),{decks:8,soft17,dealerPeek},legal);
   const expectations=ev(total,soft),best=Math.max(...legal.map(a=>expectations[a]));
   // Finite-deck charts differ from the infinite-deck model in these borderline soft doubles.
   const finiteException=soft&&(total===13&&up===5||total===15&&up===4&&soft17==='S17');
   assert.ok(best-expectations[rec.action]<(finiteException?0.008:1e-10),`${soft17} peek=${dealerPeek} ${soft?'soft':'hard'} ${total} vs ${up}: ${JSON.stringify(expectations)} chose ${rec.action}`);
  }
 }
});
