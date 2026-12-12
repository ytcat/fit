'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js');
(async()=>{
 const unwon=process.argv.includes('--unwon'), advanced=process.argv.includes('--advanced-done');
 const target=unwon?'docks_fight':advanced?'fair_kai':'advanced_training';
 const scene='dream_docks_after';
 const s=await serve();let b;
 try{
  b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Disposable Docks victory QA'));
  for(const id of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf(target))]){
   const m=A.missions.find(x=>x.id===id);
   const req=id==='clean_gym'?{adventure:'gym-delivery',pairs:12,play:1}:m?{adventure:'mission',missionId:id,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step:id,...(id==='first_brick'?{outcome:'lost'}:['market_robber','docks_fight'].includes(id)?{outcome:'won'}:{})};
   const r=await store.actionAsync({type:'adventure',...req});assert.ok(r.ok,id+' '+r.error);
  }
  const id=store.current().id;
  data.set('gotr.adv.intro.'+id,'1');
  // Valid persisted Rourke win and award, before the victory-film owner started.
  const pending='gotr.adv.docks-victory.'+id;
  data.set(pending,'1');
  await p.addInitScript(data=>{for(const [k,v] of data){if(localStorage.getItem(k)===null&&!sessionStorage.getItem('entered-fixture'))localStorage.setItem(k,v);}sessionStorage.setItem('entered-fixture','1');},[...data]);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const wait=(f,arg=null)=>p.waitForFunction(f,arg,{timeout:100000,polling:150});
  const boot=()=>wait(()=>window.app?.engine?.coach?.anatomy&&window.ringfighterGame?.store?.current());
  const save=()=>p.evaluate(()=>{const s=ringfighterGame.store,g=s.game();return {id:s.current().id,wallet:s.wallet().coins,story:g.adventure.story,step:FreeWalk.storyPlan().step}});
  await p.goto('http://127.0.0.1:'+s.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
  await boot();const before=await save();
  // The interaction, renderer ownership, scene builder, controls and game saves
  // stay real. Isolate this continuity test from CPU-only shader compilation.
  async function easeQA(){await p.evaluate(()=>{
   const build=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};
   window.sawDocksWrap=false;
   app.engine.renderer.render=scene=>{
    if(!window.sawDocksWrap&&DreamScenes.playing==='dream_docks_after')
     window.sawDocksWrap=!!scene.getObjectByName('Discarded gold-stitched hand wrap');
   };app.engine.renderer.compile=()=>{};
  });}
  await easeQA();
  assert.equal(before.step,target);assert.equal(before.id,id);
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:30000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:30000});
  await wait(()=>!!DreamScenes.playing||FreeWalk.playing);
  if(unwon||advanced){
   assert.notEqual(await p.evaluate(()=>DreamScenes.playing),scene,'stale marker alone must never play a winning film');
   await wait(key=>!localStorage.getItem(key),pending);
   assert.deepEqual(await save(),before);assert.deepEqual(errors,[]);
   console.log('PASS ignored and cleared stale marker: '+(unwon?'Docks win absent':'advanced already done'));
   return;
  }
  assert.equal(await p.evaluate(()=>DreamScenes.playing),scene,'Continue must restore the unseen Docks victory film before advanced training');
  assert.deepEqual(await save(),before);
  await p.reload({waitUntil:'domcontentloaded'});
  await wait(()=>window.app?.engine?.renderer && window.FreeWalkTown);await easeQA();await boot();
  if(await p.locator('.first-menu [data-entry=adventure]').isVisible()){
   await p.locator('.first-menu [data-entry=adventure]').tap();
   await p.locator('.first-menu [data-adventure-action=continue]').tap();
  }
  await wait(name=>DreamScenes.playing===name||FreeWalk.playing,scene);
  assert.equal(await p.evaluate(()=>DreamScenes.playing),scene,'reload while film is open must retain it');
  await wait(()=>DreamScenes.debug?.phase==='play');
  await wait(()=>window.sawDocksWrap);
  await p.locator('dialog.dream-scene[open] .dream-skip').tap({timeout:60000});
  await wait(key=>!localStorage.getItem(key)&&FreeWalk.playing,pending);
  assert.deepEqual(await save(),before,'restart and Skip must not award another purse or move a story flag');
  await p.reload({waitUntil:'domcontentloaded'});
  await wait(()=>window.app?.engine?.renderer && window.FreeWalkTown);await easeQA();await boot();
  if(await p.locator('.first-menu [data-entry=adventure]').isVisible()){
   await p.locator('.first-menu [data-entry=adventure]').tap();
   await p.locator('.first-menu [data-adventure-action=continue]').tap();
  }
  await wait(()=>!!DreamScenes.playing||FreeWalk.playing);
  assert.notEqual(await p.evaluate(()=>DreamScenes.playing),scene,'an explicitly skipped result must not resume again');
  assert.deepEqual(await save(),before);
  assert.deepEqual(errors,[]);
  console.log('PASS native saved Docks win, reload before outro, reload during outro, Skip and preserved single victory');
 }finally{await b?.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
