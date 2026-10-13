import test from 'node:test';
import assert from 'node:assert/strict';
test('browser entry deals, renders every seat, completes and starts next hand',async()=>{
 const nodes=new Map();const node=()=>({textContent:'',innerHTML:'',value:'',children:[],append(child){this.children.push(child);},showModal(){},close(){}});
 globalThis.document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);},createElement:node};
 globalThis.localStorage={getItem(){return JSON.stringify({players:7});}};
 globalThis.alert=message=>assert.fail(message);
 const random=Math.random;Math.random=()=>0.5;
 try{
  await import('../src/app.mjs');
  const el=id=>nodes.get(id);el('dealBtn').onclick();
  assert.ok(!el('bots').innerHTML.includes('undefined'));assert.equal((el('bots').innerHTML.match(/class="bot"/g)||[]).length,6);
  for(let i=0;i<50&&el('betControls').hidden;i++){
   const stand=el('actions').children.filter(b=>b.textContent==='Stand').at(-1);assert.ok(stand);stand.onclick();
  }
  assert.equal(el('betControls').hidden,false);assert.match(el('result').textContent,/returned/);
  el('dealBtn').onclick();assert.ok(!el('bots').innerHTML.includes('undefined'));
 }finally{Math.random=random;delete globalThis.document;delete globalThis.localStorage;delete globalThis.alert;}
});
