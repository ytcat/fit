'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const player=store.create('Station Picker Boxer',false,'lion');store.select(player.id);
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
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
  const visiblePanel=()=>page.evaluate(()=>document.querySelector('#trainingDrawer [data-menu-panel]:not([hidden])')?.dataset.menuPanel);
  const snapshot=()=>page.evaluate(()=>({profile:ringfighterGame.store.current()?.id,wallet:ringfighterGame.store.wallet().coins,activity:ringfighterGame.activity,target:app.engine.targetMode,mounted:app.engine.arena.mode,active:app.engine.career.active?.id||null,panel:document.querySelector('#trainingDrawer [data-menu-panel]:not([hidden])')?.dataset.menuPanel,selectedTab:document.querySelector('#trainingDrawer [aria-selected=true]')?.dataset.menuTab,stationVisible:!!document.querySelector('#trainingDrawer [data-equipment=heavy]')?.offsetParent,ready:!!app.engine.coach}));
  await tap(home+' [data-entry=train]');await page.locator(drawer).waitFor({timeout:120000});assert.equal(await visiblePanel(),'practice');
  await tap(drawer+' [data-equipment=none]');await page.waitForFunction(()=>app.engine.targetMode==='none'&&!document.querySelector('#trainingDrawer[open]'),null,{timeout:120000});
  const initial=await snapshot();assert.equal(initial.profile,player.id);
  await tap('.gm-tool-station');await tap(drawer+' [data-menu-tab=settings]');assert.equal(await visiblePanel(),'settings');
  await tap(drawer+' .ringside-dismiss');
  // Deliberately preserve the last tab while opening the *in-session* drawer.
  await tap('.gm-tool-station');assert.equal(await visiblePanel(),'settings');await tap(drawer+' .ringside-dismiss');
  await tap('.gm-fab');await tap('dialog.game-player-options[open] [data-option=home]');await page.locator(home).waitFor({timeout:120000});
  await tap(home+' [data-entry=train]');await page.locator(drawer).waitFor({timeout:120000});
  const after=await snapshot();console.log('REAL HOME TO TRAINING REENTRY',JSON.stringify({initial,after}));
  assert.equal(after.profile,initial.profile);assert.equal(after.wallet,initial.wallet);assert.equal(after.target,initial.target);assert.equal(after.active,null);assert(after.activity&&after.ready);
  if(process.env.GOTR_TRAIN_PICKER_SCREENSHOT)await page.screenshot({path:process.env.GOTR_TRAIN_PICKER_SCREENSHOT});
  if(baseline){assert.equal(after.panel,'settings');assert.equal(after.selectedTab,'settings');assert.equal(after.stationVisible,false);console.log('REPRODUCED Home Training entry showed View & sound rather than selectable training stations');}
  else{assert.equal(after.panel,'practice');assert.equal(after.selectedTab,'practice');assert.equal(after.stationVisible,true);await tap(drawer+' [data-equipment=heavy]');await page.waitForFunction(()=>app.engine.targetMode==='heavy'&&app.engine.arena.mode==='heavy'&&!document.querySelector('#trainingDrawer[open]'),null,{timeout:120000});const entered=await snapshot();assert.equal(entered.profile,initial.profile);assert.equal(entered.wallet,initial.wallet);assert.equal(entered.active,null);console.log('PASS explicit Home Training opens station chooser; real Heavy bag touch enters correct station, no profile, wallet, or timer changes');}
  assert.deepEqual(errors,[]);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});server.closeAllConnections?.();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
