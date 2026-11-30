'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs'),{CareerStore}=require('../../career-progress.js');
const out=path.resolve(process.argv[2]||'qa/stage-hud/out-training'),base=process.env.HUD_BASE||'cef18e53a23eacf8147b1db13b60540a87d16ef5';
const mode=process.argv[3]||'both'; fs.mkdirSync(out,{recursive:true});
const files=['adventure/oldtown.js','modes-menu.js','stage-hud.css'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mem=new Map(), store=new CareerStore({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)});
function data(){
  const stage=document.getElementById('stageContainer'), goal=document.getElementById('advGoal'), calls=document.getElementById('advCalls');
  const sb=stage.getBoundingClientRect();
  const rect=e=>{
    if(!e||e.hidden||!e.checkVisibility({checkVisibilityCSS:true}))return null;
    const r=e.getBoundingClientRect();
    if(!(r.width&&r.height))return null;
    return [r.x-sb.x,r.y-sb.y,r.width,r.height].map(x=>Math.round(x*100)/100);
  };
  const overlap=(a,b)=>a&&b&&a[0]<b[0]+b[2]-.8&&a[0]+a[2]>b[0]+.8&&a[1]<b[1]+b[3]-.8&&a[1]+a[3]>b[1]+.8;
  const goalBox=rect(goal),gauge=rect(document.querySelector('#powerGauge'));
  const tools=[...document.querySelectorAll('#gameModes .gm-fab,#gameModes .gm-tool:not([hidden])')].map(rect).filter(Boolean);
  const text=goal.querySelector('.adv-goal-text'), count=goal.querySelector('.adv-training-count');
  const flash=!!calls?.querySelector('.adv-calls-flash');
  const toast=rect(stage.querySelector('.adv-toast[data-placed=true]'));
  return {width:innerWidth,height:innerHeight,visual:[visualViewport.width,visualViewport.height,visualViewport.offsetTop],
    stage:[sb.width,sb.height],goal:goalBox,goalText:text.textContent,text:rect(text),txtDir:getComputedStyle(text).direction,
    count:rect(count),countText:count?.textContent,gauge,tools,flash,calls:rect(calls),callLabel:calls?.innerText,toast,
    timer:document.querySelector('.gm-tool-timer .gm-tool-sec')?.textContent,
    stageParent:document.getElementById('gameModes').parentElement===stage,
    overlap:tools.some(t=>overlap(t,goalBox)||overlap(t,gauge))||!!overlap(goalBox,gauge),
    toastOverlap:[goalBox,gauge,...tools,rect(calls)].some(t=>overlap(t,toast))};
}
(async()=>{
 await store.withWrite(()=>store.create('HUD Layout QA'));
 for(const [step,outcome] of [['dream_arrival'],['dream_gym_talk'],['first_brick','lost']]){
   const a=await store.actionAsync({type:'adventure',adventure:'story',step,...(outcome?{outcome}:{})});
   assert.ok(a.ok,JSON.stringify(a));
 }
 for(const [missionId,value] of [['clean_gym',25],['night_shadow',15]]){
   const a=await store.actionAsync({type:'adventure',adventure:'mission',missionId,measured:value});
   assert.ok(a.ok,JSON.stringify(a));
 }
 const server=await serve(), b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const reports={};
 try{
   for(const variant of mode==='both'?['before','after']:[mode]){
     const errors=[],p=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block'});
     p.on('pageerror',e=>errors.push(e.message));
     if(variant==='before')for(const f of files){
       const body=execFileSync('git',['show',base+':'+f],{encoding:'utf8'});
       await p.route('**/'+f+'*',r=>r.fulfill({contentType:f.endsWith('.css')?'text/css':'text/javascript',body}));
     }
     await p.addInitScript(({key,value})=>{
       Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
       localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');
       localStorage.setItem('gotr.adv.nointro','1');
     },{key:store.key,value:mem.get(store.key)});
     await p.goto('http://127.0.0.1:'+server.address().port+'/?trainingHUDQA=1',{waitUntil:'domcontentloaded',timeout:80000});
     await p.waitForFunction(()=>window.ringfighterGame?.store.current()&&window.app?.engine?.coach?.anatomy&&window.GameModes&&window.AdventureOldTown,null,{timeout:80000});
     const ready=await p.evaluate(()=>{
       const rg=ringfighterGame,st=rg.store;
       window.StoryScenes?.stop?.();rg.close();document.querySelectorAll('dialog[open]').forEach(d=>d.close());
       const home=document.querySelector('.first-menu[open]');home?.close();
       const id=StoryFlow.state(st.game(),1).current.id;
       const ctx={store:st,startTraining:rg.startTraining,startFight:rg.startFight,change:async a=>{const r=await st.actionAsync(a);if(r.ok)rg.apply();return r.ok;}};
       return id==='night_bag'&&AdventureOldTown.before(ctx,id,{walked:true});
     });
     assert.ok(ready,'natural Night Bag objective follows the seeded prior story progression');
     await p.locator('#sfBeat .sf-beat-main').tap({timeout:30000});
     await p.waitForFunction(()=>app.engine.career.active&&AdventureOldTown.run?.id==='night_bag'&&BagBreak.trainingOn&&document.querySelector('.gm-tool-timer[data-state=run]'),null,{timeout:75000});
     const samples=[];
     if(variant==='before'){
       for(let i=0;i<18;i++){samples.push(await p.evaluate(data));await sleep(150);}
       await p.screenshot({path:path.join(out,'before-en-393x852.jpg'),type:'jpeg',quality:90});
       reports.before={samples,errors};
       fs.writeFileSync(path.join(out,'baseline-samples.json'),JSON.stringify(reports.before,null,2)+'\n');
       console.log('before: distinct top rows', [...new Set(samples.map(s=>s.goal?.[1]))],[...new Set(samples.map(s=>s.tools[0]?.[1]))], 'overlapping',samples.filter(s=>s.overlap).length);
       await p.close();
       continue;
     }
     const variations=[];
     for(const [vw,vh] of [[393,852],[393,667],[375,667]])for(const lang of ['en','he','ru']){
       await p.setViewportSize({width:vw,height:vh});
       await p.evaluate(lang=>{app.setLanguage(lang);const c=app.engine.career.active;c.seconds=4;},lang);
       await p.waitForFunction(lang=>app.lang===lang&&document.querySelector('#advGoal .adv-training-count'),lang);
       await sleep(320);
       // Real current call and real miss feedback, driven faster than the
       // whole round. Score are test samples only, not award/save writes.
       const sample=async()=>p.evaluate(data);
       await p.evaluate(()=>{const r=AdventureOldTown.run;r.value=9;r.caller.deal();});
       await p.waitForFunction(()=>document.querySelector('#advGoal .adv-training-count')?.textContent.startsWith('9/')&&document.querySelector('#advCalls .adv-call'));
       const call=await sample();
       if(vw===393&&vh===852)await p.screenshot({path:path.join(out,`after-call-${lang}-393x852.jpg`),type:'jpeg',quality:91});
       await p.evaluate(()=>{const r=AdventureOldTown.run;r.value=10;r.caller.end(false,'wrong');AdventureOldTown.reward({award:{xp:17,coins:0}});});
       await p.waitForFunction(()=>document.querySelector('#advGoal .adv-training-count')?.textContent.startsWith('10/')&&document.querySelector('#advCalls .adv-calls-flash'));
       const flash=await sample();
       assert.ok(call.stageParent&&flash.stageParent);
       assert.ok(!call.overlap&&!flash.overlap&&!call.toastOverlap&&!flash.toastOverlap,`no collision: ${lang} ${vw}×${vh} ${JSON.stringify([call,flash])}`);
       for(const key of ['text','count','calls','gauge','goal','tools'])assert.deepEqual(flash[key],call[key],`stable ${key} when counter grows and call becomes flash: ${lang} ${vw}×${vh}`);
       assert.equal(lang==='he'?'rtl':'ltr',call.txtDir);
       assert.ok(call.text[0]+call.text[2]+4<=call.count[0],'count and objective have independent boxes');
       assert.ok(call.calls[0]>=0&&call.calls[0]+call.calls[2]<=call.stage[0],'call lane fits within the phone stage');
       variations.push({lang,call,flash});
       if(vw===393)await p.screenshot({path:path.join(out,`after-${lang}-${vw}x${vh}.jpg`),type:'jpeg',quality:91});
     }
     // Timer switches from two digits to one without moving any HUD lane.
     const prior=await p.evaluate(data);
     await p.evaluate(()=>{app.engine.career.active.seconds=app.engine.career.active.duration-8.9;});
     await p.waitForFunction(()=>document.querySelector('.gm-tool-timer .gm-tool-sec')?.textContent==='9');
     const compact=await p.evaluate(data);
     assert.deepEqual(compact.tools,prior.tools);assert.deepEqual(compact.goal,prior.goal);
     await p.evaluate(()=>{AdventureOldTown.leave();GameModes.place();});
     assert.equal(await p.evaluate(()=>document.getElementById('gameModes').parentElement===document.body),true,
       'return normal fight/free training toolbar to the body when the mission stops');
     assert.deepEqual(errors,[]);
     reports.after={variations,compact,errors};
     await p.close();
     console.log('PASS real training objective tap, 9 locales/viewport combinations, stable count, clock, calls and flash; normal toolbar restored');
   }
   fs.writeFileSync(path.join(out,'report-'+mode+'.json'),JSON.stringify(reports,null,2));
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
