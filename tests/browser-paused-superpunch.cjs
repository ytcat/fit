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
  const original=path.resolve(root,'.'+rel),filename=rel==='/fighter-pad.js'&&process.env.PAD_PATH?process.env.PAD_PATH:original;
  if(original!==root&&!original.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable paused finisher QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try {
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:data.get(store.key)});
  const tap=async s=>{console.log('TAP',s);await p.locator(s).tap({timeout:120000});};
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:180000,polling:100});
  const pause=async()=>{await p.evaluate(()=>{document.activeElement?.blur();document.body.focus?.();});await p.keyboard.press('Space');await wait(()=>!app.engine.isPlaying);};
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  console.log('NAVIGATED');await tap('.first-menu[open] [data-entry=fight]');
  await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
  await wait(()=>!document.querySelector('dialog.fight-dialog[open]')&&app.engine.arena?.fightView?.match);
  console.log('REAL FIGHT LOADED');
  await p.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;
   while(m.phase==='intro')m.advance(.05);
   window.qaView=v;window.qaRenderer=e.renderer.render;e.renderer.render=()=>{};m.decide=()=>{};
   // Explicit controlled legal health fixture only; model owns actual combo challenge.
   m.fighters.rabbit.condition=100;fighterPad.paint(true);
   window.qaTouch=[];for(const type of ['pointerdown','click'])document.addEventListener(type,ev=>qaTouch.push({type,trusted:ev.isTrusted,finisher:!!ev.target.closest('.fp-finisher'),jab:!!ev.target.closest('#fighterPad [data-pad=jab]'),tag:ev.target.tagName,cls:ev.target.className?.baseVal??ev.target.className}),true);
  });
  const snapshot=()=>p.evaluate(()=>{const e=app.engine,m=e.arena.fightView.match;return {playing:e.isPlaying,challenge:m.finisherChallenge?{index:m.finisherChallenge.index,sequence:[...m.finisherChallenge.sequence]}:null,queue:m.playerQueue.length,health:m.fighters.rabbit.condition,ownHealth:m.fighters.lion.condition,events:m.events.filter(x=>x.type==='finisher-challenge').length,finisherState:m.finisherState('lion').status,buttonHidden:fighterPad.finisherButton.hidden,same:e.arena.fightView===qaView,touch:qaTouch.slice(-4)};});
  const center=sel=>p.evaluate(s=>{const b=document.querySelector(s),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,hit:!!document.elementFromPoint(x,y)?.closest(s),enabled:!b.disabled&&!b.hidden};},sel);
  await wait(()=>app.engine.arena.fightView.match.phase==='round'&&fighterPad.shown);
  const healthy=await snapshot();console.log('CONTROLLED 100 HP',JSON.stringify(healthy));
  assert.equal(healthy.finisherState,'none');assert(healthy.buttonHidden);assert.equal(healthy.challenge,null);
  // Positive existing pause behavior with ordinary real Jab button.
  await pause();
  const jab=await center('#fighterPad [data-pad="jab"]');assert(jab.hit&&jab.enabled);
  await p.touchscreen.tap(jab.x,jab.y);
  const ordinary=await snapshot();console.log('HEALTHY ORDINARY FIRST TAP',JSON.stringify(ordinary));
  assert(ordinary.playing&&ordinary.same);assert.equal(ordinary.queue,0);assert.equal(ordinary.challenge,null);assert.equal(ordinary.health,100);assert(ordinary.touch.some(x=>x.type==='pointerdown'&&x.trusted&&x.jab));
  await p.evaluate(()=>{const m=app.engine.arena.fightView.match;m.fighters.rabbit.condition=20;fighterPad.paint(true);});
  await wait(()=>app.engine.arena.fightView.match.finisherState('lion').status==='ready'&&!fighterPad.finisherButton.hidden);
  await pause();
  const paused=await snapshot(),target=await center('#fighterPad .fp-finisher');console.log('READY PAUSED HIT TEST',JSON.stringify({paused,target}));
  assert(!paused.playing);assert.equal(paused.health,20);assert.equal(paused.finisherState,'ready');assert.equal(paused.challenge,null);assert(target.hit&&target.enabled);
  await p.touchscreen.tap(target.x,target.y);
  const first=await snapshot();console.log('TRUSTED FIRST PAUSED SUPER PUNCH TOUCH',JSON.stringify(first));assert(first.same);assert.equal(first.playing,!baseline);assert.equal(first.challenge,null);assert.equal(first.events,0);assert.equal(first.queue,0);assert.equal(first.health,20);assert.equal(first.ownHealth,paused.ownHealth);assert(first.touch.some(x=>x.type==='pointerdown'&&x.trusted&&x.finisher));
  const target2=await center('#fighterPad .fp-finisher');assert(target2.hit&&target2.enabled);
  await p.touchscreen.tap(target2.x,target2.y);
  const second=await snapshot();console.log('TRUSTED SECOND SUPER PUNCH TOUCH',JSON.stringify(second));assert(second.same);assert.equal(second.health,20);assert.equal(second.ownHealth,paused.ownHealth);
  if(baseline){assert.equal(second.playing,false);assert.equal(second.challenge,null);assert.equal(second.events,0);console.log('REPRODUCED direct Super Punch button ignores paused bout');}
  else{assert(second.playing);assert.deepEqual(second.challenge,{index:0,sequence:['jab','cross','cross','uppercut']});assert.equal(second.events,1);assert.equal(second.queue,0);console.log('PASS direct Super Punch first touch resumes only, second starts existing real combo');}
  assert.deepEqual(errors,[]);
  if(process.env.SCREENSHOT){await p.evaluate(()=>{app.engine.renderer.render=qaRenderer;app.engine.lastRenderStamp=null;});await p.screenshot({path:process.env.SCREENSHOT});}
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});

