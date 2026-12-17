'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:240000});
  await page.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]',{timeout:110000});
  if(await page.locator('dialog.career-welcome[open]').count()){
   await page.locator('dialog.career-welcome[open] input[name=player]').fill('Guest');
   await page.locator('dialog.career-welcome[open] button[type=submit]').tap();
  }
  await page.locator('dialog.first-menu[open] [data-entry=fight]').tap();
  await page.locator('dialog.fight-dialog[open] [data-fight-preset=six]').tap();
  await page.waitForFunction(()=>app.engine.arena?.fightView?.match?.standaloneFinishers&&(app.engine.renderer?.info.render.calls||0)>0,null,{timeout:110000,polling:150});
  const state=await page.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;e.speed=0;
   // After the first real WebGL frame, let the CPU-only runner sample real controls
   // and the live engine without paying for every animation frame.
   e.renderer.render=()=>{};
   const y=m.playerActor,o=y==='lion'?'rabbit':'lion';
   m.decide=()=>{};while(m.phase==='intro')m.advance(.05);
   m.fighters[o].condition=20.001;fighterPad.paint(true);
   return {phase:m.phase,actor:y,foe:o,ready:m.finisherState(y).status};
  });
  assert.equal(state.phase,'round');assert.equal(state.ready,'none');
  console.log('Live 40-second Fight and confirmed the locked state above 20%');
  const fin=page.locator('#fighterPad .fp-finisher');
  assert.equal(await fin.isVisible(),false);
  for(const blocked of [true,false]){
   await page.evaluate(({actor,foe})=>{
    const m=app.engine.arena.fightView.match;
    m.fighters[foe].condition=20;m.fighters[actor].action=null;
    fighterPad.paint(true);
   },state);
   await fin.tap({timeout:24000});
   console.log('Actual Super Punch touch',blocked?'block case':'miss case');
   for(const key of ['jab','cross','cross','uppercut'])await page.locator('#fighterPad [data-pad='+key+']').tap({timeout:24000});
   const resolved=await page.evaluate(({actor,foe,blocked})=>{
    const m=app.engine.arena.fightView.match,remaining=()=>m.fighters[foe].condition;
    if(!m.fighters[actor].finisher.order)throw Error('real controls did not commit the sequence');
    for(let i=0;i<150&&!m.fighters[actor].action?.finisher;i++)m.advance(.016);
    const a=m.fighters[actor].action;
    if(!a?.standaloneFinisher)throw Error('expected a normal Fight finisher');
    if(blocked)m.contact({actor,action:a.id,part:'glove',speed:4,side:1});
    else for(let i=0;i<150&&m.fighters[actor].action===a;i++)m.advance(.016);
    fighterPad.paint(true);
    return {result:m.result,health:remaining(),phase:m.phase,outcome:m.finisherChallengeFeedback?.status};
   },{...state,blocked});
   assert.deepEqual(resolved,{result:null,health:20,phase:'round',outcome:blocked?'blocked':'missed'});
   const toast=page.locator('.sp-challenge[data-presentation=feedback][data-status='+resolved.outcome+']');
   await toast.waitFor({state:'visible',timeout:24000});
   assert.match(await toast.locator('.sp-challenge-message').textContent(),blocked?/blocked/i:/missed/i);
   assert.equal(await toast.locator('.sp-challenge-steps').isVisible(),false);
   await page.evaluate(({actor})=>{
    const m=app.engine.arena.fightView.match;
    for(let i=0;i<200&&(m.fighters[actor].action||(m.finisherChallengeFeedback?.until||0)>m.time);i++)m.advance(.016);
    fighterPad.paint(true);
   },state);
   await toast.waitFor({state:'hidden',timeout:24000});
  }
  await page.locator('#fighterPad [data-pad=jab]').tap();
  assert.equal(await page.evaluate(({actor})=>app.engine.arena.fightView.match.fighters[actor].action?.move,state),'jab');
  assert.deepEqual(errors,[]);
  console.log('PASS real Home → Fight 40s, actual combo touches, controlled block and miss, live translated notice in EN, fight never stops');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
