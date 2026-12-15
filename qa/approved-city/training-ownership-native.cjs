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
  await wait(()=>window.ringfighterGame?.store.current()&&window.app?.engine?.renderer&&window.AdventureOldTown);
  // This scenario enters the saved activity programmatically, bypassing the real menu entry.
  assert.equal(await p.evaluate(()=>app.engine.ensureTrainingBoxer()),true,'load the activity fixture through the real lazy initializer');
  assert.equal(await p.evaluate(()=>Boolean(app.engine.coach?.anatomy)),true);
  const heldVenue=process.argv.includes('--during-venue');
  assert.equal(await p.evaluate(heldVenue=>{
   const g=ringfighterGame,r=app.engine.renderer;
   r.render=()=>{};r.compile=()=>{};
   document.querySelectorAll('dialog[open]').forEach(d=>d.close());
   window.resultsQA={map:0,events:[]};
   addEventListener('adventure-mission-result',e=>resultsQA.events.push(e.detail));
   const render=AdventureUI.render;
   AdventureUI.render=ctx=>{resultsQA.map++;const orig=window.GlorylandMap;window.GlorylandMap=undefined;try{return render(ctx);}finally{window.GlorylandMap=orig;}};
   const change=heldVenue?a=>new Promise(resolve=>window.qaReleaseVenue=()=>g.store.actionAsync(a).then(resolve)):g.store.actionAsync.bind(g.store);
   return AdventureOldTown.before({store:g.store,change,startFight:g.startFight,startTraining:g.startTraining},'night_shadow',{walked:true});
  },heldVenue),true);
  // Hold only a mistakenly requested overview, never the regular training/DOM path.
  await p.route('**/adventure/gloryland-map.js*',async route=>{await new Promise(r=>setTimeout(r,8000));await route.abort().catch(()=>{});});
  await p.locator('#sfBeat .sf-beat-main').tap({timeout:60000});
  if(heldVenue){
    await wait(()=>!!window.qaReleaseVenue);
    await p.evaluate(()=>GameMainMenu.options());
    await p.locator('.game-player-options [data-option=home]').tap({timeout:10000});
    await p.evaluate(()=>window.qaReleaseVenue());
    await p.waitForTimeout(2300);
    assert.ok(await p.locator('dialog.first-menu[open]').isVisible());
    assert.deepEqual(await p.evaluate(()=>({run:!!AdventureOldTown.run,training:!!app.engine.career.active,film:StoryScenes.playing,result:!!document.querySelector('.sf-gym-result'),map:resultsQA.map})),{run:false,training:false,film:null,result:false,map:0});
    assert.deepEqual(err,[]);console.log('PASS a held venue write cannot start training after Home');return;
  }
  await wait(()=>AdventureOldTown.run?.id==='night_shadow'&&!!AdventureOldTown.run?.session);
  const mode=process.argv.includes('--during-save')?'during-save':'during-delay';
  await p.evaluate(({mode,goal})=>{
    if(mode==='during-save'){
      const store=ringfighterGame.store, original=store.actionAsync.bind(store);
      store.actionAsync=a=>{
        if(a.type!=='adventure'||a.adventure!=='mission')return original(a);
        window.qaSaveWaiting=true;
        return new Promise(resolve=>window.qaResolveSave=()=>original(a).then(resolve));
      };
    }
    AdventureOldTown.run.value=goal;
    app.engine.career.finish();
  },{mode,goal:Adventure.missions.find(x=>x.id==='night_shadow').thresholds[0]});
  if(mode==='during-save'){
    await wait(()=>window.qaSaveWaiting===true);
  }else{
    await wait(()=>resultsQA.events.length===1);
  }
  await p.evaluate(()=>GameMainMenu.options());
  await p.locator('.game-player-options [data-option=home]').tap({timeout:10000});
  if(mode==='during-save')await p.evaluate(()=>window.qaResolveSave());
  await p.waitForTimeout(2300);
  assert.ok(await p.locator('dialog.first-menu[open]').isVisible(),'Home must stay open after the old training callback');
  const state=await p.evaluate(()=>({
    story:StoryScenes.playing,result:!!document.querySelector('.sf-gym-result'),map:resultsQA.map,active:!!AdventureOldTown.run,
    plays:ringfighterGame.store.game().adventure.missions.night_shadow?.plays,
  }));
  assert.deepEqual(state,{story:null,result:false,map:0,active:false,plays:1});
  assert.deepEqual(err,[]);
  console.log('PASS explicit Home survives stale training completion',mode);
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
