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

  const before=await p.evaluate(()=>{
   const e=app.engine;
   window.qaEntry={oldOptions:e.fightOptions,oldMode:e.targetMode,failed:0,disposed:0,ready:0,attempts:0,oldState:localStorage.getItem(ringfighterGame.store.key),profile:ringfighterGame.store.current().id};
   const original=TrainingArena.prototype.setTarget;
   TrainingArena.prototype.setTarget=function(mode){
    if(mode!=='fight')return original.call(this,mode);
    qaEntry.attempts++;
    if(qaEntry.attempts===1){
     // The original real mount constructs its actual view and owned ring, then
     // a late target failure occurs before chooseTarget can finish entry.
     const result=original.call(this,mode),v=this.fightView;
     qaEntry.failed++;qaEntry.ready=e.trainingBoxerReady;
     qaEntry.firstView=v;qaEntry.ring=v.ring;
     const dispose=v.dispose;
     v.dispose=function(...args){qaEntry.disposed++;return dispose.apply(this,args);};
     throw Error('controlled late ring mount failure');
    }
    return original.call(this,mode);
   };
   return {mode:e.targetMode,activity:ringfighterGame.activity,view:!!e.arena?.fightView,story:!!AdventureOldTown.run};
  });
  console.log('COLD HOME STATE',JSON.stringify(before));
  assert.equal(before.activity,false);assert.equal(before.view,false);assert.equal(before.story,false);
  const chooser=p.locator('dialog.fight-dialog[open]'),preset=()=>chooser.locator('[data-fight-preset=six]');
  await p.locator('.first-menu[open] [data-entry=fight]').tap({timeout:120000});
  await preset().tap({timeout:120000});
  await p.waitForFunction(()=>qaEntry.failed===1,null,{timeout:180000});
  const failed=await p.evaluate(()=>{
   const e=app.engine,d=document.querySelector('dialog.fight-dialog[open]');
   return {ready:qaEntry.ready,attempts:qaEntry.attempts,disposed:qaEntry.disposed,ringDetached:!qaEntry.ring.parent,view:!!e.arena.fightView,mode:e.targetMode,optionsSame:e.fightOptions===qaEntry.oldOptions,preparing:d.dataset.fightPreparing||null,disabled:[...d.querySelectorAll('[data-fight-preset]')].map(b=>b.disabled),notice:[...d.querySelectorAll('.fight-note')].at(-1).textContent,profile:ringfighterGame.store.current().id===qaEntry.profile};
  });
  console.log('LATE RING MOUNT FAILURE',JSON.stringify(failed));
  assert.equal(failed.ready,true);assert.equal(failed.attempts,1);assert.equal(failed.profile,true);
  if(baseline){
   assert.equal(failed.view,true);assert.equal(failed.mode,'fight');assert.equal(failed.optionsSame,false);assert.equal(failed.preparing,'true');assert.deepEqual(failed.disabled,[true,true,true]);assert.equal(failed.disposed,0);
   await chooser.getByRole('button',{name:'Close',exact:true}).tap({timeout:30000});await p.waitForTimeout(500);
   assert.equal(await p.locator('.first-menu[open][data-menu-page=home]').count(),0);
   assert(errors.some(e=>e.includes('controlled late ring mount failure')));
   console.log('REPRODUCED actual uncommitted fight runs under stuck chooser; close no longer returns Home');
  }else{
   assert.equal(failed.view,false);assert.equal(failed.mode,before.mode);assert.equal(failed.optionsSame,true);assert.equal(failed.preparing,null);assert.deepEqual(failed.disabled,[false,false,false]);
   assert.equal(failed.disposed,1);assert.equal(failed.ringDetached,true);assert.match(failed.notice,/Choose a bout to retry/);
   // Verify failure really is cancellable: native Close restores the same Home.
   await chooser.getByRole('button',{name:'Close',exact:true}).tap({timeout:30000});
   await p.waitForSelector('.first-menu[open][data-menu-page=home]',{timeout:30000});
   await p.locator('.first-menu[open] [data-entry=fight]').tap({timeout:120000});
   await chooser.locator('[data-fight-preset=standalone90]').tap({timeout:120000});
   await p.waitForFunction(()=>app.engine.arena?.fightView?.match&&!document.querySelector('dialog.fight-dialog[open]'),null,{timeout:180000});
   const recovered=await p.evaluate(()=>{
    const e=app.engine,v=e.arena.fightView;
    return {different:v!==qaEntry.firstView,attempts:qaEntry.attempts,disposed:qaEntry.disposed,rounds:v.match.rounds,seconds:v.match.roundSeconds,mode:e.targetMode,profile:ringfighterGame.store.current().id===qaEntry.profile};
   });
   console.log('RECOVERED LIVE FIGHT',JSON.stringify(recovered));
   assert.deepEqual(recovered,{different:true,attempts:2,disposed:1,rounds:3,seconds:30,mode:'fight',profile:true});assert.deepEqual(errors,[]);
   console.log('PASS late ring failure restores Home, retires uncommitted resources, and native retry starts a fresh real bout');
  }
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
