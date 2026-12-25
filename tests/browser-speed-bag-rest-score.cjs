'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const player=store.create('Speed Recovery Boxer',false,'lion');store.select(player.id);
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
  const wait=(fn,a)=>page.waitForFunction(fn,a,{timeout:120000});

  await wait(v=>APP_VERSION.number===v&&window.TrainingArena&&window.app?.engine?.renderer,version);
  // Suppress only drawing/compiling, not the real authored speed frame,
  // native touch controls, contact solver, career state or storage.
  await page.evaluate(()=>{
   const e=app.engine; e.renderer.render=()=>{};e.renderer.compile=()=>{};e.framePace=()=>0;
   window.speedQA={rows:[],contactCount:0,activeStarts:0,restStarts:0,rest:false,touch:[],keys:[],manual:null};
   const source=e.career.onFrame;
   e.career.onFrame=function(f,dt){
    const a=this.active,before=a?.attempts,beforeHits=a?.hits;
    const r=source.apply(this,arguments);
    if(!(dt>0)||a?.mode!=='speed'||!f.speedDrill)return r;
    const q=speedQA,s=f.speedDrill,rest=!!f.frame?.rest;
    const delta=a.attempts-before,hitDelta=a.hits-beforeHits;
    if(e.player.enabled){if(e.player.current?.attack||delta||hitDelta)q.manual={id:e.player.current?.id??q.manual?.id,attempts:(q.manual?.attempts||0)+delta,hits:(q.manual?.hits||0)+hitDelta,contacts:(q.manual?.contacts||0)+f.contacts.length};return r;}
    q.contactCount+=f.contacts.length;
    if(!rest&&delta)q.activeStarts+=delta;
    if(rest&&!q.rest){q.restStarts++;q.rows.push({time:e.animTime,index:s.index,priorIndex:q.keys.at(-1),delta,hitDelta,contacts:f.contacts.length,attempts:a.attempts});}
    else if(rest&&delta)q.rows.push({time:e.animTime,index:s.index,interior:true,delta,hitDelta,contacts:f.contacts.length});
    if(!rest&&q.keys.at(-1)!==s.index)q.keys.push(s.index);
    q.rest=rest;
    if(q.restStarts>=2)e.framePace=()=>0;
    return r;
   };
   document.addEventListener('pointerdown',ev=>{
    const b=ev.target.closest?.('.gm-tool-timer,.gm-tool-auto,#fighterPad [data-pad=straight]');
    if(b)speedQA.touch.push({which:b.classList.contains('gm-tool-timer')?'timer':b.classList.contains('gm-tool-auto')?'auto':'stroke',trusted:ev.isTrusted,pointer:ev.pointerType});
   },true);
  });
  const tap=s=>page.locator(s).tap({timeout:120000}),drawer='#trainingDrawer[open]',home='.first-menu[open][data-menu-page=home]';
  const snap=()=>page.evaluate(()=>{const e=app.engine,a=e.career.active;return {id:a?.id||null,profile:ringfighterGame.store.current()?.id,wallet:ringfighterGame.store.wallet().coins,attempts:a?.attempts??null,hits:a?.hits??null,seconds:a?.seconds??null,control:a?.control,serial:e.player.serial,enabled:e.player.enabled,mode:e.arena.mode,playing:e.isPlaying,anim:e.animTime,qa:speedQA};});
  await tap(home+' [data-entry=train]');await page.locator(drawer).waitFor({timeout:120000});await tap(drawer+' [data-equipment=speed]');
  await wait(()=>app.engine.targetMode==='speed'&&app.engine.arena.mode==='speed'&&!document.querySelector('#trainingDrawer[open]'));
  // The default variable rhythm uses seed 1 when no practice seed was set.
  // Explicitly pin that existing authored seed for deterministic scheduling;
  // the real station, punches, collision and scores are not injected.
  await page.evaluate(()=>{const e=app.engine;if(e.animTime!==0)throw Error('station initial clock not frozen');if(e.practiceTiming!=='random')throw Error('fresh default must be variable rhythm');e.practiceSeed=1;});
  await tap('.gm-tool-timer');await wait(()=>app.engine.career.active?.mode==='speed'&&app.engine.player.enabled);
  const start=await snap();assert.equal(start.profile,player.id);assert.equal(start.attempts,0);assert.equal(start.hits,0);assert.equal(start.anim,0);
  await tap('.gm-tool-auto');await wait(()=>app.engine.career.active?.id&&app.engine.player.enabled===false&&app.engine.career.active.control==='coach');
  await page.evaluate(()=>{app.engine.framePace=()=>1/60;});
  await wait(()=>speedQA.restStarts>=2);
  const after=await snap();console.log('NATIVE REAL AUTO SPEED RECOVERY',JSON.stringify({start,after}));
  assert.equal(after.id,start.id);assert.equal(after.profile,start.profile);assert.equal(after.wallet,start.wallet);assert.equal(after.mode,'speed');assert.equal(after.enabled,false);assert.equal(after.control,'coach');assert.equal(after.qa.restStarts,2);assert.equal(after.qa.rows.length,2);
  assert.equal(after.qa.activeStarts,6);assert(after.qa.contactCount>=1,'the real speed bag must receive physical contact during active strokes');
  assert(after.qa.rows.every(x=>x.index!==x.priorIndex&&x.contacts===0&&x.hitDelta===0),'recovery rewinds projected index but has no physical strike');
  assert.equal(after.hits,after.qa.contactCount);
  assert(after.qa.touch.some(x=>x.which==='timer'&&x.trusted&&x.pointer==='touch'));assert(after.qa.touch.some(x=>x.which==='auto'&&x.trusted&&x.pointer==='touch'));
  if(baseline){assert(after.qa.rows.every(x=>x.delta===1));assert.equal(after.attempts,8);console.log('REPRODUCED two phantom timed speed-bag attempts during motionless Auto recovery');}
  else{assert(after.qa.rows.every(x=>x.delta===0));assert.equal(after.attempts,6);console.log('PASS only six real authored stroke starts are counted, recovery contributes zero attempts');}
  // The live round remains controllable. Native timer stops it, then a
  // fresh manual round begins without inheriting Auto recovery counts.
  await tap('.gm-tool-timer');await wait(()=>!app.engine.career.active);
  await tap('.gm-tool-timer');await wait(()=>app.engine.career.active?.mode==='speed'&&app.engine.player.enabled&&fighterPad.shown);
  const manualStart=await snap();assert.notEqual(manualStart.id,start.id);assert.equal(manualStart.attempts,0);assert.equal(manualStart.hits,0);assert.equal(manualStart.profile,player.id);
  await tap('#fighterPad [data-pad=straight]');
  await page.evaluate(()=>{app.engine.framePace=()=>1/60;});
  await wait(serial=>app.engine.player.serial===serial+1&&!app.engine.player.current&&!app.engine.player.queue.length,manualStart.serial);
  const manualAfter=await snap();console.log('NATIVE MANUAL SPEED STROKE',JSON.stringify(manualAfter));
  assert.equal(manualAfter.id,manualStart.id);assert.equal(manualAfter.attempts,1);assert.equal(manualAfter.qa.manual.attempts,1);
  assert.equal(manualAfter.hits,manualAfter.qa.manual.contacts);assert(manualAfter.qa.touch.some(x=>x.which==='stroke'&&x.trusted&&x.pointer==='touch'));
  assert.deepEqual(errors,[]);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});server.closeAllConnections?.();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
