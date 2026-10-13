import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULTS} from '../src/config/settings.mjs';
test('browser entry deals, renders every seat, completes and starts next hand',async()=>{
 const nodes=new Map();const node=()=>({textContent:'',innerHTML:'',value:'',children:[],append(child){this.children.push(child);},showModal(){},close(){}});
 globalThis.document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);},createElement:node};
 globalThis.localStorage={getItem(){return JSON.stringify({players:7});},setItem(){}};
 globalThis.alert=message=>assert.fail(message);
 globalThis.matchMedia=()=>({matches:true});
 const random=Math.random;Math.random=()=>0.5;
 try{
  await import('../src/app.mjs');
  const el=id=>nodes.get(id);await el('dealBtn').onclick();
  assert.match(el('coach').textContent,/Recommended:/);assert.equal(el('review').textContent,'Review appears after the hand.');
  assert.ok(!el('bots').innerHTML.includes('undefined'));assert.equal((el('bots').innerHTML.match(/class="bot"/g)||[]).length,6);
  for(let i=0;i<50&&el('betControls').hidden;i++){
   const stand=el('actions').children.filter(b=>b.textContent==='Stand').at(-1);assert.ok(stand);await stand.onclick();
  }
  assert.equal(el('betControls').hidden,false);assert.match(el('result').textContent,/returned/);
  assert.match(el('review').textContent,/decisions matched basic strategy/);
  await el('dealBtn').onclick();assert.ok(!el('bots').innerHTML.includes('undefined'));assert.equal(el('review').textContent,'Review appears after the hand.');
  for(const [key,value] of Object.entries({...DEFAULTS,showHints:false,postHandReview:false})){const input=document.getElementById('field-'+key);if(typeof value==='boolean')input.checked=value;else input.value=String(value);}
  el('settingsForm').onsubmit({preventDefault(){}});assert.equal(el('coach').textContent,'Coaching hints disabled.');
  await el('dealBtn').onclick();for(let i=0;i<50&&el('betControls').hidden;i++)await el('actions').children.filter(b=>b.textContent==='Stand').at(-1).onclick();
  assert.equal(el('review').textContent,'Post-hand review disabled.');
 }finally{Math.random=random;delete globalThis.document;delete globalThis.localStorage;delete globalThis.alert;delete globalThis.matchMedia;}
});
