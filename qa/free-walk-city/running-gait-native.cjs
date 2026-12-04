'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
(async()=>{
 const baseline=process.argv[2]==='baseline';
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const data=new Map(),profile=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await profile.withWrite(()=>profile.create('Disposable Camera Follow QA'));
  assert.ok((await profile.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await page.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:profile.key,value:data.get(profile.key)});
  const raw=await fs.promises.readFile(path.resolve(__dirname,'../../adventure/free-walk/free-walk.js'),'utf8');
  const source=baseline?require('node:child_process').execFileSync('git',['show','4710b59f:adventure/free-walk/free-walk.js'],{encoding:'utf8'}):raw;
  const body=source.replace('function frame(delta) {','function frame(delta) { if(window.manualGaitFrame)return;');
  const tail=body.lastIndexOf('})();');
  const {grab,gait}=require('../walk-gait/gait-metrics.cjs');
  const measure=`const V=(T,x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const grab=${grab.toString()};
  window.runningProbe={
    reset(x,z,a){
      const R=run; window.manualGaitFrame=true;window.DreamPose.debug=true;
      DreamPose.reset(R.rig);Object.assign(R.s,{x,z,dist:0,ry:a+Math.PI,walking:false});
      Object.assign(R,{yaw:a,camYaw:a,camOffset:0,camVX:0,camVZ:0,turn:a+Math.PI,
        touchPace:null,touchAim:null,moveBasis:null,pace:null,poseT:0,groundY:R.town.grid.height(x,z)});
      R.center.set(x,R.groundY+1.25,z);place(true); this.t=0;
    },
    tick(n){
      const R=run, rows=[];let ms=Math.max(performance.now(),this.ms||0);
      for(let k=0;k<n;k++){
         step(1/30,ms+=1000/30,true);this.t+=1/30;
         const r=grab(R.rig,THREE,+this.t.toFixed(4)), g=R.town.grid;
         r.v=Math.hypot(R.camVX,R.camVZ);r.run=R.runOn; r.pose=R.rig.gaitDebug?.plans;
         const h0 = r.v > .3 ? Math.atan2(R.camVX,R.camVZ) : r.fwd;
         const coords=part=>R.rig.joints[part].getWorldPosition(V(THREE));
         r.turnAngles=['L','R'].map((side,k)=>{
          const ankle=coords('foot'+side), knee=coords('knee'+side), shin=ankle.sub(knee), {heel,ball}=r.feet[k];
          return { lateralShin: Math.atan2(shin.x*Math.cos(h0)-shin.z*Math.sin(h0), -shin.y),
            soleYaw: Math.atan2(ball[0]-heel[0],ball[2]-heel[2]), heading: h0 };
         });
         for(const f of r.feet){f.gh=g.height(f.heel[0],f.heel[2]);f.gb=g.height(f.ball[0],f.ball[2]);}
         rows.push(r);
      }
      this.ms=ms;return rows;
    },
    shot(view='side'){
      const R=run, rig=R.rig,t=R.town;
      // Real borrowed runtime rig, camera at player height; a stand-alone
      // render prevents the software browser's compositor affecting captures.
      this.renderer??=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
      const v=this.renderer;v.setSize(393,852,false);v.outputEncoding=THREE.sRGBEncoding;
      const c=new THREE.PerspectiveCamera(43,393/852,.07,75);
      const a=R.turn+Math.PI*(view==='side'?.5:view==='high'?1.28:1);
      c.position.set(R.s.x+4.3*Math.sin(a),R.groundY+(view==='high'?3.9:1.65),R.s.z+4.3*Math.cos(a));c.lookAt(R.s.x,R.groundY+1.04,R.s.z);
      rig.root.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.frame=-1;o.skeleton.update();}});
      v.render(t.scene,c);return v.domElement.toDataURL('image/webp',.90);
    }
  };`;
  await page.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:body.slice(0,tail)+measure+body.slice(tail)}));
  if(baseline){
   const dp=require('node:child_process').execFileSync('git',['show','4710b59f:adventure/story/dream-pose.js'],{encoding:'utf8'});
   await page.route('**/dream-pose.js?*',r=>r.fulfill({contentType:'text/javascript',body:dp}));
  }
  await page.route('**/free-walk-town.js?*',async route=>{
   const source=await fs.promises.readFile(path.resolve(__dirname,'../../adventure/free-walk/free-walk-town.js'),'utf8'), i=source.lastIndexOf('})();');
   const qa=`const buildForTest=window.FreeWalkTown.build;window.FreeWalkTown.build=opts=>{const t=buildForTest(opts);t.ready=async()=>true;const render=opts.renderer.render.bind(opts.renderer);opts.renderer.render=(scene,camera)=>{if(scene!==t.scene)return render(scene,camera);};return t;};`;
   await route.fulfill({contentType:'text/javascript',body:source.slice(0,i)+qa+source.slice(i)});
  });
  await page.goto('http://localhost:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:80000});
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:80000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:80000});
  try { await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:95000}); }
  catch(error){
   console.log('Boot state',await page.evaluate(()=>({open:[...document.querySelectorAll('dialog[open]')].map(x=>[x.className,x.innerText.slice(0,90)]),city:window.FreeWalk?.snapshot(),film:window.DreamScenes?.playing,profile:window.ringfighterGame?.store?.current()?.id})).catch(e=>e.message),errors);
   throw error;
  }
  const path0=await page.evaluate(()=>{
    // Broad actual Fair-side street and waterfront test headings, not an artificial plane.
    const t=FreeWalk.qa.town,g=t.grid, places=[t.targets.fair,...t.places.map(p=>p.spawn)].filter(Boolean);
    const good=(x,z)=>g.allowed(x,z)&&g.top(x,z)<g.height(x,z)+.35&&!t.blocked(x,z);
    for(const p of places)for(let dz=-36;dz<=36;dz+=2)for(let dx=-36;dx<=36;dx+=2)for(let i=0;i<12;i++){
     const a=i*Math.PI/6,x=p.x+dx,z=p.z+dz;
     const ok=Array.from({length:46},(_,j)=>j*.62).every(d=>[-.5,0,.5].every(side=>{
      const xx=x-Math.sin(a)*d+Math.cos(a)*side, zz=z-Math.cos(a)*d-Math.sin(a)*side;
      return good(xx,zz)&&Math.abs(g.height(xx,zz)-g.height(x,z))<.04;
     }));
     if(ok){runningProbe.reset(x,z,a);return {x,z,a};}
    }
  });
  assert.ok(path0,'straight safe run corridor in the actual city');
  console.log('Run corridor',path0);
  const point=sel=>page.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};},sel);
  const stick=await point('.fw-pad .fw-stick');
  assert.ok(await page.locator('.fw-run').isHidden());
  const running=()=>page.locator('.fw-pad').evaluate(e=>e.classList.contains('running'));
  const cdp=await page.context().newCDPSession(page);
  const left=(dx=0,dy=0)=>({id:1,x:stick.x+dx,y:stick.y+dy});
  const send=async(type,touchPoints)=>{await cdp.send('Input.dispatchTouchEvent',{type,touchPoints});if(type==='touchMove')await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));};
  const tick=n=>page.evaluate(n=>runningProbe.tick(n),n);
  const rows=await tick(14),record=n=>tick(n).then(r=>rows.push(...r));
  await send('touchStart',[left()]);
  let hold=left(0,-40);
  await send('touchMove',[hold]);
  await record(28);
  assert.equal(await running(),false);
  const throwTo=async(dx,dy)=>{hold=left(dx,dy);await send('touchMove',[hold]);};
  await throwTo(0,-54);
  await record(4);
  assert.equal(await running(),false,'133ms at 30Hz stays walk');
  await record(25);
  assert.equal(await running(),true);
  const steadyStart=rows.at(-1).t;
  const out=process.argv[3]; if(out)fs.mkdirSync(out,{recursive:true});
  for(let i=0;i<12;i++){
   await record(4);
   if(out&&process.env.GOTR_RUN_DRAW==='1'&&[0,3,6,9].includes(i)){
    const d=await page.evaluate(()=>runningProbe.shot());
    const b=Buffer.from(d.split(',')[1],'base64');if(b.length>5000)fs.writeFileSync(path.join(out,'sprint-'+i+'.webp'),b);
   }
  }
  const steadyEnd=rows.at(-1).t;
  await throwTo(0,-38);
  await record(22);
  assert.equal(await running(),false);
  await send('touchEnd',[]);
  await record(20);
  let turning=null;
  if(process.env.GOTR_RUN_TURN==='1'){
   const sign=process.env.GOTR_RUN_SIDE==='left'?-1:1;
   const corner=await page.evaluate(sign=>{
    const t=FreeWalk.qa.town,g=t.grid,p=t.targets.fair;
    const ok=(x,z,y)=>g.allowed(x,z)&&!t.blocked(x,z)&&g.top(x,z)<g.height(x,z)+.35&&Math.abs(g.height(x,z)-y)<.05;
    for(let dz=-24;dz<=24;dz+=2)for(let dx=-24;dx<=24;dx+=2){
     const x=p.x+dx,z=p.z+dz,y=g.height(x,z);
     if(Array.from({length:15},(_,k)=>k*.5).every(d=>ok(x,z-d,y))&&
       Array.from({length:16},(_,k)=>k*.5).every(d=>[-.35,0,.35].every(lane=>ok(x+sign*(d+lane)*.7071,z-6.2-(d-lane)*.7071,y)))){
       runningProbe.reset(x,z,0);return {x,z};
     }
    }
   },sign);
   assert.ok(corner,'actual city permits audited 45-degree turn');
   const series=await tick(14), rec=n=>tick(n).then(q=>series.push(...q));
   await send('touchStart',[left()]);hold=left(0,-54);await send('touchMove',[hold]);
   await rec(30);
   const change=series.at(-1).t;
   hold=left(sign*39,-39);await send('touchMove',[hold]);
   for(let k=1;k<=28;k++){
    await rec(1);
    if(out&&process.env.GOTR_RUN_DRAW==='1'&&[2,4,6,9,13,18].includes(k)){
     for(const view of ['rear','high','side']){
      const d=await page.evaluate(v=>runningProbe.shot(v),view);
      const b=Buffer.from(d.split(',')[1],'base64');
      if(b.length>5000)fs.writeFileSync(path.join(out,'turn-'+view+'-'+k+'.webp'),b);
     }
    }
   }
   const turnEnd=series.at(-1).t;
   await throwTo(sign*27,-27);await rec(15);await send('touchEnd',[]);await rec(19);
   turning={corner,change,turnEnd,straight:gait(series,{from:.85,to:change}),turn:gait(series,{from:change,to:turnEnd}),end:gait(series,{from:turnEnd})};
   assert.ok(turning.turn.speed>5.9,'gesture remained a deliberate full-rate diagonal while turning');
   // The outside foot cannot sweep far across the body's midline during
   // the first touchdown. Check the actual ankle target as well as speed.
   const outside=sign>0?1:0;
   const placement=series.filter(r=>r.t-change>=.16&&r.t-change<=.24)
     .map(r=>(sign>0?1:-1)*r.pose[outside].x);
   turning.outsideFootMinM=Math.min(...placement);
   assert.ok(placement.length>=3,'sample the same early turning phase');
   if(!baseline)assert.ok(turning.outsideFootMinM>-.14,'outside foot crossed too far in the turn: '+turning.outsideFootMinM);

   if(out)fs.writeFileSync(path.join(out,'turn-metrics.json'),JSON.stringify({...turning,rows:series},null,1));
  }
  const report={baseline,path0,turning,walk:gait(rows,{from:.83,to:1.39}),run:gait(rows,{from:steadyStart,to:steadyEnd}),end:gait(rows,{from:steadyEnd,to:rows.at(-1).t})};
  assert.ok(report.run.speed>7&&report.run.speed<7.22,'control speed kept');
  assert.ok(report.walk.speed>3.30&&report.walk.speed<3.48);
  if(out)fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify({...report,rows},null,1));
  console.log('Measured phone native gait',JSON.stringify(report));
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
