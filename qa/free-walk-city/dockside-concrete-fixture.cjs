'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),out=process.argv[2];
const files=['adventure/gloryland-map.js','adventure/story/story-sets.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/free-walk-look.js'];
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const result={};fs.mkdirSync(out,{recursive:true});
 try{
 for(const variant of ['before','after']){
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/shader error|THREE.WebGLProgram/i.test(m.text()))errors.push(m.text());});
  await p.route('**/quay-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><script src="./assets/vendor/three.min.js"></script>'}));
  await p.goto('http://127.0.0.1:'+server.address().port+'/quay-fixture.html');
  for(const f of files)await p.addScriptTag({content:variant==='before'?cp.execFileSync('git',['show',(process.env.GOTR_BASE||'a37bac4')+':'+f],{encoding:'utf8'}):fs.readFileSync(f,'utf8')});
  for(const time of ['day','night']){
   const {images,...proof}=await p.evaluate(async time=>{
    const T=THREE,R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,852);R.outputEncoding=T.sRGBEncoding;
    const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),n=>n.toString(16).padStart(2,'0')).join('');
    const opts={renderer:R,time,quality:'low',scale:3,curb:.05};
    const aerial=GlorylandMap.build(new T.Scene(),opts), ground=aerial.meshes.ground.material.map.image;
    const overhead=await sha(ground.toDataURL()+JSON.stringify(aerial.group.getObjectByName('light pools')?.geometry.attributes.position.array||null));
    aerial.dispose();
    const scene=new T.Scene(),map=GlorylandMap.build(scene,{...opts,walk:true,skip:FreeWalkSets.skip});
    const detail=FreeWalkSets.build({map,scene,renderer:R,time,tier:'low'});
    for(const cut of detail.cuts)FreeWalkLook.clip(map.group,[cut],cut.yMin,/^(ground|sea|road marks|clouds)$/);
    const dock=scene.getObjectByName('walk set docks');
    const V=T.Vector3,c=new T.PerspectiveCamera(57,393/852,.08,420);
    scene.updateMatrixWorld(true);c.position.copy(dock.localToWorld(new V(4.1,6.1,9.5)));c.lookAt(dock.localToWorld(new V(5.6,.4,1.7)));
    map.update(0,c,R);R.render(scene,c);
    const door=R.domElement.toDataURL('image/png');
    c.position.set(6.4*3,6.2,47.7*3);c.lookAt(new V(8*3,1.2,40*3));map.update(0,c,R);R.render(scene,c);
    const yard=R.domElement.toDataURL('image/png'), pool=dock.getObjectByName('light pools')?.material.type||null;
    map.dispose();detail?.dispose();R.dispose();R.forceContextLoss();
    return {overhead,pool,images:{door,yard}};
   },time);
   assert.deepEqual(errors,[]);
   for(const [key,image] of Object.entries(images)) fs.writeFileSync(out+'/'+variant+'-'+time+'-'+key+'.png',Buffer.from(image.split(',')[1],'base64'));
   result[variant+'-'+time]=proof;console.log(variant,time,proof);
  }
  await p.close();
 }
 for(const t of ['day','night'])assert.equal(result['before-'+t].overhead,result['after-'+t].overhead);
 assert.equal(result['after-day'].pool,null);assert.equal(result['before-night'].pool,'MeshBasicMaterial');assert.equal(result['after-night'].pool,'ShaderMaterial');
 console.log('PASS matched production scene WebGL renders and unchanged aerial paint/pools');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
