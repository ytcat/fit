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
 await store.withWrite(()=>store.create('Disposable last-station QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try{
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:data.get(store.key)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:120000}),tap=s=>p.locator(s).tap({timeout:120000});
  const home='.first-menu[open][data-menu-page=home]',drawer='#trainingDrawer[open]';
  await wait(()=>window.app?.engine?.renderer&&document.querySelector('.first-menu[open]'));
  await p.evaluate(()=>{
   app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};
   window.stationTouches=[];document.addEventListener('pointerdown',ev=>{const n=ev.target.closest('[data-entry=train],[data-entry=fight],[data-equipment],[data-fight-preset],[data-option=home],#fightResults .fight-result-actions button');if(n)stationTouches.push({label:n.dataset.entry||n.dataset.equipment||n.dataset.fightPreset||n.dataset.option||n.textContent,trusted:ev.isTrusted,pointer:ev.pointerType});},true);
  });
  const snap=()=>p.evaluate(()=>({mode:app.engine.targetMode,arena:app.engine.arena?.mode,heavy:!!app.engine.arena?.models?.heavy,playing:app.engine.isPlaying,session:app.engine.career?.active?.id||null,profile:ringfighterGame.store.current().id,wallet:ringfighterGame.store.wallet(),activity:ringfighterGame.activity}));
  const goHome=async()=>{await tap('.gm-fab');await tap('dialog.game-player-options[open] [data-option=home]');await p.locator(home).waitFor({timeout:120000});};
  await tap(home+' [data-entry=train]');await tap(drawer+' [data-equipment=heavy]');
  await wait(()=>app.engine.targetMode==='heavy'&&app.engine.arena.mode==='heavy'&&!document.querySelector('#trainingDrawer[open]'));
  // Allow regular production interval paint to record the chosen station.
  await p.waitForTimeout(450);const trained=await snap();assert.equal(trained.mode,'heavy');assert.equal(trained.session,null);
  await goHome();const parkedTraining=await snap();assert.equal(parkedTraining.mode,'heavy');assert.equal(parkedTraining.arena,'none');assert.equal(parkedTraining.heavy,false);assert.equal(parkedTraining.activity,false);
  await tap(home+' [data-entry=fight]');await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
  await wait(()=>!document.querySelector('dialog.fight-dialog[open]')&&!!app.engine.arena?.fightView?.match&&app.engine.targetMode==='fight');
  await p.waitForTimeout(350);
  const result=await p.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;e.isPlaying=false;e.speed=0;e.lastRenderStamp=null;
   if(!e.fightOptions.standaloneFight||v.storyFight||v.gymFight)throw Error('not actual standalone bout');
   // Accelerate only the ordinary match clock, never manufacture a result.
   if(m.phase==='intro')m.advance(Math.max(.001,3.01-m.phaseTime));
   if(m.phase==='round')m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
   if(m.phase==='rest')m.advance(m.restSeconds+.01);
   if(m.phase==='round')m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
   if(m.phase!=='scoring'||!m.result||m.result.stoppage!=='points')throw Error('unexpected actual result '+m.phase);
   fightUI.render(v);return {phase:m.phase,method:m.result.stoppage,round:m.round};
  });
  console.log('ACTUAL STANDALONE RESULT',JSON.stringify(result));
  await p.locator('#fightResults:not([hidden]) .fight-result-actions button').filter({hasText:'Main menu'}).tap({timeout:60000});
  await p.locator(home).waitFor({timeout:120000});await p.waitForTimeout(450);
  const parkedFight=await snap();assert.equal(parkedFight.mode,'none');assert.equal(parkedFight.arena,'none');assert.equal(parkedFight.activity,false);assert.equal(parkedFight.playing,false);assert.equal(parkedFight.session,null);
  await tap(home+' [data-entry=train]');await p.locator(drawer).waitFor({timeout:120000});
  const resumed=await snap();assert.equal(resumed.mode,baseline?'none':'heavy');assert.equal(resumed.arena,resumed.mode);assert.equal(resumed.heavy,!baseline);assert.equal(resumed.profile,trained.profile);assert.equal(resumed.session,null);assert.deepEqual(resumed.wallet,parkedFight.wallet);
  console.log('LAST_STATION_RETURN',JSON.stringify({baseline,trained,parkedTraining,parkedFight,resumed}));
  // Explicitly choose Shadowboxing afterwards; it must not be treated as cleanup.
  await tap(drawer+' [data-equipment=none]');await wait(()=>app.engine.targetMode==='none'&&!document.querySelector('#trainingDrawer[open]'));await p.waitForTimeout(450);await goHome();await tap(home+' [data-entry=train]');await p.locator(drawer).waitFor({timeout:120000});assert.equal((await snap()).mode,'none');
  const touches=await p.evaluate(()=>stationTouches);assert(touches.every(x=>x.pointer==='touch'&&x.trusted));assert(touches.some(x=>x.label==='heavy')&&touches.some(x=>x.label==='Main menu'));
  assert.deepEqual(errors,[]);console.log(baseline?'REPRODUCED actual Fight->Home cleanup loses the remembered heavy station':'PASS Fight->Home retires the fight but remembers last real training station; explicit Shadowboxing remains respected',JSON.stringify(touches));
 }finally{await b?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
