'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline',scenario=process.argv[4]||'exercise';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const original=path.resolve(root,'.'+rel),filename=rel==='/training-controls.js'&&process.env.TRAIN_PATH?process.env.TRAIN_PATH:rel==='/ringside-layout.js'&&process.env.LAYOUT_PATH?process.env.LAYOUT_PATH:original;
  if(original!==root&&!original.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 assert(['exercise','reselect','return'].includes(scenario));
 await store.withWrite(()=>store.create('Disposable rope control QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try {
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:data.get(store.key)});
  const tap=async s=>{console.log('TAP',s);await p.locator(s).tap({timeout:120000});};
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:180000,polling:100});
  const station=async mode=>{
   if(!await p.locator('#trainingDrawer[open]').count())await tap('.gm-tool-station');
   await tap('#trainingDrawer[open] [data-equipment="'+mode+'"]');
   await wait(mode=>app.engine.targetMode===mode&&app.engine.arena?.mode===mode&&!document.querySelector('#trainingDrawer[open]'),mode);
  };
  const play=async()=>{if(!await p.evaluate(()=>app.engine.player.enabled))await tap('.gm-tool-auto');await wait(()=>app.engine.player.enabled);};
  const boostSelector='#manualControls [data-input-move="rope_boost"]';
  const shot=()=>p.evaluate(()=>{const e=app.engine,b=document.querySelector('#manualControls [data-input-move="rope_boost"]');return {time:e.animTime,mode:e.targetMode,exercise:e.arena.careerDrill?.exercise,stationId:e.arena.careerDrill?.sessionId,trick:e.ropeTrick?{...e.ropeTrick}:null,disabled:b?.disabled,visible:!!b?.offsetParent,enabled:e.player.enabled,status:document.getElementById('manualStatus').textContent};});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  console.log('NAVIGATED');await tap('.first-menu[open] [data-entry=train]');
  await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));console.log('ARENA READY');
  await station('rope');await play();
  await wait(()=>!!document.querySelector('#manualControls [data-input-move="rope_boost"]'));
  await p.evaluate(()=>{
   const e=app.engine;window.qaRenderer=e.renderer.render;e.renderer.render=()=>{};
   // Accelerated synchronous real rope station steps only, no synthetic
   // trick state, no bypass of its actual button and no fake score.
   for(let i=0;i<280&&e.animTime<12;i++){e.animTime+=.05;e.arena.update(e.animTime,e.technique,e.currentAnim);}
   manualControls.paint(true);
  });
  const idle=await shot();console.log('ACTUAL ROPE CLOCK',JSON.stringify(idle));assert(idle.time>=10&&idle.visible&&!idle.disabled&&idle.enabled);
  await tap(boostSelector);await wait(()=>app.engine.ropeTrick?.kind==='double'&&document.querySelector('#manualControls [data-input-move="rope_boost"]')?.disabled);
  const old=await shot();console.log('ACTUAL OLD BOOST',JSON.stringify(old));assert(old.trick.start>=10&&old.disabled);
  let newExercise=old.exercise;
  if(scenario==='exercise'){
   newExercise=old.exercise==='right_leg'?'left_leg':'right_leg';
   await tap('.gm-tool-station');
   // Real browser select operation; standard Playwright selection sends
   // the control's native input/change sequence. No direct onclick invocation.
   await p.locator('#trainingDrawer[open] #ropeExercise').selectOption(newExercise);
   await wait(ex=>app.engine.arena.careerDrill?.exercise===ex&&!document.querySelector('#trainingDrawer[open]'),newExercise);
  }else if(scenario==='reselect'){await station('rope');}
  else{await station('heavy');await station('rope');await play();}
  await wait(()=>app.engine.player.enabled&&!!document.querySelector('#manualControls [data-input-move="rope_boost"]'));
  await p.waitForTimeout(160);
  const current=await shot();console.log('REAL NEW ROPE DRILL',JSON.stringify(current));
  assert.equal(current.mode,'rope');assert.equal(current.exercise,newExercise);assert.notEqual(current.stationId,old.stationId);assert(current.time<3&&current.visible&&current.enabled);
  if(baseline){assert.equal(current.trick.start,old.trick.start);assert(current.disabled);console.log('REPRODUCED old boost timestamp disables control in new drill');}
  else{
   assert.equal(current.trick,null);assert.equal(current.disabled,false);
   await tap(boostSelector);await wait(()=>app.engine.ropeTrick?.kind==='double'&&document.querySelector('#manualControls [data-input-move="rope_boost"]')?.disabled);const next=await shot();console.log('ACTUAL FRESH BOOST',JSON.stringify(next));assert(next.trick&&next.trick.start<4&&next.disabled);
   console.log('PASS new clock/drill accepts fresh deliberate boost immediately, explicit Play retained');
  }
  assert.deepEqual(errors,[]);
  if(process.env.SCREENSHOT){await p.evaluate(()=>{app.engine.renderer.render=qaRenderer;app.engine.lastRenderStamp=null;});await p.screenshot({path:process.env.SCREENSHOT});}
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
