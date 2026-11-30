/* GOTR-0136: actual touchscreen action and the existing Chapter 1 ticket gates. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
(async()=>{
 const s=await serve(), b=await chromium.launch({executablePath:process.env.CHROME || undefined,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await boot(p,'http://127.0.0.1:'+s.address().port,'en','Walk Controls QA');
  // On software-only build hosts skip GPU warmup/drawing, never loading, sim or inputs.
  if(process.env.HUD_LOGIC_ONLY==='1') await p.evaluate(()=>{
    const town=FreeWalkTown, build=town.build;
    town.build=(...args)=>{const world=build(...args); world.ready=async()=>{}; return world;};
    const renderer=app.engine.renderer, render=renderer.render;
    renderer.render=function(scene,...args){if(scene!==FreeWalk.qa.town?.scene) return render.call(this,scene,...args);};
  });
  const step='dream_gym_talk';
  const prepared=await p.evaluate(async step=>{
   const g=ringfighterGame,ctx={store:g.store,startFight:g.startFight,startTraining:g.startTraining,change:a=>{const r=g.store.gameAction(a);if(r.ok)g.apply?.();return r.ok;}};
   for(const id of AdventureProgress.dreamSteps){if(id===step)break;if(!AdventureProgress.dreamDone(g.store.game(),id))await AdventureOldTown.devSkip(ctx,id);}
   document.querySelectorAll('dialog[open]').forEach(d=>d.close());AdventureOldTown.closeBeat();
   window.__calls=[];const original=AdventureOldTown.start;
   AdventureOldTown.start=(ctx,id)=>{__calls.push(id);return original(ctx,id);};
   return FreeWalk.storyWalk();
  },step);
  assert.equal(prepared?.step,step);
  const open=async()=>{await p.evaluate(step=>FreeWalk.open({walk:step}),step);await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:150000});};
  await open();
  const hud=p.locator('.free-walk[open]');const run=hud.locator('.fw-run');
  assert.equal(await hud.locator('.fw-skip').count(),0,'story walks cannot be skipped from the HUD');
  assert.equal(await hud.locator('.fw-hud,.fw-title').count(),0);
  assert.ok((await hud.locator('.fw-zoom').boundingBox()).y<(await run.boundingBox()).y);
  const out=process.argv[2];if(out) fs.mkdirSync(out,{recursive:true});
  for(const width of [375,393]) {
   await p.setViewportSize({width,height:852});
   for(const [l,expected] of [['he','ריצה'],['ru','Бег'],['en','Run']]){
    await p.evaluate(l=>app.setLanguage(l),l);
    assert.equal(await run.textContent(),expected);
    assert.equal(await hud.locator('.fw-skip').count(),0);
    assert.equal(await hud.evaluate(d=>getComputedStyle(d).direction),'ltr');
    const a=await hud.locator('.fw-nav').boundingBox();
    assert.ok(a.height<=32,'objective should fit one line');
    for (const button of await hud.locator('.fw-view-tools button:visible').all()){
      const c=await button.boundingBox(); assert.ok(c.width>=44&&c.height>=44);
      assert.ok(a.x+a.width<=c.x||a.y+a.height<=c.y||c.y+c.height<=a.y,'objective and tools do not overlap');
    }
    if(out) await p.screenshot({path:path.join(out,'hud-'+width+'-'+l+'.png')});
   }
  }
  const controlled=await p.evaluate(()=>{
    const t=FreeWalk.qa.town, C=FreeWalkCore, E=t.roads.edges.filter(x=>x.len>35).sort((a,b)=>b.len-a.len)[0];
    const q=C.lanePose(t.roads,E.id,1,E.len/2);
    FreeWalk.qa.yaw=q.ry; if(!FreeWalk.qa.teleport(q.x,q.z))throw Error('QA segment is not walkable');
    return {x:q.x,z:q.z};
  });
  // Hold full joystick deflection past the old auto-run threshold. Toggle using
  // the other finger; no DOM click or QA movement helper substitutes for thumb input.
  const client=await p.context().newCDPSession(p);
  const dispatch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
  const stick=await hud.locator('.fw-pad .fw-stick').boundingBox(), rb=await run.boundingBox();
  const move={id:1,x:Math.round(stick.x+stick.width/2),y:Math.round(stick.y+stick.height/2)};
  const second={id:2,x:Math.round(rb.x+rb.width/2),y:Math.round(rb.y+rb.height/2)};
  await dispatch('touchStart',[move]);
  move.y-=48; await dispatch('touchMove',[move]);
  await p.waitForTimeout(1200);
  const read=()=>p.evaluate(()=>{const x=FreeWalk.snapshot();return {s:x.s,f:x.perf.frames,ms:x.perf.meanMs}});
  const speed=async()=>{const a=await read(); await p.waitForTimeout(800); const b=await read();
    const time=(b.f*b.ms-a.f*a.ms)/1000;
    return Math.hypot(b.s.x-a.s.x,b.s.z-a.s.z)/time;
  };
  const toggle=async(on)=>{await dispatch('touchStart',[move,second]); await dispatch('touchEnd',[second]);
    assert.equal(await run.getAttribute('aria-pressed'),String(on));
    assert.equal(await hud.locator('.fw-pad').evaluate(e=>e.classList.contains('active')),true);
    await p.waitForTimeout(300);
  };
  const a=await speed(); await toggle(true); const c=await speed(); await toggle(false); const d=await speed();
  await dispatch('touchEnd',[]);
  assert.ok(a>1.8&&c>a*1.30&&d>1.8&&d<c/1.3,JSON.stringify({ordinary:a,run:c,walkAgain:d,controlled}));
  await run.tap(); assert.equal(await run.getAttribute('aria-pressed'),'true');
  await run.tap(); assert.equal(await run.getAttribute('aria-pressed'),'false');
  // Deliver the same destination coordinates to the real walking guide;
  // both stale and live cases go through the arrival ring, never a HUD button.
  const enterRing=()=>p.evaluate(()=>{
    const target=FreeWalk.qa.town.targets.bruno;
    if(!FreeWalk.qa.teleport(target.x,target.z))throw Error('Bruno arrival ring must remain reachable');
  });
  await p.evaluate(()=>FreeWalk.tickets().clear());
  await enterRing();await p.waitForTimeout(800);
  const stale=await p.evaluate(()=>({calls:__calls.length,walking:FreeWalk.playing}));
  assert.deepEqual(stale,{calls:0,walking:true});
  await p.evaluate(()=>FreeWalk.close('quiet'));
  await open();
  assert.equal(await hud.locator('.fw-skip').count(),0);
  await enterRing();
  await p.waitForFunction(step=>!FreeWalk.playing&&__calls.includes(step),step,{timeout:90000,polling:300});
  assert.deepEqual(await p.evaluate(()=>__calls),[step]);
  assert.deepEqual(errors,[]);
  if(out)fs.writeFileSync(path.join(out,'proof.json'),JSON.stringify({step,walkSpeed:a,runSpeed:c,walkAgain:d,stale,errors},null,2));
  console.log('PASS real touch HUD, three LTR languages, sprint and exactly-once quest arrival',JSON.stringify({walk:a,run:c,walkAgain:d,step,stale}));
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
