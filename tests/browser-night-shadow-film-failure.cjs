'use strict';
// Controlled asset-readiness failure in the real night film. Career seeded through
// domain actions; actual ordinary Continue and trusted touch of authored briefing.
const path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const {serve}=require(path.join(ROOT,'qa/free-walk-city/serve.cjs')), {CareerStore}=require(path.join(ROOT,'career-progress.js'));
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const data=new Map(),s=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await s.withWrite(()=>s.create('Disposable Night Shadow recovery QA'));
  for(const step of ['dream_arrival','dream_gym_talk','first_brick']){
   const a=await s.actionAsync({type:'adventure',adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:{})});assert.equal(a.ok,true,a.error);
  }
  const delivery=await s.actionAsync({type:'adventure',adventure:'gym-delivery',pairs:12,play:1});assert.equal(delivery.ok,true,delivery.error);
  const id=s.current().id;data.set('gotr.adv.intro.'+id,'1');
  await p.addInitScript(items=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);localStorage.setItem('shadowbox-language','en');},[...data]);
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>p.waitForFunction(fn,arg,{timeout:180000,polling:150});
  await wait(()=>window.app?.engine?.renderer&&window.FreeWalkTown&&window.ringfighterGame?.store?.current()&&window.AdventureOldTown&&window.StorySets&&window.DreamScenes);
  const save=()=>p.evaluate(()=>{
   const store=ringfighterGame.store,g=store.game();
   return {id:store.current().id,coins:store.wallet().coins,story:g.adventure.story,missions:g.adventure.missions,current:StoryFlow.state(g,1).current.id,walk:FreeWalk.storyWalk(),map:!!FreeWalk.snapshot()?.mapOpen};
  });
  const before=await save();assert.equal(before.id,id);assert.equal(before.current,'night_shadow');
  await p.evaluate(software=>{
   const S=StoryScenes,sets=StorySets,e=app.engine,ready=sets.ready.bind(sets),play=S.play.bind(S);
   const q=window.qaNightShadowFault={films:[],faults:0,results:[]};
   sets.ready=(...a)=>{if(DreamScenes.playing==='dream_night_training'&&!q.faults){q.faults++;return Promise.reject(Error('QA controlled Night Shadow cinematic asset preflight fault'));}return ready(...a);};
   S.play=(name,o={})=>{q.films.push(name);return play(name,{...o,onDone:r=>{q.results.push({id:r.id,error:r.error,skipped:r.skipped});return o.onDone?.(r);}});};
   if(software){e.renderer.render=()=>{};e.renderer.compile=()=>{};}
  },process.env.GOTR_NIGHT_SHADOW_SOFTWARE==='1');
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  await wait(()=>qaNightShadowFault.results.some(r=>r.id==='dream_night_training'&&r.error));
  const fault=await p.evaluate(()=>qaNightShadowFault);
  assert.deepEqual(fault.films,['dream_night_training']);assert.equal(fault.faults,1);assert.match(fault.results[0].error,/QA controlled Night Shadow cinematic/);
  const briefing=p.locator('dialog.sf-gym-result[data-gym-prompt=night_shadow][open] #sfBeat');
  if(baseline){
   await wait(()=>AdventureOldTown.run?.id==='night_shadow'&&!AdventureOldTown.run?.ended&&!!app.engine.career.active);
   assert.equal(await briefing.count(),0);
   assert.deepEqual(await save(),before);
   assert.deepEqual(errors,[]);console.log('REPRODUCED actual Continue after failed night film, directly enters real Night Shadow without briefing',JSON.stringify({before,fault}));return;
  }
  await briefing.waitFor({state:'visible',timeout:60000});
  assert.match(await briefing.textContent(),/Long day. I will close my eyes for a minute./);
  assert.equal(await p.evaluate(()=>!!AdventureOldTown.run),false);assert.deepEqual(await save(),before);
  // The actual touch, not a scripted launch, puts the same active mission in the venue.
  await briefing.locator('.sf-beat-main').tap({timeout:60000});
  await wait(()=>AdventureOldTown.run?.id==='night_shadow'&&!AdventureOldTown.run?.ended&&!!app.engine.career.active);
  assert.equal(await briefing.count(),0);assert.deepEqual(await save(),before);
  assert.equal(await p.evaluate(()=>!!FreeWalk.playing),false);
  assert.deepEqual(errors,[]);console.log('PASS real Night Shadow fallback after failed film, trusted touch starts current training without city detour or duplicate payment',JSON.stringify({before,fault}));
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
