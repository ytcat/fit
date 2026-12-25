'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require(process.env.GOTR_PLAYWRIGHT||'playwright');
const dir=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(dir,f));
const index=read('index.html').toString(),engine=index.slice(index.indexOf('    class AudioEngine'),index.indexOf('    /* MASTER APPLICATION CONTROLLER'));
const scripts=['approved-fight-audio.js','fight-ui.js'];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try {
 const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  p.setDefaultTimeout(6500);
 const base='http://127.0.0.1:9771/',requested=[],faults=[];let failed=true;
 p.on('pageerror',e=>{faults.push(e.message);console.error(e)});
 await p.route(base+'**',async r=>{
  const f=new URL(r.request().url()).pathname.slice(1);
  if(!f)return r.fulfill({contentType:'text/html; charset=utf-8',body:`<meta charset=utf-8><div id=stageContainer></div><footer></footer><button id=tap>Unlock</button><script>${engine}
   const audio=new AudioEngine();window.app={lang:'ru',engine:{},audio};window.played=[];window.bells=[];
   audio.playSample=k=>{played.push(k);return true;};audio.bell=k=>bells.push(k);
   tap.onclick=()=>audio.init(true);
   </script>`+scripts.map(f=>'<script defer src="/'+f+'"></script>').join('')});
  if(scripts.includes(f))return r.fulfill({contentType:'text/javascript',body:read(f)});
  if(f.startsWith('assets/audio/approved/')){
   requested.push(f);
   if(f.includes('-ru-')&&failed)return r.fulfill({status:503});
   return r.fulfill({contentType:f.endsWith('opus')?'audio/ogg':'audio/mp4',body:read(f)});
  }
  if(f.endsWith('.wav')){requested.push(f);return r.fulfill({status:503});}
  return r.fulfill({status:404});
 });
 await p.goto(base);await p.waitForFunction(()=>!!app.engine.onFightEvent);
 await p.evaluate(()=>window.dispatchEvent(new Event('online')));
 assert.equal(requested.filter(f=>f.endsWith('.wav')).length,11);
 assert.equal(requested.filter(f=>f.includes('/approved/')).length,0,'no context or approved boot requests');
 await p.locator('#tap').tap();
 await p.evaluate(async()=>{window.original=app.audio.ctx;await ApprovedFightAudio.preload(app.audio);window.en=app.audio.samples.get('approved:referee-fight-en');window.crowd=app.audio.samples.get('approved:fang-victory-crowd');});
 assert.ok(await p.evaluate(()=>en instanceof AudioBuffer&&crowd instanceof AudioBuffer&&!app.audio.samples.has('approved:referee-fight-he')));
 await p.evaluate(()=>app.engine.onFightEvent({type:'bell',kind:'start'}));
 assert.deepEqual(await p.evaluate(()=>({bells,played})),{bells:['start'],played:[]});
 const before=requested.length;failed=false;
 await p.evaluate(()=>{app.audio.muted=true;window.dispatchEvent(new Event('online'));});
 assert.equal(requested.length,before,'muted reconnect initiates no fetch');
 await p.evaluate(()=>{app.audio.muted=false;window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('online'));});
 await p.waitForFunction(()=>app.audio.samples.has('approved:referee-fight-ru'));
 assert.deepEqual(requested.slice(before),['assets/audio/approved/referee-fight-ru-v2.opus']);
 assert.ok(await p.evaluate(()=>original===app.audio.ctx&&en===app.audio.samples.get('approved:referee-fight-en')&&crowd===app.audio.samples.get('approved:fang-victory-crowd')));
 assert.deepEqual(await p.evaluate(()=>({bells,played})),{bells:['start'],played:[]},'nothing replayed on network restore');
 await p.evaluate(()=>{app.engine.onFightEvent({type:'bell',kind:'start'});app.engine.onFightEvent({type:'final-bell'});});
 assert.deepEqual(await p.evaluate(()=>({bells,played})),{bells:['start','start','final'],played:['approved:referee-fight-ru']});
 // Hebrew has no voice on purpose: the bell alone, nothing in its place
 await p.evaluate(()=>{app.lang='he';app.engine.onFightEvent({type:'bell',kind:'start'});});
 assert.deepEqual(await p.evaluate(()=>({bells,played})),{bells:['start','start','final','start'],played:['approved:referee-fight-ru']});
 assert.deepEqual(faults,[]);
 console.log('PASS app-side real AudioContext with mocked network, 11 existing boot WAVs / zero approved boot loads, only missing RU retry, real Opus decode, next-round-only cue, unchanged bell');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
