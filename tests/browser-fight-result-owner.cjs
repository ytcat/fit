'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const filename=path.resolve(root,'.'+rel);
  if(filename!==root&&!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable result touch QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try {
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value)},{key:store.key,value:data.get(store.key)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});

  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await p.waitForFunction(version=>window.TrainingArena&&window.app?.engine?.renderer&&window.APP_VERSION?.number===version,version,{timeout:120000});

  // Suppress only software WebGL drawing and compile after app boot; the
  // production match, native action buttons and navigation remain real.
  await p.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
  assert.equal(await p.evaluate(()=>app.lang),'en');
  console.log('FIGHT HOME READY');
  // Open the production Fight UI with actual native Home and preset touches.
  await p.locator('.first-menu[open] [data-entry=fight]').first().tap({timeout:120000});
  await p.waitForSelector('dialog.fight-dialog[open] [data-fight-preset=six]',{timeout:120000});
  await p.locator('dialog.fight-dialog[open] [data-fight-preset=six]').tap({timeout:120000});
  await p.waitForFunction(()=>{const v=app.engine.arena?.fightView;return !!v?.match&&!document.querySelector('dialog.fight-dialog[open]');},null,{timeout:240000});
  // Controlled actual match clock: run both real rounds and reach the
  // regular points result (not an authored/new result or real unseeded bout).
  console.log('FIGHT VIEW READY');
  const start=await p.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;e.isPlaying=false;
   if(m.phase==='intro')m.advance(Math.max(.001,3.01-m.phaseTime));
   if(m.phase==='round')m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
   if(m.phase==='rest')m.advance(m.restSeconds+.01);
   if(m.phase==='round')m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
   fightUI.render(v);
   const panel=document.querySelector('#fightResults'),buttons=[...panel.querySelectorAll('.fight-result-actions button')],events=[];
   for(const type of ['pointerdown','pointerup','click'])buttons[0].addEventListener(type,x=>events.push({type, trusted:x.isTrusted}));
   window.qaResult={view:v, buttons,events, initialShow:m.snapshot().cardsShown};
   return {phase:m.phase,stoppage:m.result?.stoppage,cards:m.result?.cards.length,round:m.round,buttons:buttons.map(b=>b.textContent),cardTexts:[...panel.querySelectorAll('.fight-card strong')].map(x=>x.textContent)};
  });
  assert.deepEqual(start,{phase:'scoring',stoppage:'points',cards:3,round:2,buttons:['Round-by-round details','New fight','Main menu'],cardTexts:['•• – ••','•• – ••','•• – ••']});
  const details=p.locator('#fightResults:not([hidden]) .fight-result-actions button').filter({hasText:'Round-by-round details'});
  await details.scrollIntoViewIfNeeded({timeout:30000});const box=await details.boundingBox();assert(box&&box.width>0&&box.height>0);
  const cdp=await p.context().newCDPSession(p),finger={id:1,x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
  try{
   await p.waitForFunction(()=>qaResult.events.some(x=>x.type==='pointerdown'&&x.trusted),null,{timeout:10000});
   const reveal=await p.evaluate(()=>{
    const {view,buttons}=qaResult,m=view.match;
    m.advance(Math.max(.001,1.05-m.phaseTime));fightUI.render(view);
    const panel=document.querySelector('#fightResults'),current=[...panel.querySelectorAll('.fight-result-actions button')];
    return {same:current.map((b,i)=>b===buttons[i]),attached:buttons.map(b=>b.isConnected),shown:m.snapshot().cardsShown,cardTexts:[...panel.querySelectorAll('.fight-card strong')].map(x=>x.textContent),expected:m.result.cards[0].totals.join(' – ')};
   });
   console.log('CARD REVEAL DURING TRUSTED TOUCH',JSON.stringify(reveal));
   assert.deepEqual(reveal.same,[!baseline,!baseline,!baseline]);assert.deepEqual(reveal.attached,[!baseline,!baseline,!baseline]);
   assert.equal(reveal.shown,1);assert.deepEqual(reveal.cardTexts,[reveal.expected,'•• – ••','•• – ••']);
  }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
  const table=p.locator('dialog.fight-dialog[open] .fight-score-table');
  if(baseline){
   // Chrome can retarget the release to the replacement control. Record
   // this accurately; attachment loss is independent of whether it opens.
   await p.waitForTimeout(300);
   const observation={tableOpened:await table.count()!==0,originalEvents:await p.evaluate(()=>qaResult.events)};
   console.log('BASELINE REPLACED DETAILS',JSON.stringify(observation));
   if(!observation.tableOpened)await details.tap({timeout:30000});
  }else{
   await table.waitFor({timeout:30000});
   const events=await p.evaluate(()=>qaResult.events);console.log('CANDIDATE TRUSTED TOUCH CLICK',JSON.stringify(events));
   assert(events.some(x=>x.type==='click'&&x.trusted));
  }
  await table.waitFor({timeout:30000});assert.equal(await table.locator('tr').count(),3);
  await p.locator('dialog.fight-dialog[open]').getByRole('button',{name:'Close',exact:true}).tap({timeout:30000});
  await table.waitFor({state:'hidden',timeout:10000});

  const newFight=p.locator('#fightResults:not([hidden]) .fight-result-actions button').filter({hasText:'New fight'});
  await newFight.tap({timeout:30000});await p.waitForSelector('dialog.fight-dialog[open] [data-fight-preset=six]',{timeout:30000});
  await p.locator('dialog.fight-dialog[open]').getByRole('button',{name:'Close',exact:true}).tap({timeout:30000});

  // A Home transition really is asynchronous. Hold its actual entry point
  // pending while the second scorecard appears; release the original handler
  // only after checking the production button's disabled state and two real
  // touches. This controls the async boundary, not the button or result UI.
  const home=p.locator('#fightResults:not([hidden]) .fight-result-actions button').filter({hasText:'Main menu'});
  await p.evaluate(()=>{
   const api=GameMainMenu,original=api.returnToMainMenu,button=[...document.querySelectorAll('#fightResults .fight-result-actions button')].find(x=>x.textContent==='Main menu');
   const state=window.qaPendingHome={button,calls:0,originalCalls:0,trustedClicks:0,releases:[],firstArgs:null};
   document.addEventListener('click',event=>{if(event.isTrusted&&event.target.closest('.fight-result-actions button')?.textContent==='Main menu')state.trustedClicks++;},true);
   api.returnToMainMenu=function(...args){state.calls++;if(!state.firstArgs)state.firstArgs=args;return new Promise(resolve=>state.releases.push(resolve));};
   state.release=async()=>{api.returnToMainMenu=original;state.originalCalls++;try{return await original.apply(api,state.firstArgs||[]);}finally{for(const release of state.releases)release();}};
  });
  await home.tap({timeout:30000});
  await p.waitForFunction(()=>qaPendingHome.calls===1,null,{timeout:10000});
  const first=await p.evaluate(()=>({calls:qaPendingHome.calls,trustedClicks:qaPendingHome.trustedClicks,disabled:qaPendingHome.button.disabled,connected:qaPendingHome.button.isConnected}));
  assert.deepEqual(first,{calls:1,trustedClicks:1,disabled:true,connected:true});
  const secondCard=await p.evaluate(()=>{
   const {view}=qaResult,m=view.match;m.advance(Math.max(.001,3.55-m.phaseTime));fightUI.render(view);
   const h=[...document.querySelectorAll('#fightResults .fight-result-actions button')].find(x=>x.textContent==='Main menu'),state=qaPendingHome;
   return {calls:state.calls,shown:m.snapshot().cardsShown,same:h===state.button,connected:state.button.isConnected,disabled:h.disabled};
  });
  console.log('PENDING HOME ACROSS SECOND CARD',JSON.stringify(secondCard));
  assert.deepEqual(secondCard,{calls:1,shown:2,same:!baseline,connected:!baseline,disabled:!baseline});
  // Tap the actual screen coordinates in both variants, including a disabled
  // control. Unlike locator.tap this doesn't wait for disabled to become enabled.
  await home.scrollIntoViewIfNeeded();const homeBox=await home.boundingBox();assert(homeBox&&homeBox.width>0&&homeBox.height>0);
  await p.touchscreen.tap(Math.round(homeBox.x+homeBox.width/2),Math.round(homeBox.y+homeBox.height/2));
  if(baseline)await p.waitForFunction(()=>qaPendingHome.calls===2,null,{timeout:10000});
  else await p.waitForTimeout(300);
  const duplicate=await p.evaluate(()=>({calls:qaPendingHome.calls,trustedClicks:qaPendingHome.trustedClicks,originalCalls:qaPendingHome.originalCalls}));
  console.log('SECOND NATIVE HOME TOUCH',JSON.stringify(duplicate));
  assert.deepEqual(duplicate,{calls:baseline?2:1,trustedClicks:baseline?2:1,originalCalls:0});
  const ceremony=await p.evaluate(()=>{
   const {view,buttons}=qaResult,m=view.match;m.advance(Math.max(.001,10.05-m.phaseTime));fightUI.render(view);
   const panel=document.querySelector('#fightResults'),current=[...panel.querySelectorAll('.fight-result-actions button')];
   return {phase:m.phase,same:current.map((b,i)=>b===buttons[i]),title:panel.querySelector('.fight-result-title').textContent,cardTexts:[...panel.querySelectorAll('.fight-card strong')].map(x=>x.textContent),expected:m.result.cards.map(c=>c.totals.join(' – ')),homeDisabled:current[2].disabled};
  });
  assert.equal(ceremony.phase,'ceremony');assert.deepEqual(ceremony.same,[!baseline,!baseline,!baseline]);assert.equal(ceremony.title,'Draw');assert.deepEqual(ceremony.cardTexts,ceremony.expected);assert.equal(ceremony.homeDisabled,!baseline);
  await p.evaluate(()=>qaPendingHome.release());
  await p.waitForSelector('.first-menu[open][data-menu-page=home]',{timeout:120000});
  assert.equal(await p.evaluate(()=>!!app.engine.arena.fightView),false);assert.equal(await p.evaluate(()=>qaPendingHome.originalCalls),1);assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED pending Home lock lost at judge-card reveal and second trusted native tap invoked the transition twice; original real handler released once':'PASS stable result controls, actual Details tap, one pending Home order across consecutive cards and ceremony, original real handler completes Home');
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
