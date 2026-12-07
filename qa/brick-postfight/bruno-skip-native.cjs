'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs'),{CareerStore}=require('../../career-progress.js');
const modes=(process.argv[2]||'city-dev,film,failed-start').split(',');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  for(const mode of modes){
   const cash=new Map(),store=new CareerStore({getItem:k=>cash.get(k)??null,setItem:(k,v)=>cash.set(k,String(v)),removeItem:k=>cash.delete(k)});
   await store.withWrite(()=>store.create('Disposable Bruno Skip QA'));
   assert.equal((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok,true);
   const x=159.60505933281556-.35*Math.cos(-.02)+16.4*Math.sin(-.02),z=-130.26141645366727+.35*Math.sin(-.02)+16.4*Math.cos(-.02),id=store.current().id;
   const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
   p.setDefaultTimeout(65000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(({id,key,data,x,z})=>{
    localStorage.setItem(key,data);localStorage.setItem('gotr.adv.intro.'+id,'1');
    localStorage.setItem('gotr.freewalk.v1.'+id,JSON.stringify({x,z,ry:Math.PI,t:Date.now()}));
    localStorage.setItem('shadowbox-language','en');
   },{id,key:store.key,data:cash.get(store.key),x,z});
   await p.goto('http://127.0.0.1:'+s.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:90000});
   const wait=(f,arg=null,timeout=65000)=>p.waitForFunction(f,arg,{timeout,polling:100});
   await wait(()=>!!ringfighterGame?.store.current()&&!!app.engine.coach?.anatomy);
   // CPU QA host: leave state, pointer controls, retries, progression and modal
   // ownership real; exclude only rendering and driver shader prewarm.
   await p.evaluate(()=>{
    const build=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};
    app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};
   });
   await p.locator('.first-menu [data-entry=adventure]').tap();
   await p.locator('.first-menu [data-adventure-action=continue]').tap();
   await wait(()=>FreeWalk.playing&&FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
   const state=()=>p.evaluate(()=>({step:StoryFlow.state(ringfighterGame.store.game(),1).current?.id,id:ringfighterGame.store.current().id,
    coins:ringfighterGame.store.wallet().coins,city:FreeWalk.playing,scene:StoryScenes.playing,run:AdventureOldTown.run?.id||null,
    training:!!app.engine.career.active,fight:!!app.engine.arena?.fightView?.storyFight,
    dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>[d.className,d.dataset.gymPrompt])}));
   if(mode==='film'){
    await p.evaluate(()=>{const {s}=FreeWalk.snapshot(),b=FreeWalk.qa.town.targets.bruno;FreeWalk.qa.yaw=Math.atan2(s.x-b.x,s.z-b.z);});
    const cdp=await p.context().newCDPSession(p),r=await p.locator('.fw-pad .fw-stick').boundingBox(),f={id:1,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[f]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...f,y:f.y-40}]});
    await wait(()=>!FreeWalk.playing&&StoryScenes.playing==='dream_gym_talk');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.locator('dialog.dream-scene[open] .dream-skip').tap();
   }else{
    if(mode==='failed-start')await p.evaluate(()=>{
     const store=ringfighterGame.store,action=store.actionAsync.bind(store);
     window.brunoVenueFaults=0;
     store.actionAsync=(input)=>input.type==='venue'&&!brunoVenueFaults++?
       Promise.resolve({ok:false,error:'QA: first venue launch unavailable'}):action(input);
    });
    const skip=p.locator('dialog.free-walk[open] [data-dev-skip-mission=dream_gym_talk]'),confirm=p.locator('dialog.sf-dev-skip-dialog[open]');
    await skip.tap();
    await confirm.getByRole('button',{name:'Cancel',exact:true}).tap();
    assert.deepEqual([await skip.isVisible(),(await state()).step],[true,'dream_gym_talk']);
    await skip.tap();
    await confirm.getByRole('button',{name:'Confirm completion',exact:true}).tap();
   }
   try{
    if(mode==='failed-start'){
     const retry=p.locator('dialog[data-gym-prompt=first_brick][open]');
     await retry.waitFor({state:'visible'});
     assert.deepEqual(await p.evaluate(()=>({faults:brunoVenueFaults,kind:JSON.parse(sessionStorage.getItem('gotr.adventure.handoff'))?.kind})),{faults:1,kind:'first-brick-start'});
     await retry.getByRole('button',{name:'Fight ▶',exact:true}).tap();
    }
    await wait(()=>AdventureOldTown.run?.id==='first_brick'&&app.engine.arena?.fightView?.storyFight&&!document.querySelector('.sf-gym-transition[open]'),null,18000);
   }catch(e){console.error(mode,JSON.stringify(await state()));throw e;}
   const after=await state();
   assert.equal(after.id,id);assert.equal(after.coins,0);assert.equal(after.step,'first_brick');
   assert.equal(after.fight,true);assert.equal(after.city,false);assert.equal(after.training,false);
   assert.equal(await p.evaluate(()=>!!StoryFlow.firstBrick(ringfighterGame.store.game())),false,'skipping Bruno must not skip Brick');
   assert.equal(await p.evaluate(()=>app.engine.arena.fightView.match.roundSeconds),60);
   assert.deepEqual(errors,[]);
   console.log('PASS true first Brick handoff:',mode,JSON.stringify(after));
   await p.close();
  }
 }finally{await b.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
