'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
  const mem=new Map(), store=new CareerStore({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)});
  const bag=process.argv.includes('--bag');
  const person=await store.withWrite(()=>store.create('Disposable Market Handoff'));
  for(const step of ['dream_arrival','dream_gym_talk','first_brick','clean_gym','night_shadow','night_bag','dream_apology',...(bag?['market_robber','buy_heavy_bag']:[])]){
    const m=A.missions.find(v=>v.id===step);
    const req=step==='clean_gym'?{adventure:'gym-delivery',pairs:12,play:1}:m?{adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:step==='market_robber'?{outcome:'won'}:{})};
    const r=await store.actionAsync({type:'adventure',...req});assert.ok(r.ok,step+': '+JSON.stringify(r));
  }
  mem.set('gotr.active.adventure',person.id);mem.set('gotr.adv.intro.'+person.id,'1');
  // A legacy "seen" bit did not certify the movie completed. Old saves still need the story before the first Fang bout.
  mem.set(person.scopedStory?'gotr-scene-'+person.id+':dream_market_robbery':'gotr-scene-dream_market_robbery','1');
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.addInitScript(data=>{for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);localStorage.setItem('shadowbox-language','en');},[...mem]);
  await p.goto('http://127.0.0.1:'+s.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:75000});
  const wait=(fn,to=90000)=>p.waitForFunction(fn,null,{timeout:to,polling:100});
  await wait(()=>window.app?.engine?.coach?.anatomy&&window.FreeWalkTown&&window.ringfighterGame?.store?.current());
  if(process.env.GOTR_MARKET_FAST==='1')await p.evaluate(()=>{
    const e=app.engine,old=FreeWalkTown.build,draw=e.renderer.render.bind(e.renderer);
    FreeWalkTown.build=(...a)=>{const t=old(...a);t.ready=async()=>true;return t;};
    e.renderer.render=(scene,camera)=>{if(StoryScenes.playing||e.renderer.getRenderTarget())draw(scene,camera);};
  });
  await p.locator('.first-menu [data-entry=adventure]').tap();await p.locator('.first-menu [data-adventure-action=continue]').tap();
  await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
  assert.equal(await p.evaluate(()=>FreeWalk.storyPlan().step),bag?'bag_drill':'market_robber');
  if(bag){
    await p.evaluate(()=>{
      const go=StoryScenes.play;
      StoryScenes.play=(id,o)=>{if(id==='bag_duo'){window.qaBagLaunch=true;return true;}return go(id,o);};
      const at=FreeWalk.qa.town.targets.bruno;if(!FreeWalk.qa.teleport(at.x,at.z))throw Error('Bruno destination not walkable');
    });
    await wait(()=>DreamScenes.playing==='dream_new_bag'&&DreamScenes.debug?.phase==='play',120000);
    await p.locator('dialog.dream-scene .dream-skip').evaluate(e=>e.click());
    await wait(()=>window.qaBagLaunch&&JSON.parse(sessionStorage.getItem('gotr.adventure.handoff'))?.kind==='bag',60000);
    await p.reload({waitUntil:'domcontentloaded',timeout:75000});
    await wait(()=>StoryScenes.playing==='bag_duo',120000);
    const got=await p.evaluate(()=>({profile:ringfighterGame.store.current().id,home:!!document.querySelector('.first-menu[open]'),drill:ringfighterGame.store.game().adventure.missions.bag_drill||null}));
    assert.deepEqual(got,{profile:person.id,home:false,drill:null});
    await p.evaluate(async()=>{
      const store=ringfighterGame.store,m=AdventureProgress.missions.find(q=>q.id==='bag_drill');
      const result=await store.actionAsync({type:'adventure',adventure:'mission',missionId:m.id,measured:{[m.metric]:m.thresholds[0]}});
      if(!result.ok)throw Error(result.error);
      // Exercise the rendered drill's own finish callback using a disposable passing result.
      StoryScenes.debug.finish({skipped:false,mission:result});
    });
    await wait(()=>DreamScenes.playing==='dream_mitts_intro',95000);
    assert.equal(await p.evaluate(()=>FreeWalk.playing||!!document.querySelector('.first-menu[open],dialog.game-home[open]')),false);
    assert.deepEqual(errors,[]);console.log('PASS Pip/new bag -> interrupted live drill -> same gym and fight-prep film, no city or Home');return;
  }
  await p.evaluate(()=>{
    window.mapDuringMarket=false;
    new MutationObserver(events=>{if(events.some(e=>[...e.addedNodes].some(n=>n.matches?.('dialog.game-home,.adv-live-map'))))window.mapDuringMarket=true;}).observe(document.body,{subtree:true,childList:true});
    const at=FreeWalk.qa.town.targets.market_stall;if(!FreeWalk.qa.teleport(at.x,at.z))throw Error('market destination not walkable');
  });
  await wait(()=>DreamScenes.playing==='dream_market_robbery'&&DreamScenes.debug?.phase==='play',120000);
  assert.equal(await p.evaluate(()=>!!AdventureOldTown.run||window.mapDuringMarket),false,'start with the movie; never open a map or start the bout under it');
  await p.locator('dialog.dream-scene .dream-skip').evaluate(e=>e.click());
  await wait(()=>AdventureOldTown.run?.id==='market_robber'&&!!app.engine.arena.fightView);
  await p.evaluate(()=>{const v=app.engine.arena.fightView;v.match.finish(v.careerEntry.species,'KO',true);});
  await wait(()=>DreamScenes.playing==='dream_market_reward'&&DreamScenes.debug?.phase==='play',120000);
  await p.locator('dialog.dream-scene .dream-skip').evaluate(e=>e.click());
  await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,120000);
  const a=await p.evaluate(()=>({where:FreeWalk.snapshot().s,next:FreeWalk.storyPlan().step,profile:ringfighterGame.store.current().id,market:FreeWalk.qa.town.targets.market_stall,openedMap:window.mapDuringMarket,home:!!document.querySelector('.first-menu[open]'),done:ringfighterGame.store.game().adventure.story.done.filter(x=>x==='market_robber')}));
  assert.equal(a.profile,person.id);assert.equal(a.next,'buy_heavy_bag');assert.equal(a.openedMap,false);assert.equal(a.home,false);assert.ok(Math.hypot(a.where.x-a.market.x,a.where.z-a.market.z)<6);assert.deepEqual(a.done,['market_robber']);assert.deepEqual(errors,[]);
  console.log('PASS actual Market walk -> robbery film -> Fang -> reward film -> direct Market walk to Otto',JSON.stringify(a));
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
