'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline',override=process.argv[4];
const read=(p)=>fs.readFileSync(path.join(root,p));
const source=override?fs.readFileSync(override):read('adventure/gloryland-map.js');
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Overhead map renderer</title><button id="build">Open map</button><script src="/assets/vendor/three.min.js"></script><script src="/adventure/gloryland-map.js"></script>';
const srv=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/'){res.setHeader('content-type','text/html');return res.end(html)}
 if(p==='/adventure/gloryland-map.js'){res.setHeader('content-type','application/javascript');return res.end(source)}
 try{if(!p.startsWith('/assets/'))throw Error('not an asset');res.setHeader('content-type',p.endsWith('.js')?'application/javascript':p.endsWith('.webp')?'image/webp':'application/octet-stream');res.end(read(p.slice(1)))}catch{res.statusCode=404;res.end()}
});
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const ctx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+srv.address().port);
  await p.evaluate(()=>{
   document.querySelector('#build').addEventListener('click',()=>{
    const scene=new THREE.Scene(),renderer=new THREE.WebGLRenderer({antialias:false}),camera=new THREE.PerspectiveCamera(30,393/852,2,1600);
    renderer.setSize(393,852);renderer.outputEncoding=THREE.sRGBEncoding;
    document.body.append(renderer.domElement);camera.position.set(0,100,100);camera.lookAt(0,0,0);
    const map=GlorylandMap.build(scene,{time:'night',renderer,quality:'high',shadowSize:512});
    window.qaMap={scene,renderer,camera,map};
   });
  });
  await p.locator('#build').tap({timeout:30000});
  await p.waitForFunction(()=>!!window.qaMap,null,{timeout:120000});
  const result=await p.evaluate(()=>{
   const {map,renderer,camera}=qaMap;
   const cars=map.layout.inst['cars moving'],lights=map.layout.inst['carlights moving'],trams=map.layout.inst['trams moving'];
   if(!cars?.mesh||!lights?.mesh||!trams?.mesh)throw Error('Expected real generated map cars, headlights and trams');
   const candidates=cars.list.map((o,i)=>({o,i,L:Math.hypot(o.mv.b[0]-o.mv.a[0],o.mv.b[1]-o.mv.a[1])})).sort((a,b)=>b.o.mv.off-a.o.mv.off);
   const {o,i,L}=candidates[0],m=o.mv,li=lights.list.findIndex(v=>v.mv===m);
   if(li<0)throw Error('No paired real night lights for selected car');
   const gl=renderer.getContext(),target=new THREE.WebGLRenderTarget(128,128),tiny=new THREE.Scene();
   tiny.add(new THREE.AmbientLight(0xffffff,1.2));
   const shotCam=new THREE.OrthographicCamera(-8,8,8,-8,.1,100);shotCam.up.set(0,0,-1);
   const pose=(mesh,index)=>{const mat=new THREE.Matrix4();mesh.getMatrixAt(index,mat);const a=mat.elements;return {x:a[12],z:a[14],fx:a[8],fz:a[10]};};
   function renderPair(endpoint){
    const list=[[cars.mesh,i],[lights.mesh,li]],saved=[];
    for(const [mesh,index] of list){
     const first=new THREE.Matrix4(),selected=new THREE.Matrix4(),color0=new THREE.Color(),colorSel=new THREE.Color();mesh.getMatrixAt(0,first);mesh.getMatrixAt(index,selected);mesh.getColorAt(0,color0);mesh.getColorAt(index,colorSel);
     saved.push({mesh,first,color0,parent:mesh.parent,count:mesh.count});
     mesh.setMatrixAt(0,selected);mesh.setColorAt(0,colorSel);mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.count=1;tiny.add(mesh);
    }
    shotCam.position.set(endpoint[0],30,endpoint[1]);shotCam.lookAt(endpoint[0],0,endpoint[1]);shotCam.updateMatrixWorld(true);
    const buf=new Uint8Array(128*128*4);renderer.setRenderTarget(target);
    try{renderer.render(tiny,shotCam);renderer.readRenderTargetPixels(target,0,0,128,128,buf)}
    finally{renderer.setRenderTarget(null);for(const s of saved){s.parent.add(s.mesh);s.mesh.count=s.count;s.mesh.setMatrixAt(0,s.first);s.mesh.setColorAt(0,s.color0);s.mesh.instanceMatrix.needsUpdate=true;s.mesh.instanceColor.needsUpdate=true}}
    let n=0,sx=0,sy=0;for(let k=0;k<128*128;k++){const q=k*4;if(buf[q]+buf[q+1]+buf[q+2]>30){n++;sx+=k%128;sy+=Math.floor(k/128)}}
    return {n,x:sx/n,y:sy/n,glError:gl.getError()};
   }
   const epsilon=1/60,atEnd=(L-m.s0+2*L*(m.s0>=L?1:0))/m.speed,atStart=atEnd+L/m.speed;
   let last=0;
   const samples=[];
   for(const [name,t,endpoint] of [['end',atEnd,m.b],['start',atStart,m.a]]){
    const pair=[];
    for(const delta of [-epsilon,epsilon]){
     const now=t+delta;map.update(now-last,camera,renderer);last=now;
     const car=pose(cars.mesh,i),lamp=pose(lights.mesh,li),tram=pose(trams.mesh,0),mv=trams.list[0].mv;
     const T=Math.hypot(mv.b[0]-mv.a[0],mv.b[1]-mv.a[1]),u=(mv.b[0]-mv.a[0])/T,v=(mv.b[1]-mv.a[1])/T,s=(mv.s0+mv.speed*now)%(2*T);
     const tx=s<T?mv.a[0]+u*s-v*mv.off:mv.b[0]-u*(s-T)+v*mv.off;
     const tz=s<T?mv.a[1]+v*s+u*mv.off:mv.b[1]-v*(s-T)-u*mv.off;
     pair.push({car,lamp,tramOriginalError:Math.hypot(tram.x-tx,tram.z-tz),pixels:renderPair(endpoint)});
    }
    const [a,b]=pair;const travel=Math.hypot(a.car.x-b.car.x,a.car.z-b.car.z),angle=Math.acos(Math.max(-1,Math.min(1,(a.car.fx*b.car.fx+a.car.fz*b.car.fz)/(Math.hypot(a.car.fx,a.car.fz)*Math.hypot(b.car.fx,b.car.fz)))))*180/Math.PI;
    const pixelShift=Math.hypot(a.pixels.x-b.pixels.x,a.pixels.y-b.pixels.y);
    samples.push({name,travel,angle,pixelShift,pair});
   }
   target.dispose();map.dispose();renderer.dispose();
   return {off:m.off,roadLength:L,speed:m.speed,cars:cars.mesh.count,lights:lights.mesh.count,trams:trams.mesh.count,samples};
  });
  console.log(JSON.stringify(result));
  assert(result.off>1.5);assert(result.cars===result.lights);assert(result.cars>10);
  for(const s of result.samples){
   for(const q of s.pair){assert(Math.hypot(q.car.x-q.lamp.x,q.car.z-q.lamp.z,q.car.fx-q.lamp.fx,q.car.fz-q.lamp.fz)<.00001);assert(q.tramOriginalError<.0001);assert(q.pixels.n>0);assert.equal(q.pixels.glError,0)}
   if(baseline){assert(s.travel>2*result.off-.01);assert(s.angle>179.9);assert(s.pixelShift>2*result.off*128/16-15)}
   else {assert(s.travel<.25);assert(s.angle<5);assert(s.pixelShift<5)}
  }
  assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED actual map car jump at both lane ends with matching rendered light jump':'PASS real overhead traffic continuity at both turns, matching night lights, unchanged trams; real isolated WebGL pixels verified');
 }finally{await browser?.close();srv.closeAllConnections();await new Promise(r=>srv.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
