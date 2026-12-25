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
 await store.withWrite(()=>store.create('Disposable fight rematch audio QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try{
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');localStorage.setItem('shadowbox-sound-muted','0');},{key:store.key,value:data.get(store.key)});
  // Test the normal local recorded applause and bell. Other sample loads
  // are deliberately unavailable to isolate the exact real recordings.
  await p.route(/\/assets\/audio\/(?:approved\/|clap-[123]\.wav)/,route=>route.fulfill({status:503,body:'not available for this isolated audio path'}));
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await p.waitForFunction(version=>window.TrainingArena&&window.app?.engine?.renderer&&window.APP_VERSION?.number===version,version,{timeout:120000});
  await p.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};window.qaTouches=[];document.addEventListener('click',ev=>{const n=ev.target.closest('[data-entry=fight],[data-fight-preset],#fightResults .fight-result-actions button');if(n)qaTouches.push({name:n.dataset.entry||n.dataset.fightPreset||n.textContent,trusted:ev.isTrusted});},true);});
  const tap=async s=>{console.log('TAP',s);await p.locator(s).tap({timeout:120000});};
  await tap('.first-menu[open] [data-entry=fight]');
  await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
  await p.waitForFunction(()=>!document.querySelector('dialog.fight-dialog[open]')&&app.engine.arena?.fightView?.match&&app.audio?.unlocked&&app.audio.ctx?.state==='running',null,{timeout:240000});
  const prior=await p.evaluate(async()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match,a=app.audio;e.isPlaying=false;e.speed=0;e.lastRenderStamp=null;
   if(!e.fightOptions.standaloneFight||v.storyFight||v.gymFight||!(a.ctx instanceof AudioContext)||a.muted)throw Error('not actual standalone audio-unlocked bout');
   a.stopGameplayVoices();
   const decode=async filename=>a.ctx.decodeAudioData(await(await fetch('./assets/audio/'+filename+'.wav')).arrayBuffer());
   const applause=await decode('applause-room-v3'),bell=await decode('ring-bell-v3');
   for(const key of ['clap-1','clap-2','clap-3'])a.samples.delete(key);
   a.samples.set('applause',applause);a.samples.set('bell',bell);
   const qa=window.qaRematch={old:v,ctx:a.ctx,applause,bell,explicitStops:0,bells:0,playCalls:[]};
   const monitor=qa.ctx.createAnalyser();monitor.fftSize=1024;const sink=qa.ctx.createGain();sink.gain.value=0;monitor.connect(sink);sink.connect(qa.ctx.destination);
   qa.peak=()=>{const f=new Float32Array(monitor.fftSize);monitor.getFloatTimeDomainData(f);return Math.max(...f.map(Math.abs));};
   const play=a.playSample;a.playSample=function(name,...args){const gain=play.call(this,name,...args);if(gain){qa.playCalls.push(name);if(name==='bell'){qa.bells++;gain.connect(monitor);}}return gain;};
   // Reach the ordinary points result with the real match clocks. Leave the
   // real judge announcement due while New fight's async preparation is open.
   if(m.phase==='intro')m.advance(Math.max(.001,3.01-m.phaseTime));
   if(m.phase==='round')m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
   if(m.phase==='rest')m.advance(m.restSeconds+.01);
   if(m.phase==='round')m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
   if(m.phase!=='scoring'||m.result.stoppage!=='points'||m.round!==2)throw Error('unexpected actual result '+m.phase);
   v.eventCursor=m.eventId; // isolate this future announcement from all earlier bells
   fightUI.render(v);
   return {phase:m.phase,stoppage:m.result.stoppage,round:m.round,unlocked:a.unlocked,context:a.ctx.state,oldVoices:a.voices.size};
  });
  console.log('ACTUAL RESULT BEFORE REMATCH',JSON.stringify(prior));assert.deepEqual(prior,{phase:'scoring',stoppage:'points',round:2,unlocked:true,context:'running',oldVoices:0});
  const again=p.locator('#fightResults:not([hidden]) .fight-result-actions button').filter({hasText:'New fight'});await again.tap({timeout:30000});
  await p.waitForSelector('dialog.fight-dialog[open] [data-fight-preset=six]',{timeout:30000});
  await p.evaluate(()=>{
   const qa=qaRematch,a=app.audio,e=app.engine,v=qa.old,m=v.match,realChoose=trainingControls.chooseTarget,dialog=document.querySelector('dialog.fight-dialog[open]');
   // Control the exact old match clock at the async chooser's real successful
   // commit boundary. Both the actual announcement production/dispatch and
   // the complete arena replacement remain production code. Doing this in
   // the same JS task makes the old native source ownership measurable even
   // on a slow software-rendered host.
   trainingControls.chooseTarget=function(mode){
    if(mode==='fight'&&e.arena.fightView===v){
     m.advance(Math.max(.001,10.01-m.phaseTime));v.update(v.tick/60);
     qa.oldVoices=[...a.voices];
     qa.before={phase:m.phase,awarded:m.result.stoppage,announcements:m.events.filter(x=>x.type==='announcement').length,voices:qa.oldVoices.length,oldGain:!!a.crowdGain,oldPlayed:qa.playCalls.filter(x=>x==='applause').length};
     for(const source of qa.oldVoices){const stop=source.stop.bind(source);source.stop=(...args)=>{if(args.length===0)qa.explicitStops++;return stop(...args);};}
    }
    const result=realChoose.apply(this,arguments);
    // Retain full production mount but freeze the next intro's wall clock
    // before yielding; the fresh start bell is advanced through its real clock later.
    if(qa.before&&mode==='fight'){e.isPlaying=false;e.speed=0;e.lastRenderStamp=null;}
    return result;
   };
   const close=dialog.close.bind(dialog);
   dialog.close=(...args)=>{if(qa.before){const next=e.arena.fightView;qa.commit={newView:next!==v,newIntro:next.match.phase==='intro',newBellEvents:next.match.events.filter(x=>x.type==='bell').length,oldOwned:qa.oldVoices.filter(x=>a.voices.has(x)).length,explicitStops:qa.explicitStops,crowd:!!a.crowdGain,cache:a.samples.get('applause')===qa.applause,context:a.ctx===qa.ctx,unlocked:a.unlocked};}return close(...args);};
  });
  await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
  await p.waitForFunction(()=>qaRematch.commit&&app.engine.arena.fightView!==qaRematch.old&&!document.querySelector('dialog.fight-dialog[open]'),null,{timeout:180000});
  const receipt=await p.evaluate(()=>({before:qaRematch.before,commit:qaRematch.commit,touches:qaTouches}));
  console.log('ACTUAL REMATCH COMMIT',JSON.stringify(receipt));
  assert.deepEqual(receipt.before,{phase:'ceremony',awarded:'points',announcements:1,voices:1,oldGain:true,oldPlayed:1});
  assert.deepEqual(receipt.commit,{newView:true,newIntro:true,newBellEvents:0,oldOwned:baseline?1:0,explicitStops:baseline?0:1,crowd:baseline,cache:true,context:true,unlocked:true});
  assert.deepEqual(receipt.touches.map(x=>x.name),['fight','six','New fight','six']);assert(receipt.touches.every(x=>x.trusted));
  const fresh=await p.evaluate(()=>{
   const qa=qaRematch,e=app.engine,v=e.arena.fightView,m=v.match;e.isPlaying=false;e.speed=0;e.lastRenderStamp=null;
   if(m.phase!=='intro')throw Error('new intro advanced before controlled round');
   m.advance(Math.max(.001,3.01-m.phaseTime));v.update(v.tick/60);
   return {phase:m.phase,round:m.round,bellEvents:m.events.filter(x=>x.type==='bell'&&x.kind==='start').length,recordedBellPlays:qa.bells,stillNew:v!==qa.old,correctCache:app.audio.samples.get('bell')===qa.bell};
  });
  await p.waitForFunction(()=>(qaRematch.freshPeak=Math.max(qaRematch.freshPeak||0,qaRematch.peak()))>.0005,null,{timeout:3000});
  const peak=await p.evaluate(()=>qaRematch.freshPeak);
  console.log('FRESH ACTUAL ROUND AND BELL',JSON.stringify({...fresh,peak}));
  assert.deepEqual(fresh,{phase:'round',round:1,bellEvents:1,recordedBellPlays:1,stillNew:true,correctCache:true});
  assert(peak>.0005);assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED actual native old result sample still owns new intro':'PASS actual native rematch retires result audio at commit; new real round bell audible exactly once');
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
