import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,startRound,act,recommendation} from '../src/engine/blackjack.mjs';
import {decisionReview} from '../src/engine/coaching.mjs';
const c=rank=>({rank:String(rank),suit:'♠'});
const game=(ranks,settings={})=>createGame({players:1,...settings},ranks.map(c).reverse());
test('reviews capture the decision before drawing and remain independent of outcome',()=>{
 const g=game([10,6,6,10,10]);startRound(g);
 assert.equal(recommendation(g).action,'stand');act(g,'hit');
 assert.equal(g.round.done,true);const d=g.history[0].decisions[0];
 assert.equal(d.chosen,'hit');assert.equal(d.recommended,'stand');assert.equal(d.correct,false);assert.deepEqual(d.cards.map(c=>c.rank),['10','6']);
 assert.match(decisionReview(g.round.decisions),/0\/1/);assert.match(decisionReview(g.round.decisions),/recommended stand/);
 g.round.decisions[0].cards.push(c('A'));assert.equal(d.cards.length,2);
 assert.equal(recommendation(g),null);
});
test('coaching never reads hidden dealer card, future shoe or other seats',()=>{
 const g=game([5,9,6,7,10]);startRound(g);const before=structuredClone(g),expected=recommendation(g);
 assert.deepEqual(g,before);g.round.dealer.cards[1]=c('A');g.shoe=[c(2)];g.seats.push({bankroll:0});
 assert.deepEqual(recommendation(g),expected);
});
test('illegal actions and exhausted draws roll back decision records too',()=>{
 const g=game([5,9,6,7]);startRound(g);const before=structuredClone(g);
 assert.throws(()=>act(g,'split'));assert.deepEqual(g,before);
 assert.throws(()=>act(g,'double'),/Shoe empty/);assert.deepEqual(g,before);
});
test('each split decision receives its own hand snapshot and index',()=>{
 const g=game([8,6,8,10,3,4,10,10,10]);startRound(g);act(g,'split');
 assert.equal(recommendation(g).action,'double');act(g,'double');act(g,'stand');
 assert.deepEqual(g.round.decisions.map(d=>d.handIndex),[0,0,1]);
 assert.equal(g.round.decisions[0].recommended,'split');assert.equal(g.round.decisions[1].recommended,'double');
});
test('reviews are collected with hints disabled; automatic naturals have no decisions',()=>{
 const g=game([10,9,8,8],{showHints:false,postHandReview:false});startRound(g);act(g,'stand');assert.equal(g.history[0].decisions.length,1);
 const natural=game(['A',9,'K',8]);startRound(natural);assert.deepEqual(natural.round.decisions,[]);assert.match(decisionReview([]),/automatically/);
});
