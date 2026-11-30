'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve(),browser=await chromium.launch({
  executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader']
 });
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const source=fs.readFileSync(path.resolve(__dirname,'../../adventure/free-walk/free-walk.js'),'utf8'),tail=source.lastIndexOf('})();');
  const probe=`window.testFairCamera=(routes)=>{
   const R=run,g=R.town.grid,dt=1/60;
   return routes.map(q=>{
    const start=q.arch?0:.8,v=q.arch?4.4:1.2,ox=q.x-q.dx*start,oz=q.z-q.dz*start;
    Object.assign(R,{yaw:q.yaw,camYaw:q.yaw,touchAim:{offset:0},groundY:g.height(ox,oz),camVZ:q.dz*v,camVX:q.dx*v,camOffset:0,camD:11.5,camP:.6});
    Object.assign(R.s,{x:ox,z:oz});place(true);const frames=[];
    for(let i=0;i<(q.arch?280:125);i++){
      const x=ox+q.dx*v*i*dt,z=oz+q.dz*v*i*dt;if(!g.allowed(x,z))break;
      Object.assign(R.s,{x,z});R.groundY=g.height(x,z);place(false,dt);
      const hit=cameraRay(R.town,R.center.x,R.center.y,R.center.z,R.camYaw,R.camP,11.5,false);
      const eye=R.camera.position;
      frames.push({d:R.camD,eyeY:eye.y,eyeSolid:g.top(eye.x,eye.z)>eye.y,yaw:R.camYaw,rayPassed:hit.free+1e-5>=R.camD});
    }
    return {q,min:Math.min(...frames.map(f=>f.d)),maxDrop:Math.max(...frames.slice(1).map((f,i)=>frames[i].d-f.d)),maxHeightChange:Math.max(...frames.slice(1).map((f,i)=>Math.abs(frames[i].eyeY-f.eyeY))),frames:frames.length,eyeHits:frames.filter(f=>f.eyeSolid).length,rayUnsafe:frames.filter(f=>!f.rayPassed).length};
   });
  };`;
  await page.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:source.slice(0,tail)+probe+source.slice(tail)}));
  await boot(page,'http://localhost:'+server.address().port,'en','Fair camera clearance');
  // This test measures camera geometry, not GPU rendering. Preserve the
  // real town build (baked walking field, all authored meshes) and skip
  // the optional shader prewarm/software drawing during the route replay.
  await page.evaluate(()=>{
    app.engine.renderer.render=()=>{};
    const original=FreeWalkTown.build;
    FreeWalkTown.build=(...args)=>{const town=original(...args);town.ready=async()=>true;return town;};
  });
  assert.equal(await page.evaluate(()=>FreeWalk.open({start:'fair',look:'night'})),true,'night Fair completed scene build');
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:180000});
  // The old aisle origins are now inside the authored concrete footprint
  // that the foot-collision correction closes. Replay the same stress around
  // all four real edges; the camera looks away so its boom faces the wheel.
  const a=.36,c=Math.cos(a),s=Math.sin(a),route=(x,z,u,v,nx,nz)=>{
   const dx=u*c+v*s,dz=-u*s+v*c, fx=nx*c+nz*s,fz=-nx*s+nz*c;
   return {x:3*(94+x*c+z*s),z:3*(-13-x*s+z*c),dx,dz,yaw:Math.atan2(-fx,-fz)};
  };
  const routes=[
   route(-.55,4.07,1,0,0,1),route(.4,-4.22,-1,0,0,-1),
   route(-5.20,-.35,0,1,-1,0),route(5.31,.28,0,-1,1,0),
   {x:258,z:14,dx:0,dz:-1,yaw:0,arch:true}
  ];
  const results=await page.evaluate(r=>window.testFairCamera(r),routes);
  console.log(JSON.stringify(results));
  for(const r of results){
   assert.ok(r.frames>=90 && !r.eyeHits && !r.rayUnsafe,JSON.stringify(r));
   // With the platform solid, keep at least 9 m out of the 11.5 m boom and
   // bound any contraction to one 0.5 m height-field cell per rendered frame.
   assert.ok(r.min>9 && r.maxDrop<.50 && r.maxHeightChange<.35,JSON.stringify(r));
   if(r.q.arch)assert.equal(r.min,11.5);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
