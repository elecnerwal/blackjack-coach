import {recommend} from './strategy.mjs';
// Public information only; all seats use the same rule-aware strategy.
export function chooseComputerAction(hand,upcard,actions,settings={}){return recommend(hand,upcard,settings,actions)?.action;}
