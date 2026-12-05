'use strict';
// Chapter 1 integration smoke at 393×852: real OldTown, StoryFlow, adventure progress
// and FreeWalk code with native Chromium touch taps and production HUD styles.
// The fixture supplies a small town/rig, an in-memory store adapter and a deterministic
// movie Skip button. It proves real transition logic, not whole-app startup, city
// geometry, cinematic frames, service worker, gameplay or physical Safari.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('fs');
const {serve,root:repo}=require('./serve.cjs');
(async()=>{const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
try {
 const lang=process.env.GALLERY_LANG||'he', failFilms=process.argv.includes('--renderer-failure');
 const C=require('../../adventure/free-walk/free-walk-core.js'), text=k=>C.text(lang,k);
 const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e);});
 await p.route('**/isolated-fair.html',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="adventure/story/story.css"><link rel="stylesheet" href="adventure/free-walk/free-walk.css"><div id="stageContainer"></div>'}));
 const url='http://127.0.0.1:'+s.address().port;
 await p.goto(url+'/isolated-fair.html');
 for(const f of ['assets/vendor/three.min.js','arena-sets.js','adventure-progress.js','adventure/story-flow.js','adventure/story.js','adventure/oldtown.js','adventure/kai-campaign.js','adventure/gloryland-map.js','adventure/free-walk/free-walk-core.js','adventure/free-walk/venue-attendants.js','adventure/free-walk/free-walk-town.js'])await p.addScriptTag({url:url+'/'+f});
 let f=fs.readFileSync(repo+'/adventure/free-walk/free-walk.js','utf8');
 f=f.replace(/\}\)\(\);\s*$/, `window.galleryPoints=()=>run?.pavilionView?.anchors||[];window.sim=(x,z)=>{if(!FreeWalk.qa.teleport(x,z))throw Error('collision '+x+' '+z);const ms=performance.now()+300;step(1/60,ms,true);};})();`);
 await p.addScriptTag({content:f});
 await p.evaluate(async ({lang,failFilms})=>{
   const root=new THREE.Group(), c=document.createElement('canvas'), stage=document.getElementById('stageContainer');
   stage.append(c);c.width=393;c.height=852;c.style.cssText='width:393px;height:852px';
   const g={adventure:AdventureProgress.fresh()}, profile={id:'fair-fixture',name:'Fixture'};
   g.adventure.story.done=AdventureProgress.dreamSteps.slice(0,AdventureProgress.dreamSteps.indexOf('fair_kai'));g.adventure.story.firstBrick='lost';
   g.adventure.missions.clean_gym={stars:3,plays:1,value:75};
   window.firstCityFrames=[];
   const renderer={
     domElement:c, capabilities:{getMaxAnisotropy:()=>1}, info:{render:{calls:0,triangles:0}},
     render(){firstCityFrames.push({covered:document.querySelector('dialog.free-walk[open] .fw-fade')?.classList.contains('active'),busy:FreeWalk.snapshot()?.busy});}
   };
   window.app={lang,engine:{renderer,stage,coach:{root}}};
   window.ringfighterGame={startTraining(options){window.trainingOptions=options;app.engine.career={active:{}};},store:{current:()=>profile,game:()=>g,actionAsync:async action=>{
      if(action.type==='venue')return {ok:true};
      try{const out=AdventureProgress.recordStory(g,action.step,action.outcome);return {ok:true,...out};}
      catch(e){return {ok:false,error:e.message};}
   }},close(){}};
   window.films=[];
   window.StoryScenes={playing:null,sceneIds:['dream_fair_invite','dream_fair_departure','dream_morning_rematch'],play(id,opts){
     this.playing=id;films.push(id);
     if(failFilms&&id!=='dream_fair_invite'){
       setTimeout(()=>{this.playing=null;opts.onDone({id,error:'Simulated cinematic renderer failure'});},0);
       return true;
     }
     const d=document.createElement('dialog'),b=document.createElement('button');b.textContent='Skip fixture film';d.append(b);document.body.append(d);d.showModal();
     b.onclick=()=>{this.playing=null;d.remove();opts.onDone({id,skipped:true});};
     return true;
   }};
   FreeWalkTown.build=()=>{
     const scene=new THREE.Scene(),group=new THREE.Group(),roof=new THREE.Object3D();
     roof.name='Crimson Big Top cutaway roof';group.add(roof);scene.add(group);
     return {
       scene,S:3,map:{group,layout:{fairTentEntrance:{x:76.5,z:-22.5,radius:1.85,frontZ:-20.82,clearW:1.62}}},
       grid:{height:()=>0,top:()=>0,allowed:()=>true,move(){}},
       targets:{bruno:{x:120,z:35},kai_tent:{x:229.5,z:-61.4}},places:[],
       update(){},blocked:()=>false,dispose(){},snapshot:()=>({}),ready:async()=>true
     };
   };
   if(!AdventureOldTown.resumePreWalkFilm())throw Error('invite did not start '+JSON.stringify(FreeWalk.storyPlan()));
 },{lang,failFilms});
 await p.getByText('Skip fixture film').tap();
 await p.waitForFunction(()=>FreeWalk.snapshot()?.walk==='fair_kai'&&!FreeWalk.snapshot().busy);
 const start=await p.evaluate(()=>({s:FreeWalk.snapshot().s,gym:FreeWalk.qa.town.targets.bruno}));assert.ok(Math.hypot(start.s.x-start.gym.x,start.s.z-start.gym.z)<4.2);
 assert.equal(await p.locator('.fw-goal').innerText(),text('goal_fair_kai'));
 const q=await p.evaluate(()=>{const T=FreeWalk.qa.town,a=T.map.layout.fairTentEntrance;return {x:a.x*T.S,z:a.z*T.S,front:a.frontZ*T.S};});
 await p.evaluate(q=>sim(q.x,q.front+1.08),q);
 const gate=p.locator('.fw-fair-choice'),panel=p.locator('.fw-exhibit');
 await gate.getByRole('button',{name:text('fairGateStay')}).tap();
 assert.equal(await p.evaluate(()=>FreeWalk.storyPlan().step),'fair_kai');
 assert.equal(await p.locator('dialog.free-walk').getAttribute('data-pavilion'),null,'declining leaves Lion outside');
 assert.equal(await p.locator('.fw-exhibit-list').isVisible(),false);
 await p.evaluate(q=>{sim(q.x,q.front+3.6);sim(q.x,q.front+1.08);},q);
 await gate.getByRole('button',{name:text('fairGateContinue')}).tap();
 await p.evaluate(q=>sim(q.x,q.z+1),q);
 const anchors=await p.evaluate(()=>galleryPoints());
 assert.equal(anchors.length,9,'one distinct aisle caption anchor for each exhibit');
 for(const e of anchors){
  const {id}=e;
  await p.evaluate(({e,q})=>sim(q.x+e.x*3,q.z+e.z*3),{e,q});
  assert.equal(await panel.locator('.fw-exhibit-speaker').textContent(),'Fixture');
  assert.equal(await panel.getByRole('button').count(),0);
  assert.equal(await p.locator('dialog.free-walk').getAttribute('data-thought'),'fair_'+id);
  if(id==='belt')assert.equal(await panel.locator('p').innerText(),text('championLine'));
 }
 await p.evaluate(q=>sim(q.x,q.front+1.08),q);
 if(failFilms)await p.locator('#sfBeat .sf-beat-main').tap({timeout:15000});
 else await p.getByText('Skip fixture film').tap();
 await p.waitForFunction(()=>FreeWalk.snapshot()?.walk==='fair_back_gym'&&!FreeWalk.snapshot().busy,null,{timeout:40000});
 const ret=await p.evaluate(()=>({films,done:ringfighterGame.store.game().adventure.story.done,walk:FreeWalk.snapshot().walk,target:FreeWalk.snapshot().destination,here:FreeWalk.snapshot().s,from:FreeWalk.qa.town.targets.kai_tent}));
 assert.equal(ret.target,'bruno');assert.equal(ret.done.filter(x=>x==='fair_kai').length,1);assert.ok(!ret.done.includes('fair_back_gym'));assert.deepEqual(ret.films,['dream_fair_invite','dream_fair_departure']);assert.ok(Math.hypot(ret.here.x-ret.from.x,ret.here.z-ret.from.z)<.1);
 if(failFilms){
  await p.evaluate(()=>{const prm=FreeWalk.qa.town.targets.bruno;sim(prm.x,prm.z);});
  await p.locator('#sfBeat .sf-beat-main').tap({timeout:15000});
  await p.waitForFunction(()=>window.trainingOptions?.mode==='pads');
  assert.deepEqual(await p.evaluate(()=>[FreeWalk.storyPlan().step,films.at(-1)]),['morning_prep','dream_morning_rematch']);
 }
 assert.deepEqual(await p.evaluate(()=>firstCityFrames),[{covered:true,busy:true},{covered:true,busy:true}]);
 assert.deepEqual(errors,[]);
 console.log('PASS '+lang+' 393×852 touch: invite Skip → walk from Bruno, both fair choices, every exhibit, one departure, return walk to Bruno (fixture stage)'+(failFilms?' with both film renderers failing and recoverable morning warm-up':''));
}finally{await b.close();s.closeAllConnections();s.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
