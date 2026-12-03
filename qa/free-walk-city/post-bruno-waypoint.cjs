'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
(async()=>{
 const out=process.argv[2],server=await serve(),browser=await chromium.launch({
  executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']
 });
 try{
  if(out)fs.mkdirSync(out,{recursive:true});
  for(const [width,height,lang] of [[393,852,'en'],[375,667,'he'],[852,393,'ru']].filter(a=>!process.env.GOTR_NAV_LANG||a[2]===process.env.GOTR_NAV_LANG)){
   const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});
   page.setDefaultTimeout(20000);
   const log=(label)=>console.log('map-test',lang,label);
   const errors=[];page.on('pageerror',e=>{errors.push(e.message);if(process.env.GOTR_NAV_LOGIC_ONLY)log('page error: '+e.message);});
   if(process.env.GOTR_NAV_LOGIC_ONLY)page.on('console',m=>{if(/free walk |MAP_BOOT/.test(m.text())&&m.type()!=='log')log(m.text());});
   if(process.env.GOTR_NAV_LOGIC_ONLY==='1'){
    // Run actual Three.js scene construction, projections, touch handlers and navigation,
    // but reserve the shared software GPU for visual character verification.
    await page.route('**/assets/vendor/three.min.js',async req=>{
     const res=await req.fetch(),three=await res.text();
     await req.fulfill({response:res,body:three+`;window.THREE.WebGLRenderer=class {
      constructor(opts={}){this.domElement=opts.canvas||document.createElement('canvas');this.shadowMap={};this.capabilities={getMaxAnisotropy:()=>1};this.info={render:{calls:0,triangles:0,frame:0},programs:[]};this.width=this.height=1;this.ratio=1;this.viewport=new THREE.Vector4(0,0,1,1);}
      setPixelRatio(r){this.ratio=r||1;}getPixelRatio(){return this.ratio;}
      setSize(w,h,style=true){this.width=w;this.height=h;this.domElement.width=w*this.ratio;this.domElement.height=h*this.ratio;if(style){this.domElement.style.width=w+'px';this.domElement.style.height=h+'px';}}
      getSize(v){return v.set(this.width,this.height);}getDrawingBufferSize(v){return v.set(this.domElement.width,this.domElement.height);}
      render(){this.info.render.frame++;}compile(){}initTexture(){}dispose(){}forceContextLoss(){}
      getRenderTarget(){return this.target||null;}setRenderTarget(v){this.target=v;}
      getClearColor(o){return o.copy(this.clearColor||new THREE.Color(0));}
      getClearAlpha(){return this.alpha??1;}setClearAlpha(v){this.alpha=v;}
      setClearColor(c,a=1){this.clearColor=new THREE.Color(c);this.alpha=a;}
      clear(){}getViewport(v){return v.copy(this.viewport);}setViewport(x,y,w,h){typeof x==='object'?this.viewport.copy(x):this.viewport.set(x,y,w,h);}
      setScissor(){}setScissorTest(){}getContext(){return {getExtension:()=>null};}
     };`});
    });
   }
   log('booting');await boot(page,'http://127.0.0.1:'+server.address().port+(process.env.GOTR_NAV_LOGIC_ONLY==='1'?'?gfx=low&qa=1':''),lang,'City map QA');log('booted');
   await page.evaluate(()=>{
    // The map is a real visible canvas. Skip underlying renderer warmup in the software-GPU harness.
    app.engine.renderer.render=()=>{};
    const Renderer=THREE.WebGLRenderer;
    THREE.WebGLRenderer=function(...args){
      const renderer=new Renderer(...args),draw=renderer.render;
      renderer.render=function(scene,camera){if(this.domElement.classList.contains('adv-canvas'))window.mapProbeCamera=camera;return draw.call(this,scene,camera);};
      return renderer;
    };
    const town=FreeWalkTown.build;FreeWalkTown.build=(...args)=>{const x=town(...args);x.ready=async()=>true;return x;};
    const orig=FreeWalkNav.planner;window.routeQA={};
    FreeWalkNav.planner=(...a)=>{const p=orig(...a), find=p.find;p.find=(from,to,opts)=>{
     const t=performance.now(),r=find(from,to,opts);window.routeQA={p,r,from,to,ms:performance.now()-t};return r;
    };return p;};
   });
   await page.evaluate(async()=>{
    const g=ringfighterGame,ctx={store:g.store,startFight:g.startFight,startTraining:g.startTraining,change:a=>{const r=g.store.gameAction(a);if(r.ok)g.apply?.();return r.ok;}};
    for(const id of AdventureProgress.dreamSteps){if(!AdventureProgress.dreamDone(g.store.game(),id))await AdventureOldTown.devSkip(ctx,id);
      if(id==='dream_gym_talk')break;}
    document.querySelectorAll('dialog[open]').forEach(d=>d.close());AdventureOldTown.closeBeat();
    window.initialWalkPromise=FreeWalk.open({start:'resume',resumePosition:true,look:'day'}).then(ok=>{window.initialWalkOK=ok;return ok;}).catch(e=>{window.initialWalkError=String(e);});
    return true;
   });
   log('initiated street');
   try{await page.waitForFunction(()=>window.initialWalkOK!==undefined||window.initialWalkError,null,{timeout:70000});}
   catch(e){console.error(await page.evaluate(()=>({notice:document.querySelector('.fw-notice')?.textContent,active:FreeWalk.playing,asset:!!GlorylandMap,profile:ringfighterGame.store.current()?.id})));throw e;}
   assert.ok(await page.evaluate(()=>window.initialWalkOK), 'street should open with active mission');
   await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:120000});

   const story=await page.evaluate(()=>{
    const t=FreeWalk.qa.town,p=t.targets.market_stall;
    if(!FreeWalk.qa.teleport(p.x,p.z))throw Error('test origin blocked');
    return {profile:ringfighterGame.store.current().id,progress:StoryFlow.state(ringfighterGame.store.game(),1).current?.id,walk:FreeWalk.snapshot()};
   });
   assert.equal(story.progress,'first_brick');assert.equal(story.walk.story,'bruno');
   const map=page.locator('.fw-city-map'),go=map.locator('.adv-live-go');
   await page.locator('.fw-exit').tap();
   await map.locator('canvas.adv-canvas').waitFor();
   const otto=map.locator('.adv-pin[data-place=otto]');
   for(let k=0;k<5&&!(await otto.isVisible());k++) await map.locator('.adv-map-zoom').last().press('Enter');
   await otto.tap();await go.tap();
   await page.waitForFunction(()=>FreeWalk.snapshot()?.manual?.id==='otto'&&!document.querySelector('.fw-arrow')?.hidden);
   const chosen=await page.evaluate(()=>{
    const s=FreeWalk.snapshot(),town=FreeWalk.qa.town,c=FreeWalk.qa.camera,p=s.s,path=routeQA.r;
    const n=FreeWalkNav.guide(town.grid,path,p).next,dx=n.x-p.x,dz=n.z-p.z,l=Math.hypot(dx,dz),y=town.grid.height(p.x,p.z);
    const a=new THREE.Vector3(p.x,y,p.z).project(c), b=new THREE.Vector3(p.x+dx/l,y,p.z+dz/l).project(c);
    const got=parseFloat(document.querySelector('.fw-arrow').style.transform.slice(7)),want=Math.atan2(a.y-b.y,(b.x-a.x)*c.aspect);
    const sel=town.scene.children.filter(m=>m.name==='Free Walk destination ring').map(m=>({id:m.userData.destination,x:m.position.x,z:m.position.z}));
    return {s,progress:StoryFlow.state(ringfighterGame.store.game(),1).current?.id, delta:Math.abs(Math.atan2(Math.sin(want-got),Math.cos(want-got))),sel,stored:FreeWalkCore.savedWaypoint(localStorage.getItem(FreeWalkCore.saveKey(ringfighterGame.store.current().id)))};
   });
   assert.equal(chosen.s.manual.id,'otto');assert.equal(chosen.progress,'first_brick');
   assert.deepEqual(chosen.sel,[{id:'otto',...chosen.s.manual.target}]);
   assert.deepEqual(chosen.stored,{id:'otto',target:chosen.s.manual.target});
   assert.ok(chosen.delta<.09,JSON.stringify(chosen));assert.deepEqual(chosen.s.s,story.walk.s,'Map Go must never teleport');
   assert.equal(await page.locator('.fw-skip').count(),0);
   assert.deepEqual(errors,[]);log('PASS completed Bruno → different destination → Go updates ring, arrow and persisted waypoint independently of next mission');
   await page.close();
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
