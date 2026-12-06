'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  await p.addInitScript(()=>{
   window.qaAppleMemory=true;
   for(const [key,get] of Object.entries({
    platform:()=>qaAppleMemory?'MacIntel':'Linux',
    userAgent:()=>qaAppleMemory?'Mozilla/5.0 (Macintosh) AppleWebKit Version/26.0 Safari':'QA Chrome',
    deviceMemory:()=>undefined,maxTouchPoints:()=>qaAppleMemory?5:0
   }))Object.defineProperty(Navigator.prototype,key,{get,configurable:true});
  });
  const url='http://127.0.0.1:'+s.address().port+'/';
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>window.FreeWalkTown&&window.THREE&&app.engine.renderer,null,{timeout:120000});
  const mapURL=await p.evaluate(()=>FreeWalk.MAP_SRC);
  await p.addScriptTag({url:new URL(mapURL,url).href});
  const out=await p.evaluate(()=>{
   const renderer=app.engine.renderer;
   function exerciseMap(){
    const scene=new THREE.Scene(),map=GlorylandMap.build(scene,{renderer,quality:'low'});
    const shadow=map.sun.shadow,a=new THREE.WebGLRenderTarget(16,16),b=new THREE.WebGLRenderTarget(16,16);
    shadow.map=a;shadow.mapPass=b;let disposal=0;
    for(const rt of [a,b])rt.addEventListener('dispose',()=>disposal++);
    map.dispose();map.dispose();
    return {disposal,nullTargets:!shadow.map&&!shadow.mapPass,removed:!map.group.parent,contextAlive:!renderer.getContext().isContextLost()};
   }
   const map=exerciseMap(),a=FreeWalkTown.build({renderer,time:'day',quality:'high',lang:'en',defer:true});
   const appleQuality=a.tier;a.dispose();const appleParked=FreeWalkTown.parked;
   window.qaAppleMemory=false;
   const d=FreeWalkTown.build({renderer,time:'day',quality:'high',lang:'en',defer:true});
   const desktopQuality=d.tier;d.dispose();const desktopParked=!!FreeWalkTown.parked;
   FreeWalkTown.drop();
   return {map,appleQuality,appleParked,desktopQuality,desktopParked,rendererUnchanged:renderer===app.engine.renderer};
  });
  assert.deepEqual(out,{map:{disposal:2,nullTargets:true,removed:true,contextAlive:true},appleQuality:'high',appleParked:null,desktopQuality:'high',desktopParked:true,rendererUnchanged:true});
  console.log('PASS Apple-only parked town release and exactly-once map shadow disposal',JSON.stringify(out));
 }finally{await b.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
