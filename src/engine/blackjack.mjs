import {validateSettings} from '../config/settings.mjs';
import {newShoe,score,blackjack,dealerShouldHit} from './cards.mjs';
import {recommend} from './strategy.mjs';
import {chooseComputerAction} from './opponents.mjs';
export {newShoe,score,blackjack,dealerShouldHit} from './cards.mjs';
export function createGame(settings,shoe){const s=validateSettings(settings);return {settings:s,shoe:[...(shoe??newShoe(s.decks))],bankroll:s.startingBankroll,seats:Array.from({length:s.players},(_,seat)=>({seat,bankroll:s.startingBankroll})),round:null,history:[],injectedShoe:shoe!==undefined};}
// Failed draws or invalid transitions must not consume wagers or partially play a hand.
function atomic(g,fn){const before=structuredClone(g);try{fn();return g;}catch(e){Object.assign(g,before);throw e;}}
function draw(g){if(!g.shoe.length)throw Error('Shoe empty');return g.shoe.pop();}
function hand(cards,bet,fromSplit=false){return {cards,bet,status:'playing',fromSplit,doubled:false};}
function debit(g,seat,amount){g.seats[seat].bankroll-=amount;if(seat===0)g.bankroll=g.seats[0].bankroll;}
function credit(g,seat,amount){g.seats[seat].bankroll+=amount;if(seat===0)g.bankroll=g.seats[0].bankroll;}
export function startRound(g,bet=g.settings.minBet){return atomic(g,()=>{
 if(g.round&&!g.round.done)throw Error('Round in progress');
 if(!Number.isFinite(bet)||!Number.isInteger(bet)||bet<g.settings.minBet||bet>g.settings.maxBet||bet>g.bankroll)throw Error('Invalid bet');
 // Keep the public hero bankroll compatible with the initial engine API.
 g.seats[0].bankroll=g.bankroll;
 if(!g.injectedShoe&&g.shoe.length<Math.max(52,2*(g.settings.players+1)))g.shoe=newShoe(g.settings.decks);
 const players=g.seats.map(s=>({seat:s.seat,hands:s.bankroll>=g.settings.minBet?[hand([],s.seat===0?bet:g.settings.minBet)]:[],active:0}));
 for(const p of players)if(p.hands.length)debit(g,p.seat,p.hands[0].bet);
 const dealer={cards:[]};for(let i=0;i<2;i++){for(const p of players)if(p.hands.length)p.hands[0].cards.push(draw(g));dealer.cards.push(draw(g));}
 const hero=players[0];g.round={players,hands:hero.hands,bots:players.slice(1),dealer,active:0,actor:0,done:false,phase:'player',decisions:[]};
 for(const p of players)for(const h of p.hands)if(blackjack(h))h.status='blackjack';
 if(g.settings.dealerPeek&&blackjack(dealer)){finish(g);return;}
 drive(g);
 });}
export function availableActions(g,seat=0){const r=g.round,p=r?.players[seat];if(!r||r.done||r.phase!=='player'||r.actor!==seat)return [];const h=p?.hands[p.active];if(!h||h.status!=='playing')return [];
 if(score(h.cards).total>=21)return ['stand'];
 const a=['hit','stand'];if(h.cards.length===2&&g.seats[seat].bankroll>=h.bet){if(!h.fromSplit||g.settings.doubleAfterSplit)a.push('double');if(h.cards[0].rank===h.cards[1].rank&&p.hands.length<g.settings.maxSplitHands)a.push('split');}
 if(h.cards.length===2&&g.settings.lateSurrender&&!h.fromSplit&&p.hands.length===1)a.push('surrender');return a;}
function apply(g,seat,action){if(!availableActions(g,seat).includes(action))throw Error('Illegal action: '+action);const p=g.round.players[seat],h=p.hands[p.active];
 if(action==='hit'){h.cards.push(draw(g));if(score(h.cards).bust)h.status='bust';else if(score(h.cards).total===21)h.status='stood';}
 else if(action==='stand')h.status='stood';else if(action==='surrender')h.status='surrender';
 else if(action==='double'){debit(g,seat,h.bet);h.bet*=2;h.doubled=true;h.cards.push(draw(g));h.status=score(h.cards).bust?'bust':'stood';}
 else if(action==='split'){debit(g,seat,h.bet);const other=hand([h.cards.pop()],h.bet,true);h.fromSplit=true;h.cards.push(draw(g));other.cards.push(draw(g));p.hands.splice(p.active+1,0,other);for(const split of [h,other])if(split.cards[0].rank==='A'||score(split.cards).total===21)split.status='stood';}
}
function drive(g){const r=g.round;while(r.actor<r.players.length){const p=r.players[r.actor];while(p.active<p.hands.length&&p.hands[p.active].status!=='playing')p.active++;if(r.actor===0)r.active=p.active;if(p.active===p.hands.length){r.actor++;continue;}if(r.actor===0)return;apply(g,p.seat,chooseComputerAction(p.hands[p.active],r.dealer.cards[0],availableActions(g,p.seat),g.settings));}finish(g);}
export function recommendation(g){const legal=availableActions(g);if(!legal.length)return null;const r=g.round;return recommend(r.hands[r.active],r.dealer.cards[0],g.settings,legal);}
export function act(g,action){return atomic(g,()=>{
 const advice=recommendation(g);if(!advice||!availableActions(g).includes(action))throw Error('Illegal action: '+action);
 const r=g.round,h=r.hands[r.active];
 r.decisions.push(structuredClone({handIndex:r.active,cards:h.cards,upcard:r.dealer.cards[0],legalActions:availableActions(g),chosen:action,recommended:advice.action,correct:action===advice.action,...advice}));
 apply(g,0,action);drive(g);
 });}
// Settlement cannot be called to bypass unfinished player turns.
export function settle(g){if(!g.round||g.round.done)return g;throw Error('Round still in progress');}
function finish(g){const r=g.round;r.phase='dealer';const dealerBJ=blackjack(r.dealer),hands=r.players.flatMap(p=>p.hands);
 const live=hands.some(h=>h.status!=='bust'&&h.status!=='surrender'&&!blackjack(h));if(live&&!dealerBJ)while(dealerShouldHit(r.dealer.cards,g.settings))r.dealer.cards.push(draw(g));
 const ds=score(r.dealer.cards);for(const p of r.players)for(const h of p.hands){const hs=score(h.cards);let outcome,pay=0;
 if(dealerBJ){outcome=blackjack(h)?'push':'lose';pay=blackjack(h)?h.bet:0;}
 else if(h.status==='surrender'){outcome='surrender';pay=h.bet/2;}
 else if(hs.bust)outcome='lose';
 else if(blackjack(h)){outcome='blackjack';pay=h.bet*(1+(g.settings.payout==='3:2'?1.5:1.2));}
 else if(ds.bust||hs.total>ds.total){outcome='win';pay=h.bet*2;}
 else if(hs.total===ds.total){outcome='push';pay=h.bet;}else outcome='lose';
 h.outcome=outcome;h.payout=pay;credit(g,p.seat,pay);}
 r.done=true;r.phase='complete';r.actor=null;
 g.history.push(structuredClone({hands:r.hands,players:r.players,dealer:r.dealer.cards,decisions:r.decisions}));
}
