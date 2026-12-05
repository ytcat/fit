'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const map='adventure/gloryland-map.js',target=process.argv[2]||'../evidence';
const before=execFileSync('git',['show','e7bda0f16b17958a39eba1d7c79e11a4fa9e1c05:'+map],{encoding:'utf8'});
const shots={
 marina:[[22.45,2.05,44.10],[26.93,.50,46.58]],
 boards:[[22.78,2.15,46.2],[26.18,.14,47.16]],
 quay:[[20.6,1.82,49.5],[24.55,.65,49.3]],
 control:[[-9,1.8,51],[-9,1.05,55]],
};
const scripts=['assets/vendor/three.min.js',map,'adventure/story/story-sets.js',
 'adventure/free-walk/free-walk-look.js','adventure/free-walk/free-walk-core.js',
 'adventure/free-walk/harbor-detail.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/free-walk-town.js'];
(async()=>{
 fs.mkdirSync(target,{recursive:true});
 const server=await serve(),base='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const all={};
 try{
  for(const hour of (process.env.PILOT_HOURS||'day,night').split(','))for(const phase of ['before','after']){
   const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];
   try {
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/THREE.WebGLProgram.*Error/.test(m.text()))errors.push(m.text());});
    p.on('response',r=>{if(r.url().includes('dock-weathered')&&!r.ok())errors.push(r.url()+':'+r.status());});
    await p.route('**/dock-qa.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1">'}));
    if(phase==='before')await p.route('**/'+map,r=>r.fulfill({contentType:'text/javascript',body:before}));
    await p.goto(base+'/dock-qa.html');
    for(const file of scripts)await p.addScriptTag({url:base+'/'+file});
    const result=await p.evaluate(async({hour,shots})=>{
      const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      r.setSize(393,852);r.outputEncoding=THREE.sRGBEncoding;r.toneMapping=THREE.ACESFilmicToneMapping;
      const town=FreeWalkTown.build({renderer:r,time:hour,lang:'en',quality:'low',defer:true});
      const m=town.map,sea=m.group.getObjectByName('sea'),u=sea.material.userData.u;
      const deck=m.group.getObjectByName('East Quay pier finish');
      if(deck)for(let i=0;i<80&&!deck.material.map.image?.complete;i++) await new Promise(r=>setTimeout(r,25));
      const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)),y=>y.toString(16).padStart(2,'0')).join('');
      const collision=await Promise.all([town.grid.walk,town.grid.heights,m.meshes.solid.geometry.attributes.position.array].map(hash));
      const camera=new THREE.PerspectiveCamera(53,393/852,.06,600),frames={},counts={};
      for(const [name,[a,z]] of Object.entries(shots)){
       camera.position.fromArray(a).multiplyScalar(town.S);
       camera.lookAt(new THREE.Vector3(...z).multiplyScalar(town.S));
       town.update(.10,{x:a[0]*town.S,z:a[2]*town.S},camera);
       for(const t of (name==='marina'?[1.3,2.15]:[1.3])){
        u.wTime.value=t;
        r.render(town.scene,camera);
        const key=t===1.3?name:name+'-moving';
        frames[key]=r.domElement.toDataURL('image/png').split(',')[1];counts[key]={...r.info.render};
       }
      }
      const loaded=deck?.material.map.image?.naturalWidth||0;
      town.destroy();r.dispose();r.forceContextLoss();
      return {collision,loaded,frames,counts};
    },{hour,shots});
    assert.deepEqual(errors,[]);
    for(const [name,data] of Object.entries(result.frames)){
     const img=Buffer.from(data,'base64');assert.ok(img.length>5000);
     fs.writeFileSync(path.join(target,hour+'-'+name+'-'+phase+'.png'),img);
    }
    const {frames,...metrics}=result;all[hour+'-'+phase]=metrics;
    console.log(hour,phase,metrics.loaded,metrics.counts);
   }finally{await p.close();}
  }
  for(const hour of (process.env.PILOT_HOURS||'day,night').split(',')){
   const a=all[hour+'-after'],z=all[hour+'-before'];
   assert.equal(a.loaded,512,'actual baked texture');
   assert.deepEqual(a.collision,z.collision,'identical walkable grid, height and solids');
   for(const k of Object.keys(a.counts)){
    assert.ok(a.counts[k].calls-z.counts[k].calls<=1);
    assert.ok(a.counts[k].triangles-z.counts[k].triangles<=2);
   }
   const image=(name,phase='after')=>fs.readFileSync(path.join(target,hour+'-'+name+'-'+phase+'.png'));
   assert.notDeepEqual(image('marina'),image('marina-moving'),'water moves');
   assert.notDeepEqual(image('marina'),image('marina','before'),'appearance changed');
   assert.deepEqual(image('control'),image('control','before'),'west quay pixels unchanged');
  }
  fs.writeFileSync(path.join(target,'results.json'),JSON.stringify(all,null,2));
  console.log('PASS: water animation, texture loading, collision parity, localized art and draw budget');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
