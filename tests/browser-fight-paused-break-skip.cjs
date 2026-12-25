'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline',file=process.env.GOTR_FIGHT_UI_FILE||path.join(root,'fight-ui.js');
(async()=>{
 const b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  // Controlled native DOM fixture. The production HUD, pause sign, CSS and
  // deterministic BoxingFight clock run unchanged, without a WebGL arena.
  await p.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0"><div id="stageContainer" style="height:720px;position:relative;background:#222"></div><footer><button id="motionPause">Pause</button></footer></body></html>');
  for(const css of ['fight-hud.css','skip-visual.css'])await p.addStyleTag({path:path.join(root,css)});
  await p.addScriptTag({path:path.join(root,'boxing-fight.js')});
  await p.evaluate(()=>{
   const e={targetMode:'fight',fightOptions:{standaloneFight:true},arena:{fightView:null},isPlaying:true,lastRenderStamp:'old',inputs:0,paintUpdates:0,player:{enabled:true}};
   e.onInputState=()=>e.inputs++;
   window.app={lang:'en',engine:e,audio:{},updatePlayBtnText(){e.paintUpdates++;document.querySelector('#motionPause').textContent=e.isPlaying?'Pause':'Resume';}};
   window.ringfighterGame={isModalOpen:false};
   document.querySelector('#motionPause').onclick=()=>{e.isPlaying=!e.isPlaying;app.updatePlayBtnText();};
   window.testTaps=[];document.addEventListener('click',ev=>{if(ev.target.closest('.fight-skip-break,.fight-paused,#motionPause'))testTaps.push({trusted:ev.isTrusted,control:ev.target.closest('button')?.className||ev.target.id});},true);
   window.rest=(lang='en',watch=false,story=false)=>{
    app.lang=lang;e.isPlaying=true;e.inputs=0;e.paintUpdates=0;e.lastRenderStamp='old';e.player.enabled=!watch;e.fightOptions={standaloneFight:!story};ringfighterGame.isModalOpen=false;
    const m=new BoxingFight({seed:42,preset:'six',standaloneFight:!story});m.endRound();m.phaseTime=2.25;
    e.arena.fightView={match:m,storyFight:story};
    fightUI.hide();fightUI.render(e.arena.fightView);app.updatePlayBtnText();e.paintUpdates=0;testTaps=[];
   };
   window.state=()=>{const m=e.arena.fightView.match;return {phase:m.phase,round:m.round,phaseTime:m.phaseTime,clock:m.time,remaining:m.snapshot().restRemaining,playing:e.isPlaying,inputs:e.inputs,paintUpdates:e.paintUpdates,stamp:e.lastRenderStamp,health:JSON.stringify(m.snapshot().health),cards:JSON.stringify(m.cards),taps:[...testTaps]};};
   window.frame=dt=>{if(e.isPlaying)e.arena.fightView.match.advance(dt);fightUI.render(e.arena.fightView);return state();};
  });
  await p.addScriptTag({path:file});
  await p.addScriptTag({path:path.join(root,'fight-pause.js')});
  const skip=p.locator('.fight-skip-break'),pause=p.locator('#motionPause'),sign=p.locator('.fight-paused');
  for(const [lang,watch] of [['en',false],['he',false],['ru',true]]){
   await p.evaluate(([lang,watch])=>rest(lang,watch),[lang,watch]);await pause.tap();
   await sign.waitFor({state:'visible'});await skip.waitFor({state:'visible'});
   const before=await p.evaluate(()=>state());const pos=await skip.boundingBox(),signPos=await sign.boundingBox();
   assert(pos&&signPos&&pos.y+pos.height<signPos.y,'Skip is directly reachable above the native pause sign');
   assert.equal(before.phase,'rest');assert.equal(before.playing,false);assert.equal(before.phaseTime,2.25);assert.equal(before.remaining,7.75);
   await skip.tap();
   const first=await p.evaluate(()=>state());console.log('PAUSED BREAK FIRST TAP',lang,watch?'Watch':'Manual',JSON.stringify({playing:first.playing,time:first.phaseTime,remaining:first.remaining,trusted:first.taps.at(-1)?.trusted,inputs:first.inputs,paint:first.paintUpdates}));
   assert.equal(first.taps.at(-1)?.trusted,true);assert.equal(first.round,before.round);assert.equal(first.clock,before.clock);assert.equal(first.health,before.health);assert.equal(first.cards,before.cards);
   if(baseline){
    assert.equal(first.playing,false);assert.equal(first.phaseTime,10);assert.equal(first.remaining,0);assert.equal(first.inputs,0);
    await sign.tap();const after=await p.evaluate(()=>frame(.02));assert.equal(after.round,2);assert.equal(after.phase,'round');
    console.log('REPRODUCED paused Skip silently consumes all 7.75 remaining seconds; later Resume jumps to round 2');
   }else{
    assert.equal(first.playing,true);assert.equal(first.phaseTime,2.25);assert.equal(first.remaining,7.75);assert.equal(first.inputs,1);assert.equal(first.paintUpdates,before.paintUpdates+1);assert.equal(first.stamp,null);
    await sign.waitFor({state:'hidden'});const resumed=await p.evaluate(()=>frame(.02));assert.equal(resumed.phase,'rest');assert.equal(resumed.round,1);assert(Math.abs(resumed.remaining-7.73)<1e-8);
    await skip.tap();const second=await p.evaluate(()=>state());assert.equal(second.taps.at(-1)?.trusted,true);assert.equal(second.remaining,0);
    const next=await p.evaluate(()=>frame(.02));assert.equal(next.round,2);assert.equal(next.phase,'round');assert.equal(next.clock,.04);
    console.log('PASS first trusted touch resumes unspent break; second trusted touch deliberately skips to round 2');
   }
  }
  // An ordinary running standalone break and story/non-standalone path keep
  // the previously shipped Skip contract, not the new paused-only rule.
  await p.evaluate(()=>rest('en',false));await skip.tap();assert.equal((await p.evaluate(()=>state())).remaining,0);assert.equal((await p.evaluate(()=>frame(.02))).round,2);
  await p.evaluate(()=>rest('en',false,true));await pause.tap();await skip.tap();const story=await p.evaluate(()=>state());assert.equal(story.playing,false);assert.equal(story.remaining,0);assert.equal(story.inputs,0);
  assert.deepEqual(errors,[]);console.log('PASS running standalone and non-standalone paths unchanged; zero page errors');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
