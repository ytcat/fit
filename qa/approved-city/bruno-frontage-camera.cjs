'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'), path=require('node:path'), {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const {serve,boot}=require(root+'/qa/free-walk-city/serve.cjs');
const out=path.resolve(process.argv[2]||'qa/approved-city/bruno-camera-out');
const baseline=process.argv.includes('--before'), discovery=process.argv.includes('--scan');
const follow=process.argv.includes('--follow'), manual=process.argv.includes('--manual');
const tier=process.argv.includes('--high')?'high':'low';
const baselineSha='89169b6e1b7234afdf2e4dc079e450f8f60fcd53';
const routes=[
 {label:'tv-shop-side', lx:-6,lz:12,angle:10,pitch:.55,vx:1,vz:0},
 {label:'gym-entry', lx:-3.5,lz:11.5,angle:5,pitch:.55,vx:1,vz:0},
 {label:'gym-cream-alley', lx:2,lz:12,angle:7,pitch:.55,vx:-1,vz:0},
 {label:'gym-approach', lx:-3.5,lz:12.6,angle:5,pitch:.55,vx:0,vz:-1,length:32},
 {label:'closed-wall-contact',lx:-3.5,lz:11.7,angle:5,pitch:.55,vx:0,vz:-1,length:55},
];fs.mkdirSync(out,{recursive:true});
(async()=>{
 const server=await serve();
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader','--renderer-process-limit=1']});
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  if(tier==='high')await p.addInitScript(()=>Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>8,configurable:true}));
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/free walk|walk startup|context lost/.test(m.text()))console.log(m.type(),m.text());});
  const git=require('node:child_process').execFileSync, load=name=>baseline?git('git',['show',baselineSha+':'+name],{cwd:root,encoding:'utf8'}):fs.readFileSync(root+'/'+name,'utf8');
  const src=load('adventure/free-walk/free-walk.js'), at=src.lastIndexOf('})();');
  if(baseline)await p.route('**/free-walk-town.js?*',r=>r.fulfill({contentType:'text/javascript',body:load('adventure/free-walk/free-walk-town.js')}));
  const diag=`
   window.cameraSightlineQA={
    hasInput(){return Math.hypot(...run.analog)>.9;},
    setup(){
     const R=run,gym=R.town.scene.getObjectByName('walk set gym');
     this.gym=gym;this.mesh=[];
     gym.traverseVisible(o=>{if(o.isMesh&&o.geometry?.attributes.position&&!o.material.transparent&&!o.isInstancedMesh)this.mesh.push(o);});
     const {walk,heights}=R.town.grid;let grid=2166136261;
     for(let i=0;i<walk.length;i++)grid=Math.imul(grid^walk[i]^Math.round(heights[i]*1000),16777619);
     const local=(x,z)=>gym.localToWorld(new THREE.Vector3(x,0,z));
    const test=([x,z])=>{const p=local(x,z);return {x,z,walk:R.town.grid.allowed(p.x,p.z),contact:!!R.town.gymWallContact?.(p.x,p.z)};};
    const walkway=[];for(let x=-6.75;x<=6.75;x+=.25)for(const z of [10.35,11.4,12.1,13.4])walkway.push([x,z]);
    const alley=[[-7,9],[-7,9.5],[-7,10],[6.4,9],[6.4,9.5],[6.4,10]];
    return {origin:gym.position.toArray(),yaw:gym.rotation.y,count:this.mesh.length,grid:grid>>>0,tier:R.town.tier,
      pavement:walkway.map(test),alley:alley.map(test),door:test([-.35,11.4]),wall:[[-3.5,9.5],[.4,9.5],[5,9.5]].map(test)};
    },
    hit(){
     const T=THREE,R=run,c=R.camera;
     c.updateMatrixWorld(true);
     const ray=this.ray||(this.ray=new T.Raycaster()), eye=c.position;
     const direction=c.getWorldDirection(new T.Vector3());ray.set(eye,direction);ray.near=0;ray.far=4;
     const hit=ray.intersectObjects(this.mesh,false)[0];if(!hit)return null;
     const o=hit.object, pt=hit.point;
     return {name:o.name,group:o.parent.name,solid:o.userData.fwSolid??null,nearest:hit.distance,eyeTop:R.town.grid.top(eye.x,eye.z),hitTop:R.town.grid.top(pt.x,pt.z),p:pt.toArray(),eye:eye.toArray()};
    },
    scan(){
     const R=run,{gym}=this,found=[],g=R.town.grid;
     for(let lx=-10;lx<=6;lx+=.50)for(let lz=7;lz<=17;lz+=.50){
      const {x,z}=gym.localToWorld(new THREE.Vector3(lx,0,lz));if(!g.allowed(x,z))continue;
      for(const pitch of [.55,.36])for(let angle=0;angle<16;angle++){
       const yaw=gym.rotation.y+angle*Math.PI/8;
       R.s.x=x;R.s.z=z;
       Object.assign(R,{yaw,camYaw:yaw,camOffset:0,camD:11.5,camP:pitch,pitchTarget:pitch,groundY:g.height(x,z),touchAim:{offset:0},highCamera:0});
       R.center.set(x,R.groundY+1.25,z);place(false);
       const hit=this.hit();
       if(hit&&hit.nearest<1.6&&R.camD>2&&R.camD>hit.nearest+1)found.push({lx,lz,x,z,yaw,pitch,angle,cameraDistance:R.camD,...hit});
      }
     }
     return found;
    },
    seed(q){
     const R=run,g=R.town.grid,gym=this.gym;
     const pos=gym.localToWorld(new THREE.Vector3(q.lx,0,q.lz));
     q.x=pos.x;q.z=pos.z;q.yaw=gym.rotation.y+q.angle*Math.PI/8;
     if(!g.allowed(q.x,q.z))throw Error('fixture off walk grid');
     Object.assign(R.s,{x:q.x,z:q.z,ry:q.yaw,walking:false});
     Object.assign(R,{yaw:q.yaw,camYaw:q.yaw,camOffset:0,camD:11.5,camP:q.pitch,camVX:0,camVZ:0,groundY:g.height(q.x,q.z),pitchTarget:q.pitch,touchPace:null,touchAim:null,moveBasis:null,manualLook:false,manualOrbit:false,turn:q.yaw,camCandidate:undefined,camCandidateTime:0,walkAmt:0,blockedTouch:0,skyTilt:0,highCamera:0});
     R.center.set(q.x,R.groundY+1.25,q.z);place(true);return this.sample();
    },
    sample(){
     const R=run,g=R.town.grid, eye=R.camera.position.clone();
     const points=Object.fromEntries(['head','chest'].map(k=>{const j=R.rig.joints[k];if(!j)throw Error('missing posed '+k);return [k,j.getWorldPosition(new THREE.Vector3())];}));
     const c=R.camera,T=THREE,ray=new T.Raycaster();
     function segment(end,limit){
      const delta=end.clone().sub(eye),length=delta.length();ray.set(eye,delta.normalize());ray.far=Math.min(length-.06,limit??length);
      const hit=ray.intersectObjects(cameraSightlineQA.mesh,false)[0];
      return hit?{dist:hit.distance,group:hit.object.parent.name,point:hit.point.toArray()}:null;
     }
     c.updateMatrixWorld(true);
     const nearHits=[[-.9,-.9],[.9,-.9],[-.9,.9],[.9,.9],[0,0]].map(([x,y])=>segment(new T.Vector3(x,y,0).unproject(c),.30)).filter(Boolean);
     const cameraDepth=this.hit();
     return {eye:eye.toArray(),headHit:segment(points.head),chestHit:segment(points.chest),nearHits, cameraDepth,
      x:R.s.x,z:R.s.z,dist:R.camD,pitch:R.camP,camYaw:R.camYaw,requested:R.yaw,look:R.lookStick,active:!!R.touchAim,analog:[...R.analog]};
    },
    poseTick(ms){step(1/60,ms,true);run.rig.root.updateMatrixWorld(true);return this.sample();},
    render(){const R=run;const draw=window.renderStreetSnapshot||R.e.renderer.render.bind(R.e.renderer);draw(R.town.scene,R.camera);return R.e.renderer.domElement.toDataURL('image/jpeg',.90).split(',')[1];}
   };
  `;
  await p.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:src.slice(0,at)+diag+src.slice(at)}));
  const url='http://127.0.0.1:'+server.address().port;
  await boot(p,url+(tier==='high'?'?qa=1':'?gfx=low&qa=1'), 'en','Camera Sightline QA');
  console.log('APP READY');
  if(process.env.GOTR_SNAPSHOT_ONLY==='1')await p.evaluate(()=>{
   const build=FreeWalkTown.build;
   FreeWalkTown.build=(...args)=>{const t=build(...args);t.ready=async()=>true;return t;};
   const renderer=app.engine.renderer,render=renderer.render;
   window.renderStreetSnapshot=render.bind(renderer);
   renderer.render=()=>{};
  });
  await p.evaluate(tier=>{window.walkBoot=FreeWalk.open({start:'oldtown',look:'day',quality:tier});},tier);
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:120000});
  await p.evaluate(()=>app.engine.renderer.setAnimationLoop(null));
  console.log('GAME READY');
  const setup=await p.evaluate(()=>cameraSightlineQA.setup());
  const {pavement,alley,door,wall,...info}=setup;console.log(JSON.stringify({...info,door,wall,pavementBlocked:pavement.filter(p=>p.contact),alleyBlocked:alley.filter(p=>p.contact)}));
  fs.writeFileSync(path.join(out,'setup.json'),JSON.stringify(setup));
  if(discovery){
   const hits=await p.evaluate(()=>cameraSightlineQA.scan());console.log('Hits',hits.length,JSON.stringify(hits.slice(0,15)));
   fs.writeFileSync(path.join(out,'scan.json'),JSON.stringify(hits));return;
  }
  const cdp=await p.context().newCDPSession(p), touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const pad=await p.locator('.fw-pad .fw-stick').boundingBox(),x=Math.round(pad.x+pad.width/2),y=Math.round(pad.y+pad.height/2);
  const summary=[];
  for(const q of routes){
   console.log('route',q.label);
   const initial=await p.evaluate(q=>cameraSightlineQA.seed(q),q),move={id:1,x,y};
   const cos=Math.cos(initial.camYaw-setup.yaw),sin=Math.sin(initial.camYaw-setup.yaw);
   const h=q.vx*cos-q.vz*sin,v=-q.vx*sin-q.vz*cos;
   let right=[];
   if(manual){
    const stick=await p.locator('.fw-look-pad .fw-stick').boundingBox();
    right=[{id:2,x:Math.round(stick.x+stick.width/2),y:Math.round(stick.y+stick.height/2)}];
   }
   await touch('touchStart',[move,...right]);await touch('touchMove',[{...move,x:x+50*h,y:y-50*v},...right]);
   await p.waitForFunction(()=>cameraSightlineQA.hasInput());
   console.log('native held',q.label);
   const {frames,pics}=await p.evaluate(({length,render})=>{
    const frames=[],pics={};const now=performance.now();
    for(let k=0;k<length;k++){
     const f=cameraSightlineQA.poseTick(now+k*1000/60);frames.push(f);
     if(render&&[0,12,25,42,length-1].includes(k))pics[k]=cameraSightlineQA.render();
    }
    return {frames,pics};
   },{length:q.length||54,render:!process.argv.includes('--logic-only')});
   await touch('touchEnd',[]);
   for(const [k,img] of Object.entries(pics))fs.writeFileSync(path.join(out,q.label+'-'+k+'.jpg'),Buffer.from(img,'base64'));
   const both=frames.filter(f=>f.headHit&&f.chestHit).length,heads=frames.filter(f=>f.headHit).length,chests=frames.filter(f=>f.chestHit).length;
   const brickBoth=frames.filter(f=>f.headHit?.group==='houses (map pieces)'&&f.chestHit?.group==='houses (map pieces)').length;
   const near=frames.filter(f=>f.nearHits.length).length,close=frames.filter(f=>f.cameraDepth?.nearest<1.8).length;
   const min=Math.min(...frames.map(f=>f.dist)), last=frames.at(-1);
   const drop=Math.max(0,...frames.slice(1).map((f,j)=>frames[j].dist-f.dist));
   const project=(x,z)=>Math.sin(setup.yaw)*(x-setup.origin[0])+Math.cos(setup.yaw)*(z-setup.origin[2]);
   const frontMin=Math.min(...frames.map(f=>project(f.x,f.z)));
   const maxYawStep=Math.max(...frames.slice(1).map((f,i)=>Math.abs(Math.atan2(Math.sin(f.camYaw-frames[i].camYaw),Math.cos(f.camYaw-frames[i].camYaw)))));
   const pitchSteps=frames.slice(1).map((f,i)=>Math.abs(f.pitch-frames[i].pitch)).sort((a,b)=>a-b);
   const maxPitchStep=pitchSteps.at(-1)||0, pitchP95=pitchSteps[Math.floor((pitchSteps.length-1)*.95)]||0;
   const directionErrors=frames.slice(1).flatMap((f,i)=>{
    const a=frames[i], dx=f.x-a.x,dz=f.z-a.z;
    if(Math.hypot(dx,dz)<.012)return [];
    const err=Math.atan2(-dx,-dz)-f.requested;
    return [Math.abs(Math.atan2(Math.sin(err),Math.cos(err)))];
   }).sort((a,b)=>a-b);
   const directionChange=directionErrors.at(-1)||0;
   const directionP90=directionErrors[Math.max(0,Math.floor((directionErrors.length-1)*.9))]||0;
   const result={label:q.label,maxYawStep,maxPitchStep,pitchP95,directionChange,directionP90,frontMin,both,brickBoth,heads,chests,near,close,min,drop,moved:Math.hypot(initial.x-last.x,initial.z-last.z),
    camDelta:Math.max(...frames.map(f=>Math.abs(Math.sin((f.camYaw-initial.camYaw)/2)))),
    maxPitch:Math.max(...frames.map(f=>f.pitch))*180/Math.PI,
    held:frames.filter(f=>f.active&&!f.look?.some(Boolean)).length};
   summary.push(result); console.log(JSON.stringify(result));
   fs.writeFileSync(path.join(out,q.label+'.json'),JSON.stringify({q,result,initial,frames}));
  }
  fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
  assert.equal(setup.tier,tier);
  assert.ok(door.walk&&!door.contact,'existing Bruno objective remains reachable');
  assert.ok([...pavement,...alley].every(p=>!p.contact),'contact never fences off the sidewalk or outer alleys');
  assert.ok(summary.every((r,i)=>r.held===(routes[i].length||54)&&r.moved>1&&(follow?r.maxYawStep<.067:r.camDelta<.01)),JSON.stringify(summary));
  if(follow){
   assert.ok(summary.filter(r=>r.camDelta>.10).length>=3,'the helping camera really changes its bearing');
   assert.ok(summary.every(r=>r.directionChange<.45&&r.directionP90<.09),'the chase follows measured travel after the eased onset, without steering the player: '+JSON.stringify(summary));
   assert.ok(summary.every(r=>r.min>8&&r.drop<.6&&r.pitchP95<(r.label==='gym-entry'?.09:.065)&&r.maxPitchStep<.15),'avoid a sharp contraction while automatic yaw traverses the frontage');

  }
  const attack=summary.at(-1);
  if(baseline){
   assert.ok(summary.some(r=>r.near>5),'prove the original near-plane clip');
   assert.ok(attack.frontMin<9.20,'prove the original wall pass-through');
  }else{
   assert.ok(wall.every(p=>p.contact),'actual closed brick segment is solid');
   assert.ok(summary.every(r=>r.near===0&&r.close===0&&r.min>5),JSON.stringify(summary));
   assert.ok(summary.slice(0,-1).every(r=>r.brickBoth===0&&r.both<=((tier==='high'||follow)&&r.label==='tv-shop-side'?5:0)),JSON.stringify(summary));
   assert.ok(attack.frontMin>=9.80&&attack.drop<.6,JSON.stringify(attack));
  }
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
