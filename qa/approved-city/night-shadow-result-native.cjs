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
   const action=id==='clean_gym'?{type:'adventure',adventure:'gym-delivery',pairs:12,play:1}:{type:'adventure',adventure:'story',step:id,...(id==='first_brick'?{outcome:'lost'}:{})};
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
  await wait(()=>window.ringfighterGame?.store.current()&&window.app?.engine?.coach?.anatomy&&window.AdventureOldTown);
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
  const read=()=>p.evaluate(()=>({maps:resultsQA.map,events:resultsQA.events.map(x=>({missionId:x.missionId,value:x.value,ok:x.result.ok,stars:x.result.stars})),stored:ringfighterGame.store.game().adventure.missions.night_shadow,step:StoryFlow.state(ringfighterGame.store.game(),1).current?.id}));
  const train=async (n, alreadyStarted=false)=>{
   if(!alreadyStarted)await p.locator('#sfBeat .sf-beat-main').tap({timeout:60000});
   await wait(()=>AdventureOldTown.run?.id==='night_shadow'&&!!AdventureOldTown.run?.session);
   // Supply a deterministic scored-count fixture; keep the real session end,
   // result handler and career-save/award action exactly as the game uses them.
   await p.evaluate(n=>{AdventureOldTown.run.value=n;app.engine.career.finish();},n);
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
  await train(pass);
  const won=await read();assert.equal(won.step,'night_bag');
  assert.equal(won.stored.plays,1);assert.equal(won.stored.stars,1);
  assert.deepEqual(won.events,[{missionId:'night_shadow',value:0,ok:true,stars:0},{missionId:'night_shadow',value:pass,ok:true,stars:1}]);
  assert.equal((await read()).maps,0);
  assert.equal(await p.locator('#sfBeat').count(),0);
  assert.equal(await p.evaluate(()=>app.engine.targetMode),'heavy');
  assert.deepEqual(err,[]);
  const bagPass=Adventure.missions.find(x=>x.id==='night_bag').thresholds[0];
  await wait(()=>AdventureOldTown.run?.id==='night_bag'&&!!AdventureOldTown.run?.session);
  await p.evaluate(n=>{AdventureOldTown.run.value=n;app.engine.career.finish();},bagPass);
  await wait(()=>StoryScenes.playing==='dream_bag_break');
  await p.locator('dialog.dream-scene .dream-skip').tap();
  await wait(()=>StoryScenes.playing==='dream_apology');
  assert.equal((await read()).maps,0,'the bag-break film must chain to Bruno without the map');
  assert.equal(await p.locator('#sfBeat').count(),0);
  assert.deepEqual(err,[]);
  console.log('PASS saved Continue, failed Retry, Shadowboxing → Old Bag → Bruno without any forced Map');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
