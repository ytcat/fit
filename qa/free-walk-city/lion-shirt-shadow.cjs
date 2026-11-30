'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
(async()=>{
 const srv=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const out=process.argv[2],expectPatched=process.argv[3]!=='baseline';
  fs.mkdirSync(out,{recursive:true});
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'}),errors=[];
  if(!expectPatched){
   const js=require('node:child_process').execFileSync('git',['show','e2c52e73:adventure/free-walk/free-walk.js'],{encoding:'utf8'});
   await p.route('**/adventure/free-walk/free-walk.js*',r=>r.fulfill({contentType:'application/javascript',body:js}));
  }
  p.on('pageerror',e=>errors.push(e.message));
  const seed=new Map(),store=new CareerStore({getItem:k=>seed.get(k)??null,setItem:(k,v)=>seed.set(k,String(v)),removeItem:k=>seed.delete(k)});
  await store.withWrite(()=>store.create('Shadow QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({key,value})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>8,configurable:true});
   localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');
  },{key:store.key,value:seed.get(store.key)});
  await p.goto('http://127.0.0.1:'+srv.address().port+'/?walkq=0',{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:90000});
  await p.evaluate(()=>{
   // The native walk/path/outfit is real. Mute only continuous whole-city GPU drawing
   // on this software browser; below, draw the actual moving rig/shaders in isolation
   // under the same street sun settings for pixel-measurable A/B.
   const build=FreeWalkTown.build;
   FreeWalkTown.build=opts=>{
    const town=build(opts),render=opts.renderer.render.bind(opts.renderer);
    opts.renderer.render=(scene,camera)=>{if(scene!==town.scene)return render(scene,camera);};
    town.ready=async()=>true;return town;
   };
   app.engine.renderer.render=()=>{};
  });
  console.log('app ready');
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:90000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:90000});
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:90000});
  const cdp=await p.context().newCDPSession(p);
  const start=await p.evaluate(()=>{
   const {town}=FreeWalk.qa, f=town.places.find(p=>p.id==='fair');
   const roots=[f?.spawn,f?.door].filter(Boolean);
   for(const pt of roots)for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){
     if(Array.from({length:12},(_,i)=>i*.4).every(d=>town.grid.allowed(pt.x-Math.sin(a)*d,pt.z-Math.cos(a)*d))
         &&FreeWalk.qa.teleport(pt.x,pt.z)){
       FreeWalk.qa.yaw=a;return FreeWalk.snapshot().s;
     }
   }
  });
  assert.ok(start,'real Fair path start');
  const {x,y}=await p.evaluate(()=>{const r=document.querySelector('.fw-stick').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};});
  const send=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x,y:y+dy}]});
  await send('touchStart',0);await send('touchMove',-35);await p.waitForTimeout(1500);
  const walking=await p.evaluate(()=>FreeWalk.snapshot().s);
  await send('touchEnd');
  assert.ok(walking.walking&&Math.hypot(walking.x-start.x,walking.z-start.z)>1,'native touch walked through Fair');
  console.log('native walk',JSON.stringify({start,walking}));
  const probe=await p.evaluate(()=>{
   const T=THREE,c=app.engine.coach,cloth=c.root.children.find(o=>o.userData.streetCloth&&o.visible);
   if(!cloth)return null;
   const initial={receive:cloth.receiveShadow,cast:cloth.castShadow},pos=c.root.position.clone(),rot=c.root.quaternion.clone(),town=c.root.parent;
   const w=220,h=280,r=new T.WebGLRenderer({alpha:false,antialias:false,preserveDrawingBuffer:true});
   r.setSize(w,h,false);r.outputEncoding=T.sRGBEncoding;
   r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;
   const target=new T.WebGLRenderTarget(w,h,{depthBuffer:true});
   const scen=new T.Scene(), cam=new T.PerspectiveCamera(32,w/h,.18,24);
   scen.background=new T.Color(0x8fa2a1);
   const plane=new T.Mesh(new T.PlaneGeometry(14,14),new T.MeshStandardMaterial({color:0xbac5bc}));
   plane.rotation.x=-Math.PI/2;plane.receiveShadow=true;scen.add(plane);
   const L=FreeWalkLook.LIGHTS.day;
   const sun=new T.DirectionalLight(L.sun[0],L.sun[1]);
   scen.add(sun,sun.target,new T.HemisphereLight(...L.hemi),new T.AmbientLight(0xffffff,L.amb));
   Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:5,far:260});
   sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=2.5;sun.shadow.mapSize.set(1024,1024);
   sun.castShadow=true;
   const light=new T.Vector3(...L.dir).normalize();sun.position.copy(light.multiplyScalar(120));sun.target.position.set(0,0,0);
   scen.add(c.root);c.root.rotation.set(0,Math.PI,0);
   // Locked-height world-space back view, same anatomy and motion/lighting on every A/B pose.
   const render=(renew,receive)=>{
     cloth.receiveShadow=receive; r.shadowMap.needsUpdate=renew;
     r.setRenderTarget(target);r.render(scen,cam);
     const a=new Uint8Array(w*h*4);r.readRenderTargetPixels(target,0,0,w,h,a);
     return a;
   };
   const patch=initial.receive, stats=[], pict=[];
   // A pose is not advanced between retained-map and refreshed-map captures.
   // Upper torso ROI avoids ground, where the cast shadow is intentionally retained.
   for(let i=0;i<20;i++){
    const phase=i*.051, d=.16*i;
    c.root.position.set(0,0,-d);
    DreamPose.civil(c,{t:phase,dist:d,dt:.051,walk:1});
    c.storyCast?.bagPlace?.(null);
    c.root.updateMatrixWorld(true);
    cam.position.set(.01,1.4,4.55-d);cam.lookAt(0,1.13,-d);cam.updateMatrixWorld(true);
    const cached=render(i%3===0,patch);
    const oldCached=patch ? cached : render(false,true);
    const fresh=render(true,patch);
    const oldFresh=patch ? fresh : render(false,true);
    function region(q, cached, fresh){
     let changed=0,max=0,mae=0,gray=0;
     for(let y=q[1];y<q[3];y++)for(let x=q[0];x<q[2];x++){
      const j=((h-1-y)*w+x)*4,a=Math.round((cached[j]+cached[j+1]+cached[j+2])/3),b=Math.round((fresh[j]+fresh[j+1]+fresh[j+2])/3),diff=Math.abs(a-b);
      if(diff>=10)changed++;max=Math.max(max,diff);mae+=diff; gray+=b;
     }
     const n=(q[2]-q[0])*(q[3]-q[1]);return {changed,max,mae:mae/n,gray:gray/n};
    }
    const hoodROI=[101,102,116,130];
    const hoodie=region(hoodROI,cached,fresh), legacy=region(hoodROI,oldCached,oldFresh), ground=region([15,208,205,276],cached,fresh);
    const toPng=a=>{
     const cv=document.createElement('canvas');cv.width=w;cv.height=h;const X=cv.getContext('2d'),im=X.createImageData(w,h);
     for(let y=0;y<h;y++)im.data.set(a.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
     X.putImageData(im,0,0);return cv.toDataURL();
    };
    if(legacy.changed>6||hoodie.changed>0||i===0||i===8||i===13)pict.push({i,hoodie,cached:toPng(cached),fresh:toPng(fresh),oldCached:toPng(oldCached),oldFresh:toPng(oldFresh)});
    stats.push({i,hoodie,legacy,ground});
   }
   const after={clothesReceive:initial.receive,clothesCast:initial.cast,stats,pict};
   cloth.receiveShadow=initial.receive;c.root.position.copy(pos);c.root.quaternion.copy(rot);town.add(c.root);
   target.dispose();r.dispose();r.forceContextLoss();
   FreeWalk.close('quiet');
   after.restored=cloth.receiveShadow;after.stillCasts=cloth.castShadow;after.walkClosed=!FreeWalk.playing;
   return after;
  });
  assert.ok(probe,'authored street clothes are on the live rig');
  fs.writeFileSync(path.join(out,'stats.json'),JSON.stringify({...probe,pict:undefined,start,walking},null,2));
  for(const f of probe.pict){
   for(const k of ['cached','fresh','oldCached','oldFresh'])fs.writeFileSync(path.join(out,`phase-${f.i}-${k}.png`),Buffer.from(f[k].split(',')[1],'base64'));
  }
  assert.equal(probe.clothesReceive,!expectPatched);
  assert.ok(probe.clothesCast&&probe.stillCasts,'cast shadow still intact');
  assert.ok(probe.walkClosed&&probe.restored,'opt-out restored when returning the rig');
  const max=Math.max(...probe.stats.map(k=>k.hoodie.changed));
  const legacy=Math.max(...probe.stats.map(k=>k.legacy.changed));
  const ground=Math.max(...probe.stats.map(k=>k.ground.changed));
  console.log('shadow differences',JSON.stringify({max,legacy,ground,phases:probe.stats.map(k=>[k.hoodie.changed,k.legacy.changed]),baseline:!expectPatched}));
  assert.ok(legacy>=6&&ground>100,'legacy receiver light changes and the world shadow still moves');
  if(expectPatched)assert.ok(max<=2&&max<legacy*.12,'cached shadow no longer changes the central back over the gait');
  else assert.ok(max>=6,'baseline visual flicker reproduced on the same pose between retained and fresh shadows');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
