'use strict';
// Actual Chapter 1 gym-door arrival and failed cinematic preflight. Only the
// gym film's asset readiness rejects: its real error callback/recovery runs.
const path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const {serve}=require(path.join(ROOT,'qa/free-walk-city/serve.cjs'));
const {CareerStore}=require(path.join(ROOT,'career-progress.js')),C=require(path.join(ROOT,'adventure/free-walk/free-walk-core.js'));
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const data=new Map(),s=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await s.withWrite(()=>s.create('Disposable Bruno film recovery QA'));
  assert.equal((await s.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok,true);
  const id=s.current().id,x=158.93,z=-113.87,ry=Math.PI;
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),JSON.stringify({x,z,ry,t:Date.now()}));
  data.set(C.walkKey(id),JSON.stringify({step:'dream_gym_talk',phase:'walk',open:true,x,z,ry,t:Date.now()}));
  await p.addInitScript(data=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);localStorage.setItem('shadowbox-language','en');},[...data]);
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>p.waitForFunction(fn,arg,{timeout:180000,polling:150});
  await wait(()=>window.app?.engine?.renderer&&window.FreeWalkTown&&window.ringfighterGame?.store?.current()&&window.AdventureOldTown&&window.StorySets&&window.DreamScenes);
  const save=()=>p.evaluate(()=>{
   const store=ringfighterGame.store,g=store.game();return {id:store.current().id,coins:store.wallet().coins,story:g.adventure.story,current:StoryFlow.state(g,1).current.id,walk:FreeWalk.storyWalk()};
  });
  const before=await save();assert.equal(before.id,id);assert.equal(before.current,'dream_gym_talk');assert.equal(before.walk.record.phase,'walk');
  await p.evaluate(software=>{
   const S=StoryScenes,sets=StorySets,e=app.engine,ready=sets.ready.bind(sets),play=S.play.bind(S);
   const q=window.qaGymFilmFault={films:[],faults:0,results:[]};
   sets.ready=(...a)=>{if(DreamScenes.playing==='dream_gym_talk'&&!q.faults){q.faults++;return Promise.reject(Error('QA controlled Bruno cinematic asset preflight fault'));}return ready(...a);};
   S.play=(name,o={})=>{q.films.push(name);return play(name,{...o,onDone:r=>{q.results.push({id:r.id,error:r.error,skipped:r.skipped});return o.onDone?.(r);}});};
   if(software){const render=e.renderer.render.bind(e.renderer);e.renderer.render=(...a)=>{if(!FreeWalk.playing)return render(...a);};}
  },process.env.GOTR_GYM_FILM_SOFTWARE==='1');
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:30000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:30000});
  await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&FreeWalk.snapshot()?.destination==='bruno');
  const near=await p.evaluate(()=>{const {s,walk,destination}=FreeWalk.snapshot(),t=FreeWalk.qa.town.targets.bruno;return {s,walk,destination,d:Math.hypot(s.x-t.x,s.z-t.z)};});
  assert.equal(near.walk,'dream_gym_talk');assert.equal(near.destination,'bruno');assert.ok(near.d>1&&near.d<9,JSON.stringify(near));
  // Genuine touch walks in; no simulated arrival or successful film result.
  const b=await p.locator('.fw-pad .fw-stick').boundingBox(),cdp=await p.context().newCDPSession(p);
  const finger={id:1,x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)},touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[finger]);try{
   await p.waitForSelector('.fw-pad.active',{timeout:10000});
   await p.evaluate(()=>{const {s}=FreeWalk.snapshot(),t=FreeWalk.qa.town.targets.bruno;FreeWalk.qa.yaw=Math.atan2(s.x-t.x,s.z-t.z);});
   await touch('touchMove',[{...finger,y:finger.y-42}]);
   await wait(()=>qaGymFilmFault.results.some(r=>r.id==='dream_gym_talk'&&r.error));
  }finally{await touch('touchEnd',[]);}
  const fault=await p.evaluate(()=>({films:qaGymFilmFault.films,faults:qaGymFilmFault.faults,results:qaGymFilmFault.results}));
  assert.deepEqual(fault.films,['dream_gym_talk']);assert.equal(fault.faults,1);assert.match(fault.results[0].error,/QA controlled Bruno cinematic/);
  if(baseline){
   await wait(()=>AdventureOldTown.run?.id==='first_brick'&&!!AdventureOldTown.run?.view?.match);
   const bad=await save();assert.equal(bad.current,'first_brick');assert.equal(bad.id,id);assert.equal(bad.coins,before.coins);assert.ok(bad.story.done.includes('dream_gym_talk'));
   assert.equal(await p.locator('dialog.sf-gym-result[open] #sfBeat').count(),0);
   assert.deepEqual(errors,[]);console.log('REPRODUCED failed gym film silently saved as complete and launched first Brick',JSON.stringify(bad));return;
  }
  const fallback=p.locator('dialog.sf-gym-result[open] #sfBeat');
  await fallback.waitFor({state:'visible',timeout:60000});
  const first=await fallback.textContent();
  assert.match(first,/You were in Kai’s corner/);assert.match(first,/Don’t get your hopes up/);
  const held=await save();assert.equal(held.id,id);assert.equal(held.current,'dream_gym_talk');assert.equal(held.coins,before.coins);assert.deepEqual(held.story,before.story);
  assert.equal(await p.evaluate(()=>!!AdventureOldTown.run),false);
  await fallback.locator('.sf-beat-main').tap({timeout:60000});
  await wait(()=>document.querySelector('dialog.sf-gym-result[open] #sfBeat')?.textContent.includes('Brick. Gloves. One round.'));
  assert.match(await fallback.textContent(),/I dream of facing Kai/);
  assert.deepEqual(await save(),held);
  await fallback.locator('.sf-beat-main').tap({timeout:60000});
  await wait(()=>AdventureOldTown.run?.id==='first_brick'&&!!AdventureOldTown.run?.view?.match);
  const after=await save();assert.equal(after.id,id);assert.equal(after.current,'first_brick');assert.equal(after.coins,before.coins);assert.ok(after.story.done.includes('dream_gym_talk'));assert.equal(after.story.done.filter(x=>x==='dream_gym_talk').length,1);
  assert.equal(await fallback.count(),0);assert.deepEqual(errors,[]);
  console.log('PASS real authored gym fallback after failed film, native page progression, then actual first Brick',JSON.stringify({held,after,fault}));
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
