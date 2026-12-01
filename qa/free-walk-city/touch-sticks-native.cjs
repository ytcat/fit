// Native touch + production pointer/motion/camera code in a deterministic flat tool room.
// The full-city browser smoke has its own heavier fixture (stick-precision.cjs).
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const abs=f=>path.join(root,f),mag=(a,b)=>Math.hypot(a,b);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-gpu','--renderer-process-limit=1']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><dialog class="free-walk story-scene" data-input="touch"><div class="story-host"></div><div class="fw-pad"><div class="fw-stick"><div class="fw-glow"></div><i class="fw-knob"></i></div></div><div class="fw-look-pad"><div class="fw-stick"><i class="fw-knob"></i></div></div></dialog>');
  await page.addStyleTag({path:abs('adventure/story/story.css')});
  await page.addStyleTag({path:abs('adventure/free-walk/free-walk.css')});
  await page.addScriptTag({path:abs('assets/vendor/three.min.js')});
  await page.addScriptTag({path:abs('adventure/free-walk/free-walk-core.js')});
  const ref=process.env.GOTR_TOUCH_COMPARE_REF;
  const js=ref?require('node:child_process').execFileSync('git',['show',ref+':adventure/free-walk/free-walk.js'],{encoding:'utf8'}):
    fs.readFileSync(abs('adventure/free-walk/free-walk.js'),'utf8'), end=js.lastIndexOf('})();');
  const probe=`const d=document.querySelector('dialog');d.showModal();
  const host=d.querySelector('.story-host'),pad=d.querySelector('.fw-pad'),lookPad=d.querySelector('.fw-look-pad');
  const N=240,G=Core().grid({x0:-60,z0:-60,cell:.5,nx:N,nz:N,heights:new Float32Array(N*N),walk:new Uint8Array(N*N).fill(1)});
  let ms=performance.now(),release;
  const setup=(locked=false)=>{
   release?.(null,true);
   run={town:{grid:G,update(){}},pad,keys:new Set(),analog:[0,0],s:{x:0,z:0,ry:Math.PI},yaw:0,camYaw:0,
     poseT:0,zoom:1,zoomTarget:1,groundY:0,turn:Math.PI,last:{hud:1e9,guide:1e9,save:1e9},
     center:new THREE.Vector3(0,1.25,0),camera:new THREE.PerspectiveCamera(50,393/852,.1,520),
     rig:{root:new THREE.Group()},blob:{position:new THREE.Vector3()}};
   if(locked)Object.assign(run,{maze:{active:true,tick(){}},mazeView:{target:9.7,distance:9.7}});
   release=bindMovement(run,host,pad,pad.querySelector('.fw-stick'),pad.querySelector('.fw-knob'),pad.querySelector('.fw-glow'),lookPad,lookPad.querySelector('.fw-knob'));
   place(true);
  };
  const probeRead=()=>({x:run.s.x,z:run.s.z,v:Math.hypot(run.camVX??0,run.camVZ??0),
   yaw:run.yaw,throw:run.moveThrow,shown:run.camYaw,p:run.pitchTarget??.6,actualP:run.camP,vx:run.camVX,vz:run.camVZ,sprint:!!run.autoRun});
  setup();window.probe={read:probeRead,tick(n){for(let i=0;i<n;i++)step(1/60,ms+=1000/60,false);return probeRead();},
   rebase(locked){release?.(null,true);Object.assign(run,{yaw:0,camYaw:0,pitchTarget:.6,camOffset:0,camVX:0,camVZ:0,lookRate:null,lookStick:null,touchPace:null,moveBasis:null});
    Object.assign(run.s,{x:0,z:0,ry:Math.PI,walking:false,dist:0});
    run.maze=locked?{active:true,tick(){}}:null;run.mazeView=locked?{target:9.7,distance:9.7}:null;
    run.center.set(0,1.25,0);place(true);return probeRead();}};
  `;
  await page.addScriptTag({content:js.slice(0,end)+probe+js.slice(end)});
  const coords=async s=>{const r=await page.locator(s).boundingBox();assert.ok(r,JSON.stringify(errors));return{x:r.x+r.width/2,y:r.y+r.height/2};};
  const L=await coords('.fw-pad .fw-stick'),R=await coords('.fw-look-pad');
  const cdp=await page.context().newCDPSession(page);
  const touch=async(type,points)=>{
   await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([p,dx=0,dy=0,id=1])=>({id,x:p.x+dx,y:p.y+dy}))});
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  };
  const tick=n=>page.evaluate(n=>probe.tick(n),n);
  const reset=locked=>page.evaluate(locked=>probe.rebase(locked),locked);
  async function nudge(p,dx,dy,n){
   await reset(false);await touch('touchStart',[[p]]);await touch('touchMove',[[p,dx,dy]]);
   const a=await tick(n);await touch('touchEnd',[]);return {a,rest:await tick(24)};
  }
  const tiny=await nudge(L,3,2,45),light=await nudge(L,9,0,45),diag=await nudge(L,12,-11,45),full=await nudge(L,41,0,45);
  const deadLook=await nudge(R,4,3,45),lightLook=await nudge(R,13,8,45),fullLook=await nudge(R,48,0,45);
  if(ref){
    console.log('Comparison',JSON.stringify({ref,light:light.a,diag:diag.a,deadLook:deadLook.a,fineCamera:lightLook.a,fullCamera:fullLook.a}));
    assert.deepEqual(errors,[]);
    return;
  }
  assert.ok(tiny.a.v<1e-5&&light.a.v>.045&&light.a.v<.19&&light.a.x>.025&&Math.abs(light.a.z)<.025);
  assert.ok(diag.a.x>.07&&diag.a.z<-.07&&diag.a.v<.9,JSON.stringify(diag));
  assert.ok(Math.abs(full.a.v-3.3966)<.02&&full.rest.v<1e-5&&mag(full.rest.x-full.a.x,full.rest.z-full.a.z)<.15);
  assert.equal(deadLook.a.yaw,0);
  assert.ok(Math.abs(lightLook.a.yaw)>.045&&Math.abs(lightLook.a.yaw)<.26&&Math.abs(lightLook.a.p-.6)<.12,JSON.stringify(lightLook));
  assert.ok(Math.abs(fullLook.a.shown)>.95&&fullLook.a.x===0&&fullLook.rest.yaw===fullLook.a.yaw);
  assert.equal(lightLook.rest.p,lightLook.a.p);
  await reset(false);await touch('touchStart',[[L]]);
  await touch('touchMove',[[L,0,-40]]);const walk=await tick(30);assert.equal(walk.sprint,false);
  await touch('touchMove',[[L,0,-56]]);const flick=await tick(8);assert.equal(flick.sprint,false);
  await touch('touchMove',[[L,0,-40]]);await tick(3);
  await touch('touchMove',[[L,0,-56]]);const sprint=await tick(28);assert.ok(sprint.sprint&&sprint.v>6.95,JSON.stringify(sprint));
  await touch('touchMove',[[L,0,-43]]);assert.ok((await tick(5)).sprint);
  await touch('touchMove',[[L,0,-36]]);const slow=await tick(18);assert.ok(!slow.sprint&&Math.abs(slow.v-3.3966)<.09,JSON.stringify(slow));
  await touch('touchEnd',[]);
  const locked=await reset(true);
  await touch('touchStart',[[R]]);await touch('touchMove',[[R,48,-35]]);const trappedLook=await tick(40);
  assert.ok(trappedLook.shown===locked.shown&&trappedLook.actualP===1.12);await touch('touchEnd',[]);
  await touch('touchStart',[[L]]);await touch('touchMove',[[L,0,-56]]);const venueWalk=await tick(35);
  assert.ok(!venueWalk.sprint&&Math.abs(venueWalk.v-3.3966)<.02);
  await touch('touchEnd',[]);assert.deepEqual(errors,[]);
  const report={viewport:[393,852],light:light.a,diag:diag.a,walk:walk.v,sprint:sprint.v,backToWalk:slow.v,
    fineCamera:lightLook.a,fullCamera:fullLook.a,venue:venueWalk};
  console.log('PASS native touch, both softened sticks, no spring on release, deliberate sprint, fixed venue view',JSON.stringify(report));
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
