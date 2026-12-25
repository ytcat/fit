'use strict';
// Exact Chapter 1 Fair return retry: real saved partial route, native quest and
// retry touches, and actual city/gym entrance after controlled availability loss.
const path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const {serve}=require(path.join(ROOT,'qa/free-walk-city/serve.cjs'));
const {CareerStore}=require(path.join(ROOT,'career-progress.js')),A=require(path.join(ROOT,'adventure-progress.js')),C=require(path.join(ROOT,'adventure/free-walk/free-walk-core.js'));
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const data=new Map(),s=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await s.withWrite(()=>s.create('Disposable Fair route recovery QA'));
  for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf('fair_back_gym'))]){
   const m=A.missions.find(x=>x.id===step),req=step==='clean_gym'?{adventure:'gym-delivery',pairs:12,play:1}:m?{adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:['market_robber','docks_fight'].includes(step)?{outcome:'won'}:{})};
   const r=await s.actionAsync({type:'adventure',...req});assert.ok(r.ok,step+': '+r.error);
  }
  const id=s.current().id,x=158.93,z=-113.87,ry=Math.PI;
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),JSON.stringify({x,z,ry,t:Date.now()}));
  data.set(C.walkKey(id),JSON.stringify({step:'fair_back_gym',phase:'walk',open:true,x,z,ry,t:Date.now()}));
  await p.addInitScript(data=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);localStorage.setItem('shadowbox-language','en');},[...data]);
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>p.waitForFunction(fn,arg,{timeout:180000,polling:150});
  await wait(()=>window.app?.engine?.renderer&&window.FreeWalkTown&&window.ringfighterGame?.store?.current()&&window.AdventureOldTown&&window.StoryScenes);
  const save=()=>p.evaluate(()=>{
   const store=ringfighterGame.store,g=store.game();return {id:store.current().id,coins:store.wallet().coins,gear:g.ledger.filter(t=>t.gearId==='heavy_bag'),story:g.adventure.story,current:StoryFlow.state(g,1).current.id,walk:FreeWalk.storyWalk()};
  });
  const before=await save();assert.equal(before.id,id);assert.equal(before.current,'fair_back_gym');assert.equal(before.walk.step,'fair_back_gym');assert.equal(before.walk.record.phase,'walk');
  // Simulate the unavailable city gate on entry, not a fake save or completed
  // route. The first retry has a separate open-return-false fault. The second
  // uses the original native city open and engine loader.
  await p.evaluate(software=>{
   const F=FreeWalk,S=StoryScenes,e=app.engine,available=F.available.bind(F),open=F.open.bind(F),ensure=e.ensureTrainingBoxer.bind(e),play=S.play.bind(S),arrive=F.arrive.bind(F);
   const q=window.qaFairReturn={avail:false,opens:[],films:[],arrivals:[],ensure:0,fail:1};
   F.available=()=>q.avail&&available();
   e.ensureTrainingBoxer=async(...a)=>{const ret=await ensure(...a);if(q.recovering){q.ensure++;q.avail=true;}return ret;};
   F.open=async o=>{q.opens.push(o);if(o.walk==='fair_back_gym'&&q.fail){q.fail--;return false;}return open(o);};
   S.play=(name,...args)=>{q.films.push(name);return play(name,...args);};
   F.arrive=(...args)=>{q.arrivals.push(args);return arrive(...args);};
   if(software){const render=e.renderer.render.bind(e.renderer);e.renderer.render=(...a)=>{if(!FreeWalk.playing)return render(...a);};}
  },process.env.GOTR_FAIR_RETURN_SOFTWARE==='1');
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:30000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:30000});
  const quest=p.locator('dialog.adv-dialog[open] .sf-quest .sf-primary');
  await quest.waitFor({state:'visible',timeout:120000});
  console.log('Actual Fair route card:',await quest.textContent());
  assert.match(await quest.textContent(),/Bruno|gym/i);
  // Baseline exposes the map quest; repaired Continue opens Retry automatically.
  if(baseline){
   await quest.tap({timeout:60000});
   await wait(()=>qaFairReturn.films.includes('dream_morning_rematch')&&(StoryScenes.playing==='dream_morning_rematch'||DreamScenes.playing==='dream_morning_rematch'));
   const bad=await p.evaluate(()=>({films:qaFairReturn.films,opens:qaFairReturn.opens,arrivals:qaFairReturn.arrivals,retry:!!document.querySelector('dialog.sf-fair-walk-retry[open]'),playing:StoryScenes.playing||DreamScenes.playing,walk:FreeWalk.storyWalk()}));
   assert.deepEqual(bad.films,['dream_morning_rematch']);assert.deepEqual(bad.opens,[]);assert.deepEqual(bad.arrivals,[]);assert.equal(bad.retry,false);assert.equal(bad.playing,'dream_morning_rematch');assert.equal(bad.walk.record.phase,'walk');
   assert.deepEqual(await save(),before);assert.deepEqual(errors,[]);
   console.log('REPRODUCED gym film before physical Fair return, route still pending',JSON.stringify(bad));return;
  }
  const box=p.locator('dialog.sf-fair-walk-retry[open]'),retry=box.getByRole('button',{name:'Retry',exact:true});
  await retry.waitFor({state:'visible',timeout:60000});
  assert.deepEqual(await p.evaluate(()=>({films:qaFairReturn.films,opens:qaFairReturn.opens,arrivals:qaFairReturn.arrivals})),{films:[],opens:[],arrivals:[]});
  assert.deepEqual(await save(),before);
  await p.evaluate(()=>qaFairReturn.recovering=true);
  await retry.tap({timeout:60000});
  await wait(()=>qaFairReturn.opens.length===1&&!document.querySelector('dialog.sf-fair-walk-retry[open] button')?.disabled);
  assert.equal(await box.count(),1);
  assert.deepEqual(await save(),before);
  await retry.tap({timeout:60000});
  await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&FreeWalk.snapshot()?.destination==='bruno');
  await box.waitFor({state:'hidden',timeout:60000});
  const ready=await p.evaluate(()=>{const {s,walk,destination}=FreeWalk.snapshot(),t=FreeWalk.qa.town.targets.bruno;FreeWalk.qa.yaw=Math.atan2(s.x-t.x,s.z-t.z);return {s,walk,destination,d:Math.hypot(s.x-t.x,s.z-t.z),q:{opens:qaFairReturn.opens,films:qaFairReturn.films,arrivals:qaFairReturn.arrivals,ensure:qaFairReturn.ensure}}});
  console.log('Actual recovered Fair walk:',JSON.stringify(ready));
  assert.equal(ready.walk,'fair_back_gym');assert.equal(ready.destination,'bruno');assert.ok(ready.d>1&&ready.d<9,JSON.stringify(ready));
  assert.deepEqual(ready.q.films,[]);assert.deepEqual(ready.q.arrivals,[]);assert.equal(ready.q.ensure,1);assert.equal(ready.q.opens.length,2);assert.equal(ready.q.opens[1].quality,'low');
  const recovered=await save();assert.equal(recovered.id,before.id);assert.equal(recovered.coins,before.coins);assert.deepEqual(recovered.story,before.story);assert.equal(recovered.walk.record.phase,'walk');
  // Reach the existing gym entrance by a trusted native joystick gesture.
  const b=await p.locator('.fw-pad .fw-stick').boundingBox(),cdp=await p.context().newCDPSession(p);
  const finger={id:1,x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)},touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[finger]);try{
   await p.waitForSelector('.fw-pad.active',{timeout:10000});
   await touch('touchMove',[{...finger,y:finger.y-42}]);
   await wait(()=>qaFairReturn.films.includes('dream_morning_rematch')&&(StoryScenes.playing==='dream_morning_rematch'||DreamScenes.playing==='dream_morning_rematch'));
  }finally{await touch('touchEnd',[]);}
  const reached=await p.evaluate(()=>({films:qaFairReturn.films,arrived:FreeWalk.storyArrived('fair_back_gym'),playing:StoryScenes.playing||DreamScenes.playing}));
  console.log('Actual physical gym arrival:',JSON.stringify(reached));
  assert.equal(reached.arrived,true);assert.deepEqual(reached.films,['dream_morning_rematch']);assert.equal(reached.playing,'dream_morning_rematch');
  const after=await save();assert.equal(after.id,before.id);assert.equal(after.coins,before.coins);assert.deepEqual(after.gear,before.gear);assert.deepEqual(after.story,before.story);assert.equal(after.walk,null);
  assert.deepEqual(errors,[]);console.log('PASS actual Fair route retry, physical door entry and same saved career, without skipping the walk');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
