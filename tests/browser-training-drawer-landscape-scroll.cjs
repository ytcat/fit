'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const player=store.create('Drawer scroll boxer',false,'lion');store.select(player.id);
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
  // Suppress software renderer cost only. Actual page, drawer, touch hit-test,
  // user swipes, timing, station ownership and storage remain live.
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
  const tap=s=>page.locator(s).tap({timeout:120000}),drawer='#trainingDrawer[open]',home='.first-menu[open][data-menu-page=home]';
  const waitFor=fn=>page.waitForFunction(fn,null,{timeout:120000});
  let closeExpected=0;
  const waitClosed=()=>page.waitForFunction(n=>!document.querySelector('#trainingDrawer[open]')&&window.__gotrTrainingDrawerCloseCount===n,++closeExpected,{timeout:120000});
  const snap=()=>page.evaluate(()=>{
   const e=app.engine,box=x=>{const r=x.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
   const d=document.querySelector('#trainingDrawer[open]'),panel=d?.querySelector('#menu-practice'),btn=d?.querySelector('[data-equipment=rabbit]');
   const metric=x=>{const r=box(x),x0=r.x+r.w/2,y0=r.y+r.h/2,at=document.elementFromPoint(x0,y0);return {...r,x0,y0,hit:!!at&&x.contains(at),actual:at?.id||at?.className||null};};
   return {profile:ringfighterGame.store.current()?.id,wallet:ringfighterGame.store.wallet().coins,mode:e.targetMode,active:e.career.active?.id||null,playing:e.isPlaying,speed:e.speed,seconds:e.career.active?.seconds??null,bodyScroll:window.scrollY,drawer:d&&box(d),header:d&&box(d.querySelector('.practice-control-heading')),tabs:d&&box(d.querySelector('.ringside-menu-tabs')),footer:d&&box(d.querySelector('.ringside-menu-footer')),panel:panel&&{...box(panel),top:panel.scrollTop,height:panel.clientHeight,extent:panel.scrollHeight,overflow:getComputedStyle(panel).overflowY},equipment: d&&box(d.querySelector('.club-equipment-section')),button:btn&&metric(btn)};
  });
  await tap(home+' [data-entry=train]');await page.locator(drawer).waitFor({timeout:120000});
  await tap(drawer+' [data-menu-tab=practice]');await tap(drawer+' [data-equipment=rabbit]');
  await waitFor(()=>app.engine.targetMode==='rabbit'&&app.engine.arena.mode==='rabbit'&&!document.querySelector('#trainingDrawer[open]'));
  await tap('.gm-tool-timer');await waitFor(()=>!!app.engine.career.active&&app.engine.isPlaying);
  const start=await snap();assert.equal(start.profile,player.id);assert.equal(start.mode,'rabbit');
  await tap('.gm-tool-station');await tap(drawer+' [data-menu-tab=practice]');
  await page.setViewportSize({width:568,height:320});
  await waitFor(()=>document.querySelector('#trainingDrawer[open] #menu-practice')?.clientHeight>0);
  // Observe the native close event, not just the synchronously cleared open
  // attribute. Production playback restoration runs in its close listener.
  await page.evaluate(()=>{window.__gotrTrainingDrawerCloseCount=0;document.querySelector('#trainingDrawer').addEventListener('close',()=>{window.__gotrTrainingDrawerCloseCount++;});});
  const before=await snap();console.log('COMPACT RABBIT DRAWER BEFORE',JSON.stringify(before));
  assert.equal(before.active,start.active);assert.equal(before.playing,false);assert.equal(before.mode,'rabbit');
  assert(before.panel.extent>before.panel.height+2,'native baseline must expose actual vertical overflow');
  assert(before.button.w>1&&before.button.h>1,'target must be a genuinely rendered equipment control');
  assert(before.button.bottom>before.panel.bottom+1,'sparring equipment control must extend below panel');
  assert.equal(before.button.hit,false,'control must be genuinely unreachable before scrolling');
  assert(before.button.y0>before.panel.bottom,'target center must lie below the clipping boundary');
  const cdp=await page.context().newCDPSession(page);
  const swipe=async()=>{
   const s=await snap(),p=s.panel,x=Math.round(p.x+p.w/2),y0=Math.round(p.bottom-15),y1=Math.round(p.y+15);
   assert(y0-y1>50,'usable gesture region must exist');
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:y0,id:1}],modifiers:0});
   for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(y0+(y1-y0)*i/8),id:1}],modifiers:0});await page.waitForTimeout(25);}
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[],modifiers:0});await page.waitForTimeout(350);
  };
  for(let i=0;i<6;i++)await swipe();
  const after=await snap();console.log('COMPACT RABBIT DRAWER AFTER TRUSTED SWIPES',JSON.stringify(after));
  for(const k of ['header','tabs','footer','drawer'])for(const field of ['x','y','w','h'])assert(Math.abs(before[k][field]-after[k][field])<2,k+' moved while panel swiped');
  assert.equal(after.bodyScroll,before.bodyScroll);assert.equal(after.active,before.active);assert.equal(after.playing,false);
  assert.equal(after.profile,before.profile);assert.equal(after.wallet,before.wallet);
  if(baseline){
   assert.equal(after.panel.overflow,'hidden');assert.equal(after.panel.top,before.panel.top);assert.equal(after.button.hit,false);
   console.log('REPRODUCED 568×320 landscape drawer clips the real sparring station control and cannot reach it with native swipe');
  }else{
   assert.equal(after.panel.overflow,'auto');assert(after.panel.top>before.panel.top+2,'native swipe did not scroll panel');
   assert.equal(after.button.hit,true,'sparring equipment must become reachable by the user gesture');
   assert(after.button.y>=after.panel.y-1&&after.button.bottom<=after.panel.bottom+1,'entire equipment control must fit visible panel');
   await page.touchscreen.tap(after.button.x0,after.button.y0);await waitClosed();
   const changed=await snap();assert.equal(changed.mode,'rabbit');assert.equal(changed.active,start.active);assert.equal(changed.playing,true);assert.equal(changed.profile,start.profile);assert.equal(changed.wallet,start.wallet);
   console.log('PASS trusted landscape swipe exposes actual equipment control; reselecting active station returns to ring without resetting session');
  }
  if(baseline){await tap(drawer+' .ringside-done');await waitClosed();}const resumed=await snap();
  assert.equal(resumed.active,start.active);assert.equal(resumed.mode,'rabbit');assert.equal(resumed.playing,true);
  // Deliberately paused training must also stay paused after using and closing
  // the same drawer; do not reset the existing session or its profile.
  await tap('#playBtn');await waitFor(()=>app.engine.isPlaying===false);
  await page.setViewportSize({width:393,height:852});
  await tap('.gm-tool-station');await tap(drawer+' [data-menu-tab=practice]');
  await page.setViewportSize({width:568,height:320});
  await swipe();await tap(drawer+' .ringside-done');await waitClosed();const paused=await snap();
  assert.equal(paused.playing,false);assert.equal(paused.active,start.active);assert.equal(paused.profile,start.profile);assert.equal(paused.wallet,start.wallet);
  assert.deepEqual(errors,[]);console.log('PASS fixed header/footer, existing pause ownership, same timed session and profile preserved');
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});server.closeAllConnections?.();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
