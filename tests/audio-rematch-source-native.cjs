'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const argv=process.argv.slice(2),[base,candidate]=argv.filter(x=>!x.startsWith('--'));
assert(base&&candidate,'node audio-rematch-source-native.cjs BASE CANDIDATE [--native]');
function get(root){
 const read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html'),arena=read('fight-arena.js');
 const audio=html.slice(html.indexOf('    class AudioEngine {'),html.indexOf('    /* MASTER APPLICATION CONTROLLER */'));
 // Extract the exact loop that delivers each authored Match event to the real fight-ui sound dispatcher.
 const dispatch=arena.match(/for\(const event of m\.events\.filter\(e=>e\.id>this\.eventCursor\)\)\{[\s\S]*?this\.eventCursor=event\.id;\s*\}/)?.[0];
 assert(audio.startsWith('    class AudioEngine {')&&dispatch&&dispatch.includes("this.engine.onFightEvent?.(event,this)"));
 const ui=read('fight-ui.js');
 return {audio,dispatch,ui,match:read('boxing-fight.js'),approved:read('approved-fight-audio.js'),sha:crypto.createHash('sha256').update(ui).digest('hex')};
}
const fixtureSetup=dispatch=>`
 const audio=new AudioEngine(),qa={mounts:0};
 const engine={coach:{species:'lion'},arena:{},fightOptions:{preset:'six',standaloneFight:true},targetMode:'fight',technique:'fight',trainingBoxerReady:true,
   player:{enabled:true,setEnabled(on){this.enabled=on;}},
   isPlaying:false,ensureTrainingBoxer:()=>Promise.resolve(true)};
 window.app={audio,engine,lang:'en',updatePlayBtnText(){}};
 // The 3D mount alone is isolated from this fixture. Actual Match construction,
 // result and round phase progression, fight event delivery loop, result panel,
 // New fight / preset dialog controls, sound dispatcher, and AudioEngine are
 // unmodified production source.
 function newView(options){
  const m=new window.BoxingFight(options);
  return {match:m,eventCursor:0,engine,drain(){const m=this.match;${dispatch}}};
 }
 const old=newView({...engine.fightOptions,seed:37});engine.arena.fightView=old;
 window.trainingControls={chooseTarget(mode){if(mode!=='fight')throw Error('unexpected target '+mode);qa.mounts++;engine.arena.fightView=newView(engine.fightOptions);window.fightUI.hide();window.fightUI.render(engine.arena.fightView);}};
 window.GameMainMenu={returnToMainMenu(){}};
 window.qa=qa;
 qa.audio=audio;qa.engine=engine;qa.old=old;
 // Complete the actual two-round points match using controlled clock
 // advancement, with no invented score/result/event object. The result
 // announcement is dispatched exactly once through production FightArena's
 // event-processing loop and real UI callback.
 qa.result=()=>{
  const m=old.match;m.advance(3.01);m.advance(m.roundSeconds+.01);
  m.advance(m.restSeconds+.01);m.advance(m.roundSeconds+.01);
  if(m.phase!=='scoring'||m.result?.stoppage!=='points'||m.round!==2)throw Error('not a real points result');
  old.eventCursor=m.eventId; // isolate the next authored announcement from older bells
  m.advance(10.01);
  if(m.phase!=='ceremony'||m.events.filter(e=>e.type==='announcement').length!==1)throw Error('not the actual ceremony');
  old.drain();window.fightUI.render(old);
  qa.oldVoices=[...audio.voices];qa.oldGain=audio.crowdGain;qa.oldContext=audio.ctx;qa.oldBuffer=audio.samples.get('applause');
  return {phase:m.phase,stoppage:m.result.stoppage,voices:qa.oldVoices.length,oldGain:!!qa.oldGain};
 };
 qa.snapshot=()=>({oldStillOwned:qa.oldVoices.filter(v=>audio.voices.has(v)).length,
   oldStillView:engine.arena.fightView===old,phase:engine.arena.fightView.match.phase,mounts:qa.mounts,
   voices:audio.voices.size,hasCrowd:!!audio.crowdGain,cacheRetained:audio.samples.get('applause')===qa.oldBuffer,contextRetained:audio.ctx===qa.oldContext,unlocked:audio.unlocked});
 qa.startFreshRound=()=>{
  const current=engine.arena.fightView; if(current===old||current.match.phase!=='intro')throw Error('did not mount new bout');
  current.match.advance(3.01); current.drain();window.fightUI.render(current);
  return {...qa.snapshot(),newVoices:[...audio.voices].filter(v=>!qa.oldVoices.includes(v)).length,actualBell:current.match.events.filter(e=>e.type==='bell'&&e.kind==='start').length};
 };
`;
function fixtureJS(src){return src.audio+'\n'+src.match+'\n'+fixtureSetup(src.dispatch)+'\n'+src.approved+'\n'+src.ui;}
function check(label,out,baseline){
 assert.equal(out.start.phase,'ceremony');assert.equal(out.start.stoppage,'points');assert.equal(out.start.voices,1);assert.equal(out.start.oldGain,true);
 assert.equal(out.cancelled.oldStillOwned,1,'opening/cancelling must keep current result audio');assert.equal(out.cancelled.oldStillView,true);assert.equal(out.cancelled.mounts,0);
 assert.equal(out.failed.oldStillOwned,1,'failed readiness must keep current result audio');assert.equal(out.failed.oldStillView,true);assert.equal(out.failed.mounts,0);
 assert.equal(out.mounted.oldStillOwned,baseline?1:0,'old crowd must end on committed rematch');assert.equal(out.mounted.oldStillView,false);assert.equal(out.mounted.phase,'intro');assert.equal(out.mounted.mounts,1);
 assert.equal(out.mounted.hasCrowd,baseline);assert.equal(out.mounted.voices,baseline?1:0);assert.equal(out.mounted.cacheRetained,true);assert.equal(out.mounted.contextRetained,true);assert.equal(out.mounted.unlocked,true);
 assert.equal(out.fresh.phase,'round');assert.equal(out.fresh.actualBell,1);assert.equal(out.fresh.newVoices,1,'new legitimate round bell still plays');assert.equal(out.fresh.oldStillOwned,baseline?1:0);
 console.log(label,JSON.stringify(out));
}
class FakeNode{
 constructor(tag){this.tag=tag;this.parentNode=null;this.children=[];this.dataset={};this.attrs={};this.hidden=false;this.disabled=false;this.className='';this.textContent='';this.classList={toggle(){}};this.listeners={};}
 append(...xs){for(const x of xs){x.remove();this.children.push(x);x.parentNode=this;}}
 prepend(x){x.remove();this.children.unshift(x);x.parentNode=this;}
 replaceChildren(...xs){for(const x of this.children)x.parentNode=null;this.children=[];this.append(...xs);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 addEventListener(k,fn){this.listeners[k]=fn;}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null;}
 showModal(){this.open=true;}
 close(){this.open=false;this.listeners.close?.();}
 get isConnected(){return this.tag==='document'||!!this.parentNode?.isConnected;}
 querySelectorAll(tag){return [...this.children.filter(x=>x.tag===tag),...this.children.flatMap(x=>x.querySelectorAll(tag))];}
}
async function sourceRun(src,label,baseline){
 const docRoot=new FakeNode('document'),head=new FakeNode('head'),body=new FakeNode('body'),stage=new FakeNode('stage'),footer=new FakeNode('footer');docRoot.append(head,body);body.append(stage,footer);
 const all=(n,p)=>[...n.children.filter(p),...n.children.flatMap(c=>all(c,p))],by=(n,p)=>all(n,p)[0];
 const document={head,body,readyState:'complete',createElement:t=>new FakeNode(t),getElementById:id=>id==='stageContainer'?stage:by(docRoot,n=>n.id===id),querySelector:q=>q==='footer'?footer:null,addEventListener(){}};
 const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
 const stops=new Map(),node=()=>{const obj={frequency:param(),gain:param(),playbackRate:param(),connect(){},disconnect(){},start(){},stop(t){if(t===undefined)stops.set(obj,(stops.get(obj)||0)+1);}};return obj;};
 const ctx={state:'running',currentTime:.25,sampleRate:48000,createGain:node,createBufferSource:node,createBiquadFilter:node,createOscillator:node,destination:node()};
 const window={dispatchEvent(){},addEventListener(){}},sandbox={window,document,ctx,Event:class{},localStorage:{getItem(){return null;},setItem(){}},setTimeout,clearTimeout};
 vm.runInNewContext(fixtureJS(src)+`qa.audio.ctx=ctx;qa.audio.unlocked=true;qa.audio.samples.set('applause',{duration:4.59});qa.audio.samples.set('bell',{duration:1.5});`.replace(/\bqa\./g,'window.qa.'),sandbox);
 const qa=window.qa,start=qa.result(),oldVoice=qa.oldVoices[0],panel=document.getElementById('fightResults'),again=()=>by(panel,x=>x.tag==='button'&&x.textContent==='New fight');
 assert(again());
 again().onclick();const dialog=()=>by(body,n=>n.tag==='dialog'&&n.open);
 assert(dialog());by(dialog(),x=>x.tag==='button'&&x.attrs['aria-label']==='Close').onclick();
 const cancelled=qa.snapshot();assert.equal(stops.get(oldVoice)||0,0);
 const ensure=qa.engine.ensureTrainingBoxer;qa.engine.ensureTrainingBoxer=()=>Promise.resolve(false);
 again().onclick();await by(dialog(),x=>x.dataset.fightPreset==='six').onclick();
 const failed=qa.snapshot();assert(dialog());assert(by(dialog(),x=>x.tag==='p'&&x.textContent.includes('fighter did not load')));assert.equal(stops.get(oldVoice)||0,0);
 by(dialog(),x=>x.tag==='button'&&x.attrs['aria-label']==='Close').onclick();qa.engine.ensureTrainingBoxer=ensure;
 again().onclick();await by(dialog(),x=>x.dataset.fightPreset==='six').onclick();
 const mounted=qa.snapshot();assert.equal(stops.get(oldVoice)||0,baseline?0:1,'explicit stop of old sample source');
 const fresh=qa.startFreshRound();check(label,{start,cancelled,failed,mounted,fresh},baseline);
}
async function nativeRun(src,label,baseline,browser,assetRoot){
 const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const wav=Object.fromEntries(['applause-room-v3','ring-bell-v3'].map(n=>[n,fs.readFileSync(path.join(assetRoot,'assets/audio',n+'.wav'))]));
 const js=fixtureJS(src)+`
  const nativeConnect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(dest,...args){const monitor=qa.monitor;if(monitor&&dest===this.context.destination&&this!==qa.sink&&this!==monitor)nativeConnect.call(this,monitor);return nativeConnect.call(this,dest,...args);};
  qa.peak=()=>{const data=new Float32Array(qa.monitor.fftSize);qa.monitor.getFloatTimeDomainData(data);return Math.max(...data.map(Math.abs));};
  qa.trusted=[];document.addEventListener('click',e=>{const b=e.target.closest('button');if(b)qa.trusted.push({label:b.dataset.fightPreset||b.getAttribute('aria-label')||b.textContent,ok:e.isTrusted});},true);
  document.querySelector('#unlock').onclick=async()=>{audio.init(true);await audio.ctx.resume();qa.monitor=audio.ctx.createAnalyser();qa.monitor.fftSize=2048;qa.sink=audio.ctx.createGain();qa.sink.gain.value=0;nativeConnect.call(qa.monitor,qa.sink);nativeConnect.call(qa.sink,audio.ctx.destination);
    for(const [name,filename] of [['applause','applause-room-v3'],['bell','ring-bell-v3']])audio.samples.set(name,await audio.ctx.decodeAudioData(await (await fetch('/'+filename+'.wav')).arrayBuffer()));
    qa.ready=true;};
  document.querySelector('#result').onclick=()=>{qa.start=qa.result();};
  document.querySelector('#fresh').onclick=()=>{qa.fresh=qa.startFreshRound();};
 `;
 await context.route('http://fixture.test/**',route=>{
  const u=new URL(route.request().url()),name=u.pathname.slice(1,-4);
  if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>button{min-height:44px;}dialog{max-width:calc(100vw - 32px);}.routine-grid button{display:block;width:100%;}</style><button id="unlock">Enable sound</button><button id="result">Result</button><button id="fresh">Fresh round</button><div id="stageContainer"></div><footer></footer><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>'});
  if(u.pathname.endsWith('.wav')&&wav[name])return route.fulfill({contentType:'audio/wav',body:wav[name]});
  return route.fulfill({status:503,body:'not part of fixture'});
 });
 const tap=s=>page.locator(s).tap({timeout:10000});
 await page.goto('http://fixture.test/');
 await tap('#unlock');await page.waitForFunction(()=>qa.ready===true);
 await tap('#result');await page.waitForFunction(()=>qa.start&&(qa.startPeak=Math.max(qa.startPeak||0,qa.peak()))>.001);
 const start=await page.evaluate(()=>({...qa.start,oldPeak:qa.startPeak,native:qa.audio.ctx instanceof AudioContext,state:qa.audio.ctx.state}));
 assert(start.oldPeak>.001&&start.native&&start.state==='running');
 const again=page.locator('#fightResults .fight-result-actions button').filter({hasText:'New fight'});
 await again.tap();await page.locator('dialog.fight-dialog[open]').getByRole('button',{name:'Close',exact:true}).tap();
 let cancelled=await page.evaluate(()=>qa.snapshot());
 await page.evaluate(()=>{qa.ensure=qa.engine.ensureTrainingBoxer;qa.engine.ensureTrainingBoxer=()=>Promise.resolve(false);});
 await again.tap();await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
 await page.locator('dialog.fight-dialog[open]').getByText('The fighter did not load. Choose a bout to retry.',{exact:true}).waitFor();
 const failed=await page.evaluate(()=>qa.snapshot());
 await page.locator('dialog.fight-dialog[open]').getByRole('button',{name:'Close',exact:true}).tap();
 await page.evaluate(()=>{qa.engine.ensureTrainingBoxer=qa.ensure;});
 await again.tap();await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
 await page.waitForFunction(()=>qa.mounts===1&&!document.querySelector('dialog.fight-dialog[open]'));
 await page.waitForTimeout(120);
 const mounted=await page.evaluate(()=>({...qa.snapshot(),peak:qa.peak()}));
 if(baseline)assert(mounted.peak>.001,'actual old applause remains audible after new intro');
 else assert(mounted.peak<.0001,'replaced result must be silent before fresh bell');
 await tap('#fresh');await page.waitForFunction(()=>qa.fresh&&(qa.freshPeak=Math.max(qa.freshPeak||0,qa.peak()))>.001);
 const fresh=await page.evaluate(()=>({...qa.fresh,peak:qa.freshPeak,trusted:qa.trusted}));
 assert.equal(fresh.trusted.length,10,JSON.stringify(fresh.trusted));assert(fresh.trusted.every(e=>e.ok));assert(fresh.peak>.001);
 assert.deepEqual(errors,[]);check(label,{start,cancelled,failed,mounted,fresh},baseline);await context.close();
}
(async()=>{
 const b=get(base),c=get(candidate);console.log('fight-ui exact source hashes',b.sha,c.sha);
 await sourceRun(b,'VM .68 baseline old result leakage',true);await sourceRun(c,'VM candidate stops only replaced result',false);
 if(argv.includes('--native')){
  const {chromium}=require('playwright'),browser=await chromium.launch({headless:true,...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
  try{await nativeRun(b,'NATIVE .68 old result audible in new intro',true,browser,base);await nativeRun(c,'NATIVE candidate silent new intro, fresh bell audible',false,browser,base);}finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
