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
 await store.withWrite(()=>store.create('Disposable fight cold bell QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try{
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[],attempts=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');localStorage.setItem('shadowbox-sound-muted','0');},{key:store.key,value:data.get(store.key)});
  // Only the bell recording and optional approved Fight speech are unavailable.
  // The actual app, cold fallback, event loop, match and picker are unchanged.
  await p.route(/\/assets\/audio\/(?:approved\/|ring-bell-v3\.wav)/,r=>{attempts.push(r.request().url());return r.fulfill({status:503,body:'recording unavailable'});});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await p.waitForFunction(version=>window.TrainingArena&&window.app?.engine?.renderer&&window.APP_VERSION?.number===version,version,{timeout:120000});
  await p.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};window.qaTouches=[];document.addEventListener('click',ev=>{const n=ev.target.closest('[data-entry=fight],[data-fight-preset]');if(n)qaTouches.push({name:n.dataset.entry||n.dataset.fightPreset,trusted:ev.isTrusted});},true);});
  const tap=async s=>{console.log('TAP',s);await p.locator(s).tap({timeout:120000});};
  await tap('.first-menu[open] [data-entry=fight]');
  await p.waitForFunction(()=>app.audio?.unlocked&&app.audio.ctx?.state==='running',null,{timeout:30000});
  await p.evaluate(()=>{
   const a=app.audio,e=app.engine,ctx=a.ctx,qa=window.qaCold={records:[],current:null};
   if(!(ctx instanceof AudioContext)||a.muted)throw Error('not real WebAudio');
   const sink=ctx.createGain();sink.gain.value=0;sink.connect(ctx.destination);
   qa.peak=()=>{const r=qa.records.at(-1),monitor=r.monitor,f=new Float32Array(monitor.fftSize);monitor.getFloatTimeDomainData(f);r.peak=Math.max(r.peak||0,...f.map(Math.abs));return r.peak;};
   const createGain=ctx.createGain.bind(ctx);
   ctx.createGain=()=>{const n=createGain(),connect=n.connect.bind(n);n.connect=(dest,...args)=>{if(qa.current&&dest===ctx.destination){connect(qa.current.monitor);qa.current.masters++;}return connect(dest,...args);};return n;};
   const createOscillator=ctx.createOscillator.bind(ctx);
   ctx.createOscillator=()=>{const n=createOscillator(),start=n.start.bind(n);n.start=(t,...args)=>{if(qa.current)qa.current.starts.push([t,n.frequency.value]);return start(t,...args);};return n;};
   const bell=a.bell.bind(a);
   a.bell=(kind,...args)=>{
    // Keep instrumentation attached to the original event row when the
    // production implementation resumes the very same one-off cue.
    if(args[0]===false){
      const row=qa.records.at(-1);qa.current=row;
      try{return bell(kind,...args);}finally{qa.current=null;row.voiceCount=a.fallbackVoices.size;}
    }
    qa.records.at(-1)?.monitor.disconnect();
    const monitor=ctx.createAnalyser();monitor.fftSize=1024;monitor.connect(sink);
    const row={kind,starts:[],masters:0,from:ctx.currentTime,monitor};
    qa.current=row;try{return bell(kind,...args);}finally{qa.current=null;row.cold=!a.samples.has('bell');row.voiceCount=a.fallbackVoices.size;qa.records.push(row);}
   };
   // Freeze only the wall clock immediately after the real mount. All
   // authored match transitions, event dispatch and audio stay production.
   const choose=trainingControls.chooseTarget;
   trainingControls.chooseTarget=function(mode){const result=choose.apply(this,arguments);if(mode==='fight'){e.isPlaying=false;e.speed=0;e.lastRenderStamp=null;}return result;};
  });
  await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
  await p.waitForFunction(()=>!document.querySelector('dialog.fight-dialog[open]')&&app.engine.arena?.fightView?.match&&app.audio.ctx?.state==='running',null,{timeout:240000});
  const receipt=await p.evaluate(()=>{const e=app.engine,v=e.arena.fightView,m=v.match;return {standalone:e.fightOptions.standaloneFight,story:!!v.storyFight,gym:!!v.gymFight,phase:m.phase,rounds:m.rounds,recordCount:qaCold.records.length,native:app.audio.ctx instanceof AudioContext,touches:qaTouches};});
  console.log('ACTUAL FIGHT ENTRY',JSON.stringify(receipt));
  assert.deepEqual(receipt,{standalone:true,story:false,gym:false,phase:'intro',rounds:2,recordCount:0,native:true,touches:[{name:'fight',trusted:true},{name:'six',trusted:true}]});
  for(const [kind,from,next,round] of [['start','intro','round',1],['end','round','rest',1],['start','rest','round',2],['final','round','scoring',2]]){
   // Context suspension is a real WebAudio interruption. No extra tap
   // occurs between that suspension and the actual match boundary below.
   await p.evaluate(async()=>{app.audio.stopGameplayVoices();await app.audio.ctx.suspend();});
   const trigger=await p.evaluate(({from,next,kind})=>{
    const e=app.engine,v=e.arena.fightView,m=v.match,a=app.audio;
    if(m.phase!==from||a.ctx.state!=='suspended'||!a.unlocked)throw Error('not actual interrupted phase '+m.phase+' '+a.ctx.state);
    const count=qaCold.records.length;
    if(from==='intro')m.advance(Math.max(.001,3.01-m.phaseTime));
    else if(from==='rest')m.advance(Math.max(.001,m.restSeconds-m.phaseTime+.01));
    else m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
    v.update(v.tick/60);
    if(m.phase!==next||qaCold.records.length!==count+1)throw Error('missing actual event '+m.phase+' / '+qaCold.records.length);
    const event=m.events.filter(ev=>ev.type==='bell'||ev.type==='final-bell').at(-1);
    return {phase:m.phase,round:m.round,event:event.type==='bell'?event.kind:event.type,immediate:qaCold.records.at(-1).starts.length};
   },{from,next,kind});
   assert.equal(trigger.phase,next);assert.equal(trigger.round,round);assert.equal(trigger.event,kind==='final'?'final-bell':kind);
   assert.equal(trigger.immediate,0,'resume must be asynchronous at actual boundary');
   await p.waitForFunction(()=>app.audio.ctx.state==='running',null,{timeout:4000});
   if(!baseline)await p.waitForFunction(()=>qaCold.records.at(-1).starts.length>0,null,{timeout:4000});
   await p.waitForTimeout(100);
   const row=await p.evaluate(()=>{const r=qaCold.records.at(-1);return {kind:r.kind,cold:r.cold,masters:r.masters,voiceCount:r.voiceCount,offsets:r.starts.map(x=>Math.round((x[0]-r.starts[0][0])*1000)),frequencies:r.starts.map(x=>x[1]),state:app.audio.ctx.state};});
   if(!baseline)await p.waitForFunction(()=>qaCold.peak()>.0005,null,{timeout:4000});
   const peak=await p.evaluate(()=>qaCold.peak());
   console.log('ACTUAL INTERRUPTED CUE',JSON.stringify({...trigger,...row,peak}));
   const n=baseline?0:kind==='start'?1:3;
   assert.equal(row.kind,kind);assert.equal(row.cold,true);assert.equal(row.state,'running');assert.equal(row.masters,n?1:0);assert.equal(row.voiceCount,n*5);
   assert.deepEqual(row.offsets,Array.from({length:n},(_,i)=>Array(5).fill(i*280)).flat());
   assert.deepEqual(row.frequencies,Array.from({length:n},()=>[540,797,1115,1507,2130]).flat());
   assert(baseline?peak===0:peak>.0005);
  }
  for(const mode of ['retire','mute','supersede']){
   await p.evaluate(async(mode)=>{
    const a=app.audio;a.stopGameplayVoices();await a.ctx.suspend();
    a.bell('end');
    if(mode==='retire')a.releaseSceneSamples();
    else if(mode==='mute'){a.setMuted(true);a.setMuted(false);}
    else a.bell('start');
   },mode);
   await p.waitForFunction(()=>app.audio.ctx.state==='running',null,{timeout:4000});
   if(!baseline&&mode==='supersede')await p.waitForFunction(()=>qaCold.records.at(-1).starts.length===5,null,{timeout:4000});
   await p.waitForTimeout(120);
   const r=await p.evaluate(mode=>{
    const last=qaCold.records.at(-1),previous=qaCold.records.at(-2);
    return {kind:last.kind,voices:last.starts.length,prior:mode==='supersede'?previous.starts.length:null};
   },mode);
   console.log('NATIVE CANCEL',mode,JSON.stringify(r));
   assert.equal(r.voices,!baseline&&mode==='supersede'?5:0);
   if(mode==='supersede')assert.equal(r.prior,0,'superseded round cue did not replay');
  }
  // The uninterrupted comparison still emits the existing single cue and
  // requests the actual unavailable recording in both revisions.
  await p.evaluate(()=>{app.audio.stopGameplayVoices();app.audio.bell('start');});
  await p.waitForFunction(()=>qaCold.peak()>.0005,null,{timeout:4000});
  const running=await p.evaluate(()=>({voices:qaCold.records.at(-1).starts.length,peak:qaCold.peak()}));
  assert.equal(running.voices,5);assert(running.peak>.0005);
  console.log('RUNNING CONTROL',JSON.stringify(running));
  assert(attempts.some(u=>u.includes('ring-bell-v3.wav')),'the real recording was requested and unavailable');
  assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED four one-off cues lost at actual resumed Fight boundaries':'PASS native interrupted Fight round cues recovered 1/3/1/3 with no stale mute/retirement/superseded cue');
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
