const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'],suits=['♠','♥','♦','♣'];
export function newShoe(decks=8,rng=Math.random){const cards=[];for(let d=0;d<decks;d++)for(const suit of suits)for(const rank of ranks)cards.push({rank,suit});for(let i=cards.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]];}return cards;}
export function score(cards){let total=0,aces=0;for(const c of cards){if(c.rank==='A'){total+=11;aces++;}else total+=['J','Q','K'].includes(c.rank)?10:Number(c.rank);}while(total>21&&aces){total-=10;aces--;}return {total,soft:aces>0,bust:total>21};}
export function blackjack(h){return h.cards.length===2&&score(h.cards).total===21&&!h.fromSplit;}
export function dealerShouldHit(cards,settings){const v=score(cards);return v.total<17||(v.total===17&&v.soft&&settings.soft17==='H17');}
