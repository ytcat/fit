'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
  const mem=new Map(), store=new CareerStore({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)});
  const bag=process.argv.includes('--bag');
  const appleLifecycle=process.argv.includes('--apple-lifecycle');
  const naturalIntro=appleLifecycle||process.argv.includes('--natural-intro');
  if(appleLifecycle&&process.env.GOTR_MARKET_FAST==='1')throw Error('Apple lifecycle must warm and render the real City');
  const preFrameReload=process.argv.includes('--entry-before-frame');
  const resumeEntry=process.argv.includes('--entry-reload')||process.argv.includes('--entry-legacy');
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
  p.on('pageerror',err=>{errors.push(err.message);if(naturalIntro)console.error('Market browser error:',err.stack||err.message);});
  p.on('console',m=>{if(/market-return QA|free walk|Market street return/.test(m.text()) || naturalIntro && /dream|adventure venue|adventure|THREE.WebGL/.test(m.text()) && ['warning','error'].includes(m.type())) console.log(m.text());});
  await p.addInitScript(data=>{for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);localStorage.setItem('shadowbox-language','en');},[...mem]);
  if(appleLifecycle)await p.addInitScript(()=>{
    // Exercise Apple-specific policy under Chromium, not actual Safari.
    for(const [k,v] of Object.entries({platform:'iPhone',deviceMemory:undefined,
      userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit Version/26.0 Mobile Safari'})){
      Object.defineProperty(Navigator.prototype,k,{get:()=>v,configurable:true});
    }
  });
  const missingWolf=process.argv.includes('--missing-wolf');
  if(missingWolf)await p.route('**/assets/models/wolf/wolf_game.glb*',route=>route.abort());
  await p.goto('http://127.0.0.1:'+s.address().port+'/' +(appleLifecycle?'':'?gfx=low'),{waitUntil:'domcontentloaded',timeout:75000});
  const wait=(fn,to=90000)=>p.waitForFunction(fn,null,{timeout:to,polling:100});
  await wait(()=>window.app?.engine?.renderer&&window.FreeWalkTown&&window.ringfighterGame?.store?.current());
  if(process.env.GOTR_MARKET_FAST==='1')await p.evaluate(renderFight=>{
    const e=app.engine,old=FreeWalkTown.build,draw=e.renderer.render.bind(e.renderer);
    FreeWalkTown.build=(...a)=>{const t=old(...a);t.ready=async()=>true;return t;};
    e.renderer.render=(scene,camera)=>{if(StoryScenes.playing||e.renderer.getRenderTarget()||(renderFight&&e.arena?.fightView?.match))draw(scene,camera);};
  },!!process.env.GOTR_FANG_REVIEW);
  if(appleLifecycle)await p.evaluate(()=>{
    const api=FreeWalkTown,build=api.build,renderer=app.engine.renderer;
    const trace=window.appleMarketQA={builds:[],closes:[],draws:{},contextsLost:0};
    const rendered=renderer.render,ordinals=new WeakMap();
    trace.sameRenderer=()=>app.engine.renderer===renderer;
    renderer.domElement.addEventListener('webglcontextlost',()=>trace.contextsLost++);
    renderer.render=function(scene,camera){
      const result=rendered.apply(this,arguments),town=FreeWalk.qa.town;
      // The performance sample skips frame deltas at or over one second. Verify real submitted
      // draws on the active City scene/camera after readiness, even on throttled software GPUs.
      if(town?.scene===scene&&FreeWalk.qa.camera===camera&&!FreeWalk.snapshot()?.busy&&!renderer.getContext().isContextLost()){
        const ordinal=ordinals.get(town);
        if(ordinal)trace.draws[ordinal]=(trace.draws[ordinal]||0)+1;
      }
      return result;
    };
    api.build=(options)=>{
      const town=build(options),ordinal=trace.builds.length+1,close=town.dispose;
      ordinals.set(town,ordinal);
      trace.builds.push({ordinal,tier:town.tier,renderer:renderer===options.renderer});
      town.dispose=(...args)=>{
        const result=close.apply(town,args);
        trace.closes.push({ordinal,parked:api.parked,removed:!town.map.group.parent});
        return result;
      };
      return town;
    };
  });
  await p.locator('.first-menu [data-entry=adventure]').tap();await p.locator('.first-menu [data-adventure-action=continue]').tap();
  await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,appleLifecycle?150000:90000);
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
  if(preFrameReload)await p.evaluate(()=>{
    // Hold the actual first load on the initial document only. Reload drops
    // this harvester; the new document must be able to render the real film.
    const ready=CityAssets.ready.bind(CityAssets);
    CityAssets.ready=(...args)=>DreamScenes.playing==='dream_market_robbery'?
      new Promise(()=>{}):ready(...args);
  });
  await p.evaluate(()=>{
    window.mapDuringMarket=false;
    new MutationObserver(events=>{if(events.some(e=>[...e.addedNodes].some(n=>n.matches?.('dialog.game-home,.adv-live-map'))))window.mapDuringMarket=true;}).observe(document.body,{subtree:true,childList:true});
    const at=FreeWalk.qa.town.targets.market_stall;if(!FreeWalk.qa.teleport(at.x,at.z))throw Error('market destination not walkable');
  });
  if(preFrameReload){
    const key='gotr.market-film.'+person.id;
    await wait(()=>DreamScenes.playing==='dream_market_robbery'&&DreamScenes.debug?.phase==='load',120000);
    assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),key),'pending');
    await p.reload({waitUntil:'domcontentloaded',timeout:75000});
    await wait(()=>DreamScenes.playing==='dream_market_robbery'&&DreamScenes.debug?.phase==='play',120000);
    await p.waitForFunction(k=>sessionStorage.getItem(k)==='shown',key,{timeout:90000});
    assert.equal(await p.evaluate(()=>!!AdventureOldTown.run),false);
    await p.locator('dialog.dream-scene[open] .dream-skip').tap({timeout:60000});
    await wait(()=>AdventureOldTown.run?.id==='market_robber'&&!!app.engine.arena.fightView,120000);
    assert.deepEqual(await p.evaluate(()=>[ringfighterGame.store.current().id,ringfighterGame.store.wallet().coins]),[person.id,store.wallet().coins]);
    assert.deepEqual(errors,[]);
    console.log('PASS pending pre-frame Market reload auto-replays once before the playable Fang bout');
    return;
  }
  await wait(()=>DreamScenes.playing==='dream_market_robbery'&&DreamScenes.debug?.phase==='play',120000);
  assert.equal(await p.evaluate(()=>!!AdventureOldTown.run||window.mapDuringMarket),false,'start with the movie; never open a map or start the bout under it');
  if(appleLifecycle){
    const first=await p.evaluate(()=>({build:appleMarketQA.builds[0],closes:appleMarketQA.closes,parked:FreeWalkTown.parked}));
    assert.deepEqual(first,{build:{ordinal:1,tier:'high',renderer:true},closes:[{ordinal:1,parked:null,removed:true}],parked:null},
      'entering the real robbery film destroys instead of parking the High City');
  }
  if(resumeEntry){
    await p.waitForFunction(k=>sessionStorage.getItem(k)==='shown','gotr.market-film.'+person.id,{timeout:90000});
    const evidence=await p.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,
      entry:FreeWalk.marketArrived(),kind:JSON.parse(sessionStorage.getItem('gotr.adventure.handoff')||'null')?.kind}));
    assert.deepEqual(evidence,{id:person.id,coins:store.wallet().coins,entry:true,kind:'market-entry'});
    const legacy=process.argv.includes('--entry-legacy');
    if(legacy)await p.evaluate(()=>sessionStorage.removeItem('gotr.adventure.handoff'));
    await p.reload({waitUntil:'domcontentloaded',timeout:75000});
    if(legacy){
      await p.locator('.first-menu [data-entry=adventure]').tap();
      await p.locator('.first-menu [data-adventure-action=continue]').tap();
    }
    const fight=p.locator('#sfBeat .sf-beat-main');
    await fight.waitFor({timeout:125000});
    assert.equal(await p.evaluate(()=>StoryScenes.playing),null,'Continue cannot auto-replay the interrupted film');
    const recovery=p.locator('dialog[data-market-prompt="true"][open]');
    assert.equal(await recovery.evaluate(d=>d.matches(':modal')),true,'recovery must own input and isolate the gym HUD');
    assert.equal(await recovery.evaluate(d=>getComputedStyle(d).backgroundColor),'rgb(20, 29, 36)');
    assert.equal(await p.locator('#gameModes').evaluate(e=>getComputedStyle(e).visibility),'hidden');
    assert.equal(await p.locator('#fighterPad').isVisible(),false);
    const replay=recovery.getByRole('button',{name:'Watch market scene ▶',exact:true});
    await replay.waitFor({state:'visible'});
    if(legacy){
      await replay.tap();
      await wait(()=>DreamScenes.playing==='dream_market_robbery'&&DreamScenes.debug?.phase==='play',120000);
      assert.equal(await recovery.count(),0);
      assert.equal(await p.evaluate(()=>!!AdventureOldTown.run),false,'replay restores the film before the bout');
      await p.locator('dialog.dream-scene[open] .dream-skip').tap({timeout:60000});
    }else await fight.tap();
    await wait(()=>AdventureOldTown.run?.id==='market_robber'&&!!app.engine.arena.fightView,120000);
    const saved=await p.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,
      wins:ringfighterGame.store.game().adventure.story.done.filter(x=>x==='market_robber').length,
      home:!!document.querySelector('.first-menu[open],dialog.game-home[open]')}));
    assert.deepEqual(saved,{id:person.id,coins:store.wallet().coins,wins:0,home:false});
    assert.deepEqual(errors,[]);
    console.log('PASS Market ring -> interrupted film -> same saved career and playable Fang',legacy?'legacy Continue':'reload checkpoint');
    return;
  }
  const introAt=Date.now();
  if(naturalIntro)await p.evaluate(()=>{
    const state=window.marketNaturalTrace={start:performance.now(),checkpoints:[]};
    const dialog=document.querySelector('dialog.dream-scene[open]');
    new MutationObserver((events,observe)=>{
      if(dialog?.isConnected&&dialog.open)return;
      state.checkpoints.push({atMs:Math.round(performance.now()-state.start),hook:'cinematic-closed'});
      observe.disconnect();
    }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
    for(const event of ['error','unhandledrejection'])window.addEventListener(event,e=>{
      state.checkpoints.push({atMs:Math.round(performance.now()-state.start),hook:event,message:String(e.message||e.reason?.stack||e.reason)});
    },{once:true});
  });
  if(!naturalIntro)await p.locator('dialog.dream-scene .dream-skip').evaluate(e=>e.click());
  try{await wait(()=>AdventureOldTown.run?.id==='market_robber'&&!!app.engine.arena.fightView,naturalIntro?240000:90000);}
  catch(error){
    if(!naturalIntro)throw error;
    const playback=await p.evaluate(()=>({
      film:DreamScenes.playing,phase:DreamScenes.debug?.phase,t:DreamScenes.debug?.t,
      graphicsLost:app.engine.renderer.getContext().isContextLost(),visible:document.visibilityState,
      trace:window.marketNaturalTrace,mode:app.engine.targetMode,bout:AdventureOldTown.run?.id||null,
      venue:ringfighterGame.store.game().venue,matchPhase:app.engine.arena?.fightView?.match?.phase??null,
      next:FreeWalk.storyPlan()?.step,walk:FreeWalk.snapshot()?.walk??null,map:!!window.mapDuringMarket,
      dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>[d.className,d.querySelector('h1,h2,h3')?.textContent]),
      notice:document.querySelector('.game-toast,.adv-toast,.fw-notice')?.textContent
    }));
    throw new Error('Natural Market film did not reach Fang: '+JSON.stringify({playback,errors}),{cause:error});
  }
  const goal=p.locator('#storyFightHud #advGoal');
  await goal.waitFor({state:'visible'});
  assert.match(await goal.locator('.adv-goal-text').innerText(),/The robber/i,'Fang still has the player objective');
  assert.equal(await goal.locator('.adv-goal-quit').count(),0,'the live Fang objective must not mount a map exit');
  console.log('Fang objective visible without the map-exit shortcut');
  if(naturalIntro)console.log('Natural Market film reached native Fang bout',Date.now()-introAt,'ms');
  if(process.argv.includes('--authored-wolf')||missingWolf){
    const look=await p.evaluate(()=>{
      const opponent=app.engine.arena.rabbit,model=opponent?.fangModel;
      const pose=model&&FangModel.probe(opponent);
      return {sameCombatRig:opponent===StoryCast.rig('fang'),
        wear:opponent?.castWear,authored:!!model,legacyBind:!!model?.fightBind,
        parentMatches:!!model&&model.scene.parent===opponent.root,
        stockHidden:opponent?.skin.layers.mask===(1<<31),
        fists:pose?Object.values(pose.arms).map(arm=>arm.off):null,
        jacketHidden:model?.parts?.jacket?.every(o=>!o.visible)??null,
        underVisible:model?.parts?.under?.every(o=>o.visible)??null};
    });
    assert.ok(look.sameCombatRig&&look.wear==='fight',JSON.stringify(look));
    assert.equal(look.authored,!missingWolf,JSON.stringify(look));
    assert.equal(look.stockHidden,!missingWolf,JSON.stringify(look));
    if(!missingWolf)assert.ok(look.parentMatches&&look.jacketHidden&&look.underVisible&&look.fists?.every(d=>d<.07),JSON.stringify(look));
    console.log('Market opponent visual and original combat rig:',JSON.stringify(look));
    if(process.env.GOTR_FANG_REVIEW){
      await wait(()=>app.engine.arena.fightView?.match?.phase==='round',60000);
      await p.screenshot({path:process.env.GOTR_FANG_REVIEW+'-fight.png'});
      assert.equal(look.legacyBind,true,'candidate renders approved Wolf with the fight-only bind');
      if(process.env.GOTR_FANG_REVIEW_ONLY==='1'){
        assert.deepEqual(errors,[]);
        console.log('PASS rendered phone-sized Fang bout with exact skin and legacy pose binding');
        return;
      }
    }
  }
  await p.evaluate(()=>{const v=app.engine.arena.fightView;v.match.finish(v.careerEntry.species,'KO',true);});
  await wait(()=>DreamScenes.playing==='dream_market_reward'&&DreamScenes.debug?.phase==='play',120000);
  const fault=process.argv.includes('--fault-once');
  const legacyMarketRetry=process.argv.includes('--legacy-reload-fault');
  const reload=legacyMarketRetry||process.argv.includes('--reload-fault');
  if(reload){
    const reward=await p.evaluate(()=>({
      profile:ringfighterGame.store.current().id, coins:ringfighterGame.store.wallet().coins,
      checkpoint:JSON.parse(sessionStorage.getItem('gotr.adventure.handoff')||'null')
    }));
    assert.equal(reward.checkpoint?.kind,'market');
    const victoryMarker='gotr.adv.market-victory.'+reward.profile;
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),victoryMarker),'1','a saved Market win owns its pending film');
    if(legacyMarketRetry)await p.evaluate(k=>localStorage.removeItem(k),victoryMarker);
    await p.addInitScript(()=>{
      if(performance.getEntriesByType('navigation')[0]?.type!=='reload')return;
      Object.defineProperty(window,'FreeWalkTown',{configurable:true,set(townApi){
        Object.defineProperty(window,'FreeWalkTown',{configurable:true,writable:true,value:townApi});
        window.marketBootBuilds=[];
        const build=townApi.build;
        townApi.build=options=>{
          const town=build(options);window.marketBootBuilds.push(options.quality);
          if(window.marketBootBuilds.length===1)town.ready=async()=>false;
          return town;
        };
      }});
    });
    await p.reload({waitUntil:'domcontentloaded',timeout:75000});
    if (!legacyMarketRetry) {
      await wait(()=>DreamScenes.playing==='dream_market_reward'&&DreamScenes.debug?.phase==='play',120000);
      assert.deepEqual(await p.evaluate(()=>window.marketBootBuilds),[],'replay the saved film before returning to the city');
      await p.locator('dialog.dream-scene[open] .dream-skip').tap({timeout:60000});
      await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,150000);
      const restored=await p.evaluate(k=>{
        const store=ringfighterGame.store, a=store.game().adventure, p=FreeWalk.snapshot().s, target=FreeWalk.qa.town.targets.market_stall;
        return {profile:store.current().id,coins:store.wallet().coins,builds:window.marketBootBuilds,
          next:FreeWalk.storyPlan().step,winCount:a.story.done.filter(x=>x==='market_robber').length,
          nearMarket:Math.hypot(p.x-target.x,p.z-target.z)<6,pending:localStorage.getItem(k),
          home:!!document.querySelector('dialog.first-menu[open]'),map:!!document.querySelector('.adv-live-map,dialog.game-home[open]')};
      },victoryMarker);
      assert.deepEqual(restored,{profile:reward.profile,coins:reward.coins,builds:['low','low'],next:'buy_heavy_bag',
        winCount:1,nearMarket:true,pending:null,home:false,map:false});
      assert.deepEqual(errors,[]);
      console.log('PASS saved Market reward plays before automatic low-tier retry; one win, same wallet and Otto objective');
      return;
    }
    const dialog=p.getByRole('dialog',{name:'Adventure',exact:true});
    await dialog.getByText('The city view could not restart. Your progress is saved.').waitFor({timeout:125000});
    assert.equal(await p.locator('dialog.free-walk[open]').count(),0,'no failed city dialog behind Retry');
    await dialog.getByRole('button',{name:'Retry',exact:true}).tap();
    await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,120000);
    await dialog.waitFor({state:'hidden',timeout:15000});
    const actual=await p.evaluate(()=>{
      const store=ringfighterGame.store,a=store.game().adventure;
      return {profile:store.current().id,coins:store.wallet().coins,builds:window.marketBootBuilds,
        next:FreeWalk.storyPlan().step,winCount:a.story.done.filter(x=>x==='market_robber').length,
        home:!!document.querySelector('.first-menu[open]'),
        map:!!document.querySelector('.adv-live-map,dialog.game-home[open]')};
    });
    assert.deepEqual(actual,{profile:reward.profile,coins:reward.coins,builds:['low','low'],
      next:'buy_heavy_bag',winCount:1,home:false,map:false});
    assert.deepEqual(errors,[]);
    console.log('PASS native Retry after same-tab reload during Market reward, same wallet and Otto objective');
    return;
  }
  const paid=await p.evaluate(()=>({
    coins:ringfighterGame.store.wallet().coins,
    checkpoint:JSON.parse(sessionStorage.getItem('gotr.adventure.handoff')||'null')
  }));
  // Inject one realistic town warm-up failure at the native market-return edge,
  // not a fake successful open or direct story transition.
  if(fault)await p.evaluate(sampleSoftwareFrames=>{
    window.marketReturnBuilds=[];
    window.marketReturnMarks=[];
    const mark=step=>{window.marketReturnMarks.push([step, Math.round(performance.now())]);console.log('market-return QA '+step);};
    const old=FreeWalkTown.build, prepare=FreeWalkTown.prepare;
    FreeWalkTown.prepare=(...args)=>{
      mark('prepare start');
      return Promise.resolve(prepare(...args)).finally(()=>mark('prepare settled'));
    };
    FreeWalkTown.build=(options)=>{
      window.marketReturnBuilds.push(options.quality);
      mark('build start '+options.quality);
      const town=old(options);
      mark('build returned '+options.quality);
      const ready=town.ready.bind(town);
      town.ready=async(...args)=>{
        mark('ready start '+options.quality);
        if(window.marketReturnBuilds.length===1){mark('first warm-up failed (fixture)');return false;}
        return Promise.resolve(ready(...args)).finally(()=>mark('ready settled '+options.quality));
      };
      return town;
    };
    if(sampleSoftwareFrames){
      // Render a real reward-film frame at a capped frame interval on the software runner only.
      // Do not change its clock, hold/advance/touch semantics, any offscreen warm-up,
      // or any rendering from the moment the reward film is released.
      const renderer=app.engine.renderer, render=renderer.render;
      let frame=0;
      renderer.render=function(scene,camera){
        if(DreamScenes.playing==='dream_market_reward'&&DreamScenes.debug?.phase==='play'&&!this.getRenderTarget()){
          if(frame++%6!==0)return;
        }
        return render.call(this,scene,camera);
      };
    }
  },process.env.GOTR_MARKET_SAMPLE_SOFTWARE==='1');
  if(fault){
    // The Market reward is a conversation: play all six held lines
    // using actual touchscreen taps before its authored outro.
    const scene=require('../../adventure/story/market-core.js').scenes.dream_market_reward;
    const holds=scene.lines.flatMap((line,i)=>line.hold?[i]:[]);
    assert.equal(holds.length,6);
    for(const i of holds){
      await p.waitForFunction(i=>{
        const state=DreamScenes.debug;
        return state?.id==='dream_market_reward'&&state.phase==='play'&&state.waiting&&state.lineIndex===i&&state.ack<i;
      },i,{timeout:230000,polling:100}).catch(async cause=>{
        const state=await p.evaluate(()=>{const v=DreamScenes.debug;return v&&{id:v.id,phase:v.phase,t:v.t,waiting:v.waiting,lineIndex:v.lineIndex,ack:v.ack,graphicsLost:!!v.graphicsLost};});
        throw new Error('Market held subtitle '+i+' not reached: '+JSON.stringify(state),{cause});
      });
      await p.touchscreen.tap(196,398);
      await p.waitForFunction(i=>DreamScenes.debug?.ack===i,i,{timeout:12000});
      console.log('Acknowledged Market reward subtitle by touch',i);
    }
  }else await p.locator('dialog.dream-scene .dream-skip').evaluate(e=>e.click());
  try{await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,fault?150000:120000);}
  catch(error){
    const actual=await p.evaluate(()=>({
      builds:window.marketReturnBuilds, marks:window.marketReturnMarks,
      film:DreamScenes.playing, visibility:document.visibilityState,
      loader:document.querySelector('.fw-notice')?.textContent,
      mapLoaded:!!window.GlorylandMap?.build,
      contextLost:app.engine.renderer.getContext().isContextLost(),
      city:FreeWalk.snapshot(),
      dialog:[...document.querySelectorAll('dialog[open]')].map(d=>d.className)
    }));
    throw new Error('Market did not reopen: '+JSON.stringify(actual),{cause:error});
  }
  if(fault){
    const actual=await p.evaluate(()=>({
      builds:window.marketReturnBuilds, coins:ringfighterGame.store.wallet().coins,
      checkpoint:sessionStorage.getItem('gotr.adventure.handoff'),
      cityCount:document.querySelectorAll('dialog.free-walk[open]').length
    }));
    assert.equal(paid.checkpoint?.kind,'market','real same-tab market recovery checkpoint exists during the reward film');
    assert.equal(actual.builds.length,2,'the failed run must close before the one low-graphics retry');
    assert.equal(actual.builds[1],'low');
    assert.equal(actual.coins,paid.coins,'the Market reward is not paid twice');
    assert.equal(actual.checkpoint,null,'clear the recovery marker only on a playable city');
    assert.equal(actual.cityCount,1);
  }
  const a=await p.evaluate(()=>({where:FreeWalk.snapshot().s,next:FreeWalk.storyPlan().step,profile:ringfighterGame.store.current().id,market:FreeWalk.qa.town.targets.market_stall,openedMap:window.mapDuringMarket,home:!!document.querySelector('.first-menu[open]'),done:ringfighterGame.store.game().adventure.story.done.filter(x=>x==='market_robber')}));
  assert.equal(a.profile,person.id);assert.equal(a.next,'buy_heavy_bag');assert.equal(a.openedMap,false);assert.equal(a.home,false);assert.ok(Math.hypot(a.where.x-a.market.x,a.where.z-a.market.z)<6);assert.deepEqual(a.done,['market_robber']);assert.deepEqual(errors,[]);
  if(appleLifecycle){
    try{
      await wait(()=>appleMarketQA.draws[2]>=3,120000);
    }catch(error){
      const diagnostic=await p.evaluate(()=>({draws:appleMarketQA.draws,city:FreeWalk.snapshot(),
        builds:appleMarketQA.builds,contextLost:app.engine.renderer.getContext().isContextLost()}));
      throw new Error('Fresh Market City did not submit three playable draws: '+JSON.stringify(diagnostic),{cause:error});
    }
    const proved=await p.evaluate(()=>({builds:appleMarketQA.builds,closes:appleMarketQA.closes,
      sameRenderer:appleMarketQA.sameRenderer(),contextsLost:appleMarketQA.contextsLost,
      parked:FreeWalkTown.parked,coins:ringfighterGame.store.wallet().coins,
      recovery:sessionStorage.getItem('gotr.adventure.handoff')}));
    assert.deepEqual(proved,{builds:[{ordinal:1,tier:'high',renderer:true},{ordinal:2,tier:'high',renderer:true}],
      closes:[{ordinal:1,parked:null,removed:true}],sameRenderer:true,contextsLost:0,parked:null,
      coins:paid.coins,recovery:null});
    console.log('PASS Apple-policy High City destroyed before robbery; fresh High City draws after Fang, same renderer/profile/wallet',JSON.stringify(proved));
  }
  console.log('PASS actual Market walk -> robbery film -> Fang -> reward film -> direct Market walk to Otto',JSON.stringify(a));
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
