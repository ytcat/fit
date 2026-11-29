// Same current checkout, deterministic renderer frames. BASELINE names a directory
// with the previous camera-director.js and arena-sets.js only.
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright'), {serve,boot}=require('../free-walk-city/serve.cjs');
const out=path.resolve(process.argv[2]), venues=(process.env.VENUES||'street,docks,underground').split(',');
const rooms={street:[13.4,9,8],docks:[14.65,10.65,6.9],underground:[8.15,8.15,2.95]};
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const server=await serve(), b=await chromium.launch({args:['--no-sandbox']}); const base='http://127.0.0.1:'+server.address().port;
 try{
  for(const venue of venues){
   const ctx=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'no-preference'}), p=await ctx.newPage(), errors=[];
   p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push(m.text());});
   if(process.env.BASELINE) await p.route(/\/(camera-director|arena-sets)\.js(\?|$)/, r=>r.fulfill({path:path.join(process.env.BASELINE,new URL(r.request().url()).pathname.split('/').pop()),contentType:'application/javascript'}));
   await p.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window);
    // Suspend ambient app callbacks after boot, not the engine's own render pipeline.
    window.requestAnimationFrame=fn=>raf(t=>{if(!window.__frameQA||fn!==window.app?.engine?.animate)fn(t);});
   });
   await boot(p,base,'en','Film QA'); console.log(venue,'app booted');
   await p.evaluate(async id=>{
    const e=app.engine,g=ringfighterGame; window.__frameQA=true;
    const t0=performance.now();while(window.Paws?._pending?.()&&performance.now()-t0<15000) await new Promise(r=>setTimeout(r,100));
    if(id==='street')await StoryCast.market.heads.fang.ready(5000);
    e.clock.getDelta=()=>.05;e.framePace=null;e.lastRenderStamp=null;e.animTime=0;
    const change=a=>{const r=g.store.gameAction(a);if(r.ok)g.apply?.();return r.ok;};
    const start=options=>g.startFight({...options,seed:74});
    const story={street:'market_robber',docks:'docks_fight'}[id];
    if(story)AdventureOldTown.storyFightStart({store:g.store,startTraining:g.startTraining,startFight:start,change},story);
    else {if(!change({type:'venue',venueId:id}))throw Error('cannot set Basement');start({rounds:2,roundSeconds:30,restSeconds:8});}
    window.__qaFrames=0;
   },venue);
   // Keep every actual fixed simulation/update frame. Skip only the expensive GPU draw on
   // intervening frames; the last frame of each advance is rendered by e.animate normally.
   const advance=n=>p.evaluate(n=>{const e=app.engine,r=e.renderer,draw=r.render;
    try{for(let k=0;k<n;k++){r.render=k===n-1?draw:()=>{};window.__qaFrames++;e.animate(window.__qaFrames*50);}}
    finally{r.render=draw;}
   },n);
   console.log(venue,'fight started');
   const report={venue,screen:[393,852],shots:[]};
   async function shot(stage,mode,phase){
    const d=await p.evaluate(()=>{
     const e=app.engine,v=e.arena.fightView,m=v.match,c=e.camera,group=e.world.arena.children.find(x=>x.userData.arenaSet&&x.visible),V=()=>new THREE.Vector3();
     const point=o=>o.getWorldPosition(V()).project(c).toArray();
     return {frame:window.__qaFrames,id:v.ringless?.id,phase:m.phase,clock:m.time,mode:e.cameraDirector.mode,
      outcome:m.result?.winner||null,viewYaw:e.viewControls.yaw,local:group.worldToLocal(c.getWorldPosition(V())).toArray(),heading:group.getWorldQuaternion(new THREE.Quaternion()).toArray(), lens:[c.fov,c.aspect],ring:v.ring.visible,ref:v.referee.root.visible,
      subjects:Object.fromEntries(Object.entries(v.coaches).map(([k,f])=>[k,{body:f.joints.chest.getWorldPosition(V()).toArray(),ndc:[point(f.joints.head),point(f.joints.chest)]}]))};
    });
    assert.equal(d.id,venue);assert.equal(d.mode,mode);if(phase)assert.equal(d.phase,phase);
    assert.equal(d.ring,false);assert.equal(d.ref,false);
    const [x,z,y]=rooms[venue];d.inside=Math.abs(d.local[0])<x&&Math.abs(d.local[2])<z&&d.local[1]>.3&&d.local[1]<y;
    d.bothInFrame=Object.values(d.subjects).every(f=>f.ndc.every(q=>Math.abs(q[0])<1&&Math.abs(q[1])<1&&q[2]>0&&q[2]<1));
    report.shots.push({stage,...d});await p.screenshot({path:path.join(out,venue+'-'+stage+'.png'),timeout:60000}); console.log(venue,stage,d.mode,d.phase,d.local.map(x=>x.toFixed(2)).join(','),d.inside,d.bothInFrame);
   }
   await advance(30);await shot('intro','intro','intro');
   await advance(102);await shot('round','free','round');
   const cdp=await ctx.newCDPSession(p), at=await p.evaluate(()=>{
    const c=app.engine.canvas,r=c.getBoundingClientRect();
    for(const y of [440,470,520,400,365]) for(const x of [132,155,172]){
     const hit=document.elementFromPoint(x,y);if((hit===c||app.engine.stage?.contains(hit))&&y>=r.top&&y<r.bottom&&!hit.closest('button,a,[role="button"]')) return {x,y};
    }throw Error('unobstructed stage touch not found');
   });
   const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
   await touch('touchStart',[{...at,id:7}]); await touch('touchMove',[{x:at.x+114,y:at.y,id:7}]); await touch('touchEnd',[]);
   await advance(4);await shot('orbit','free','round');
   assert.ok(Math.abs(report.shots[2].viewYaw-report.shots[1].viewYaw)>.7,'real horizontal swipe turns the orbit');
   await p.locator('#camLock').evaluate(b=>b.click());await advance(24);await shot('lock','lock','round');
   await p.locator('#camLock').evaluate(b=>b.click());await advance(36);
   await p.evaluate(()=>{const v=app.engine.arena.fightView; v.match.finish(v.careerEntry.species,'KO',true);});
   await advance(1);
   const phase=await p.evaluate(()=>app.engine.arena.fightView.match.phase); assert.ok(['scoring','ceremony'].includes(phase),phase);
   await shot('ko','lock',phase);await advance(17);await shot('ko-settled','lock');
   assert.ok(report.shots.at(-1).outcome);assert.deepEqual(errors,[],'no shader or page errors');
   fs.writeFileSync(path.join(out,venue+'.json'),JSON.stringify(report,null,2)+'\n');
   await ctx.close();
  }
 }finally{await b.close(); await new Promise(r=>{server.close(r);server.closeAllConnections();});}
})().catch(e=>{console.error(e);process.exitCode=1;});
