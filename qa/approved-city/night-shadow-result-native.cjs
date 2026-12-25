'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),Adventure=require('../../adventure-progress.js');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const err=[];p.on('pageerror',e=>err.push(e.message));
  const data=new Map(),s=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await s.withWrite(()=>s.create('Disposable local gym result QA'));
  for(const id of ['dream_arrival','dream_gym_talk','first_brick','clean_gym']){
   const action=id==='clean_gym'?{type:'adventure',adventure:'gym-delivery',pairs:6,play:1}:{type:'adventure',adventure:'story',step:id,...(id==='first_brick'?{outcome:'lost'}:{})};
   assert.ok((await s.actionAsync(action)).ok,id);
  }
  const id=s.current().id;
  await p.addInitScript(({key,data,id})=>{
   localStorage.setItem(key,data);
   localStorage.setItem('gotr.adv.intro.'+id,'1');
   localStorage.setItem('gotr-scene-'+id+':dream_night_training','1');
   localStorage.setItem('gotr-scene-dream_night_training','1');
  },{key:s.key,data:data.get(s.key),id});
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>p.waitForFunction(fn,arg,{timeout:120000,polling:150});
  await wait(()=>window.ringfighterGame?.store.current()&&window.app?.engine?.renderer&&window.AdventureOldTown);
  assert.equal(await p.evaluate(()=>Boolean(app.engine.coach)),false,'Home must not load a boxer before Continue');
  await p.evaluate(()=>{
   app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};
   window.resultsQA={map:0,events:[]};
   addEventListener('adventure-mission-result',e=>resultsQA.events.push(e.detail));
   const render=AdventureUI.render;
   AdventureUI.render=ctx=>{resultsQA.map++;return render(ctx);};
  });
  // Existing 2.22.30-style save: use the real Home Adventure > Continue path.
  await p.locator('dialog.first-menu[open] [data-entry=adventure]').tap();
  await p.locator('dialog.first-menu[open] [data-adventure-action=continue]').tap();
  // Hold only a mistakenly requested overview, never the regular training/DOM path.
  await p.route('**/adventure/gloryland-map.js*',async route=>{await new Promise(r=>setTimeout(r,8000));await route.abort().catch(()=>{});});
  const result=p.locator('dialog.sf-gym-result[open]');
  const read=()=>p.evaluate(()=>({maps:resultsQA.map,events:resultsQA.events.map(x=>({missionId:x.missionId,value:x.value,ok:x.result.ok,stars:x.result.stars})),stored:ringfighterGame.store.game().adventure.missions.night_shadow,bagStored:ringfighterGame.store.game().adventure.missions.night_bag,step:StoryFlow.state(ringfighterGame.store.game(),1).current?.id}));
  const basics=process.argv.includes('--basic-punches');
  const assertSingle=async(kind,amount)=>{
   const words=['cross','hook','jab','uppercut'], hues={};
   const prompts=[], attempts={};let liveScore=0;
   for(let i=0;kind==='bag'?liveScore<amount:i<amount;i++){
    const priorCall=i?prompts.at(-1).serial:0;
    const handle=await p.waitForFunction(({prior,kind})=>{
     const r=AdventureOldTown.run,v=r?.caller?.view(),cue=document.querySelector('.adv-call-now');
     if(!r||r.id!==(kind==='bag'?'night_bag':'night_shadow')||!v?.seq||v.calls<=prior||!cue||cue.classList.contains('adv-call-done'))return;
     const move=v.seq[0],target=document.querySelector('.fighter-pad[data-split=true] [data-pad="'+move+'"]');
     if(!target||target.hidden||!cue.classList.contains('adv-call-'+move))return;
     const out=document.createElement('span');
     out.style.color=getComputedStyle(target).getPropertyValue('--fp-c').trim();
     document.body.append(out);const button=getComputedStyle(out).color;out.remove();
     return {move,serial:v.calls,score:v.value,count:document.querySelectorAll('.adv-calls-row .adv-call').length,chip:getComputedStyle(cue).borderColor.trim(),button};
    },{prior:priorCall,kind},{timeout:6000,polling:25});
    const cue=await handle.jsonValue();await handle.dispose();
    assert.equal(cue.count,1,'only one move per prompt');assert.ok(words.includes(cue.move),'no guard/movement prompt');
    assert.equal(cue.chip,cue.button,cue.move+': prompt/pad color parity');
    assert.ok(/^rgb/.test(cue.chip));hues[cue.move]=cue.chip;prompts.push(cue);
    await p.locator('.fighter-pad [data-pad="'+cue.move+'"]').tap({timeout:4500});
    if(kind==='shadow')await p.waitForFunction(n=>AdventureOldTown.run?.caller?.value===n+1,cue.score,{timeout:3000,polling:25});
    else{
     const attempt=await p.waitForFunction(c=>{
      const r=AdventureOldTown.run,v=r?.caller?.view();
      if(!v||r.id!=='night_bag')return false;
      if(v.value>c.score||(v.flash&&!v.seq&&v.calls===c.serial))return {score:v.value,why:v.flash?.why??null};
      if(v.calls>c.serial)return {score:v.value,why:'next prompt'};
      return false;
     },cue,{timeout:4000,polling:15});
     const outcome=await attempt.jsonValue();await attempt.dispose();
     liveScore=outcome.score;
     (attempts[cue.move]??=[]).push(outcome.score>cue.score?'clean':outcome.why||'unscored');
     console.log('BAG ATTEMPT',cue.serial,cue.move,attempts[cue.move].at(-1),'score',liveScore);
    }
   }
   for(let i=0;i+4<=prompts.length;i+=4)assert.deepEqual(prompts.slice(i,i+4).map(x=>x.move).sort(),words);
   if(kind==='bag')for(const move of words)assert.ok(attempts[move]?.includes('clean'),move+' can score from a single real tap');
   console.log('NATIVE '+kind.toUpperCase(),JSON.stringify({taps:prompts.length,hues,firstFour:prompts.slice(0,4).map(x=>x.move),...(kind==='bag'?{liveScore,attempts}:{})}));
  };
  const train=async (n, alreadyStarted=false)=>{
   if(!alreadyStarted)await p.locator('#sfBeat .sf-beat-main').tap({timeout:60000});
   await wait(()=>AdventureOldTown.run?.id==='night_shadow'&&!!AdventureOldTown.run?.session);
   // Supply a deterministic scored-count fixture; keep the real session end,
   // result handler and career-save/award action exactly as the game uses them.
   await p.evaluate(n=>{AdventureOldTown.run.value=n;app.engine.career.finish();},n);
   if(n)await p.locator('#sfBeat .sf-beat-main').tap({timeout:60000}); // the bag drill's goal card
   await wait(n=>!!resultsQA.map||(n?AdventureOldTown.run?.id==='night_bag'&&!!app.engine.career.active:!!document.querySelector('dialog.sf-gym-result[open]')),n);
   assert.equal((await read()).maps,0,'session result must not open the Adventure map');
   assert.equal(await result.isVisible(),!n,'only a failed result may show the retry panel');
  };
  await train(0,true);
  const retry=await read();assert.equal(retry.step,'night_shadow');
  assert.deepEqual(retry.events,[{missionId:'night_shadow',value:0,ok:true,stars:0}]);
  assert.equal(retry.stored,undefined);
  await result.locator('.sf-beat-main').tap();
  const pass=Adventure.missions.find(x=>x.id==='night_shadow').thresholds[0];
  if(basics){
   await p.locator('#sfBeat .sf-beat-main').tap({timeout:60000});
   await wait(()=>AdventureOldTown.run?.id==='night_shadow'&&!!AdventureOldTown.run?.session);
   await assertSingle('shadow',pass);
   await wait(n=>AdventureOldTown.run?.value===n,pass);
   // This only ends the clock. The passing score comes from the live inputs.
   await p.evaluate(()=>app.engine.career.finish());
   await p.locator('#sfBeat .sf-beat-main').tap({timeout:60000}); // the bag drill's goal card
   await wait(()=>!!resultsQA.map||(AdventureOldTown.run?.id==='night_bag'&&!!app.engine.career.active));
  }else await train(pass);
  const won=await read();assert.equal(won.step,'night_bag');
  assert.equal(won.stored.plays,1);assert.equal(won.stored.stars,1);
  assert.deepEqual(won.events,[{missionId:'night_shadow',value:0,ok:true,stars:0},{missionId:'night_shadow',value:pass,ok:true,stars:1}]);
  assert.equal((await read()).maps,0);
  assert.equal(await p.locator('#sfBeat').count(),0);
  assert.equal(await p.evaluate(()=>app.engine.targetMode),'heavy');
  assert.deepEqual(err,[]);
  const bagPass=Adventure.missions.find(x=>x.id==='night_bag').thresholds[0];
  await wait(()=>AdventureOldTown.run?.id==='night_bag'&&!!AdventureOldTown.run?.session);
  if(basics){
   await assertSingle('bag',bagPass);
   await wait(n=>AdventureOldTown.run?.value===n,bagPass);
   await p.evaluate(()=>app.engine.career.finish());
  }else await p.evaluate(n=>{AdventureOldTown.run.value=n;app.engine.career.finish();},bagPass);
  await wait(()=>StoryScenes.playing==='dream_bag_break');
  const qualifiedBag=await read();
  assert.deepEqual(qualifiedBag.events.at(-1),{missionId:'night_bag',value:bagPass,ok:true,stars:1});
  assert.equal(qualifiedBag.bagStored?.plays,1);assert.equal(qualifiedBag.bagStored?.value,bagPass);
  await p.locator('dialog.dream-scene .dream-skip').tap();
  await wait(()=>StoryScenes.playing==='dream_apology');
  assert.equal((await read()).maps,0,'the bag-break film must chain to Bruno without the map');
  assert.equal(await p.locator('#sfBeat').count(),0);
  assert.deepEqual(err,[]);
  console.log('PASS saved Continue, failed Retry, Shadowboxing → Old Bag → Bruno without any forced Map');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
