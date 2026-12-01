'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const out=process.argv[2];
(async()=>{
 const server=await serve(),url='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  fs.mkdirSync(out,{recursive:true});
  for(const time of ['day','night']){
   const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
   try{
    const errors=[];p.on('pageerror',e=>errors.push(e.stack));p.on('console',m=>{if(/THREE.WebGLProgram.*Error/.test(m.text()))errors.push(m.text());});
    await p.route('**/shore-proof.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1">'}));
    await p.goto(url+'/shore-proof.html');
    for(const f of ['assets/vendor/three.min.js','adventure/gloryland-map.js','adventure/story/story-sets.js','adventure/free-walk/free-walk-look.js','adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/shore-angler.js','adventure/free-walk/free-walk-town.js'])await p.addScriptTag({url:url+'/'+f});
    const result=await p.evaluate(time=>{
     const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,852);R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;
     const town=FreeWalkTown.build({renderer:R,time,quality:'low',lang:'en',defer:true});
     const g=town.scene.getObjectByName('Penguin shore angler'),a=g.userData.placement,c=new THREE.PerspectiveCamera(50,393/852,.06,520);
     const frames={},cost={};
     const f=(name,y,x,z,h,tx,tz)=>{
       c.position.set(a.x+x,a.y+y,a.z+z);c.lookAt(a.x+tx,a.y+h,a.z+tz);
       R.render(town.scene,c);frames[name]=R.domElement.toDataURL('image/webp',.90);cost[name]={...R.info.render};
     };
     let at=0;
     for(const [t,name] of [[.86,'backswing'],[1.28,'cast'],[3.8,'wait'],[6.42,'bite'],[7.9,'reel'],[9.8,'catch'],[11.4,'stow'],[13,'reset']]){
       // Exact time on production Town.update(), not a disconnected pose harness.
       town.update(t-at,{x:a.x,z:a.z},c);at=t;
       const expected=name==='reset'?'ready':name, actual=town.snapshot().shoreAngler.beat;
       if(actual!==expected)throw Error('phase '+actual+' not '+expected);
       f(name,1.77,4.85,.76,.90,.33,.71);
       if(name==='wait'){
         f('wait-side',1.85,-.70,-3.88,.86,.73,1.73);
         g.visible=false;f('wait-before',1.77,4.85,.76,.90,.33,.71);g.visible=true;
       }
       if(name==='catch'){
         f('catch-detail',1.39,2.13,1.50,.75,.15,.40);
         f('catch-reverse',1.32,-2.24,1.24,.75,.15,.33);
       }
     }
     town.destroy();R.dispose();R.forceContextLoss();return {frames,cost};
    },time);
    assert.deepEqual(errors,[]);
    for(const [name,url] of Object.entries(result.frames))fs.writeFileSync(out+'/'+time+'-'+name+'.webp',Buffer.from(url.split(',')[1],'base64'));
    const b=result.cost['wait-before'],a=result.cost.wait;
    assert.notEqual(result.frames.wait,result.frames['wait-before']);
    assert.ok(a.calls-b.calls<=12&&a.triangles-b.triangles<=10000);
    fs.writeFileSync(out+'/'+time+'.json',JSON.stringify(result.cost,null,2));
    console.log(time,JSON.stringify({draws:a.calls-b.calls,triangles:a.triangles-b.triangles,frames:Object.keys(result.frames)}));
   }finally{await p.close();}
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
