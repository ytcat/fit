'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const player=store.create('Station Picker Boxer',false,'lion');store.select(player.id);
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();if(rel==='/ringside-layout.js'&&process.env.GOTR_SPEED_DRAWER_OVERRIDE)return res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(fs.readFileSync(process.env.GOTR_SPEED_DRAWER_OVERRIDE));const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser,page;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:store.export()});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await page.waitForFunction(v=>APP_VERSION.number===v&&window.TrainingArena&&window.app?.engine?.renderer,version,{timeout:120000});
  // Controlled software renderer suppression only. Real page, native touches,
  // station routing, timing and storage remain intact.
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
  const tap=s=>page.locator(s).tap({timeout:120000}),drawer='#trainingDrawer[open]',home='.first-menu[open][data-menu-page=home]';
  const snap=()=>page.evaluate(()=>({profile:ringfighterGame.store.current()?.id,wallet:ringfighterGame.store.wallet().coins,target:app.engine.targetMode,mounted:app.engine.arena.mode,active:app.engine.career.active?.id||null,playing:app.engine.isPlaying,drawer:!!document.querySelector('#trainingDrawer[open]'),drill:app.engine.speedDrill,selected:document.querySelector('#techniqueBar [data-speed-drill][aria-pressed=true]')?.dataset.speedDrill,seconds:app.engine.career.active?.seconds??null}));
  const waitClosed=()=>page.waitForFunction(()=>!document.querySelector('#trainingDrawer[open]'),null,{timeout:120000});
  await tap(home+' [data-entry=train]');await page.locator(drawer).waitFor({timeout:120000});
  await tap(drawer+' [data-equipment=speed]');await page.waitForFunction(()=>app.engine.targetMode==='speed'&&app.engine.arena.mode==='speed'&&!document.querySelector('#trainingDrawer[open]'),null,{timeout:120000});
  await tap('.gm-tool-station');await tap(drawer+' [data-menu-tab=moves]');
  const before=await snap();assert.equal(before.profile,player.id);assert.equal(before.target,'speed');assert.equal(before.playing,false);assert.equal(before.drawer,true);
  await tap(drawer+' [data-speed-drill=lead]');
  await page.waitForFunction(()=>app.engine.speedDrill==='lead'&&document.querySelector('#techniqueBar [data-speed-drill=lead]')?.getAttribute('aria-pressed')==='true',null,{timeout:120000});
  if(!baseline)await waitClosed();
  const first=await snap();console.log('SPEED DRILL TOUCH',JSON.stringify({before,first}));
  assert.equal(first.target,'speed');assert.equal(first.mounted,'speed');assert.equal(first.drill,'lead');assert.equal(first.selected,'lead');assert.equal(first.profile,before.profile);assert.equal(first.wallet,before.wallet);assert.equal(first.active,null);
  if(baseline){assert.equal(first.drawer,true);assert.equal(first.playing,true);console.log('REPRODUCED selected speed drill starts motion behind still-open drawer');await tap(drawer+' .ringside-dismiss');await waitClosed();}
  else{assert.equal(first.drawer,false);console.log('PASS dynamic speed drill returns to ring after trusted touch');}
  // Exercise regenerated rail: leave Speed and return, then choose a second
  // drill. Existing regular technique and station controls still work.
  await tap('.gm-tool-station');await tap(drawer+' [data-menu-tab=practice]');await tap(drawer+' [data-equipment=heavy]');await waitClosed();
  await tap('.gm-tool-station');await tap(drawer+' [data-menu-tab=moves]');await tap(drawer+' [data-technique=jab]');await waitClosed();
  assert.equal(await page.evaluate(()=>app.engine.technique),'jab');
  await tap('.gm-tool-station');await tap(drawer+' [data-menu-tab=practice]');await tap(drawer+' [data-equipment=speed]');await waitClosed();
  // Paused before drawer; choosing a speed drill must not leave a hidden,
  // playing station or unexpectedly resume an intentionally paused one.
  if(await page.evaluate(()=>app.engine.isPlaying))await tap('#playBtn');
  await page.waitForFunction(()=>app.engine.isPlaying===false);
  await tap('.gm-tool-station');await tap(drawer+' [data-menu-tab=moves]');await tap(drawer+' [data-speed-drill=rear]');
  await page.waitForFunction(()=>app.engine.speedDrill==='rear'&&document.querySelector('#techniqueBar [data-speed-drill=rear]')?.getAttribute('aria-pressed')==='true');
  if(!baseline)await waitClosed();await page.waitForTimeout(250);
  const second=await snap();console.log('REGENERATED SPEED RAIL',JSON.stringify(second));
  assert.equal(second.profile,before.profile);assert.equal(second.wallet,before.wallet);assert.equal(second.active,null);assert.equal(second.target,'speed');assert.equal(second.selected,'rear');
  if(baseline){assert.equal(second.drawer,true);assert.equal(second.playing,true);}
  else{assert.equal(second.drawer,false);assert.equal(second.playing,false);console.log('PASS regenerated drill buttons close drawer and restore pre-drawer pause, unchanged profile/wallet/timer');}
  if(baseline){await tap(drawer+' .ringside-dismiss');await waitClosed();}
  // Real timed round. The same session, career and wallet survive selecting
  // another speed drill; no hidden playback starts while a blocker remains.
  await tap('.gm-tool-timer');
  await page.waitForFunction(()=>!!app.engine.career.active);
  const activeStart=await snap();assert(activeStart.active&&activeStart.playing);
  await tap('.gm-tool-station');await tap(drawer+' [data-menu-tab=moves]');
  const activeBefore=await snap();assert.equal(activeBefore.active,activeStart.active);assert.equal(activeBefore.playing,false);
  await tap(drawer+' [data-speed-drill=doubles]');
  await page.waitForFunction(()=>app.engine.speedDrill==='doubles'&&document.querySelector('#techniqueBar [data-speed-drill=doubles]')?.getAttribute('aria-pressed')==='true');
  if(!baseline)await waitClosed();
  const activeAfter=await snap();console.log('TIMED SPEED DRILL',JSON.stringify({activeStart,activeBefore,activeAfter}));
  assert.equal(activeAfter.active,activeStart.active);assert.equal(activeAfter.profile,activeStart.profile);assert.equal(activeAfter.wallet,activeStart.wallet);
  if(baseline){assert.equal(activeAfter.drawer,true);assert.equal(activeAfter.playing,true);}
  else{assert.equal(activeAfter.drawer,false);console.log('PASS active timed speed training returns to ring without losing session');}
  assert.deepEqual(errors,[]);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});server.closeAllConnections?.();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
