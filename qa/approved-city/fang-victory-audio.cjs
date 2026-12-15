'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await p.addInitScript(()=>{localStorage.setItem('shadowbox-language','en');localStorage.setItem('gotr.adv.nointro','1');});
  await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]',{timeout:120000});
  const welcome=p.locator('dialog.career-welcome[open]');
  if(await welcome.count()){await welcome.locator('input[name=player]').fill('Fang audio QA');await welcome.locator('button[type=submit]').tap();}
  await p.locator('dialog.first-menu[open] [data-entry=adventure]').tap();
  await p.waitForFunction(()=>window.AdventureOldTown&&window.ringfighterGame?.store.current()&&window.app?.engine?.renderer,null,{timeout:90000});
  // This fixture invokes the scenario directly rather than entering Adventure.
  if (!await p.evaluate(() => app.engine.ensureTrainingBoxer?.() ?? true)) throw Error('Could not initialize the boxer fixture');
  await p.waitForFunction(() => window.app?.engine?.coach?.anatomy, null, {timeout:120000});
  const result=await p.evaluate(async()=>{
    const engine=app.engine,g=ringfighterGame,audio=app.audio;
    engine.renderer.render=()=>{};engine.renderer.compile=()=>{};
    document.querySelectorAll('dialog[open]').forEach(d=>d.close());
    // Seed only progress. Use the real arena event path and real decoded sample.
    for(const id of ['dream_arrival','dream_gym_talk','first_brick','clean_gym','night_shadow','night_bag','dream_apology']){
      const action=id==='clean_gym'?{type:'adventure',adventure:'gym-delivery',pairs:12,play:1}:id.startsWith('night_')?
        {type:'adventure',adventure:'mission',missionId:id,measured:{combos:100}}:{type:'adventure',adventure:'story',step:id,...(id==='first_brick'?{outcome:'lost'}:{})};
      if(!(await g.store.actionAsync(action)).ok)throw Error('fixture: '+id);
    }
    if(!await ApprovedFightAudio.preload(audio))throw Error('approved audio not ready');
    const ready=await AdventureOldTown.storyFightStart({store:g.store,change:async a=>(await g.store.actionAsync(a)).ok,startFight:g.startFight},'market_robber');
    const v=engine.arena.fightView,log=[],play=audio.playSample;
    audio.playSample=function(k,...args){log.push(k);return play.call(this,k,...args);};
    v.match.finish(v.careerEntry.species,'KO');v.update(v.tick/60);
    const sample=audio.samples.get('approved:fang-victory-crowd');
    return {ready,match:AdventureOldTown.run.id,played:log,seconds:sample.duration,channels:sample.numberOfChannels};
  });
  assert.equal(result.ready,true);assert.equal(result.match,'market_robber');
  assert.deepEqual(result.played,['approved:fang-victory-crowd']);
  assert.ok(result.seconds>3&&result.seconds<3.5&&result.channels===2);
  console.log('PASS actual Fang KO dispatch: one decoded stereo crowd cue, no bell or clap layers');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
