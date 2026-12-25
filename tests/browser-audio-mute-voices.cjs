'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv.includes('--baseline'),assets=path.resolve(process.env.GOTR_AUDIO_ASSET_ROOT||root);
const src=fs.readFileSync(path.join(root,'index.html'),'utf8');
const engine=src.slice(src.indexOf('    class AudioEngine'),src.indexOf('    /* MASTER APPLICATION CONTROLLER'));
assert(engine.includes('class AudioEngine')&&engine.includes('playSample'));
const server=http.createServer((req,res)=>{
 if(req.url==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><meta name=viewport content="width=device-width"><button id="bell">Bell</button><button id="sound">Sound</button><button id="sample">Sample</button><script src="/audio.js"></script>');
 if(req.url==='/audio.js')return res.writeHead(200,{'Content-Type':'application/javascript'}).end(engine+`
window.a=new AudioEngine();window.probe={trusted:[],monitor:null};
const nativeConnect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(dest,...args){
 const monitor=window.probe.monitor;
 if(monitor&&dest===this.context.destination&&this!==monitor&&this!==window.probe.monitorSink)nativeConnect.call(this,monitor);
 return nativeConnect.call(this,dest,...args);
};
document.querySelector('#bell').onclick=e=>{
 probe.trusted.push(e.isTrusted);a.init(true);
 if(!probe.monitor){probe.monitor=a.ctx.createAnalyser();probe.monitor.fftSize=2048;probe.monitorSink=a.ctx.createGain();probe.monitorSink.gain.value=0;nativeConnect.call(probe.monitor,probe.monitorSink);nativeConnect.call(probe.monitorSink,a.ctx.destination);}
 a.bell();
};
document.querySelector('#sound').onclick=e=>{
 probe.trusted.push(e.isTrusted);a.setMuted(!a.muted);
 if(a.output)a.output.gain.setTargetAtTime(a.muted?0:.82,a.ctx.currentTime,.01);
 if(a.muted&&a.crowdGain)a.crowdGain.gain.setTargetAtTime(0,a.ctx.currentTime,.01);
 if(!a.muted)a.init(true);
};
document.querySelector('#sample').onclick=e=>{probe.trusted.push(e.isTrusted);a.bell('end');};
window.peak=()=>{const data=new Float32Array(probe.monitor.fftSize);probe.monitor.getFloatTimeDomainData(data);return Math.max(...data.map(Math.abs));};
`);
 // Cold/offline request is deliberately unavailable, then a test action decodes the actual game's own bell sample.
 if(req.url==='/real-bell.wav'){res.writeHead(200,{'Content-Type':'audio/wav'});return fs.createReadStream(path.join(assets,'assets/audio/ring-bell-v3.wav')).pipe(res);}
 res.writeHead(404).end();
});
(async()=>{
 await new Promise((r,j)=>server.listen(0,'127.0.0.1',r).once('error',j));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  const tap=s=>page.locator(s).tap();
  const pause=ms=>page.waitForTimeout(ms);
  const snap=()=>page.evaluate(()=>({peak:peak(),muted:a.muted,stored:localStorage.getItem('shadowbox-sound-muted'),fallback:a.fallbackVoices.size,voices:a.voices.size,ctx:a.ctx.state}));
  await tap('#bell');
  await page.waitForFunction(()=>a.ctx.state==='running'&&peak()>.005,{},{timeout:10000});
  await pause(150);const ringing=await snap();assert(ringing.fallback>0&&ringing.peak>.005);console.log('COLD_RINGING',JSON.stringify(ringing));
  await tap('#sound');await pause(160);const muted=await snap();console.log('COLD_MUTED',JSON.stringify(muted));assert(muted.muted&&muted.stored==='1');
  if(baseline){assert(muted.peak>.002&&muted.fallback>0,'Expected active cold fallback to leak through mute on exact old source');}
  else{assert(muted.peak<.0001&&muted.fallback===0&&muted.voices===0,'Mute must silence direct fallback and retire voices');}
  await tap('#sound');await pause(240);const resumed=await snap();console.log('COLD_UNMUTED',JSON.stringify(resumed));
  if(!baseline)assert(resumed.peak<.0001,'Unmute must not revive the stopped bell');
  await pause(2500);
  await page.evaluate(async()=>{const b=await a.ctx.decodeAudioData(await (await fetch('/real-bell.wav')).arrayBuffer());a.samples.set('bell',b);probe.sample=b;probe.ctx=a.ctx;});
  await tap('#sample');await pause(100);const queued=await snap();console.log('SAMPLE_QUEUED',JSON.stringify(queued));assert(queued.voices===3&&queued.peak>.0001);
  await tap('#sound');await pause(60);const sampleMuted=await snap();console.log('SAMPLE_MUTED',JSON.stringify(sampleMuted));assert(sampleMuted.muted&&sampleMuted.stored==='1');
  if(!baseline)assert.equal(sampleMuted.voices,0);
  await tap('#sound');await pause(570);const sampleUnmuted=await snap();console.log('SAMPLE_UNMUTED',JSON.stringify(sampleUnmuted));
  if(baseline)assert(sampleUnmuted.peak>.0001&&sampleUnmuted.voices>0,'Expected queued old samples to reappear when toggling sound back on');
  else assert(sampleUnmuted.peak<.0001&&sampleUnmuted.voices===0,'No previous recorded voices may revive upon unmute');
  const continuity=await page.evaluate(()=>({cache:a.samples.get('bell')===probe.sample,context:a.ctx===probe.ctx,unlocked:a.unlocked,allTrusted:probe.trusted.every(Boolean),gestureCount:probe.trusted.length}));
  console.log('CONTINUITY',JSON.stringify(continuity));assert(continuity.cache&&continuity.context&&continuity.unlocked&&continuity.allTrusted&&continuity.gestureCount===6);
  await tap('#sample');await pause(100);const fresh=await snap();console.log('FRESH_PLAY',JSON.stringify(fresh));assert(fresh.peak>.0001&&fresh.voices>=3&&fresh.stored==='0');
  assert.deepEqual(errors,[]);console.log(baseline?'REPRODUCED_AUDIO_MUTE_BASELINE':'PASS_AUDIO_MUTE_CANDIDATE');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
