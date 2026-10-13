import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {DEFAULTS} from '../src/config/settings.mjs';

const root=resolve(new URL('..',import.meta.url).pathname);
const scenarios=[
 {name:'hit then stand and dealer bust',ranks:[5,6,5,10,6,10],actions:['Hit','Stand'],hints:['DOUBLE','STAND'],bankroll:1050,review:'1/2'},
 {name:'hit bust',ranks:[10,10,6,7,10],actions:['Hit'],hints:['SURRENDER'],bankroll:950,review:'0/1'},
 {name:'stand push',ranks:[10,10,7,7],actions:['Stand'],hints:['STAND'],bankroll:1000,review:'1/1'},
 {name:'double win',ranks:[5,6,6,10,10,10],actions:['Double'],hints:['DOUBLE'],bankroll:1100,review:'1/1'},
 {name:'split double stand',ranks:[8,6,8,10,3,4,10,10,10],actions:['Split','Double','Stand'],hints:['SPLIT','DOUBLE','STAND'],bankroll:1150,review:'3/3'},
 {name:'split aces',ranks:['A',10,'A',7,'K',9],actions:['Split'],hints:['SPLIT'],bankroll:1100,review:'1/1'},
 {name:'surrender',ranks:[10,9,6,7],actions:['Surrender'],hints:['SURRENDER'],bankroll:975,review:'1/1'},
 {name:'6:5 natural',ranks:['A',9,'K',7],actions:[],bankroll:1060,review:'No player decisions'},
 {name:'3:2 natural',ranks:['A',9,'K',7],settings:{payout:'3:2'},actions:[],bankroll:1075,review:'No player decisions'},
 {name:'dealer peek blackjack',ranks:[10,'A',6,'K'],actions:[],bankroll:950,review:'No player decisions'},
 {name:'H17 dealer draws',ranks:[10,'A',8,6,4],settings:{soft17:'H17'},actions:['Stand'],hints:['STAND'],bankroll:950,review:'1/1'},
 {name:'S17 dealer stands',ranks:[10,'A',8,6],actions:['Stand'],hints:['STAND'],bankroll:1050,review:'1/1'},
 {name:'no-peek double loses all wagers',ranks:[5,'A',6,'K',10],settings:{dealerPeek:false},actions:['Double'],hints:['HIT'],bankroll:900,review:'0/1'}
];
async function ready(page){await page.waitForFunction(()=>!document.getElementById('settingsBtn').disabled);}
async function load(page,url,scenario,settings={}){
 await page.addInitScript(s=>localStorage.setItem('blackjack-settings-v1',JSON.stringify(s)),{...DEFAULTS,players:1,animationSpeed:'Fast',...scenario.settings,...settings});
 const shoe=scenario.ranks.map(rank=>({rank:String(rank),suit:'♠'})).reverse();
 const source=await readFile(resolve(root,'src/engine/cards.mjs'),'utf8');
 await page.route('**/src/engine/cards.mjs',route=>route.fulfill({contentType:'text/javascript',body:source.replace('export function newShoe(','function unusedRandomShoe(')+`\nexport function newShoe(){return ${JSON.stringify(shoe)};}`}));
 await page.goto(url);
}
async function noOverflow(page){
 const dims=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(dims.scroll<=dims.width,JSON.stringify(dims));
 const table=await page.locator('.table').boundingBox(),coach=await page.locator('aside').boundingBox();
 assert.ok(table.x+table.width<=coach.x+1||table.y+table.height<=coach.y+1,'Table and coach must not overlap');
 const buttons=await page.locator('#actions button').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
 for(let i=0;i<buttons.length;i++)for(let j=i+1;j<buttons.length;j++){const a=buttons[i],b=buttons[j];assert.ok(a.x+a.w<=b.x+1||b.x+b.w<=a.x+1||a.y+a.h<=b.y+1||b.y+b.h<=a.y+1,'Action buttons must not overlap');}
}

