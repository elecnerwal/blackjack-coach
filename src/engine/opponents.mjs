import {score} from './cards.mjs';
// Receives only the seat's hand, dealer upcard, and legal actions.
export function chooseComputerAction(hand,upcard,actions){
 const {total,soft}=score(hand.cards),up=score([upcard]).total;
 if(actions.includes('split')&&['A','8'].includes(hand.cards[0].rank))return 'split';
 if(actions.includes('surrender')&&!soft&&((total===16&&up>=9)||(total===15&&up===10)))return 'surrender';
 if(actions.includes('double')&&((!soft&&total===11)||(!soft&&total===10&&up<10)||(!soft&&total===9&&up>=3&&up<=6)))return 'double';
 if(actions.includes('hit')&&(soft?total<18||(total===18&&up>=9):total<12||(total<17&&(up>=7||(total===12&&up<=3)))))return 'hit';
 return 'stand';
}
