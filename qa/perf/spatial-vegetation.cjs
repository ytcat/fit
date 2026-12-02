'use strict';
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const out=process.argv[2]||'/tmp/spatial-vegetation';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const server=await serve();let b;
 try{
  b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await b.newPage(),url='http://127.0.0.1:'+server.address().port+'/__spatial-fixture',errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('crash',()=>errors.push('browser crashed'));
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><meta charset=utf-8><script src="/assets/vendor/three.min.js"></script><script src="/adventure/gloryland-map.js"></script><script src="/adventure/free-walk/free-walk-town.js"></script>'}));
  await page.goto(url,{waitUntil:'load',timeout:30000});
  const result=await page.evaluate(()=>{
   const r=new THREE.WebGLRenderer({preserveDrawingBuffer:true,antialias:false});
   const scene=new THREE.Scene();
   r.shadowMap.type=THREE.PCFSoftShadowMap; r.shadowMap.enabled=true;
   scene.background=new THREE.Color('#cce3fa');
   const city=GlorylandMap.build(scene,{scale:3,walk:true,time:'morning',quality:'low',renderer:r});
   document.body.append(r.domElement);
   const q=[];
   const cases=[['phone-oldtown',393,852,107,-115,-.45,true],['phone-park',393,852,82,-32,.82,true],['phone-fair',393,852,232,122,-.34,false],['desktop-west',1024,768,-180,95,1.9,false]];
   const frame=({width,height,camera})=>{
    const start=performance.now();
    r.render(scene,camera);const gl=r.getContext();gl.finish();
    return {ms:Math.round((performance.now()-start)*10)/10,calls:r.info.render.calls,triangles:r.info.render.triangles};
   };
   for (const [label,w,h,x,z,yaw,shadows] of cases) {
    r.setSize(w,h,false);r.shadowMap.enabled=shadows;
    city.sun.castShadow=shadows;city.sun.shadow.mapSize.set(1024,1024);
    const cam=new THREE.PerspectiveCamera(53,w/h,.1,260);
    cam.position.set(x,2.8,z);cam.lookAt(x+Math.sin(yaw)*150,1,z+Math.cos(yaw)*150);cam.updateMatrixWorld();
    const cfg={width:w,height:h,camera:cam},samples={before:[],after:[]},imgs={};
    let state=null;
    // A/B/B/A changes on the same assembled city to cancel common startup/timing drift.
    const sequence=label==='phone-oldtown'?['before','after','after','before']:['before','after'];
    for(const choice of sequence) {
     if(choice==='after'&&!state)state=FreeWalkTown.tileVegetation(city);
     if(choice==='before'&&state){state.dispose();state=null;}
     r.shadowMap.needsUpdate=true;
     frame(cfg);samples[choice].push(frame(cfg),frame(cfg));
     if(!imgs[choice]) {
      const gl=r.getContext(),pixels=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      imgs[choice]={pixels,image:r.domElement.toDataURL('image/png')};
     }
    }
    let different=0,maxChannelDifference=0;
    for(let i=0;i<imgs.before.pixels.length;i+=4){
     const d=Math.max(...[0,1,2,3].map(j=>Math.abs(imgs.before.pixels[i+j]-imgs.after.pixels[i+j])));
     if(d>2)different++;
     maxChannelDifference=Math.max(d,maxChannelDifference);
    }
    if(state)state.dispose();
    q.push({label,different,pixelCount:w*h,maxChannelDifference,samples,before:imgs.before.image,after:imgs.after.image});
   }
   city.dispose();r.dispose();
   return q;
  });
  for(const row of result){
   for(const view of ['before','after']) {
    fs.writeFileSync(path.join(out,row.label+'-'+view+'.png'),Buffer.from(row[view].split(',')[1],'base64'));
    delete row[view];
   }
   assert.ok(row.samples.after[0].triangles<row.samples.before[0].triangles,'no culling benefit for '+row.label);
   assert.ok(row.different/row.pixelCount<.0005,'unexpected changed pixels for '+row.label+' '+row.different);
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result,null,2));
 }finally{await b?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