test('real Chromium desktop/mobile gameplay, controls, layout, coaching and animations',async t=>{
 const errors=[];
 const server=createServer(async(req,res)=>{
  try{const pathname=new URL(req.url,'http://localhost').pathname;const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+'/'))throw Error('Invalid path');
   res.setHeader('Content-Type',{'.mjs':'text/javascript','.html':'text/html','.css':'text/css'}[extname(file)]||'application/octet-stream');res.end(await readFile(file));
  }catch{res.statusCode=404;res.end('Not found');}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});
  const url=`http://127.0.0.1:${server.address().port}`;
  for(const viewport of [{width:1440,height:1000},{width:390,height:844}])for(const scenario of scenarios)await t.test(`${viewport.width}px ${scenario.name}`,async()=>{
   const page=await browser.newPage({viewport,reducedMotion:'reduce'});page.on('pageerror',e=>errors.push(e.message));
   try{
    await load(page,url,scenario);await noOverflow(page);
    await page.locator('#bet').fill('50');await page.getByRole('button',{name:'Deal',exact:true}).click();await ready(page);
    for(let i=0;i<scenario.actions.length;i++){
     assert.equal(await page.locator('#betControls').isVisible(),false,'bets must hide while playing');
     assert.match(await page.locator('#coach').textContent(),new RegExp(`Recommended: ${scenario.hints[i]}`));
     assert.match(await page.locator('#tableHint').textContent(),new RegExp(scenario.hints[i]));
     await page.getByRole('button',{name:scenario.actions[i],exact:true}).click();await ready(page);
    }
    assert.equal(await page.locator('#bankroll').textContent(),`Bankroll $${scenario.bankroll.toLocaleString('en-US',{minimumFractionDigits:2})}`);
    assert.match(await page.locator('#review').textContent(),new RegExp(scenario.review));
    assert.match(await page.locator('#result').textContent(),/returned/);assert.equal(await page.locator('#betControls').isVisible(),true);
    await noOverflow(page);assert.equal(await page.locator('#message').isVisible(),false);
   }finally{await page.close();}
  });
  for(const width of [320,390,1440])await t.test(`${width}px seven seats, all settings, and new session`,async()=>{
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});page.on('pageerror',e=>errors.push(e.message));
   try{
    await load(page,url,{ranks:Array(120).fill(10)},{players:7});
    await page.getByRole('button',{name:'Deal',exact:true}).click();await ready(page);await noOverflow(page);
    assert.equal(await page.locator('.bot').count(),6);await page.getByRole('button',{name:'Stand',exact:true}).click();await ready(page);
    await page.getByRole('button',{name:'Deal',exact:true}).click();await ready(page);assert.match(await page.locator('#review').textContent(),/after the hand/);
    await page.getByRole('button',{name:'Stand',exact:true}).click();await ready(page);
    await page.getByRole('button',{name:'Game Settings'}).click();assert.equal(await page.locator('.setting').count(),Object.keys(DEFAULTS).length);
    await page.locator('#field-minBet').fill('600');await page.getByRole('button',{name:'Save & New Session'}).click();
    assert.equal(await page.locator('#settingsDialog').isVisible(),true);assert.match(await page.locator('#settingsError').textContent(),/Invalid settings/);await page.locator('#field-minBet').fill('50');
    await page.locator('#field-animationSpeed').selectOption('Slow');await page.locator('#field-showHints').uncheck();await page.locator('#field-postHandReview').uncheck();
    await page.getByRole('button',{name:'Save & New Session'}).click();assert.match(await page.locator('#bankroll').textContent(),/1,000.00/);
    assert.match(await page.locator('#coach').textContent(),/disabled/);assert.equal(await page.locator('#review').textContent(),'Review appears after the hand.');
    await page.getByRole('button',{name:'Deal',exact:true}).click();await ready(page);await page.getByRole('button',{name:'Stand',exact:true}).click();await ready(page);assert.match(await page.locator('#review').textContent(),/disabled/);
    await page.getByRole('button',{name:'Game Settings'}).click();assert.equal(await page.locator('#field-animationSpeed').inputValue(),'Slow');await noOverflow(page);
    await page.getByRole('button',{name:'Reset defaults'}).click();assert.equal(await page.locator('#field-animationSpeed').inputValue(),'Normal');
    await page.getByRole('button',{name:'Close settings'}).click();assert.equal(await page.locator('#settingsDialog').isVisible(),false);
   }finally{await page.close();}
  });
  await t.test('invalid bets, insufficient bankroll and atomic shoe-exhaustion errors',async()=>{
   const page=await browser.newPage({reducedMotion:'reduce'});page.on('pageerror',e=>errors.push(e.message));
   try{
    await load(page,url,{ranks:[8,10,8,7]},{startingBankroll:99,showHints:false});
    await page.locator('#bet').fill('501');await page.getByRole('button',{name:'Deal',exact:true}).click();assert.match(await page.locator('#message').textContent(),/Invalid bet/);
    await page.locator('#bet').fill('50');await page.getByRole('button',{name:'Deal',exact:true}).click();await ready(page);
    assert.equal(await page.getByRole('button',{name:'Split',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Double',exact:true}).count(),0);
    await page.getByRole('button',{name:'Hit',exact:true}).click();await ready(page);assert.match(await page.locator('#message').textContent(),/Shoe empty/);
    assert.equal(await page.locator('#heroHands .card').count(),2);assert.equal(await page.locator('#bankroll').textContent(),'Bankroll $49.00');
    await page.getByRole('button',{name:'Stand',exact:true}).click();await ready(page);assert.match(await page.locator('#review').textContent(),/0\/1/);
    assert.equal(await page.getByRole('button',{name:'Deal',exact:true}).isDisabled(),true);assert.match(await page.locator('#tableHint').textContent(),/below the minimum/);
   }finally{await page.close();}
  });
  await t.test('320px four split hands fit and complete independently',async()=>{
   const page=await browser.newPage({viewport:{width:320,height:740},reducedMotion:'reduce'});
   try{
    await load(page,url,{ranks:[8,10,8,7,8,8,8,8,8,8]});await page.getByRole('button',{name:'Deal',exact:true}).click();await ready(page);
    for(let i=0;i<3;i++){await page.getByRole('button',{name:'Split',exact:true}).click();await ready(page);await noOverflow(page);}
    assert.equal(await page.locator('#heroHands .hand').count(),4);assert.equal(await page.getByRole('button',{name:'Split',exact:true}).count(),0);
    for(let i=0;i<4;i++){await page.getByRole('button',{name:'Stand',exact:true}).click();await ready(page);}
    assert.match(await page.locator('#review').textContent(),/7 decisions/);assert.equal(await page.locator('#bankroll').textContent(),'Bankroll $800.00');await noOverflow(page);
   }finally{await page.close();}
  });
  for(const speed of ['Fast','Normal','Slow'])await t.test(`${speed} staged animations and duplicate-input guard`,async()=>{
   const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});page.on('pageerror',e=>errors.push(e.message));
   try{
    await load(page,url,{ranks:[5,6,6,10,10,10]},{animationSpeed:speed});
    await page.getByRole('button',{name:'Deal',exact:true}).click();
    assert.equal(await page.getByRole('button',{name:'Double',exact:true}).isDisabled(),true);
    assert.equal(await page.locator('#betControls').isVisible(),false);
    const styles=await page.locator('#heroHands .card').first().evaluate(el=>({duration:getComputedStyle(el).animationDuration,name:getComputedStyle(el).animationName}));
    assert.equal(styles.name,'deal-card');assert.equal(await page.locator('#heroHands .chips').first().evaluate(el=>getComputedStyle(el).animationName),'place-chips');assert.equal(styles.duration,{Fast:'0.12s',Normal:'0.26s',Slow:'0.42s'}[speed]);
    await page.evaluate(()=>document.getElementById('dealBtn').onclick()); // Busy guard must prevent a second wager.
    await ready(page);assert.equal(await page.locator('#bankroll').textContent(),'Bankroll $950.00');
    await page.getByRole('button',{name:'Double',exact:true}).click();
    assert.equal(await page.locator('#settingsBtn').isDisabled(),true);await page.waitForFunction(()=>document.getElementById('phase').textContent==='Dealer turn');
    assert.equal(await page.locator('#dealerCards .card').count(),2);
    await ready(page);assert.equal(await page.locator('#dealerCards .card').count(),3);assert.match(await page.locator('#review').textContent(),/1\/1/);
    assert.equal(await page.locator('#bankroll').textContent(),'Bankroll $1,100.00');await noOverflow(page);
   }finally{await page.close();}
  });
  assert.deepEqual(errors,[],'No browser JavaScript errors');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
