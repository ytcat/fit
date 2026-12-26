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
// Later .68 independently fixes pain() in both cold and warm paths. Permit only
// this exact, separately tested replacement; the entire rest of the class,
// including the original countdown hunk and actual caller, must still match.
const painBefore="      pain(impact) {\n        if(!this.live()||!['head','body'].includes(impact.kind))return;\n        this.prepareSamples('effort-1','effort-2');\n        const ctx=this.ctx,t=ctx.currentTime,level=Math.min(.08,.025+(impact.severity||.5)*.025);\n        if(this.samples.has('effort-1')){\n          if(impact.blocked||!['lion','rabbit'].includes(impact.receiver)||(impact.closingSpeed!=null&&impact.closingSpeed<.75))return;\n          const last=this.lastPain.get(impact.receiver)??-1;if(t-last<.24)return;this.lastPain.set(impact.receiver,t);\n          const strength=Math.min(1,impact.severity??(impact.closingSpeed||3)/6);\n          const name='effort-'+(1+this.soundSerial++%2);this.playSample(this.samples.has(name)?name:'effort-1',.065+strength*.07,1,0,5000);return;\n        }\n        // Air-only fallback while local Foley loads. Never substitute a\n        // game-character voice or a swept sawtooth vocal oscillator.\n        if(impact.blocked||!['lion','rabbit'].includes(impact.receiver))return;\n";
const painAfter="      pain(impact) {\n        if(!this.live()||!['head','body'].includes(impact.kind))return;\n        if(impact.blocked||!['lion','rabbit'].includes(impact.receiver)||(impact.closingSpeed!=null&&impact.closingSpeed<.75))return;\n        this.prepareSamples('effort-1','effort-2');\n        const ctx=this.ctx,t=ctx.currentTime;\n        // A graze or repeated contact should not add extra breath noises while\n        // the recorded Foley is loading/offline. Share the per-fighter gate\n        // across both paths, including the first hit after decoding finishes.\n        const last=this.lastPain.get(impact.receiver)??-1;if(t-last<.24)return;this.lastPain.set(impact.receiver,t);\n        if(this.samples.has('effort-1')){\n          const strength=Math.min(1,impact.severity??(impact.closingSpeed||3)/6);\n          const name='effort-'+(1+this.soundSerial++%2);this.playSample(this.samples.has(name)?name:'effort-1',.065+strength*.07,1,0,5000);return;\n        }\n        // Air-only fallback while local Foley loads. Never substitute a\n        // game-character voice or a swept sawtooth vocal oscillator.\n";
assert.equal(base.audio.split(painBefore).length,2,'exact original pain hunk');
const expectedCountdown=base.audio.replace(original,changed);
const expectedWithPain=expectedCountdown.replace(painBefore,painAfter);
// .70 independently verified exact cold-bell start/end/final cadence in its own
// native real-Fight fixture. Accept only that literal method replacement;
// everything else, including the historic countdown path, must match.
const bellBefore="      bell(kind='start') {\n        if(this.muted)return;this.init();if(!this.live())return;\n        this.prepareSamples('bell');\n        if(this.samples.has('bell')){\n          for(let i=0;i<(kind==='end'||kind==='final'?3:1);i++)this.playSample('bell',kind==='start'?.40:.31,1,i*.28);\n          return;\n        }\n        const ctx=this.ctx,t=ctx.currentTime,master=ctx.createGain();master.gain.value=.35;master.connect(ctx.destination);\n        // Inharmonic modes of struck metal: stable frequencies with independent\n        // decays, unlike the old descending electronic triangle sweep.\n        const modes=[[540,.48,2.1],[797,.25,1.5],[1115,.16,1.0],[1507,.10,.65],[2130,.055,.34]];\n        let remainingModes=modes.length;\n        for(const [frequency,amplitude,decay] of modes){\n          const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=frequency;\n          gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(amplitude,t+.0015);gain.gain.exponentialRampToValueAtTime(.001,t+decay);\n          osc.connect(gain);gain.connect(master);\n          this.trackFallbackVoice(osc,[gain],()=>{if(--remainingModes===0)master.disconnect();});\n          osc.start(t);osc.stop(t+decay+.02);\n        }\n      }\n";
const bellAfter="      bell(kind='start') {\n        if(this.muted)return;this.init();if(!this.live())return;\n        this.prepareSamples('bell');\n        const strikes=kind==='end'||kind==='final'?3:1;\n        if(this.samples.has('bell')){\n          for(let i=0;i<strikes;i++)this.playSample('bell',kind==='start'?.40:.31,1,i*.28);\n          return;\n        }\n        const ctx=this.ctx,t=ctx.currentTime,master=ctx.createGain();master.gain.value=.35*(strikes===1?1:.31/.40);master.connect(ctx.destination);\n        // Preserve the same single start / triple stop cadence before local\n        // recordings decode (or offline), so the corner break is unmistakable.\n        // Inharmonic modes of struck metal: stable frequencies with independent decays.\n        const modes=[[540,.48,2.1],[797,.25,1.5],[1115,.16,1.0],[1507,.10,.65],[2130,.055,.34]];\n        let remainingModes=modes.length*strikes;\n        for(let i=0;i<strikes;i++)for(const [frequency,amplitude,decay] of modes){\n          const at=t+i*.28,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=frequency;\n          gain.gain.setValueAtTime(.001,at);gain.gain.linearRampToValueAtTime(amplitude,at+.0015);gain.gain.exponentialRampToValueAtTime(.001,at+decay);\n          osc.connect(gain);gain.connect(master);\n          this.trackFallbackVoice(osc,[gain],()=>{if(--remainingModes===0)master.disconnect();});\n          osc.start(at);osc.stop(at+decay+.02);\n        }\n      }\n";
assert.equal(expectedWithPain.split(bellBefore).length,2,'one exact original bell method');
const expectedWithBell=expectedWithPain.replace(bellBefore,bellAfter);
// .71 separately verifies the resumed one-off boundary cue without changing
// the cadence while running. Permit only these four exact replacements.
const resumePairs=[
  [
    "      stopGameplayVoices() {\n        for(const source",
    "      stopGameplayVoices() {\n        this.pendingBell=null;\n        for(const source"
  ],
  [
    "        if (['suspended','interrupted'].includes(this.ctx.state)) this.ctx.resume()?.catch?.(()=>{});\n        this.onState?.();",
    "        let resumed;\n        if (['suspended','interrupted'].includes(this.ctx.state)) resumed=this.ctx.resume()?.catch?.(()=>{});\n        this.onState?.();\n        return resumed;"
  ],
  [
    "      bell(kind='start') {\n        if(this.muted)return;this.init();if(!this.live())return;",
    "      bell(kind='start',recover=true) {\n        this.pendingBell=null;\n        if(this.muted)return;\n        const resumed=this.init(),ctx=this.ctx;\n        if(ctx?.state!=='running'){\n          // A one-off round cue otherwise disappears while an already unlocked\n          // context resumes asynchronously. Never replay after another cue,\n          // scene retirement, mute, context replacement or a stale interruption.\n          if(!recover||!this.unlocked||!['suspended','interrupted'].includes(ctx?.state)||!resumed?.then)return;\n          const pending=this.pendingBell={ctx,requested:Date.now()};\n          resumed.then(()=>{\n            if(this.pendingBell!==pending)return;\n            this.pendingBell=null;\n            if(this.ctx===ctx&&!this.muted&&ctx.state==='running'&&Date.now()-pending.requested<=750)this.bell(kind,false);\n          }).catch(()=>{});\n          return;\n        }\n        if(!this.live())return;"
  ],
  [
    "        const ctx=this.ctx,t=ctx.currentTime,master=ctx.createGain();master.gain.value=.35*(strikes===1?1:.31/.40);master.connect(ctx.destination);",
    "        const t=ctx.currentTime,master=ctx.createGain();master.gain.value=.35*(strikes===1?1:.31/.40);master.connect(ctx.destination);"
  ]
];
let expectedWithInterruptedBell=expectedWithBell;
for(const [before,after] of resumePairs){
 assert.equal(expectedWithInterruptedBell.split(before).length,2,'one exact original interrupted-bell hunk');
 expectedWithInterruptedBell=expectedWithInterruptedBell.replace(before,after);
}
if(candidate.audio===expectedCountdown){
 assert.equal(candidate.audio,expectedCountdown,'only the scoped countdown hunk');
}else if(candidate.audio===expectedWithPain){
 assert.equal(candidate.audio,expectedWithPain,'only exact scoped countdown and independently verified pain hunks');
}else if(candidate.audio===expectedWithBell){
 assert.equal(candidate.audio,expectedWithBell,'only exact scoped countdown, independently verified pain, and independently verified bell cadence hunks');
}else{
 assert.equal(candidate.audio,expectedWithInterruptedBell,'only exact scoped countdown, pain, bell cadence and interrupted-bell hunks');
}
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


