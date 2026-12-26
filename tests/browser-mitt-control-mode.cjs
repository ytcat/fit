'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const player=store.create('Mitt Control Boxer',false,'lion');store.select(player.id);
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();if(rel==='/career-drills.js'&&process.env.GOTR_MITT_MODE_OVERRIDE)return res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(fs.readFileSync(process.env.GOTR_MITT_MODE_OVERRIDE));const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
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
  await wait(v=>APP_VERSION.number===v&&window.CareerDrill&&window.app?.engine?.renderer,version);
  // Disable software WebGL draw/compile and use one 60 Hz display-time
  // increment per real animation callback. This removes hosted CPU/RAF jitter
  // while preserving the game's actual fixed-step geometry, input, hit-stop,
  // event dispatch and career counting.
  await page.evaluate(()=>{
   const e=app.engine,d=CareerDrill.prototype; e.renderer.render=()=>{};e.renderer.compile=()=>{};e.framePace=()=>1/60;
   window.qaM={auto:[],manual:[],geometry:[],touch:[],owner:null};
   const contact=d.contactWithMitt,update=d.updatePads;
   d.contactWithMitt=function(...args){
    const r=contact.apply(this,args),p=this.engine.player;
    if(r&&p.enabled&&p.current?.attack)qaM.geometry.push({id:p.current.id,move:p.current.move,speed:this.padClosingSpeed});
    return r;
   };
   d.updatePads=function(t,time,frame){
    const r=update.call(this,t,time,frame),p=this.engine.player;
    for(const hit of frame.contacts)(p.enabled?qaM.manual:qaM.auto).push({id:hit.actionId,move:hit.move,serial:p.current?.id||null,time:hit.time,speed:hit.closingSpeed});
    return r;
   };
   document.addEventListener('pointerdown',ev=>{const b=ev.target.closest?.('#fighterPad [data-pad=jab]');if(b)qaM.touch.push({trusted:ev.isTrusted,kind:ev.pointerType});},true);
  });
  const tap=s=>page.locator(s).tap({timeout:120000}),drawer='#trainingDrawer[open]',home='.first-menu[open][data-menu-page=home]';
  const snap=()=>page.evaluate(()=>{const e=app.engine,a=e.career.active,p=e.player,d=e.arena.careerDrill;return {active:a?.id||null,profile:ringfighterGame.store.current()?.id,wallet:ringfighterGame.store.wallet().coins,attempts:a?.attempts??null,hits:a?.hits??null,serial:p.serial,enabled:p.enabled,current:p.current?.id||null,mode:e.arena.mode,station:d.sessionId,playing:e.isPlaying,auto:qaM.auto,manual:qaM.manual,geometry:qaM.geometry,touch:qaM.touch,seen:[...d.seen]};});
  await tap(home+' [data-entry=train]');await page.locator(drawer).waitFor({timeout:120000});await tap(drawer+' [data-equipment=pads]');
  await wait(()=>app.engine.targetMode==='pads'&&app.engine.arena.mode==='pads'&&!document.querySelector('#trainingDrawer[open]'));
  if(await page.evaluate(()=>app.engine.player.enabled))await tap('.gm-tool-auto');
  await wait(()=>!app.engine.player.enabled);
  if(!await page.evaluate(()=>app.engine.isPlaying))await tap('#playBtn');
  await wait(()=>qaM.auto.some(h=>h.move==='cross'&&h.id.endsWith(':1')));
  // Finish the Auto cross in the guard phase used by the deterministic
  // source A/B, then hold the display clock (not the mitt or input code)
  // until the real timer and jab touches have been delivered.
  await wait(()=>{const e=app.engine,d=e.arena.careerDrill;if(e.animTime-d.start<2.15)return false;e.framePace=()=>0;return true;});
  const auto=await snap();console.log('REAL AUTO MITT REPETITIONS',JSON.stringify(auto));
  assert.equal(auto.serial,0);assert.equal(auto.profile,player.id);assert.equal(auto.active,null);
  // Beat 1 is the causal collision with the first manual serial. Beat 0's
  // jab can genuinely miss (observed on released baseline); it is not a
  // prerequisite for this reproduction. Require both consumed beat-1 keys.
  assert(auto.auto.some(h=>h.move==='cross'&&h.id.endsWith(':1')&&h.speed>.12));
  assert(auto.seen.includes(baseline?'swing1':'swing:auto:1'));
  assert(auto.seen.includes(baseline?'hit1':'hit:auto:1'));
  // The actual timed-session button takes Auto to Play without rebuilding
  // mitts. This is the player-facing route, not direct controller injection.
  await tap('.gm-tool-timer');
  await wait(()=>app.engine.career.active?.mode==='pads'&&app.engine.player.enabled&&fighterPad.shown);
  const start=await snap();assert(start.active);assert.equal(start.serial,0);assert.equal(start.station,auto.station);assert.equal(start.attempts,0);assert.equal(start.hits,0);
  await tap('#fighterPad [data-pad=jab]');
  await page.evaluate(()=>{app.engine.framePace=()=>1/60;});
  await wait(()=>app.engine.player.serial===1&&app.engine.player.current===null&&!app.engine.player.queue.length);
  const after=await snap();console.log('REAL MANUAL MITT JAB',JSON.stringify({start,after}));
  assert.equal(after.active,start.active);assert.equal(after.profile,player.id);assert.equal(after.wallet,start.wallet);assert.equal(after.station,auto.station);assert(after.touch.some(t=>t.trusted&&t.kind==='touch'));
  assert(after.geometry.some(h=>h.id===1&&h.move==='jab'&&h.speed>.12),'real incoming geometry must have crossed the mitt');
  if(baseline){assert.equal(after.attempts,0);assert.equal(after.hits,0);assert.equal(after.manual.length,0);console.log('REPRODUCED physical incoming manual mitt jab receives no scored contact or attempt after Auto used beat 1');}
  else{
   assert.equal(after.attempts,1);assert.equal(after.hits,1);assert.equal(after.manual.length,1);assert.equal(after.manual[0].move,'jab');assert.notEqual(after.manual[0].id,auto.auto.find(h=>h.move==='cross'&&h.id.endsWith(':1')).id);
   console.log('PASS same timed mitt round credits actual native manual jab once');
  }
  // Confirm no duplicated score after the completed punch rests in guard.
  await page.waitForTimeout(150);
  const idle=await snap();assert.equal(idle.attempts,after.attempts);assert.equal(idle.hits,after.hits);
  assert.deepEqual(errors,[]);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});server.closeAllConnections?.();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
