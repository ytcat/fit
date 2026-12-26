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
  const original=path.resolve(root,'.'+rel),filename=original;
  if(original!==root&&!original.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable QTE travel QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try{
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:data.get(store.key)});
  const tap=async s=>{console.log('TAP',s);await p.locator(s).tap({timeout:120000});};
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:180000,polling:100});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  await tap('.first-menu[open] [data-entry=fight]');
  await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
  await wait(()=>!document.querySelector('dialog.fight-dialog[open]')&&app.engine.arena?.fightView?.match&&fighterPad.shown);
  await p.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;
   if(!v.fastLab||!m.standaloneFinishers||m.playerActor!=='lion'||!fighterPad.shown)throw Error('not actual standalone manual bout');
   e.speed=0;e.renderer.render=()=>{};m.decide=()=>{};while(m.phase==='intro')m.advance(.05);
   m.roundTime=0;for(const actor of ['lion','rabbit']){const f=m.fighters[actor];f.action=null;f.pendingDown=false;f.dazedUntil=0;f.stun=0;}
   m.fighters.rabbit.condition=15;v.cancelScreenWalk();v.controlTravel=null;v.travelLast=m.time;v.ringTravel();
   const positions=v.controlTravel.positions;positions.lion.set(0,0,-.875);positions.rabbit.set(0,0,.875);v.controlTravel.trail=positions.rabbit.clone().sub(positions.lion).normalize().multiplyScalar(1.75);
   v.controlTravel.steps={};const start=positions.lion.clone();window.qaTouch=[];
   for(const type of ['pointerdown','pointerup'])document.addEventListener(type,ev=>{const n=ev.target.closest('.fp-finisher,.fp-dpad,#fighterPad [data-pad]');if(n)qaTouch.push({type,trusted:ev.isTrusted,pointerType:ev.pointerType,control:n.classList.contains('fp-finisher')?'finisher':n.dataset.pad||'dpad'});},true);
   window.qaMove=(n=0)=>{for(let i=0;i<n;i++){m.advance(1/60);v.ringTravel();}fighterPad.paint(true);return {delta:v.controlTravel.positions.lion.distanceTo(start),pending:v.screenStep||0,held:v.screenWalk||0,challenge:!!m.finisherChallenge?.standalone,phase:m.phase,result:m.result,clock:m.time,round:m.round,same:e.arena.fightView===v,feedback:m.finisherChallengeFeedback?.status||null,touches:[...qaTouch]};};
   fighterPad.paint(true);
  });
  await tap('.fp-finisher:not([hidden])');
  const entered=await p.evaluate(()=>qaMove());console.log('QTE ENTERED',entered);
  assert.equal(entered.challenge,true);assert.equal(entered.phase,'round');assert.equal(entered.same,true);
  await tap('.fp-dpad [data-dir=right]');
  let frozen=await p.evaluate(()=>qaMove(12));console.log('RELEASED TAP DURING FREEZE',frozen);
  assert.equal(frozen.challenge,true);assert.ok(frozen.delta<1e-7);assert.equal(frozen.held,0);assert.equal(frozen.pending,baseline?1:0);
  assert.ok(frozen.touches.some(x=>x.control==='dpad'&&x.type==='pointerdown'&&x.trusted&&x.pointerType==='touch'));
  assert.ok(frozen.touches.some(x=>x.control==='dpad'&&x.type==='pointerup'&&x.trusted&&x.pointerType==='touch'));
  // Wrong actual QTE button returns to ordinary play, not a scripted KO.
  await tap('#fighterPad [data-pad=hook]');
  const cancelled=await p.evaluate(()=>qaMove());console.log('WRONG QTE',cancelled);assert.equal(cancelled.challenge,false);assert.equal(cancelled.feedback,'wrong');
  const after=await p.evaluate(()=>qaMove(30));console.log('AFTER CANCEL',after);
  assert.equal(after.phase,'round');assert.equal(after.result,null);assert.equal(after.round,entered.round);assert.equal(after.same,true);
  assert.ok(baseline?after.delta>.20:after.delta<1e-7,'released tap must not start a new step after the QTE');
  if(!baseline){await tap('.fp-dpad [data-dir=right]');const fresh=await p.evaluate(()=>qaMove(30));console.log('FRESH TAP',fresh);assert.ok(fresh.delta>.20);}
  assert.equal(errors.length,0,errors.join('; '));console.log(baseline?'REPRODUCED native QTE delayed one-shot travel':'PASS native Super Punch challenge keeps released directional taps from becoming delayed movement');
 }finally{if(b)await b.close();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});

