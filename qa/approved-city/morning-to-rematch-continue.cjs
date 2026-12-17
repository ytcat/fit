'use strict';
// Verify ordinary Continue from a disposable end-of-chapter gym save, not a full playthrough.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const loss=process.argv.includes('--loss'), baseline=process.argv.includes('--baseline');
  const reloadFilm=process.argv.includes('--reload-rematch-film');
 const target=loss||reloadFilm||process.argv.includes('--after-warmup')?'brick':'morning_prep';
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const data=new Map(), s=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await s.withWrite(()=>s.create('Disposable rematch checkpoint'));
  for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf(target))]){
   const m=A.missions.find(x=>x.id===step), req=step==='clean_gym'?{adventure:'gym-delivery',pairs:12,play:1}:m?{adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:['market_robber','docks_fight'].includes(step)?{outcome:'won'}:{})};
   const r=await s.actionAsync({type:'adventure',...req});assert.ok(r.ok,step+': '+r.error);
  }
  const id=s.current().id,x=158.93,z=-113.87,ry=Math.PI;
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),JSON.stringify({x,z,ry,t:Date.now()}));
  data.set(C.walkKey(id),JSON.stringify({step:'fair_back_gym',phase:'arrived',open:false,x,z,ry,t:Date.now()}));
  await p.addInitScript(data=>{for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v); localStorage.setItem('shadowbox-language','en');},[...data]);
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>p.waitForFunction(fn,arg,{timeout:90000,polling:150});
  await wait(()=>window.app?.engine?.renderer&&window.FreeWalkTown&&window.ringfighterGame?.store?.current());
  const save=()=>p.evaluate(()=>{
   const store=ringfighterGame.store,g=store.game();
   return {id:store.current().id,coins:store.wallet().coins,gear:g.ledger.filter(t=>t.gearId==='heavy_bag'),story:g.adventure.story,result:g.adventure.missions.morning_prep??null,plan:FreeWalk.storyPlan().step};
  });
  const paceSoftware=async()=>{if(process.env.GOTR_REMATCH_SOFTWARE==='1')await p.evaluate(()=>{
   // Use the actual game scene, physics and controls; the CPU-only runner
   // need not draw every full arena frame to verify the next story owner.
   let turn=0;
   const r=app.engine.renderer,draw=r.render.bind(r);
   r.render=(...args)=>{if((turn++%12)===0)return draw(...args);};
  });};
  await paceSoftware();
  const continueSaved=async()=>{
   await p.locator('.first-menu [data-entry=adventure]').tap({timeout:30000});
   await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:30000});
  };
  const before=await save();assert.equal(before.plan,target);assert.equal(before.id,id);
  await continueSaved();
  if(reloadFilm){
   await wait(()=>DreamScenes.playing==='dream_fight_night');
   await p.reload({waitUntil:'domcontentloaded',timeout:90000});
   await wait(()=>window.app?.engine?.renderer&&window.ringfighterGame?.store?.current());
   await paceSoftware();
   await continueSaved();
   await wait(()=>DreamScenes.playing==='dream_fight_night'||document.querySelector('#sfBeat .sf-beat-main')||FreeWalk.playing);
   const state=await p.evaluate(()=>({film:DreamScenes.playing,street:FreeWalk.playing,prompt:!!document.querySelector('#sfBeat .sf-beat-main')}));
   assert.deepEqual(state,{film:'dream_fight_night',street:false,prompt:false},'interrupted rematch opening must replay after Continue');
  }
  await p.waitForFunction(()=>StoryScenes.playing||AdventureOldTown.run||document.querySelector('#sfBeat')||FreeWalk.playing,null,{timeout:60000,polling:150});
  const handoff=await p.evaluate(()=>({film:DreamScenes.playing,run:AdventureOldTown.run?.id,city:!!FreeWalk.playing,main:document.querySelector('#sfBeat .sf-beat-main')?.textContent}));
  console.log('Continue at',target,handoff);
  assert.equal(handoff.city,false,'same-gym adventure checkpoint must not detour to street');
  if(handoff.main)await p.locator('#sfBeat .sf-beat-main').tap({timeout:30000});
  if(await p.evaluate(()=>DreamScenes.playing==='dream_fight_night'))await p.locator('dialog.dream-scene[open] .dream-skip').tap({timeout:30000});
  await p.waitForFunction(step=>AdventureOldTown.run?.id===step&&(step==='brick'?app.engine.arena?.fightView?.match&&!app.engine.arena.fightView.match.result:app.engine.career.active?.mode==='pads'),target,{timeout:90000,polling:150});
  const after=await save();assert.deepEqual(after,before);assert.deepEqual(errors,[]);
  console.log('PASS real Continue reaches gym activity',target);
  if(loss){
   const home=p.locator('dialog.first-menu[open]');
   const again=p.locator('#sfBeat .sf-beat-main');
   const handoff=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('gotr.adventure.handoff'))?.kind??null);
   const actualBout=()=>wait(()=>AdventureOldTown.run?.id==='brick'&&AdventureOldTown.run.rematch&&AdventureOldTown.run.view===app.engine.arena?.fightView&&app.engine.arena?.fightView?.careerEntry?.opponentName==='Brick'&&!app.engine.arena.fightView.match.result);
   await actualBout();
   assert.equal(await handoff(),'brick-rematch');
   await p.evaluate(()=>{
    const e=app.engine,v=e.arena.fightView,m=v.match;
    m.finish(v.careerEntry.species==='lion'?'rabbit':'lion','KO');
    m.phaseTime=3.3;e.career.onFight(v);
   });
   await wait(()=>document.querySelector('#sfBeat .sf-beat-main')?.textContent?.includes('Retry'));
   const afterLoss=await save();
   assert.equal(afterLoss.id,id);assert.equal(afterLoss.plan,'brick');
   assert.equal(await handoff(),baseline?null:'brick-rematch');
   await p.reload({waitUntil:'domcontentloaded',timeout:90000});
   await wait(()=>!!window.app?.engine?.renderer&&!!window.ringfighterGame?.store?.current());
   await paceSoftware();
   if(baseline){
    await home.waitFor({timeout:90000});
    assert.equal(await again.count(),0);
    console.log('BASELINE: a real rematch loss clears recovery; same-tab reload lands at Home');
    await continueSaved();
   }
   await again.waitFor({timeout:90000});
   assert.equal(await home.count(),0);
   assert.match(await again.textContent(),/Fight/);
   assert.equal(await p.evaluate(()=>FreeWalk.playing),false);
   assert.deepEqual(await save(),afterLoss);
   await again.tap({timeout:30000});await actualBout();
   assert.equal(await handoff(),'brick-rematch');
   assert.deepEqual(await save(),afterLoss);
   console.log('PASS real Brick rematch can restart after defeat/reload; same save and no street detour');
  }

  if(process.argv.includes('--play-warmup')){
   assert.equal(target,'morning_prep');
   const controls={jab:'[data-pad=jab]',cross:'[data-pad=cross]',high_guard:'[data-dir=up]',body_guard:'[data-dir=down]',hook:'[data-pad=hook]',uppercut:'[data-pad=uppercut]',slip:'[data-dir=up]',duck:'[data-dir=down]'};
   const stop=Date.now()+160000;let last=null;
   while(Date.now()<stop){
    const state=await p.evaluate(()=>{
     const r=AdventureOldTown.run,v=r?.caller?.view(),now=document.querySelector('#advCalls .adv-call-now');
     return {t:v?.t,value:v?.value,calls:v?.calls,at:v?.at,chip:now?.className.match(/adv-call-(jab|cross|high_guard|body_guard|hook|uppercut|slip|duck)/)?.[1],
             ended:r?.ended,next:DreamScenes.playing,save:ringfighterGame.store.game().adventure.missions.morning_prep??null};
    });
    if(state.save?.stars>0){console.log('Real morning pad score',state);break;}
    if(state.ended)break;
    if(state.chip&&state.value<17){
     const key=state.calls+':'+state.at,btn=p.locator('#fighterPad '+controls[state.chip]);
     const xy=await btn.boundingBox({timeout:3000});
     assert.ok(xy, state.chip+' touch button not visible');
     if(last?.key!==key||Date.now()-last.time>=400){await p.touchscreen.tap(xy.x+xy.width/2,xy.y+xy.height/2);last={key,time:Date.now()};}
    }
    await p.waitForTimeout(95);
   }
   const final=await save();console.log('Scored pads and saved',final.result,final.plan);
   assert.ok(final.result?.stars>0,'native warm-up must result in a passing save');
   assert.equal(final.plan,'brick');
   await wait(()=>DreamScenes.playing==='dream_fight_night');
   await p.locator('dialog.dream-scene[open] .dream-skip').tap({timeout:50000});
   await wait(()=>AdventureOldTown.run?.id==='brick'&&app.engine.arena?.fightView?.match&&!app.engine.arena.fightView.match.result);
   assert.equal((await save()).id,id);
   assert.deepEqual(errors,[]);
   console.log('PASS native morning combinations, persisted result, and active rematch');
  }

 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
