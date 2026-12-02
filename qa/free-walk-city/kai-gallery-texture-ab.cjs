'use strict';
// Targeted seeded GOTR QA diagnostic: exact city builder + actual image and
// WebGL upload, not a gameplay run, global frame benchmark or physical iPhone.
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),assert=require('node:assert/strict');
const baseline=process.argv[2];
(async()=>{
 const server=await serve();
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const uri='http://127.0.0.1:'+server.address().port;
  async function sample(path){
   const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
   try{
    const errors=[];let requests=0;
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.url().includes('/champion-gallery.webp'))requests++;});
    await page.route('**/gallery-qa.html',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8">'}));
    await page.goto(uri+'/gallery-qa.html');
    for(const f of ['assets/vendor/three.min.js','arena-sets.js','adventure/kai-campaign.js'])await page.addScriptTag({url:uri+'/'+f});
    await page.addScriptTag(path?{path}:{url:uri+'/adventure/gloryland-map.js'});
    const launch=await page.evaluate(async eager=>{
     const scene=new THREE.Scene(),r=new THREE.WebGLRenderer();
     const city=GlorylandMap.build(scene,{renderer:r,quality:'low',time:'day',walk:true,scale:3});
     const panel=city.meshes['Champion gallery: four originals'];
     function upload(){
       const tex=panel.material.map;
       const before=r.info.memory.textures,start=performance.now();
       r.initTexture(tex);
       return {width:tex.image.width,height:tex.image.height,format:tex.format,textures:r.info.memory.textures-before,cpuMs:+(performance.now()-start).toFixed(2)};
     }
     const wait=async()=>{for(let i=0;i<200;i++){if(panel.material.map?.image?.complete)return;await new Promise(ok=>setTimeout(ok,25));}throw Error('gallery atlas did not decode');};
     if(eager)await wait();
     else city.prepareGalleryArt({x:99999,z:99999},r);
     window.qa={r,city,panel,upload,wait};
     return upload();
    },!!path);
    const initialRequests=requests;
    const ready=await page.evaluate(async()=>{
     const {city,panel,r,upload}=qa,{x,frontZ}=city.layout.fairTentEntrance;
     // Build's group carries the map-to-walk scale; derive from the art mesh.
     const S=panel.parent.scale.x;
     for(let i=0;i<200&&!panel.material.map?.image?.complete;i++){
       city.prepareGalleryArt?.({x:x*S,z:frontZ*S},r);
       await new Promise(ok=>setTimeout(ok,25));
     }
     await qa.wait();
     const result={...upload(),color:panel.material.color.getHex(),source:panel.material.map.image.currentSrc.split('/').at(-1),uv:[...panel.geometry.attributes.uv.array]};
     city.dispose();r.dispose();r.forceContextLoss();
     return result;
    });
    assert.deepEqual(errors,[]);
    return {launch,initialRequests,ready,requests};
   } finally { await page.close(); }
  }
  const after=await sample();
  assert.equal(after.initialRequests,0);assert.equal(after.requests,1);
  assert.equal(after.launch.width*after.launch.height,1);
  assert.equal(after.ready.width*after.ready.height,1024*682);
  assert.equal(after.ready.color,0xffffff);
  if(baseline){
   const before=await sample(baseline);
   assert.equal(before.initialRequests,1);
   assert.equal(before.launch.width*before.launch.height,1024*682);
   for(const key of ['width','height','format','source','color','uv'])assert.deepEqual(after.ready[key],before.ready[key]);
   console.log(JSON.stringify({baseline:before,candidate:after},null,2));
  }else console.log(JSON.stringify({candidate:after},null,2));
 }finally{await browser.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
