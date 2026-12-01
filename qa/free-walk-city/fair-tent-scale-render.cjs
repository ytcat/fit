'use strict';
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),fs=require('node:fs'),assert=require('node:assert/strict');
const out=process.argv[2], tag=process.argv[3]||'after', variant=process.env.FAIR_BASELINE;
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const uri='http://127.0.0.1:'+server.address().port;
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.stack));
  await page.route('**/fair-only.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1">'}));
  if(variant)await page.route('**/adventure/gloryland-map.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(variant)}));
  if(process.env.FAIR_BASELINE_STAFF)await page.route('**/adventure/free-walk/venue-attendants.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(process.env.FAIR_BASELINE_STAFF)}));
  await page.goto(uri+'/fair-only.html');
  for(const f of ['assets/vendor/three.min.js','arena-sets.js','boxing-routines.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js','boxing-footwear.js','padding-deformation.js','boxing-pose.js','boxing-coach-v2.js','adventure/story/story-cast.js','adventure/story/street-wear.js','adventure/story/dream-pose.js','adventure/story/dog-walker.js','adventure/free-walk/venue-attendants.js','adventure/gloryland-map.js','adventure/story/story-sets.js','adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk-look.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/free-walk-town.js'])await page.addScriptTag({url:uri+'/'+f});
  const result=await page.evaluate(async (before)=>{
   const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,852);R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;
   const t=FreeWalkTown.build({renderer:R,time:'day',quality:'low',lang:'en',defer:true}),cam=new THREE.PerspectiveCamera(54,393/852,.06,550);
   const lion=new LionCoach(await fetch('./assets/models/coach-surface-v2.json').then(r=>r.json()),{species:'lion'});
   const X=76.50*3,Z=-20.02*3;
   StoryCast.outfit(lion,'street');
   lion.root.position.set(X,t.grid.height(X,Z),Z);lion.root.rotation.y=.8;
   for(let i=0;i<15;i++)DreamPose.civil(lion,{t:i/30,dt:1/30,walk:0,ground:(x,z)=>t.grid.height(x,z)});
   lion.syncSkin();
   t.scene.add(lion.root);
   const imgs={},counts={};for(const [name,a,b,h] of [
    ['entry',[77.03,-17.40],[76.64,-20.95],1.8],
    ...(!before?[['inside',[76.57,-22.01],[76.67,-23.48],1.75]]:[]),
   ]){
    const pts=[a,b].map(p=>p.map(k=>k*3));const g=t.grid.top(...pts[0])||0;
    cam.position.set(pts[0][0],g+1.71,pts[0][1]);cam.lookAt(pts[1][0],g+h,pts[1][1]);
    t.update(.12,{x:cam.position.x,z:cam.position.z},cam);R.render(t.scene,cam);
    imgs[name]=R.domElement.toDataURL('image/webp',.87);counts[name]={...R.info.render};
   }
   t.dispose();R.dispose();R.forceContextLoss();return {imgs,counts};
  }, Boolean(variant));
  assert.deepEqual(errors,[]);
  fs.mkdirSync(out,{recursive:true});for(const [name,src] of Object.entries(result.imgs))fs.writeFileSync(out+'/'+name+'-'+tag+'.webp',Buffer.from(src.split(',')[1],'base64'));
  fs.writeFileSync(out+'/'+tag+'.json',JSON.stringify(result.counts,null,2)); console.log(tag,result.counts);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
