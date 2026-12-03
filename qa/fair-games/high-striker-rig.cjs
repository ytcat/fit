'use strict';
// Real stock rig/actor/scene at 393x852; not an end-to-end city/ticket test.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
const s=await serve(),url='http://127.0.0.1:'+s.address().port+'/';
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const p=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const scripts=['assets/vendor/three.min.js','boxing-routines.js','boxing-input.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js','boxing-footwear.js','padding-deformation.js','boxing-pose.js','boxing-coach-v2.js','adventure/free-walk/fair-striker-game.js'];
 await p.route('**/fair-striker-rig',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:8px;background:#223339}canvas[data-only]{display:none}</style><canvas id="shot" width="720" height="600" style="width:100%"></canvas>'+scripts.map(s=>'<script src="'+s+'"></script>').join('')}));
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url+'fair-striker-rig',{waitUntil:'domcontentloaded'});
 await p.evaluate(async()=>{
   const load=async id=>{const r=await fetch('assets/models/'+id+'.json');if(!r.ok)throw Error(id);return r.json();};
   const [data,equip,shoulder]=await Promise.all(['coach-surface-v2','equipment-surfaces-r76','shoulder-correctives-v2'].map(load));
   window.EQUIPMENT_SURFACES=equip;data.shoulderCorrectives=shoulder;
   const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'low-power'});
   renderer.setPixelRatio(2);renderer.setSize(393,852,false);
   renderer.setViewport(3,5,375,821);renderer.setScissor(4,8,370,814);
   renderer.setScissorTest(false);renderer.shadowMap.enabled=true;renderer.domElement.dataset.only='1';document.body.append(renderer.domElement);
   window.app={engine:{renderer,roster:{data}}};
   const orig=renderer.render;renderer.render=function(scene,cam){window.__frame={scene,cam};return orig.call(this,scene,cam);};
   window.stage=FairStrikerGame.strikerStage(window,document.querySelector('#shot'));
   if(!stage)throw Error('No 3D High Striker stage');
 });
 let previousHash;
 for(const [label,age,charge,height] of [['ready',-1,0,0],['windup',-1,1,0],['contact',200,0,0],['prize',500,0,196],['bell',660,0,262]]){
  const metrics=await p.evaluate(({age,label,charge,height})=>{
   const t=performance.now();stage.paint(t,age,charge,height,true);
   const r=app.engine.renderer, c=document.querySelector('#shot');
   const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   const colors=new Set();let hash=0;for(let i=0;i<d.length;i+=64){hash=(hash*31+d[i]*9+d[i+1]*23+d[i+2]*47)>>>0;colors.add((d[i]<<16)+(d[i+1]<<8)+d[i+2]);}
   const state={viewport:r.getViewport(new THREE.Vector4()).toArray(),scissor:r.getScissor(new THREE.Vector4()).toArray(),scissorOn:r.getScissorTest(),shadow:r.shadowMap.enabled};
   const rig=__frame.scene.getObjectByName('Lion boxing coach');
   const right=rig.getObjectByName('handR').getWorldPosition(new THREE.Vector3());
   const m=stage.measure(); delete m.cam; return {m,label,hash,colors:colors.size,rig:!!rig,right:right.toArray(),calls:r.info.render.calls,triangles:r.info.render.triangles,state};
  },{age,label,charge,height});
  assert.ok(metrics.rig&&metrics.colors>500&&metrics.calls>100);assert.notEqual(metrics.hash,previousHash);previousHash=metrics.hash;
  assert.deepEqual(metrics.state,{viewport:[3,5,375,821],scissor:[4,8,370,814],scissorOn:false,shadow:true});
  console.log(JSON.stringify(metrics));if(process.env.GOTR_STRIKER_OUT)await p.locator('#shot').screenshot({path:process.env.GOTR_STRIKER_OUT+'/'+label+'.png'});
 }
 const memory=await p.evaluate(()=>{const r=app.engine.renderer;const before={...r.info.memory};stage.dispose();return {before,after:{...r.info.memory}};});
 assert.ok(memory.after.geometries<memory.before.geometries);assert.deepEqual(errors,[]);console.log(JSON.stringify(memory));
}finally{await b.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
