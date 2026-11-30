'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
   const cases=process.argv[2]?[['baseline',process.argv[2]],['candidate',null]]:[['candidate',null]];
   const out=process.argv[3];
   const metrics=[];
   for(const [name,source] of cases){
     const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true});
     if(process.env.GOTR_MARKET_LOW==='1')await p.addInitScript(()=>Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true}));
     const errors=[];p.on('pageerror',e=>errors.push(e.message));
     if(source)await p.route('**/gloryland-map.js?*',r=>r.fulfill({path:source,contentType:'text/javascript'}));
     await boot(p,'http://localhost:'+s.address().port,'en','Market clearance QA');
     await p.evaluate(look=>FreeWalk.open({start:'market',look}),process.env.GOTR_MARKET_LOOK||'night');
     await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:220000});
     const stat=await p.evaluate(()=>{
       const {map,grid,S,scene}=FreeWalk.qa.town,{o,U,Wv}=map.layout.marketFrame;
       const at=(u,w)=>[(o[0]+U[0]*u+Wv[0]*w)*S,(o[1]+U[1]*u+Wv[1]*w)*S];
       const u=[...Array(177)].map((_,i)=>2+i*.25);
       const center=[-.38,0,.38].map(w=>u.map(v=>grid.allowed(...at(v,w))));
       const counters=[-1.55,1.55].map(w=>u.map(v=>grid.allowed(...at(v,w))));
       const beams=Array.from({length:11},(_,i)=>1.5+i*4.2).flatMap(v=>[-.35,0,.35].map(w=>grid.allowed(...at(v+2.1*(w+3.7)/7.4,w))));
       const across=Array.from({length:10},(_,i)=>5.7+i*4.2).map(v=>[-.75,-.5,-.25,0,.25,.5,.75].every(w=>grid.allowed(...at(v,w))));
       const num=a=>a.filter(Boolean).length;
       const paving=scene.getObjectByName('Market limestone and terracotta paving');
       let floor=null;
       if(paving){
         scene.updateMatrixWorld(true);
         const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0);
         const hits=[-.85,3.5,13.2,23.9,35.4,49.9].flatMap(u=>[-3.34,-1.9,0,1.9,3.34].map(w=>{
           const [x,z]=at(u,w);ray.set(new THREE.Vector3(x,12,z),down);return ray.intersectObject(paving)[0]?.point.y;
         }));
         floor={covered:hits.filter(Number.isFinite).length,solid:paving.userData.fwSolid===true,triangles:paving.geometry.attributes.position.count/3,
           heightSpan:Math.max(...hits)-Math.min(...hits)};
       }
       return {floor,center:center.map(num),counters:counters.map(num),beams:num(beams),across:num(across),blocked:center[1].flatMap((on,i)=>on?[]:[u[i]]),touch:navigator.maxTouchPoints};
     });
     metrics.push(stat);console.log(name,JSON.stringify(stat));
     assert.deepEqual(errors,[]);
     if(out&&!source){
       fs.mkdirSync(out,{recursive:true});
       const shots=await p.evaluate(()=>{
         const T=THREE,{map,scene,S}=FreeWalk.qa.town,{o,U,Wv}=map.layout.marketFrame;
         const v=(u,w,y)=>new T.Vector3((o[0]+U[0]*u+Wv[0]*w)*S,y,(o[1]+U[1]*u+Wv[1]*w)*S);
         const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(393,852);renderer.outputEncoding=T.sRGBEncoding;
         const cam=new T.PerspectiveCamera(53,393/852,.05,240);
         const ret={};
         for(const [k,eye,aim] of [['entrance',[6,-.23,8.7],[15,0,2.4]],['aisle',[25,1.3,6.2],[32,0,2.3]]]){
           cam.position.copy(v(...eye));cam.lookAt(v(...aim));renderer.render(scene,cam);ret[k]=renderer.domElement.toDataURL().split(',')[1];
         }
         renderer.dispose();renderer.forceContextLoss();return ret;
       });
       for(const [k,v] of Object.entries(shots))fs.writeFileSync(path.join(out,k+'.png'),Buffer.from(v,'base64'));
     }
     await p.close();
   }
   const final=metrics.at(-1);
   assert.ok(final.floor?.covered===30&&final.floor.solid===false&&final.floor.heightSpan<.033,'paving reaches both edges and both ends, without becoming collision geometry');
   assert.ok(final.touch&&final.center[1]>=171&&final.beams>=30&&final.across>=8,'center and cross-aisles are clear under the lights');
   assert.ok(final.counters.every(n=>n<120),'solid visible counter rows still block movement');
   if(metrics.length>1)assert.ok(final.center[1]>metrics[0].center[1]&&final.beams>metrics[0].beams+8,'direct baseline-to-candidate obstruction comparison');
   console.log('PASS Market Row walkway and solid counters after removing overhead decorations from the collision field');
 } finally {await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
