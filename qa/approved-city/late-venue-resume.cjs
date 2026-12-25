'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const target=process.argv.includes('--advanced')?'advanced_training':'docks_fight';
 const roam=process.argv.includes('--roam');
 const scene=target==='docks_fight'?'dream_docks':'dream_advanced_training';
 const checkpoint=target==='docks_fight'?'docks-entry':'advanced-entry';
 const s=await serve();let b;
 try{
  b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Disposable late venue QA'));
  for(const id of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf(target))]){
   const m=A.missions.find(x=>x.id===id);
   const req=id==='clean_gym'?{adventure:'gym-delivery',pairs:6,play:1}:m?{adventure:'mission',missionId:id,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step:id,...(id==='first_brick'?{outcome:'lost'}:['market_robber','docks_fight'].includes(id)?{outcome:'won'}:{})};
   const r=await store.actionAsync({type:'adventure',...req});assert.ok(r.ok,id+' '+r.error);
  }
  const id=store.current().id;
  data.set('gotr.adv.intro.'+id,'1');
  const arrival={x:9,z:9,ry:0};
  data.set(C.walkKey(id),JSON.stringify({step:target,phase:'arrived',open:false,...arrival,t:Date.now()}));
  data.set(C.saveKey(id),C.serialize(roam?{x:259.77,z:3.45,ry:Math.PI/2}:arrival));
  await p.addInitScript(data=>{for(const [k,v] of data){if(localStorage.getItem(k)===null)localStorage.setItem(k,v);}},[...data]);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const wait=(f,arg=null)=>p.waitForFunction(f,arg,{timeout:100000,polling:150});
  const boot=()=>wait(()=>window.app?.engine?.renderer&&window.ringfighterGame?.store?.current());
  const save=()=>p.evaluate(()=>{const s=ringfighterGame.store,g=s.game();return {id:s.current().id,wallet:s.wallet().coins,story:g.adventure.story,step:FreeWalk.storyPlan().step}});
  await p.goto('http://127.0.0.1:'+s.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
  await boot();const before=await save();
  assert.equal(await p.evaluate(()=>Boolean(app.engine.coach)),false,'Home must not load a boxer before Continue');
  assert.equal(before.step,target);assert.equal(before.id,id);
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:30000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:30000});
  await wait(name=>DreamScenes.playing===name||FreeWalk.playing,scene);
  if(roam){
   assert.equal(await p.evaluate(()=>DreamScenes.playing),null,'Continue must not interrupt a saved city visit elsewhere');
   await wait(()=>FreeWalk.snapshot()?.fairSkillEntries.filter(s=>s.visible).length===4);
   assert.deepEqual(await save(),before);assert.deepEqual(errors,[]);
   console.log('PASS',target,'Continue honored saved Fair position after earlier venue arrival');return;
  }
  assert.equal(await p.evaluate(()=>DreamScenes.playing),scene,'Continue must directly mount the original venue prelude, not City Walk');
  assert.equal(await p.evaluate(()=>JSON.parse(sessionStorage.getItem('gotr.adventure.handoff'))?.kind),checkpoint);
  await p.reload({waitUntil:'domcontentloaded'});
  await boot();
  await wait(name=>DreamScenes.playing===name||FreeWalk.playing,scene);
  assert.equal(await p.evaluate(()=>DreamScenes.playing),scene,'same-tab refresh restores the original prelude without Home/Map');
  await p.locator('dialog.dream-scene[open] .dream-skip').tap({timeout:60000});
  if(target==='advanced_training')await p.locator('#sfBeat .sf-beat-main').tap({timeout:60000}); // the goal card before the drill
  await wait(id=>AdventureOldTown.run?.id===id&&(id==='docks_fight'?app.engine.arena?.fightView?.ringless?.id==='docks':app.engine.career?.active?.mode==='pads'),target);
  assert.deepEqual(await save(),before);
  assert.deepEqual(errors,[]);
  console.log('PASS', target, 'same profile and result, native Continue/reload, playable activity');
 }finally{await b?.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
