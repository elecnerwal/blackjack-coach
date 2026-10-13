import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULTS} from '../src/config/settings.mjs';
import {createGame,startRound,act,availableActions,settle,score} from '../src/engine/blackjack.mjs';
const c=rank=>({rank:String(rank),suit:'♠'});
const game=(ranks,settings={})=>createGame({...DEFAULTS,players:1,...settings},ranks.map(c).reverse());
function play(g){while(!g.round.done)act(g,'stand');return g;}
test('every configured seat plays, settles and carries funds to next hand',()=>{
 for(let players=1;players<=7;players++){
  const g=game(Array(100).fill(10),{players});startRound(g);assert.equal(g.round.players.length,players);play(g);
  assert.equal(g.round.done,true);for(const p of g.round.players)assert.equal(p.hands[0].outcome,'push');
  startRound(g);play(g);assert.equal(g.history.length,2);assert.ok(g.seats.every(s=>s.bankroll===1000));
 }
});
test('hero natural does not skip computer or dealer play',()=>{
 const g=game(['A',5,6,'K',6,10,10,10],{players:2});startRound(g);
 assert.equal(g.round.done,true);assert.equal(g.round.bots[0].hands[0].doubled,true);assert.equal(g.round.bots[0].hands[0].outcome,'win');assert.equal(g.bankroll,1060);
});
test('computer uses its own split hands and bankroll',()=>{
 const g=game([10,8,6,10,8,10,10,10,10],{players:2});startRound(g);act(g,'stand');
 assert.equal(g.round.bots[0].hands.length,2);assert.equal(g.seats[1].bankroll,1100);assert.equal(g.bankroll,1050);
});
test('dealer peek settles every seat before actions',()=>{
 const g=game([10,8,'A',8,8,'K'],{players:2});startRound(g);assert.equal(g.round.done,true);assert.deepEqual(availableActions(g),[]);assert.ok(g.seats.every(s=>s.bankroll===950));
});
test('no-peek dealer blackjack defeats surrender, split and double stakes',()=>{
 for(const [ranks,actions,bankroll] of [
 [[10,'A',6,'K'],['surrender'],950],
 [[5,'A',6,'K',10],['double'],900],
 [[8,'A',8,'K',10,10],['split','stand','stand'],900]]){
  const g=game(ranks,{dealerPeek:false});startRound(g);for(const a of actions)act(g,a);assert.equal(g.bankroll,bankroll);assert.ok(g.round.hands.every(h=>h.outcome==='lose'));
 }
});
test('both payout ratios, odd surrender and push returns',()=>{
 for(const [payout,expected] of [['3:2',1076.5],['6:5',1061.2]]){const g=game(['A',10,'K',7],{payout});startRound(g,51);assert.equal(g.bankroll,expected);}
 const g=game([10,10,6,7]);startRound(g,51);act(g,'surrender');assert.equal(g.bankroll,974.5);
 const p=game([10,10,7,7]);startRound(p);act(p,'stand');assert.equal(p.bankroll,1000);
});
test('split aces receive one card and split 21 pays ordinary win',()=>{
 const g=game(['A',10,'A',7,'K',9]);startRound(g);act(g,'split');assert.equal(g.round.done,true);assert.equal(g.round.hands[0].outcome,'win');assert.equal(g.bankroll,1100);assert.ok(g.round.hands.every(h=>h.cards.length===2));
});
test('split 21 auto advances; resplits stop at configured cap',()=>{
 const g=game([8,10,8,7,8,8,8,8],{maxSplitHands:3});startRound(g);act(g,'split');act(g,'split');assert.equal(g.round.hands.length,3);assert.ok(!availableActions(g).includes('split'));play(g);
 const p=game([10,10,10,7,'A',8]);startRound(p);act(p,'split');assert.equal(p.round.active,1);play(p);assert.equal(p.round.hands[0].outcome,'win');
});
test('DAS and surrender toggles govern each split hand',()=>{
 const g=game([8,10,8,7,3,3],{doubleAfterSplit:false,lateSurrender:false});startRound(g);assert.ok(!availableActions(g).includes('surrender'));act(g,'split');assert.ok(!availableActions(g).includes('double'));assert.ok(!availableActions(g).includes('surrender'));
});
test('doubling draws exactly once and cannot exceed bankroll',()=>{
 const g=game([5,10,6,7,10],{startingBankroll:100});startRound(g);act(g,'double');assert.equal(g.round.hands[0].cards.length,3);assert.equal(g.round.hands[0].bet,100);assert.equal(g.bankroll,200);
 const p=game([8,10,8,7],{startingBankroll:99});startRound(p);assert.deepEqual(availableActions(p),['hit','stand','surrender']);
});
test('hit bust loses even when dealer busts; 21 auto completes',()=>{
 const g=game([10,10,6,6,10]);startRound(g);act(g,'hit');assert.equal(g.round.hands[0].outcome,'lose');assert.equal(g.round.dealer.cards.length,2);
 const p=game([10,10,6,7,5]);startRound(p);act(p,'hit');assert.equal(p.round.done,true);assert.equal(p.bankroll,1050);
});
test('dealer soft-17 policy affects full hand settlement',()=>{
 for(const [soft17,expected] of [['S17','win'],['H17','lose']]){const g=game([10,'A',8,6,4],{soft17});startRound(g);act(g,'stand');assert.equal(g.round.hands[0].outcome,expected);}
});
test('exhausted computer seats sit out without automatic rebuy',()=>{
 const g=game([10,10,10,10,6,10,10, 10,10,10,10],{players:2,startingBankroll:50,lateSurrender:false});startRound(g);act(g,'stand');assert.equal(g.seats[1].bankroll,0);startRound(g);assert.equal(g.round.bots[0].hands.length,0);play(g);
});
test('invalid bets, actions and premature settlement preserve state',()=>{
 const g=game([10,10,8,7]);for(const bet of [0,-1,501,NaN,Infinity,50.5]){const before=structuredClone(g);assert.throws(()=>startRound(g,bet));assert.deepEqual(g,before);}
 startRound(g);const before=structuredClone(g);assert.throws(()=>startRound(g));assert.throws(()=>act(g,'split'));assert.throws(()=>settle(g));assert.deepEqual(g,before);act(g,'stand');const done=structuredClone(g);settle(g);assert.throws(()=>act(g,'stand'));assert.deepEqual(g,done);
});
test('shoe exhaustion rolls back dealing, doubling and dealer play',()=>{
 for(const [ranks,action] of [[[5,10,6,7],'double'],[[10,10,8,6],'stand'],[[10],null]]){const g=game(ranks);if(action)startRound(g);const before=structuredClone(g);assert.throws(()=>action?act(g,action):startRound(g),/Shoe empty/);assert.deepEqual(g,before);}
});
test('history snapshots are independent and bankroll cannot fund next bet',()=>{
 const g=game([10,10,6,7],{startingBankroll:50});startRound(g);act(g,'stand');assert.equal(g.bankroll,0);assert.throws(()=>startRound(g));g.round.hands[0].cards.push(c('A'));assert.equal(g.history[0].hands[0].cards.length,2);
});
test('multi-hand randomized lifecycle stays bounded and nonnegative',()=>{
 for(let players=1;players<=7;players++){const g=createGame({...DEFAULTS,players,startingBankroll:10000,minBet:1});for(let i=0;i<100;i++){startRound(g);let actions=0;while(!g.round.done){assert.ok(++actions<100);const a=availableActions(g);act(g,a.includes('hit')&&score(g.round.hands[g.round.active].cards).total<17?'hit':'stand');}assert.ok(g.seats.every(s=>s.bankroll>=0));}assert.equal(g.history.length,100);}
});
