'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve();
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 let blocked=true;
 try {
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(/WebGLProgram|shader/i.test(e.text())&&e.type()==='error')errors.push(e.text())});
  await page.route('**/assets/dock-crew/crew.webp*',r=>blocked?r.fulfill({status:404,body:''}):r.continue());
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.ArenaSets&&window.DockCrew&&window.ringfighterGame&&window.app?.engine?.renderer);
  const failure=page.waitForResponse(r=>r.url().includes('/dock-crew/crew.webp')&&r.status()===404);
  await page.evaluate(()=>{window.dockA=ArenaSets.build('docks','en')});
  await failure;
  const old=await page.evaluate(()=>{
   let fallback=0,cards=0;dockA.group.traverse(o=>{if(o.userData.dockCrewFallback&&o.visible)fallback++;if(o.userData.dockCrew&&o.visible)cards++});
   dockA.dispose();return {fallback,cards};
  });
  assert.ok(old.fallback>=8 && old.cards===0,JSON.stringify(old));
  blocked=false;
  await page.evaluate(()=>{window.dockA=ArenaSets.build('docks','en');window.dockB=ArenaSets.build('docks','en')});
  await page.waitForFunction(()=>dockA.group.children.some(s=>s.children.some(o=>o.userData.dockCrew&&o.visible)),null,{timeout:30000});
  const result=await page.evaluate(()=>{
   const scan=d=>{let left=0,cards=0,mat=null;d.group.traverse(o=>{if(o.userData.dockCrewFallback)left++;if(o.userData.dockCrew&&o.visible){cards++;mat=o.material}});return {left,cards,mat}};
   const a=scan(dockA),b=scan(dockB),tex=a.mat.uniforms.map.value,r=app.engine.renderer;
   let released=0;tex.addEventListener('dispose',()=>released++);
   const dimensions=[tex.image.naturalWidth,tex.image.naturalHeight], shared=tex===b.mat.uniforms.map.value, mip=tex.generateMipmaps;
   const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(54,393/852,.1,80);camera.position.set(1,1.7,-5);camera.lookAt(0,1.5,0);
   scene.add(dockA.group);r.render(scene,camera);const drawn=r.info.memory.textures;
   dockA.dispose();const held=released===0&&!!tex.image;
   dockB.dispose();const freed=released===1&&tex.image===null;const after=r.info.memory.textures;
   return {fallback:a.left+b.left,cards:a.cards+b.cards,dimensions,shared,mip,drawn,after,held,freed};
  });
  assert.deepEqual(result.dimensions,[2048,4096]);
  assert.ok(result.fallback===0&&result.cards>=16&&result.shared&&!result.mip&&result.held&&result.freed&&result.after<result.drawn,JSON.stringify(result));
  assert.deepEqual(errors,[]);
  console.log('PASS Docks atlas fallback, upgrade, shared allocation and actual renderer release',JSON.stringify({old,result}));
 }finally{await browser.close();server.closeAllConnections();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
