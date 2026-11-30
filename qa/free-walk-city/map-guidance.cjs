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
   log('booting');await boot(page,'http://127.0.0.1:'+server.address().port,lang,'City map QA');log('booted');
   await page.evaluate(()=>{
    // The map is a real visible canvas. Skip underlying renderer warmup in the software-GPU harness.
    app.engine.renderer.render=()=>{};
    const town=FreeWalkTown.build;FreeWalkTown.build=(...args)=>{const x=town(...args);x.ready=async()=>true;return x;};
    const orig=FreeWalkNav.planner;window.routeQA={};
    FreeWalkNav.planner=(...a)=>{const p=orig(...a), find=p.find;p.find=(from,to,opts)=>{
     const t=performance.now(),r=find(from,to,opts);window.routeQA={p,r,from,to,ms:performance.now()-t};return r;
    };return p;};
   });
   await page.evaluate(async()=>{
    const g=ringfighterGame,ctx={store:g.store,startFight:g.startFight,startTraining:g.startTraining,change:a=>{const r=g.store.gameAction(a);if(r.ok)g.apply?.();return r.ok;}};
    for(const id of AdventureProgress.dreamSteps){if(id==='dream_gym_talk')break;
     if(!AdventureProgress.dreamDone(g.store.game(),id))await AdventureOldTown.devSkip(ctx,id);}
    document.querySelectorAll('dialog[open]').forEach(d=>d.close());AdventureOldTown.closeBeat();
    window.initialWalkPromise=FreeWalk.open({walk:'dream_gym_talk',look:'day'}).then(ok=>{window.initialWalkOK=ok;return ok;}).catch(e=>{window.initialWalkError=String(e);});
    return true;
   });
   log('initiated street');
   try{await page.waitForFunction(()=>window.initialWalkOK!==undefined||window.initialWalkError,null,{timeout:70000});}
   catch(e){console.error(await page.evaluate(()=>({notice:document.querySelector('.fw-notice')?.textContent,active:FreeWalk.playing,asset:!!GlorylandMap,profile:ringfighterGame.store.current()?.id})));throw e;}
   assert.ok(await page.evaluate(()=>window.initialWalkOK), 'street should open with active mission');
   await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:120000});
   const a=await page.evaluate(()=>{
    const t=FreeWalk.qa.town,p=t.targets.market_stall;
    if(!FreeWalk.qa.teleport(p.x,p.z))throw Error('Market start blocked');
    const s=FreeWalk.snapshot();return {s:s.s,walk:s.walk,ticket:s.ticket,goal:s.goal};
   });
   assert.equal(a.walk,'dream_gym_talk');assert.equal(a.ticket,'dream_gym_talk');
   const exit=page.locator('.fw-exit'),map=page.locator('.fw-city-map'),board=page.locator('.fw-map-board'),go=map.locator('.fw-map-actions button:last-child');
   await exit.tap();assert.equal(await map.count(),1);assert.ok(await go.isDisabled());
   const open=await page.evaluate(()=>({s:FreeWalk.snapshot(),x:document.querySelector('.fw-map-board').dataset.playerX,z:document.querySelector('.fw-map-board').dataset.playerZ}));
   assert.equal(+open.x,a.s.x);assert.equal(+open.z,a.s.z);assert.ok(open.s.mapOpen);
   const badControls=await page.evaluate(()=>[...document.querySelectorAll('.fw-city-map button:not([hidden])')].flatMap(b=>{const r=b.getBoundingClientRect();
    return r.width>=43.9&&r.height>=43.9&&r.left>=-.1&&r.right<=innerWidth+1&&r.top>=-.1&&r.bottom<=innerHeight+1?[]:[{text:b.textContent,rect:r.toJSON(),view:[innerWidth,innerHeight]}];}));
   if(badControls.length&&out)await page.screenshot({path:path.join(out,'layout-failed-'+lang+'.png')});
   assert.deepEqual(badControls,[],'phone-safe map controls in '+lang);
   const marker=await page.evaluate(()=>{
    const t=FreeWalk.qa.town,p=t.places.find(p=>p.id==='fair'),b=t.map.bounds,S=t.S,c=document.querySelector('.fw-map-board').getBoundingClientRect();
    const scale=Math.min((c.width-20)/((b.x1-b.x0)*S),(c.height-22)/((b.z1-b.z0)*S));
    return [c.left+c.width/2+(p.x-(b.x0+b.x1)*S/2)*scale,c.top+c.height/2+(p.z-(b.z0+b.z1)*S/2)*scale];
   });
   await page.touchscreen.tap(...marker);
   await page.waitForFunction(()=>+document.querySelector('.fw-map-actions button:last-child').dataset.dots>5);
   assert.equal(await page.locator('.fw-map-chips button[data-place=fair]').getAttribute('aria-pressed'),'true');
   const route=await page.evaluate(()=>{
    const {r,ms}=routeQA,t=FreeWalk.qa.town,g=t.grid, q={...r.points[0],ry:0,dist:0};
    const finish=r.points.at(-1),bad=r.points.slice(1).filter((p,i)=>!FreeWalkNav.visible(g,r.points[i],p)).length;
    let missed=0;
    for(const p of r.points.slice(1)) {
      const d=Math.hypot(q.x-p.x,q.z-p.z),n=Math.max(1,Math.ceil(d/.12));
      const vx=(p.x-q.x)/(n/30),vz=(p.z-q.z)/(n/30);
      for(let i=0;i<n;i++)g.move(q,vx,vz,1/30);
      if(Math.hypot(q.x-p.x,q.z-p.z)>.04)missed++;
    }
    return {ms,metres:r.distance,dots:r.points.length,endError:Math.hypot(q.x-finish.x,q.z-finish.z),missed,bad};
   });
   assert.ok(route.metres>50&&route.bad===0&&route.missed===0&&route.endError<.05,JSON.stringify(route));
   if(out)await page.screenshot({path:path.join(out,'fair-route-'+lang+'.png')});
   assert.equal(await go.textContent(),lang==='en'?'Go':lang==='he'?'צא':'В путь');
   await go.tap();
   await page.waitForFunction(()=>!!FreeWalk.snapshot()?.manual&&!FreeWalk.snapshot()?.mapOpen&& !document.querySelector('.fw-arrow').hidden);
   const b=await page.evaluate(()=>FreeWalk.snapshot());
   assert.equal(b.manual.id,'fair');assert.equal(b.s.x,a.s.x);assert.equal(b.s.z,a.s.z);
   assert.equal(b.ticket,a.ticket);assert.equal(b.walk,a.walk);
   assert.ok(!(await page.locator('.fw-skip').isVisible()),'manual route cannot consume the active story ticket');
   await exit.tap();
   assert.ok(await go.isEnabled(),'reopened map shows route from current position');
   if(lang==='en'){
    // Pick arbitrary open ground after clearing the landmark route, using a genuine map touch.
    await map.locator('.fw-map-actions button').nth(1).tap();assert.ok(await go.isDisabled());
    const p=await page.evaluate(()=>{
     const t=FreeWalk.qa.town,b=t.map.bounds,S=t.S,c=document.querySelector('.fw-map-board').getBoundingClientRect();
     const s=Math.min((c.width-20)/((b.x1-b.x0)*S),(c.height-22)/((b.z1-b.z0)*S));
     const map=(x,z)=>[c.left+c.width/2+(x-(b.x0+b.x1)*S/2)*s,c.top+c.height/2+(z-(b.z0+b.z1)*S/2)*s];
     for(const n of t.roads.nodes){
      if(!t.grid.allowed(n.x,n.z)||Math.hypot(n.x-t.targets.market_stall.x,n.z-t.targets.market_stall.z)>160||t.places.some(p=>Math.hypot(p.x-n.x,p.z-n.z)*s<20))continue;
      const q=map(n.x,n.z);if(q[0]>c.left+18&&q[0]<c.right-18&&q[1]>c.top+18&&q[1]<c.bottom-18)return q;}
    });
    assert.ok(p);await page.touchscreen.tap(...p);
    await page.waitForFunction(()=>!document.querySelector('.fw-map-actions button:last-child').disabled);
    assert.match(await map.locator('.fw-map-caption').textContent(),/Picked point/);
   }
   const next=map.locator('.fw-map-next');await next.tap();
   assert.equal(await next.getAttribute('aria-pressed'),'true');assert.ok(await go.isEnabled());
   const mission=await page.evaluate(()=>({r:routeQA.r,s:FreeWalk.snapshot()}));
   assert.equal(mission.s.ticket,'dream_gym_talk','preview did not consume mission');
   assert.ok(mission.s.mapOpen);
   assert.ok(await map.locator('.fw-map-caption').textContent());
   if(out)await page.screenshot({path:path.join(out,'next-mission-'+lang+'.png')});
   log('next-mission preview');await go.tap();log('next-mission go');
   const aimed=await page.evaluate(()=>FreeWalk.snapshot());
   assert.equal(aimed.manual.id,'bruno');assert.equal(aimed.manual.story,true);
   assert.equal(aimed.ticket,a.ticket);assert.equal(aimed.s.x,a.s.x);assert.equal(aimed.s.z,a.s.z);
   const how=page.locator('.fw-route-help');
   assert.ok(await how.isVisible(),'Go reveals guide instructions over the unchanged street');
   assert.equal(await how.textContent(),await page.evaluate(l=>FreeWalkNav.text(l,'missionIntro'),lang));
   const arrow=await page.locator('.fw-arrow').boundingBox();assert.ok(arrow&&arrow.width>=25&&arrow.height>=25);

   await exit.tap();
   await map.locator('.fw-map-tools button').last().tap();
   assert.ok(!(await page.evaluate(()=>FreeWalk.snapshot().mapOpen)));
   if(lang==='en'){
    // Advance the real Adventure profile without playing the unrelated timed activities.
    // Movement origin is varied even when it is nowhere near the prior story target.
    for(const [step,id,origin,prior] of [
      ['market_robber','market_stall','docks_quay','dream_apology'],
      ['buy_heavy_bag','otto','bruno','market_robber'],
      ['bag_drill','bruno','docks_quay','buy_heavy_bag'],
      ['docks_fight','docks_quay','otto','fight_prep'],
      ['advanced_training','bruno','market_stall','docks_fight']
    ]){
     const start=await page.evaluate(async({step,origin,prior})=>{
      const st=ringfighterGame.store,A=AdventureProgress;
      const ids=A.dreamSteps.slice(0,A.dreamSteps.indexOf(prior)+1).flatMap(id=>id==='first_brick'?[id,'clean_gym']:[id]);
      for(const id of ids) {
       if(A.dreamDone(st.game(),id))continue;
       const m=A.missions.find(v=>v.id===id);
       const action=AdventureOldTown.devSkipAction(id)||(m&&{type:'adventure',adventure:'mission',missionId:id,measured:{[m.metric]:m.thresholds[0]}});
       const result=action&&await (st.actionAsync?.(action)??st.gameAction(action));if(!result?.ok)throw Error('cannot advance '+id+': '+(result?.error||'no action'));
      }
      const current=StoryFlow.state(st.game(),1).current?.id;if(current!==step)throw Error('expected '+step+', got '+current);
      const t=FreeWalk.qa.town,p=t.targets[origin];if(!FreeWalk.qa.teleport(p.x,p.z))throw Error('blocked origin '+origin);
      return FreeWalk.snapshot().s;
     },{step,origin,prior});
     await exit.tap();await map.locator('.fw-map-next').tap();
     const preview=await page.evaluate(()=>({from:routeQA.from,to:routeQA.to,route:routeQA.r,places:FreeWalk.qa.town.targets}));
     assert.ok(preview.route?.points?.length>2,'walkable route for '+step);
     assert.equal(+preview.from.x.toFixed(2),start.x);assert.equal(+preview.from.z.toFixed(2),start.z);
     assert.deepEqual([preview.to.x,preview.to.z],[preview.places[id].x,preview.places[id].z]);
     await go.tap();const guided=await page.evaluate(()=>FreeWalk.snapshot());
     assert.equal(guided.manual.id,id);assert.equal(guided.manual.step,step);assert.equal(guided.s.x,start.x);assert.equal(guided.s.z,start.z);
     log('live story '+step+' → '+id+' from '+origin);
    }
    // Real Adventure three-dimensional map -> Whole city -> Fair pin ->
    // exact route preview from persisted player position -> Go.
    const from=await page.evaluate(()=>{const s=FreeWalk.snapshot().s;FreeWalk.close('quiet');return s;});
    await page.evaluate(()=>{
     const R=THREE.WebGLRenderer;THREE.WebGLRenderer=class extends R{constructor(o){super(o);this.render=()=>{};}};
     ringfighterGame.open('adventure',{onReady:()=>{window.navMapReady=true;}});
    });
    log('opening Adventure map');await page.waitForFunction(()=>window.navMapReady===true,null,{timeout:90000});
    log('Adventure ready');await page.getByRole('button',{name:'Whole city',exact:true}).tap();log('whole city tapped');
    await page.waitForFunction(()=>!document.querySelector('.adv-player-spot')?.hidden);
    const fair=page.locator('.adv-pin[data-place=fair]');
    log('player marker visible');await fair.waitFor({state:'visible',timeout:15000});
    log('Fair pin visible');
    await page.evaluate(()=>{const open=FreeWalk.open;FreeWalk.open=(...a)=>{window.nav3dCalled=a[0];return open(...a).then(ok=>{window.nav3dOK=ok;return ok;}).catch(e=>{window.nav3dFail=String(e);throw e;});};});
    await fair.tap();log('Fair pin tapped');
    try{await page.waitForFunction(()=>FreeWalk.snapshot()?.mapOpen&&!document.querySelector('.fw-map-actions button:last-child')?.disabled,null,{timeout:80000});}
    catch(e){console.error(await page.evaluate(()=>({called:window.nav3dCalled,ok:window.nav3dOK,fail:window.nav3dFail,active:FreeWalk.playing,scenario:FreeWalk.snapshot()?.walk,caption:document.querySelector('.fw-map-caption')?.textContent,notice:document.querySelector('.fw-notice')?.textContent,routeFrom:routeQA?.from,routeTo:routeQA?.to,currentDialog:ringfighterGame.modalTab})));throw e;}
    const here=await page.evaluate(()=>FreeWalk.snapshot().s);
    assert.equal(here.x,from.x);assert.equal(here.z,from.z);
    assert.match(await map.locator('.fw-map-caption').textContent(),/Fairground/);
    await go.tap();assert.equal(await page.evaluate(()=>FreeWalk.snapshot()?.manual?.id),'fair');
    console.log('PASS full Adventure map marker and named pick opens routed walk from saved position');

   }
   assert.deepEqual(errors,[]);
   console.log('PASS market → fair',width,height,lang,JSON.stringify(route));await page.close();
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
