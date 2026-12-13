'use strict';
// Full phone-sized game, real Adventure objective, actual gym rigs/rendering.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs'),{CareerStore}=require('../../career-progress.js');
const out=process.argv[2]||'/tmp/gotr-first-brick-final';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const mem=new Map(),store=new CareerStore({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)});
 await store.withWrite(()=>store.create('Brick HUD QA'));
 for(const step of ['dream_arrival','dream_gym_talk'])assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step})).ok);
 const s=await serve();
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||undefined,
    args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
  for(const variant of ['after']){
   const p=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block'}),errors=[];
   p.on('pageerror',e=>{errors.push(e.message);console.warn(variant,'page error:',e.message);});
   p.on('console',m=>{if(m.type()==='warning'&&m.text().startsWith('adventure'))console.warn(variant,m.text());});
   await p.addInitScript(({key,value})=>{
      Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
      localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');localStorage.setItem('gotr.adv.nointro','1');
   },{key:store.key,value:mem.get(store.key)});
   await p.goto('http://127.0.0.1:'+s.address().port+'/?gfx=low&brickHUD=1',{waitUntil:'domcontentloaded',timeout:85000});
   await p.waitForFunction(()=>window.ringfighterGame?.store.current()&&window.app?.engine.coach?.anatomy&&window.fighterPad&&window.GameModes,null,{timeout:90000});
   const shown=await p.evaluate(()=>{
      const g=ringfighterGame,store=g.store,id=StoryFlow.state(store.game(),1).current.id;
      if(id!=='first_brick')return id;
      // Headless only: isolate the expensive WebGL surface while retaining
      // the shipped camera/HTML, real match loop, event handlers and canvas.
      const R=app.engine.renderer, render=R.render.bind(R);
      R.shadowMap.enabled=false;R.setPixelRatio(.8);
      R.render=(scene,camera)=>{if(!window.qaDraw&&!R.getRenderTarget())return;return render(scene,camera);};
      window.StoryScenes?.stop?.();g.close();document.querySelectorAll('dialog[open]').forEach(d=>d.close());
      const ctx={store,startFight:g.startFight,startTraining:g.startTraining,change:async a=>{const r=await store.actionAsync(a);if(r.ok)g.apply?.();return r.ok;}};
      return AdventureOldTown.before(ctx,id,{walked:true});
   });
   assert.equal(shown,true);
   await p.locator('#sfBeat .sf-beat-main').tap({timeout:30000});
   console.log(variant, 'actual First Brick objective tapped');
   await p.waitForFunction(()=>AdventureOldTown.run?.id==='first_brick'&&app.engine.arena.fightView?.match,null,{timeout:130000,polling:300}).catch(async err=>{
     console.error(variant,'start diagnostics',await p.evaluate(()=>({run:AdventureOldTown.run?.id,target:app.engine.targetMode,route:!!document.querySelector('#sfBeat'),venue:ringfighterGame.store.game().venue,playing:app.engine.isPlaying,pad:fighterPad.shown,dialogs:[...document.querySelectorAll('dialog[open]')].map(x=>x.className)})));throw err;
   });
   console.log(variant,'actual match ready');
   await p.waitForFunction(()=>app.engine.arena.fightView?.gymFight?.set?.group,null,{timeout:95000});
   await p.addStyleTag({content:'.fight-paused{display:none!important}'}); // probe pauses clock but does not depict a user pause
   const open=await p.evaluate(()=>{
     const e=app.engine,v=e.arena.fightView,m=v.match;e.isPlaying=false;
     e.cameraDirector?.skipIntro?.();
     while(m.phase==='intro')m.advance(1/60);
     const played=m.requestPlayerMove({move:'jab'});
     v.step();m.roundTime=51.99;
     return {actor:m.firstBrickFighter,played,normal:!m.storyFinale};
   });
   assert.deepEqual(open,{actor:'lion',played:true,normal:true});
   for(const [time,name] of [[.15,'approach'],[.72,'contact'],[1.19,'buckle'],[1.61,'floor'],[2.43,'stoppage']]){
    const frame=await p.evaluate(time=>{
     const e=app.engine,v=e.arena.fightView,m=v.match;
     while(!m.storyFinale||m.phaseTime+1e-7<time)v.step();
     v.firstBrickCamera();
     window.fighterPad?.paint(true); // same touch-pad teardown as the live cinematic
     const classicTabs=[...document.querySelectorAll('.manual-pages button')].filter(button=>{
      if(!button.getClientRects().length)return false;
      for(let el=button;el;el=el.parentElement)if(getComputedStyle(el).visibility==='hidden')return false;
      return true;
     }).map(button=>button.dataset.inputPage);
     window.qaDraw=true;e.renderer.render(e.scene,e.camera);window.qaDraw=false;
     const {fallen,striker}=m.storyFinale,coach=v.coaches[fallen],foe=v.coaches[striker],H=coach.joints.head;
     const head=H.getWorldPosition(new THREE.Vector3()),hand=foe.joints.handR.getWorldPosition(new THREE.Vector3()),
       jaw=H.localToWorld(new THREE.Vector3(0,-.015,.18)),glove=foe.root.localToWorld(new THREE.Vector3(...foe.metrics.gloves[1].knuckles));
     return {image:e.renderer.domElement.toDataURL('image/jpeg',.91),eyeLocal:v.gymFight.set.group.worldToLocal(e.camera.position.clone()).toArray(),name:time,phase:m.phase,camera:[e.camera.position.toArray(),e.camera.fov],head:head.y,contact:glove.distanceTo(jaw),
       hand:hand.y,classicTabs,screen:[head,coach.joints.footL.getWorldPosition(new THREE.Vector3())].map(x=>x.project(e.camera).toArray()),lowest:SundayPunch.skinLowest(coach,2),hit:!!m.storyFinale.landed,article:document.querySelector('.first-brick-film .sp-film.on')!=null};
    },time);
    assert.equal(frame.phase,'story-finale');
    assert.deepEqual(frame.classicTabs,[],'classic control tabs must stay outside Brick’s cinematic');
    assert.ok(frame.lowest>=-.012,JSON.stringify(frame));
    assert.ok(frame.article);
    assert.ok(frame.screen.every(([x,y])=>Math.abs(x)<.94&&Math.abs(y)<.91),JSON.stringify(frame));
    const {image,...state}=frame;
    assert.ok(Math.abs(state.eyeLocal[0])<10.5&&state.eyeLocal[2]>-7&&state.eyeLocal[2]<11,JSON.stringify(state));
    console.log(name,JSON.stringify(state));
    fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(image.split(',')[1],'base64'));
   }
   const result=await p.evaluate(()=>{
    const g=ringfighterGame,e=app.engine,v=e.arena.fightView,m=v.match;
    const history=g.store.game().history.length;
    while(!m.result)v.step();
    e.career.onFight(v);e.career.onFight(v);
    return {winner:m.result.winner,method:m.result.method,fighter:m.firstBrickFighter,bells:m.events.filter(e=>e.type==='final-bell').length,history};
   });
   assert.equal(result.method,'KO');assert.notEqual(result.winner,result.fighter);assert.equal(result.bells,1);
   console.log('result once',JSON.stringify(result));
   assert.deepEqual(errors,[]);
   await p.close();
  }
 }finally{await browser?.close();s.closeAllConnections();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
