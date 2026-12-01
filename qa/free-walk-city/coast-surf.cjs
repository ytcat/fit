'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const out=process.argv[2],baseline=process.env.COAST_BASELINE;
if(!out||!baseline) throw Error('Usage: COAST_BASELINE=/absolute/baseline-gloryland-map.js node qa/free-walk-city/coast-surf.cjs <artifacts>');
const mode=process.argv.slice(3);if(!mode.length)mode.push('day','night');
(async()=>{
 const server=await serve(),url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const capture=async(time,version,walk)=>{
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  try{
   const errors=[];p.on('pageerror',e=>errors.push(e.stack));p.on('console',m=>{if(/THREE.WebGLProgram.*Error/.test(m.text()))errors.push(m.text());});
   await p.route('**/coast-proof.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1">'}));
   if(version==='before')await p.route('**/adventure/gloryland-map.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(baseline)}));
   await p.goto(url+'/coast-proof.html');
   for(const f of ['assets/vendor/three.min.js','adventure/gloryland-map.js','adventure/story/story-sets.js','adventure/free-walk/free-walk-look.js','adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/free-walk-town.js'])await p.addScriptTag({url:url+'/'+f});
   const result=await p.evaluate(({time,walk})=>{
    const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(393,852);renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;
    const camera=new THREE.PerspectiveCamera(walk?55:30,393/852,.06,walk?615:1600);
    const town=walk?FreeWalkTown.build({renderer,time,quality:'low',lang:'en',defer:true}):null;
    const scene=town?.scene||new THREE.Scene(), map=town?.map||GlorylandMap.build(scene,{renderer,time,quality:'low',lang:'en'});
    const sea=map.group.getObjectByName('sea'), u=sea.material.userData.u, tex=u.wDist.value.image;
    const sample=(x,z)=>{const [x0,z0,w,h]=u.wRect.value.toArray();const c=Math.floor((x-x0)/w*tex.width),r=Math.floor((z-z0)/h*tex.height);const off=((tex.height-1-r)*tex.width+c)*4;return [...tex.data.slice(off,off+4)];};
    const shots={};
    const positions=walk?[
      ['beach',[63*3,3.6,41.7*3],[78*3,-.20,48.4*3]],
      ['wash',[69*3,5.0,42.1*3],[74*3,0,43.7*3]],
      ['quay',[0,4.9,50.5*3],[0,0,57.3*3]],
    ]:[['overhead',[51,187,144],[20,0,-4]]];
    for(const [name,a,b] of positions){
      camera.position.set(...a);camera.lookAt(...b);
      // Call the production update then explicitly seek the same water phases for
      // matched frames. Keep the rest of town animation fixed between shots.
      if(town)town.update(.1,{x:a[0],z:a[2]},camera);else map.update(.1,camera,renderer);
      for(const t of (name==='quay'||name==='overhead'?[0.4]:[.4,1.17,1.95,2.73])){
        u.wTime.value=t;renderer.render(scene,camera);
        shots[name+'-'+t]={data:renderer.domElement.toDataURL('image/png').split(',')[1],cost:{...renderer.info.render}};
      }
    }
    // Isolate the real sand in a diagnostic view: hiding only the sea rules
    // out passing the run-up assertion using still-offshore pixel differences.
    const sandMotion=[];
    if(walk){
      camera.position.set(69*3,3.5,42.1*3);camera.lookAt(74*3,.15,43.5*3);
      town.update(.1,{x:69*3,z:42.1*3},camera);sea.visible=false;
      for(const t of [.4,1.17,1.95,2.73]){u.wTime.value=t;renderer.render(scene,camera);sandMotion.push(renderer.domElement.toDataURL('image/png'));}
      sea.visible=true;
    }
    const field=Object.fromEntries([['beachWet',[72,43]],['beachSea',[72,47]],['beachDry',[72,39]],['workingQuay',[0,54.5]],['rock',[ -113,-75]]].map(([id,at])=>[id,sample(...at)]));
    const walkGrid=town?(()=>{const a=[];for(let x=48;x<=84;x+=.5)for(let z=33;z<=48;z+=.5){const wx=x*3,wz=z*3;a.push([town.grid.allowed(wx,wz),town.grid.top(wx,wz)]);}return a;})():null;
    if(town)town.dispose();else map.dispose();renderer.dispose();renderer.forceContextLoss();
    return {shots,field,walkGrid,sandMotion};
   },{time,walk});
   assert.deepEqual(errors,[]);return result;
  } finally{await p.close();}
 };
 const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
 try{
  fs.mkdirSync(out,{recursive:true});
  for(const t of mode){
   const before=await capture(t,'before',true),after=await capture(t,'after',true);
   const bmap=await capture(t,'before',false),amap=await capture(t,'after',false);
   const report={fields:after.field,shots:{}};
   for(const [section,b,a] of [['walk',before,after],['map',bmap,amap]])for(const shot of Object.keys(b.shots)){
    const bv=b.shots[shot],av=a.shots[shot],bb=Buffer.from(bv.data,'base64'),ab=Buffer.from(av.data,'base64');
    fs.writeFileSync(out+'/'+t+'-'+shot+'-before.png',bb);fs.writeFileSync(out+'/'+t+'-'+shot+'-after.png',ab);
    report.shots[shot]={sameImage:hash(bb)===hash(ab),calls:[bv.cost.calls,av.cost.calls],triangles:[bv.cost.triangles,av.cost.triangles]};
    assert.equal(av.cost.calls,bv.cost.calls,'no extra draws '+shot);
    assert.equal(av.cost.triangles,bv.cost.triangles,'no extra triangles '+shot);
    assert.equal(report.shots[shot].sameImage,section==='map'||shot.startsWith('quay'),'shore-only pixel diff '+shot);
   }
   assert.deepEqual(after.walkGrid,before.walkGrid,'complete sampled coastal collision/ground heights unchanged');
   assert.ok(after.field.beachWet[3]>150&&after.field.beachSea[3]>150);
   for(const k of ['beachDry','workingQuay','rock'])assert.equal(after.field[k][3],0,k+' no effect');
   assert.equal(new Set(before.sandMotion).size,1,'baseline bare sand must not animate');
   assert.equal(new Set(after.sandMotion).size,4,'all four new phases must animate actual beach sand');
   report.sandPhasesWhenSeaHidden=[new Set(before.sandMotion).size,new Set(after.sandMotion).size];
   fs.writeFileSync(out+'/'+t+'.json',JSON.stringify(report,null,2));
   console.log(t,JSON.stringify(report));
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
