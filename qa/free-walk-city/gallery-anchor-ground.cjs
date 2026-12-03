'use strict';
// Check real town floor/colliders, not a rendered walkthrough or device test.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  await p.route('**/ground-check.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><title>Gallery floor fixture</title>'}));
  const url='http://127.0.0.1:'+server.address().port;
  await p.goto(url+'/ground-check.html');
  for(const kind of ['assets/vendor/three.min.js','arena-sets.js','adventure/kai-campaign.js','adventure/gloryland-map.js','adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/free-walk-town.js'])await p.addScriptTag({url:url+'/'+kind});
  const probe=await p.evaluate(()=>{
   const renderer=new THREE.WebGLRenderer({antialias:false});
   const T=FreeWalkTown.build({quality:'low',time:'night',lang:'he',renderer}),S=T.S,a=T.map.layout.fairTentEntrance;
   const open=(x,z)=>{
    const px=(a.x+x)*S,pz=(a.z+z)*S;
    return Math.hypot(x,z)*S<a.radius*S-.10&&pz<a.frontZ*S-.10&&T.grid.allowed(px,pz);
   };
   const points=FreeWalkCore.galleryAnchors(open);
   // At 0.04 map units (12 cm), flood from the main aisle and map which captions can be approached on contiguous walkable floor.
   const cell=.04,queue=[[0,25]],visited=new Set(),ids=new Set();
   for(let k=0;k<queue.length;k++){
    const [x,z]=queue[k],key=x+','+z,gx=x*cell,gz=z*cell;
    if(visited.has(key)||!open(gx,gz))continue;
    visited.add(key);
    const caption=FreeWalkCore.galleryExhibit(gx,gz,null,points);
    if(caption)ids.add(caption.id);
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);
   }
   T.dispose();renderer.dispose();
   return {points,walkable:visited.size,reachable:[...ids].sort()};
  });
  assert.ok(probe.walkable>100,'walkable aisle floods from entrance');
  assert.equal(probe.points.length,9,'all exhibits have distinct floor anchors');
  assert.equal(probe.reachable.length,9,'all nine captions reached from the connected aisle');
  console.log(JSON.stringify(probe));
 }finally{await browser.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
