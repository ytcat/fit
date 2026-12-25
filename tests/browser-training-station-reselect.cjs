'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const mkStore=()=>{const data=new Map();return new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});};
const store=mkStore();
const a=store.create('Native Speed Boxer',false,'lion');store.select(a.id);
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
  await page.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');window.ends=[];window.addEventListener('ringfighter-round',e=>{if(e.detail.phase==='end')ends.push(e.detail)});},{key:store.key,value:store.export()});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await page.waitForFunction(v=>APP_VERSION.number===v&&window.TrainingArena&&window.app?.engine?.renderer,version,{timeout:120000});
  // Only suppress software WebGL draw/compile work. The authored simulation,
  // manual controller, native touches, timer, modal and storage are unchanged.
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};window.qaTrainingSnap=()=>{const e=app.engine,p=e.player,a=e.career.active;return{active:a?.id||null,profile:a?.profileId||null,seconds:a?.seconds??null,current:p.current?.id??null,input:p.current?.input??null,queue:p.queue.map(x=>x.input),serial:p.serial,anim:e.animTime,mounted:e.arena.mode,target:e.targetMode,playing:e.isPlaying,wallet:ringfighterGame.store.wallet().coins};};});
  const snap=()=>page.evaluate(()=>qaTrainingSnap());
  const tap=s=>page.locator(s).tap({timeout:120000});
  const timer='.gm-tool-timer',station='.gm-tool-station',triple='#fighterPad [data-pad=uppercut]';
  await tap('.first-menu[open] [data-entry=train]');await tap('#trainingDrawer[open] [data-equipment=speed]');
  await page.waitForFunction(()=>app.engine.targetMode==='speed'&&app.engine.arena?.mode==='speed'&&!document.querySelector('#trainingDrawer[open]'),null,{timeout:120000});
  await tap(timer);await page.waitForFunction(()=>app.engine.career.active?.mode==='speed');
  const round=await snap();assert.equal(round.profile,a.id);
  const cdp=await page.context().newCDPSession(page);
  const rawTap=async b=>{assert(b);const finger={x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2),id:1};await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
  let before;
  // A real speed triple has three orders; touch the station tool immediately.
  // Retry only the fixture's human gesture timing if the short combo already
  // played before drawer capture. Never create or seed controller state.
  for(let trial=0;trial<3;trial++){
   await page.waitForFunction(()=>!app.engine.player.current&&!app.engine.player.queue.length,null,{timeout:30000});
   await page.locator(triple).waitFor({state:'visible',timeout:30000});await page.locator(station).waitFor({state:'visible',timeout:30000});
   const stationBox=await page.locator(station).boundingBox(),tripleBox=await page.locator(triple).boundingBox();
   await rawTap(tripleBox);await rawTap(stationBox);
   await page.locator('#trainingDrawer[open]').waitFor({timeout:30000});await page.waitForFunction(()=>!app.engine.isPlaying);
   before=await snap();console.log('REAL DRAWER CAPTURE',trial,JSON.stringify(before));
   if(before.current!==null&&before.queue.length>0)break;
   await tap('#trainingDrawer[open] .ringside-dismiss');
  }
  assert.equal(before.active,round.active);assert(before.seconds<12);assert.equal(before.mounted,'speed');assert.equal(before.target,'speed');assert(!before.playing);assert(before.current!==null&&before.queue.length>0,'real triple must still own a queued order when drawer pauses');
  await page.evaluate(()=>{const b=document.querySelector('#trainingDrawer[open] [data-equipment=speed]');if(!b)throw Error('selected speed station missing');b.addEventListener('click',()=>{window.qaAfter=qaTrainingSnap()},{once:true});});
  await tap('#trainingDrawer[open] [data-equipment=speed]');
  await page.waitForFunction(()=>!!window.qaAfter);
  const after=await page.evaluate(()=>qaAfter);
  console.log('REAL NATIVE SELECT CURRENT STATION',JSON.stringify({before,after}));
  assert.equal(after.active,before.active);assert.equal(after.profile,before.profile);assert.equal(after.seconds,before.seconds);assert.equal(after.wallet,before.wallet);assert.equal(after.mounted,'speed');
  if(baseline){assert.equal(after.current,null);assert.deepEqual(after.queue,[]);assert.equal(after.anim,0);console.log('REPRODUCED same-station selection clears live speed triple and resets animation clock');}
  else{
   assert.equal(after.current,before.current);assert.equal(after.input,before.input);assert.deepEqual(after.queue,before.queue);assert.equal(after.anim,before.anim);assert.equal(after.serial,before.serial);
   await page.waitForFunction(({id,serial,n})=>app.engine.career.active?.id===id&&app.engine.player.serial>=serial+n&&!app.engine.player.current&&!app.engine.player.queue.length,{id:before.active,serial:before.serial,n:before.queue.length},{timeout:60000});
   console.log('PASS live timed triple preserved, real queued repetitions completed');
   // A deliberate different station is not blocked and ends this round.
   await tap(station);await tap('#trainingDrawer[open] [data-equipment=none]');
   await page.waitForFunction(id=>app.engine.targetMode==='none'&&app.engine.arena.mode==='none'&&!app.engine.career.active&&ends.some(x=>x.sessionId===id),before.active,{timeout:30000});
   const switched=await snap();assert.equal(switched.target,'none');assert.equal(switched.active,null);assert.equal(await page.evaluate(id=>ends.filter(x=>x.sessionId===id).length,before.active),1);
   await tap(timer);await page.waitForFunction(id=>app.engine.career.active?.mode==='none'&&app.engine.career.active.id!==id,before.active,{timeout:30000});
   console.log('PASS intentional station change finishes prior round once and new round starts');
  }
  await cdp.detach();assert.deepEqual(errors,[]);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});server.closeAllConnections?.();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
