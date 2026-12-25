'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const crypto=require('node:crypto');
const argv=process.argv.slice(2);
const [base,candidate]=argv.filter(x=>!x.startsWith('--'));
assert(base&&candidate,'Usage: node pain-regression.cjs BASE_REPO CANDIDATE_REPO [--native]');
const get=(root)=>{const src=fs.readFileSync(path.join(root,'index.html'),'utf8');const a=src.indexOf('    class AudioEngine {'),b=src.indexOf('    /* MASTER APPLICATION CONTROLLER */',a);
assert(a>=0&&b>a);const callback=src.match(/this\.engine\.onImpact=hit=>\{this\.audio\.hit\(hit\);if\(!hit\.blocked\)this\.audio\.pain\(hit\);\};/)?.[0];assert(callback);
return {classSource:src.slice(a,b),callback,sha:crypto.createHash('sha256').update(src).digest('hex')};};
const accepted={weak:[0,0],blocked:[0,0],miss:[0,0],nonfighter:[0,0],first:[1,0],repeat:[0,0],other:[1,0],warm:[0,0],later:[0,1],warmWeak:[0,0],warmRepeat:[0,0],newScene:[0,1],muted:[0,0]};
const baselineExpected={...accepted,weak:[1,0],repeat:[1,0],warm:[0,1]};
const sourceSetup=`
 const audio=new AudioEngine(); const holder={audio,engine:{}};
 (function(){CALLBACK}).call(holder);
 // Preserve the real game dispatch route, count only extra effort voice sources
 // added by pain() and not the distinct leather-impact sources added by hit().
 let observed=null;
 const oldPain=audio.pain.bind(audio);
 audio.pain=(event)=>{const cold=audio.fallbackVoices.size,warm=audio.voices.size;oldPain(event);observed=[audio.fallbackVoices.size-cold,audio.voices.size-warm];};
 function send(receiver,closingSpeed,kind='head',blocked=false){observed=null;holder.engine.onImpact({receiver,closingSpeed,kind,blocked,severity:.6});return observed||[0,0];}
 function group(buffer){const out={};out.weak=send('lion',.15);out.blocked=send('lion',2,'head',true);out.miss=send('lion',2,'glove');out.nonfighter=send('heavy',2);
 out.first=send('lion',2);out.repeat=send('lion',3);out.other=send('rabbit',2);
 audio.samples.set('effort-1',buffer);out.warm=send('lion',2);return out;}
 async function finish(out){out.later=send('lion',2);out.warmWeak=send('lion',.15);out.warmRepeat=send('lion',2);audio.releaseSceneSamples();audio.samples.set('effort-1',loadedBuffer);out.newScene=send('lion',2);audio.setMuted(true);out.muted=send('lion',2);return out;}
`;
function check(label,result,expected){assert.deepEqual(JSON.parse(JSON.stringify(result)),expected,label);console.log(label,JSON.stringify(result));}
function vmRun(source,label,expected){
 const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
 function node(){return{frequency:param(),Q:param(),gain:param(),playbackRate:param(),connect(){},disconnect(){},start(){},stop(){}};}
 const buffer={duration:.25,getChannelData:()=>new Float32Array(12)};
 const ctx={state:'running',currentTime:.1,sampleRate:100,createBuffer:()=>buffer,createBufferSource:node,createGain:node,createBiquadFilter:node,createOscillator:node,destination:node()};
 const sandbox={window:{},localStorage:{getItem(){return null;},setItem(){}},ctx,buffer};vm.createContext(sandbox);
 const js=source.classSource+sourceSetup.replace('CALLBACK',source.callback)+'\naudio.ctx=ctx; const loadedBuffer=buffer; const res=group(buffer); ctx.currentTime+=.3; finish(res);';
 return vm.runInContext(js,sandbox).then(r=>check(label,r,expected));
}
async function nativeRun(source,label,expected,bufferPath,browser){
 const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const src=source.classSource+sourceSetup.replace('CALLBACK',source.callback)+`
 let loadedBuffer,results,analyser;
 function observeWaveform(){
  const ctx=audio.ctx;analyser=ctx.createAnalyser();analyser.fftSize=256;
  const sink=ctx.createGain();sink.gain.value=0;analyser.connect(sink);sink.connect(ctx.destination);
  // Tap only the actual pain() fallback gain, never the hit() impact sounds.
  let inPain=false;const originalPain=audio.pain.bind(audio),originalTrack=audio.trackFallbackVoice.bind(audio);
  audio.pain=event=>{inPain=true;try{return originalPain(event);}finally{inPain=false;}};
  audio.trackFallbackVoice=(source,nodes,...args)=>{if(inPain)nodes[nodes.length-1].connect(analyser);return originalTrack(source,nodes,...args);};
 }
 document.querySelector('#unlock').onclick=async e=>{window.trusted=e.isTrusted;audio.init(true);await audio.ctx.resume();loadedBuffer=await audio.ctx.decodeAudioData(await (await fetch('/fixture-effort.wav')).arrayBuffer());observeWaveform();window.ready=true;};
 document.querySelector('#play').onclick=e=>{window.testTrusted=e.isTrusted;results=group(loadedBuffer);window.startTime=audio.ctx.currentTime;window.peak=0;
  const data=new Float32Array(analyser.fftSize);
  function read(){analyser.getFloatTimeDomainData(data);for(const v of data)window.peak=Math.max(window.peak,Math.abs(v));if(audio.ctx.currentTime-window.startTime<.23)requestAnimationFrame(read);}
  requestAnimationFrame(read);
 };
 document.querySelector('#finish').onclick=async e=>{window.finishTrusted=e.isTrusted;window.result=await finish(results);};
 window.nativeState=()=>({state:audio.ctx?.state,time:audio.ctx?.currentTime,unlocked:audio.unlocked,native:audio.ctx instanceof AudioContext,muted:audio.muted});
 `;
 const wav=fs.readFileSync(bufferPath);const requests=[];
 await context.route('http://fixture.test/**',route=>{
  const u=new URL(route.request().url());
  if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><button id="unlock">Enable</button><button id="play">Punches</button><button id="finish">After cooldown</button><script>${src.replace(/<\/script/gi,'<\\/script')}</script>`});
  if(u.pathname==='/fixture-effort.wav')return route.fulfill({contentType:'audio/wav',body:wav});
  requests.push(u.pathname);return route.fulfill({status:503,body:'offline recording'});
 });
 await page.goto('http://fixture.test/');
 await page.locator('#unlock').tap();await page.waitForFunction(()=>window.ready===true);
 const first=await page.evaluate(()=>({trusted:window.trusted,state:window.nativeState()}));
 assert.equal(first.trusted,true);assert.equal(first.state.native,true);assert.equal(first.state.state,'running');assert.equal(first.state.unlocked,true);
 await page.locator('#play').tap();
 await page.waitForFunction(()=>window.nativeState().time-window.startTime>=.30);
 await page.locator('#finish').tap();await page.waitForFunction(()=>window.result!==undefined);
 const receipt=await page.evaluate(()=>({result:window.result,second:window.testTrusted,third:window.finishTrusted,state:window.nativeState(),peak:window.peak}));
 assert.equal(receipt.second,true);assert.equal(receipt.third,true);assert.equal(receipt.state.native,true);assert.equal(receipt.state.muted,true);assert(receipt.peak>1e-5,'valid offline impact produced nonzero native breath audio');
 assert(requests.some(u=>u.includes('/breath-1.wav')),'actual recorded effort request was tried while cold/offline');
 assert.equal(errors.length,0,errors.join('\n'));check(label,receipt.result,expected);
 console.log(label+' trusted tap / native WebAudio receipt',JSON.stringify({first,receipt,offlineRequests:requests}));
 await context.close();
}
(async()=>{const b=get(base),c=get(candidate);console.log('source sha256',b.sha,c.sha);await vmRun(b,'VM baseline red',baselineExpected);await vmRun(c,'VM candidate green',accepted);
 if(argv.includes('--native')){const {chromium}=require('playwright');const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});try{const wav=path.join(base,'assets/audio/breath-1.wav');await nativeRun(b,'Native baseline red',baselineExpected,wav,browser);await nativeRun(c,'Native candidate green',accepted,wav,browser);}finally{await browser.close();}}
})().catch(e=>{console.error(e);process.exitCode=1;});
