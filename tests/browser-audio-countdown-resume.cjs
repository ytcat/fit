'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
// Usage: node tests/browser-audio-countdown-resume.cjs BASE_ROOT CANDIDATE_ROOT
const roots=process.argv.slice(2);assert.equal(roots.length,2);
const original="const ctx=this.ctx;if(this.muted||!this.unlocked||!ctx||ctx.state!=='running')return;";
const changed="const ctx=this.ctx;if(!this.unlocked||!this.live())return;";
function extract(root){
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),a=html.indexOf('    class AudioEngine {'),b=html.indexOf('    /* MASTER APPLICATION CONTROLLER */',a);
 assert(a>=0&&b>a);
 return {audio:html.slice(a,b),presentation:fs.readFileSync(path.join(root,'fight-presentation.js'),'utf8')};
}
const [base,candidate]=roots.map(extract);
assert.equal(base.audio.split(original).length,2);
assert.equal(candidate.audio,base.audio.replace(original,changed),'only the scoped countdown hunk');
assert.equal(candidate.presentation,base.presentation,'actual caller unchanged');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const [version,source] of [['base',base],['candidate',candidate]]){
   const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.route('http://gotr-countdown.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><button id="unlock">Enable sound</button>'}));
   await page.goto('http://gotr-countdown.test/');
   await page.addScriptTag({content:source.audio+';window.AudioEngine=AudioEngine;'});
   await page.addScriptTag({content:source.presentation});
   await page.evaluate(async()=>{
    const audio=window.audio=new AudioEngine(),ctx=audio.ctx=new AudioContext();
    await ctx.suspend();
    const analyser=window.analyser=ctx.createAnalyser();analyser.fftSize=1024;
    window.observed={resume:0,osc:0,alsoTrusted:0};
    const realResume=ctx.resume.bind(ctx),realOsc=ctx.createOscillator.bind(ctx),realGain=ctx.createGain.bind(ctx);
    ctx.resume=()=>{observed.resume++;return realResume();};
    ctx.createOscillator=()=>{observed.osc++;return realOsc();};
    ctx.createGain=()=>{const g=realGain();g.connect(analyser);return g;};
    const clock=new FightPresentation.Clock();
    const match={round:1,roundTime:12,remaining:10,snapshot(){return {phase:'round',round:this.round,remaining:this.remaining}}};
    window.tick=(s,round=1)=>{match.round=round;match.remaining=s;const n=clock.tick(match,true);if(n!=null)audio.countdown(n);return n;};
    document.querySelector('#unlock').onclick=e=>{if(e.isTrusted)observed.alsoTrusted++;audio.setMuted(false);audio.init(true);};
    window.measure=async(ms=200)=>{let peak=0;const a=new Float32Array(analyser.fftSize),end=performance.now()+ms;while(performance.now()<end){analyser.getFloatTimeDomainData(a);for(const v of a)peak=Math.max(peak,Math.abs(v));await new Promise(r=>setTimeout(r,5));}return peak;};
    // A warning must never unlock audio before the player's gesture.
    audio.countdown(10);
   });
   let pre=await page.evaluate(()=>({state:audio.ctx.state,unlocked:!!audio.unlocked,resume:observed.resume,osc:observed.osc}));
   assert.deepEqual(pre,{state:'suspended',unlocked:false,resume:0,osc:0});
   await page.locator('#unlock').tap();
   await page.waitForFunction(()=>audio.ctx.state==='running');
   await page.evaluate(async()=>{await audio.ctx.suspend();window.observed.resume=0;window.observed.osc=0;audio.retryAt=0;});
   assert.equal(await page.evaluate(()=>tick(10)),10);
   if(version==='candidate')await page.waitForFunction(()=>audio.ctx.state==='running');
   else await page.waitForTimeout(120);
   const afterFirst=await page.evaluate(()=>({state:audio.ctx.state,resume:observed.resume,osc:observed.osc}));
   // The interrupted tick is never replayed later. The next natural second works.
   assert.deepEqual(afterFirst,version==='candidate'?{state:'running',resume:1,osc:0}:{state:'suspended',resume:0,osc:0});
   const next=await page.evaluate(async()=>{const ticked=tick(9),duplicate=tick(9);return {ticked,duplicate,peak:await measure(),osc:observed.osc,resume:observed.resume};});
   assert.equal(next.ticked,9);assert.equal(next.duplicate,null);
   if(version==='candidate'){assert(next.peak>.01,JSON.stringify(next));assert.equal(next.osc,1);assert.equal(next.resume,1);}
   else {assert.equal(next.peak,0);assert.equal(next.osc,0);assert.equal(next.resume,0);}
   await page.evaluate(async()=>{audio.setMuted(true);await audio.ctx.suspend();window.observed.resume=0;window.observed.osc=0;audio.retryAt=0;tick(8);});
   await page.waitForTimeout(120);
   assert.deepEqual(await page.evaluate(()=>({state:audio.ctx.state,resume:observed.resume,osc:observed.osc})),{state:'suspended',resume:0,osc:0},'mute must not resume or queue a warning');
   await page.locator('#unlock').tap();
   await page.waitForFunction(()=>audio.ctx.state==='running');
   const deliberate=await page.evaluate(async()=>{observed.osc=0;const silent=await measure(180);tick(7);return {silent,peak:await measure(),osc:observed.osc,taps:observed.alsoTrusted};});
   assert.equal(deliberate.silent,0,'no stale muted warning');assert(deliberate.peak>.01,JSON.stringify(deliberate));assert.equal(deliberate.osc,1);assert.equal(deliberate.taps,2);
   assert.deepEqual(errors,[]);
   console.log(version,JSON.stringify({pre,afterFirst,next,deliberate}));
   await context.close();
  }
 }finally{await browser.close();}
 console.log('PASS exact AudioEngine + FightPresentation Clock native WebAudio A/B; virtual mobile touch; not physical iPhone/Safari');
})().catch(e=>{console.error(e);process.exitCode=1;});


