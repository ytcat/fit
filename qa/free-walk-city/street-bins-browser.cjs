'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),{serve,boot}=require('./serve.cjs');
const dir=process.argv[2],mode=process.argv[3]||'day';
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
   const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
   await p.addInitScript(()=>Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true}));
   const errors=[];p.on('pageerror',e=>errors.push(e.stack));
   const uri='http://127.0.0.1:'+server.address().port;
   if(process.env.STREET_BIN_FIXTURE==='1'){
     // The exact walking city/renderer and street sets, without the boxing
     // shell/rig warmup. Useful for matched visual review on software WebGL.
     await p.route('**/bins-fixture.html',r=>r.fulfill({contentType:'text/html;charset=utf-8',body:'<meta name="viewport" content="width=device-width,initial-scale=1">'}));
     await p.goto(uri+'/bins-fixture.html');
     for(const file of ['assets/vendor/three.min.js','adventure/gloryland-map.js','adventure/story/story-sets.js','adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk-look.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/market-stall-detail.js','adventure/free-walk/street-bins.js','adventure/free-walk/free-walk-town.js'])await p.addScriptTag({url:uri+'/'+file});
     await p.evaluate(time=>{
       const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(393,852);renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;
       const town=FreeWalkTown.build({renderer,time,quality:'low',lang:'en',defer:true});window.FreeWalk={qa:{town},snapshot:()=>({busy:false})};window.app={engine:{renderer}};window.__proofRenderer=renderer;
     },mode);
   }else{
   await boot(p,'http://127.0.0.1:'+server.address().port,'en','City litter bins QA');
   await p.evaluate(async time=>{
     const e=app.engine;
     e.renderer.render=()=>{}; // inspect via one fixed proof renderer, no second live render loop
     const build=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};
     await FreeWalk.open({start:'market',look:time});
   },mode);
   }
   await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:180000});
   const result=await p.evaluate(({capture})=>{
     const t=FreeWalk.qa.town,{grid:G,scene}=t,group=scene.getObjectByName('walk public litter bins'),entries=group?.userData.bins||[],districts={};
     const failures=[],move=(r,k)=>{
       const {x,z,n,m,u,v}=r,start={x:x+n*k-2.1*u,z:z+m*k-2.1*v,ry:0,dist:0,walking:false};
       const end=[x+n*k+2.1*u,z+m*k+2.1*v];
       for(let i=0;i<63;i++)G.move(start,u*2,v*2,1/30,t.blocked);
       return Math.hypot(start.x-end[0],start.z-end[1])<.14;
     };
     for(const r of entries){
       districts[r.district]=(districts[r.district]||0)+1;
       if(G.allowed(r.x,r.z)||Math.abs(G.top(r.x,r.z)-r.y)>.001||[1.15,1.67,2.19].some(k=>!move(r,k)))failures.push([r.district,r.x,r.z]);
     }
     const images=[];
     if(capture){
       const camera=new THREE.PerspectiveCamera(50,393/852,.06,550),R=window.__proofRenderer||new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
       R.setSize(393,852);R.outputEncoding=app.engine.renderer.outputEncoding;R.toneMapping=app.engine.renderer.toneMapping;
       for(const district of ['market','oldtown','downtown','promenade','docks']){
         const r=entries.find(b=>b.district===district);
         if(!r)continue;
         const {x,z,y,n,m,u,v}=r;
         camera.position.set(x+n*2.1-u*2.9,y+1.57,z+m*2.1-v*2.9);
         camera.lookAt(x+u*.3,y+.62,z+v*.3);
         t.update(.12,{x:x+n*2,z:z+m*2},camera);
         for(const after of [false,true]){
           group.visible=after;R.render(scene,camera);images.push([district,after,R.domElement.toDataURL('image/webp',.88)]);
         }
       }
       group.visible=true;R.dispose();R.forceContextLoss();
     }
     return {districts,failures,images,total:entries.length,draws:group?.children.length};
   },{capture:!!dir});
   const {images,...report}=result;console.log(mode,JSON.stringify(report));
   if(dir){fs.mkdirSync(dir,{recursive:true}); for(const [district,after,data] of images)fs.writeFileSync(dir+'/'+mode+'-'+district+'-'+(after?'after':'before')+'.webp',Buffer.from(data.split(',')[1],'base64'));fs.writeFileSync(dir+'/'+mode+'.json',JSON.stringify(report,null,2));}
   assert.ok(report.total>=20&&report.total<=42);assert.ok(Object.keys(report.districts).length>=5);
   assert.equal(report.draws,3);assert.deepEqual(report.failures,[]);assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
