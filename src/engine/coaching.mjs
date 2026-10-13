export function decisionReview(decisions){
 if(!decisions.length)return 'No player decisions: the hand resolved automatically.';
 const correct=decisions.filter(d=>d.correct).length;
 return `${correct}/${decisions.length} decisions matched basic strategy. `+decisions.map(d=>`Hand ${d.handIndex+1}, ${d.cards.map(c=>c.rank).join('+')} vs ${d.upcard.rank}: chose ${d.chosen}; recommended ${d.recommended}. ${d.correct?'Matched.':'Review: '+d.explanation}`).join(' ');
}
