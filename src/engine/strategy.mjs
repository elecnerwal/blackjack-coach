import {score} from './cards.mjs';
import {validateSettings} from '../config/settings.mjs';

// Total-dependent basic strategy, not card counting or shoe-composition analysis.
// References and chart conventions: docs/strategy-validation.md.
function pairPlay(rank,up,s){
 const small=s.decks<=2,das=s.doubleAfterSplit;
 if(rank==='A'||rank==='8')return 'split';
 if(rank==='9')return up<=6||up===8||up===9?'split':'stand';
 if(rank==='7')return up<=(small&&das?8:7)?'split':s.decks===1&&up===10?'stand':'hit';
 if(rank==='6')return up>=(small||das?2:3)&&up<=(small&&das?7:6)?'split':'hit';
 if(rank==='4')return das&&up>=(s.decks===1?4:5)&&up<=6?'split':null;
 if(rank==='2'||rank==='3'){
  const low=das?2:rank==='2'&&s.decks===1?3:4;
  return up>=low&&up<=(s.decks===1&&das&&rank==='3'?8:7)?'split':'hit';
 }
 return null; // Fives and ten-valued cards use the hard-total table.
}
function totalPlay(total,soft,up,s){
 const single=s.decks===1,small=s.decks<=2,h17=s.soft17==='H17';
 if(soft){
  if(total>=20)return ['stand'];
  if(total===19)return up===6&&(single||h17)?['double','stand']:['stand'];
  if(total===18){
   if(up>=3&&up<=6||up===2&&h17&&!single)return ['double','stand'];
   return [up<=8||up===11&&single&&!h17?'stand':'hit'];
  }
  const low=total===12?(small?5:6):total===17?(single?2:3):total>=15?4:single||s.decks===2&&h17&&total===14?4:5;
  return up>=low&&up<=6?['double','hit']:['hit'];
 }
 if(total>=17)return ['stand'];
 if(total>=13)return [up<=6?'stand':'hit'];
 if(total===12)return [up>=4&&up<=6?'stand':'hit'];
 const dbl=total===11&&(up!==11||small||h17)||total===10&&up<=9||total===9&&up>=(small?2:3)&&up<=6||total===8&&single&&up>=5&&up<=6;
 return dbl?['double','hit']:['hit'];
}

/** Only a hand, an exposed upcard, rules and legal actions enter this pure API. */
export function recommend(hand,upcard,settings,legalActions){
 const s=validateSettings(settings),legal=[...legalActions];
 if(!legal.length)return null;
 const {total,soft}=score(hand.cards),up=score([upcard]).total;
 if(!Number.isFinite(total)||!Number.isFinite(up))throw Error('Invalid strategy cards');
 const pair=hand.cards.length===2&&hand.cards[0].rank===hand.cards[1].rank?hand.cards[0].rank:null;
 const noPeekRisk=!s.dealerPeek&&up>=10;
 let split=pair&&pairPlay(pair,up,s);
 if(noPeekRisk&&split==='split'&&!(pair==='A'&&up===10))split=null;
 const canSplit=split==='split'&&legal.includes('split');
 let surrender=!soft&&(total===16&&(up===10||up===11||up===9&&s.decks>=4)||total===15&&(up===10&&s.decks!==1||up===11&&s.soft17==='H17')||total===17&&up===11&&s.soft17==='H17');
 // Preserve splitting eights over hard-16 surrender, except the H17 ace row.
 if(pair==='8'&&canSplit)surrender=up===11&&s.soft17==='H17'&&(s.decks>=4||s.decks===2&&!s.doubleAfterSplit);
 if(pair==='7'&&s.decks===1&&(up===10||up===11&&s.soft17==='H17'))surrender=true;
 let priorities;
 if(total>=21)priorities=['stand'];
 else if(canSplit)priorities=['split'];
 else if(pair==='7'&&s.decks===1&&up===10)priorities=['stand'];
 else priorities=totalPlay(total,soft,up,s);
 if(noPeekRisk)priorities=priorities.filter(a=>a!=='double');
 if(surrender&&s.lateSurrender&&!hand.fromSplit&&hand.cards.length===2)priorities.unshift('surrender');
 const action=priorities.find(a=>legal.includes(a));
 if(!action)throw Error('No legal basic-strategy action');
 const label=pair&&action==='split'?`Pair of ${pair}s`:`${soft?'Soft':'Hard'} ${total}`;
 const ruleSummary=`${s.decks} decks · ${s.soft17} · ${s.doubleAfterSplit?'DAS':'no DAS'} · ${s.dealerPeek?'peek':'no peek, all bets lose'}`;
 const explanation=action==='split'?'Play two separate hands.':action==='double'?'Take one card with an extra wager.':action==='surrender'?'Surrender has a better expected return than playing this hand.':action==='stand'?'Keep this total.':'Draw to improve this total.';
 return {action,label,dealerUpcard:upcard.rank,ruleSummary,explanation:`${label} vs ${upcard.rank}: ${explanation}`,basis:'total-dependent basic strategy'};
}
