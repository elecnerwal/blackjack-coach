import {DEFAULTS,loadSettings,saveSettings,validateSettings} from './config/settings.mjs';
import {createGame,startRound,act,availableActions,score,recommendation} from './engine/blackjack.mjs';
import {decisionReview} from './engine/coaching.mjs';
import {animationTiming,wait} from './ui/animations.mjs';

let settings=loadSettings(),game=createGame(settings),busy=false;
let knownCards=new Set(),knownChips=new Set(),freshCards=0,stage='';
const el=id=>document.getElementById(id);
const money=value=>value.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const timing=()=>animationTiming(settings.animationSpeed,globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false);
const fields=[
['decks','Decks','select',[1,2,4,6,8]],['players','Players including you','select',[1,2,3,4,5,6,7]],['startingBankroll','Starting bankroll ($)','number'],['minBet','Minimum bet ($)','number'],['maxBet','Maximum bet ($)','number'],['payout','Blackjack payout','select',['3:2','6:5']],['soft17','Dealer soft 17','select',['S17','H17']],['lateSurrender','Late surrender','checkbox'],['doubleAfterSplit','Double after split','checkbox'],['maxSplitHands','Maximum split hands','select',[2,3,4]],['dealerPeek','Dealer checks for blackjack','checkbox'],['showHints','Show coaching hints','checkbox'],['postHandReview','Post-hand review','checkbox'],['animationSpeed','Animation speed','select',['Slow','Normal','Fast']]
];
function card(c,key,hidden=false){
 const red=['♥','♦'].includes(c.suit),identity=`${key}:${c.rank}:${c.suit}:${hidden}`;
 const fresh=!knownCards.has(identity),reveal=fresh&&!hidden&&knownCards.has(`${key}:${c.rank}:${c.suit}:true`);
 knownCards.add(identity);
 const delay=fresh&&!reveal?freshCards++*timing().stagger:0;
 const classes=['card',hidden?'hidden':red?'red':'',reveal?'revealed':fresh?'dealt':''].filter(Boolean).join(' ');
 return `<span class="${classes}" style="--deal-delay:${delay}ms" aria-label="${hidden?'Face-down card':c.rank+' '+c.suit}">${hidden?'◆':c.rank+c.suit}</span>`;
}
function cards(cs,key,hide=false){return cs.map((c,i)=>card(c,`${key}:${i}`,hide&&i===1)).join('');}
function chips(h,key,done){
 const amount=done?h.payout:h.bet,identity=`${key}:${amount}:${done}`;
 const fresh=!knownChips.has(identity);knownChips.add(identity);
 return `<div class="chips${fresh?' moved':''}"><span class="chip" aria-hidden="true"></span><span>${done?'Returned':'Wager'} $${money(amount)}</span></div>`;
}
function render({dealerCount,hideHole}={}){
 freshCards=0;
 const r=game.round,complete=Boolean(r?.done&&!busy),canBet=(!r||r.done)&&!busy;
 const t=timing();document.documentElement?.style.setProperty('--card-duration',`${t.card}ms`);document.documentElement?.style.setProperty('--chip-duration',`${t.chip}ms`);
 el('bankroll').textContent=`Bankroll $${money(game.bankroll)}`;
 el('tableRules').textContent=`${settings.decks} decks · ${settings.soft17} · Blackjack ${settings.payout}`;
 el('phase').textContent=busy?stage:r&&!r.done?'Your turn':r?'Round complete':'Place your bet';
 el('settingsBtn').disabled=busy;
 el('bet').min=settings.minBet;el('bet').max=Math.min(settings.maxBet,game.bankroll);
 el('betControls').hidden=!canBet;el('dealBtn').disabled=!canBet||game.bankroll<settings.minBet;
 el('dealerCards').innerHTML=r?cards(r.dealer.cards.slice(0,dealerCount??r.dealer.cards.length),'dealer',hideHole??!complete):'';
 el('dealerScore').textContent=r&&(complete||busy&&stage==='Dealer turn')?`Total ${score(r.dealer.cards.slice(0,dealerCount??r.dealer.cards.length)).total}`:'';
 el('bots').innerHTML=r?r.bots.map((b,i)=>`<div class="bot"><div class="seat-heading">Seat ${i+2} · $${money(game.seats[i+1].bankroll)}</div>${b.hands.map((h,j)=>`<div class="cards">${cards(h.cards,`bot-${i}-${j}`)}</div><div class="hand-score">${score(h.cards).total}${complete?' · '+h.outcome.toUpperCase():''}</div>`).join('')}${b.hands.length?'':'Sitting out'}</div>`).join(''):Array.from({length:settings.players-1},(_,i)=>`<div class="bot"><div class="seat-heading">Seat ${i+2}</div><p>Ready to play</p></div>`).join('');
 el('heroHands').innerHTML=r?r.hands.map((h,i)=>`<div class="hand${!complete&&i===r.active?' active':''}"><div class="hand-label">Hand ${i+1}${!r.done&&i===r.active?' · Playing':''}</div><div class="cards">${cards(h.cards,`hero-${i}`)}</div><div class="hand-score">${score(h.cards).soft?'Soft ':''}${score(h.cards).total}${complete?' · '+h.outcome.toUpperCase():''}</div>${chips(h,`hero-${i}`,complete)}</div>`).join(''):'';
 const advice=recommendation(game);
 el('actions').innerHTML='';
 for(const action of availableActions(game)){
  const b=document.createElement('button');b.textContent=action[0].toUpperCase()+action.slice(1);b.disabled=busy;
  if(settings.showHints&&action===advice?.action)b.className='recommended';
  b.onclick=()=>perform(()=>act(game,action));el('actions').append(b);
 }
 if(busy)el('result').textContent=stage==='Dealer turn'?'Dealer is playing…':'Dealing cards…';
 else if(complete)el('result').textContent=r.hands.map((h,i)=>`Hand ${i+1}: ${h.outcome} ($${money(h.payout)} returned)`).join(' | ');
 else el('result').textContent=r?'Hand in progress.':'No hand played yet.';
 el('coach').textContent=!settings.showHints?'Coaching hints disabled.':busy?'Cards in motion. Your next recommendation appears when the action completes.':advice?`Recommended: ${advice.action.toUpperCase()}. ${advice.explanation} ${advice.ruleSummary}`:complete?'Hand complete. Deal again to practice.':'Choose your bet and deal a hand.';
 el('tableHint').textContent=busy?stage+'…':canBet&&game.bankroll<settings.minBet?'Bankroll below the minimum. Start a new session in Game Settings.':!settings.showHints?'':advice?`Recommended: ${advice.action.toUpperCase()} · ${advice.label} vs ${advice.dealerUpcard}`:complete?'Round complete. Place your next bet.':'Choose a bet to begin.';
 el('review').textContent=complete?(settings.postHandReview?decisionReview(r.decisions):'Post-hand review disabled.'):'Review appears after the hand.';
 return freshCards;
}
function message(text){el('message').textContent=text;el('message').hidden=!text;}
async function perform(change,newRound=false){
 if(busy)return;
 message('');
 try{
  change(); // Engine transitions stay synchronous and atomic; animate only successful results.
  if(newRound){knownCards=new Set();knownChips=new Set();}
  busy=true;stage=newRound?'Dealing':'Playing your action';
  const t=timing(),count=render({dealerCount:game.round.done?2:undefined,hideHole:true});
  await wait(Math.max(t.chip,t.card+Math.max(0,count-1)*t.stagger));
  if(game.round.done){
   stage='Dealer turn';render({dealerCount:2,hideHole:false});await wait(t.card);
   for(let n=3;n<=game.round.dealer.cards.length;n++){render({dealerCount:n,hideHole:false});await wait(t.card);}
  }
 }catch(err){message(err.message);}
 finally{busy=false;render();}
}
function populate(s){
 el('settingsFields').innerHTML='';
 for(const [key,label,type,options] of fields){
  const row=document.createElement('div');row.className='setting';
  const l=document.createElement('label');l.textContent=label;l.htmlFor='field-'+key;
  let input;
  if(type==='select'){
   input=document.createElement('select');for(const option of options){const o=document.createElement('option');o.value=String(option);o.textContent=String(option);input.append(o);}input.value=String(s[key]);
  }else{input=document.createElement('input');input.type=type;if(type==='checkbox')input.checked=s[key];else{input.value=s[key];input.min=1;input.step=1;}}
  input.id='field-'+key;row.append(l,input);el('settingsFields').append(row);
 }
}
el('settingsBtn').onclick=()=>{if(busy)return;populate(settings);el('settingsError').hidden=true;el('settingsDialog').showModal();};
el('closeSettings').onclick=()=>el('settingsDialog').close();
el('resetSettings').onclick=()=>populate(DEFAULTS);
el('settingsForm').onsubmit=e=>{
 e.preventDefault();if(busy)return;
 try{
  const next={};for(const [key,,type] of fields){const input=el('field-'+key);next[key]=type==='checkbox'?input.checked:input.value;}
  settings=saveSettings(validateSettings(next));game=createGame(settings);knownCards=new Set();knownChips=new Set();
  el('bet').value=settings.minBet;el('settingsDialog').close();message('');render();
 }catch(err){el('settingsError').textContent=err.message;el('settingsError').hidden=false;}
};
el('dealBtn').onclick=()=>perform(()=>startRound(game,Number(el('bet').value)),true);
el('bet').value=settings.minBet;render();
