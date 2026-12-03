'use strict';
// Real stock Lion, StoryCast clothes and the mechanical 3D booth; no city or wallet in this fixture.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
const s=await serve(),url='http://127.0.0.1:'+s.address().port+'/';
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const p=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const scripts=['assets/vendor/three.min.js','boxing-routines.js','boxing-input.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js','boxing-footwear.js','padding-deformation.js','boxing-pose.js','boxing-coach-v2.js','adventure/story/story-cast.js','adventure/story/street-wear.js','adventure/free-walk/fair-boxing-game.js'];
 await p.route('**/fair-boxing-rig',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:8px;background:#223339}canvas[data-only]{display:none}</style><canvas id="shot" width="720" height="570" style="width:100%"></canvas>'+scripts.map(s=>'<script src="'+s+'"></script>').join('')}));
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url+'fair-boxing-rig',{waitUntil:'domcontentloaded'});
 await p.evaluate(async()=>{
   const load=async id=>{const r=await fetch('assets/models/'+id+'.json');if(!r.ok)throw Error(id);return r.json();};
   const [data,equip,shoulder]=await Promise.all(['coach-surface-v2','equipment-surfaces-r76','shoulder-correctives-v2'].map(load));
   window.EQUIPMENT_SURFACES=equip;data.shoulderCorrectives=shoulder;
   const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'low-power'});
   renderer.setPixelRatio(2);renderer.setSize(393,852,false);
   renderer.setViewport(3,5,375,821);renderer.setScissor(4,8,370,814);
   renderer.setScissorTest(false);renderer.shadowMap.enabled=true;renderer.autoClear=false;
   renderer.domElement.dataset.only='1';document.body.append(renderer.domElement);
   window.app={engine:{renderer,roster:{data}}};
   const orig=renderer.render;renderer.render=function(scene,cam){window.__frame={scene,cam};return orig.call(this,scene,cam);};
   window.stage=FairBoxingGame.strengthStage(window,document.querySelector('#shot'));
   if(!stage)throw Error('No 3D strength stage');
 });
 await p.waitForFunction(()=>window.__frame?.scene.userData.boxerChecks?.kaiReady);
 const {contact,settled}=await p.evaluate(()=>({contact:FairBoxingGame.CONTACT,settled:FairBoxingGame.SETTLED}));
 const frames={};
 let previousHash;
 for(const [label,age] of [['guard',settled],['windup',contact-140],['contact',contact+11],['recoil',contact+180],['settled',settled]]){
  const metrics=await p.evaluate(({age,label})=>{
   const t=performance.now(),score=FairBoxingGame.points(.74);
   stage.paint(t,age,.96,true,label==='guard'?0:FairBoxingGame.dialScore(score,age));
   const r=app.engine.renderer,c=document.querySelector('#shot');
   const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   const colors=new Set();let hash=0;for(let i=0;i<d.length;i+=64){hash=(hash*31+d[i]*9+d[i+1]*23+d[i+2]*47)>>>0;colors.add((d[i]<<16)+(d[i+1]<<8)+d[i+2]);}
   const vec=()=>new THREE.Vector3();
   const state={viewport:r.getViewport(new THREE.Vector4()).toArray(),scissor:r.getScissor(new THREE.Vector4()).toArray(),
     scissorOn:r.getScissorTest(),shadow:r.shadowMap.enabled,autoClear:r.autoClear,target:r.getRenderTarget()};
   const {scene,cam}=__frame,check=scene.userData.boxerChecks;
   const rig=scene.getObjectByName('Midnight Bell Lion'),pear=scene.getObjectByName('Soft leather pear'),hinge=scene.getObjectByName('Pear swivel');
   const shell=scene.getObjectByName('Boxer upright solid shell'),rim=scene.getObjectByName('Broad hood rim • real open return cavity');
   const missing=Object.entries({rig,check,pear,hinge,shell,rim}).filter(([,node])=>!node).map(([name])=>name);
   if(missing.length)throw Error('Missing Boxing fixture nodes: '+missing.join(', '));
   const gloveBoxes=check.gloves.map(g=>new THREE.Box3().setFromObject(g)),pos=pear.geometry.attributes.position;
   let near=Infinity;
   for(let i=0;i<pos.count;i++)if(Math.abs(pos.getX(i))<.06&&Math.abs(pos.getY(i))<.025)near=Math.min(near,pos.getZ(i));
   const grip=new THREE.Vector3(0,0,near).applyMatrix4(pear.matrixWorld).z-gloveBoxes[1].max.z;
   const feet=check.feet.map(o=>new THREE.Vector3(0,-check.soleDepth,check.soleLength).applyMatrix4(o.matrixWorld).toArray());
   const projected=rig.getObjectByName('head').getWorldPosition(vec()).project(cam);
   const dress=check.street&&rig.getObjectByName('Street clothes')?.visible
     &&check.feet.every(o=>o.getObjectByName('Sneaker')?.visible)&&check.gloves.every(g=>g.visible);
   return {label,hash,colors:colors.size,scene:scene.name,right:rig.getObjectByName('handR').getWorldPosition(vec()).toArray(),
     calls:r.info.render.calls,triangles:r.info.render.triangles,state,dress,kai:check.kaiReady,feet,
     shoulder:check.shoulders[1].getWorldPosition(vec()).toArray(),angle:hinge.rotation.x,near,grip,
     shellGap:check.minCabinetZ-Math.max(...gloveBoxes.map(g=>g.max.z)),
     canopyGap:check.minCanopyY-Math.max(...gloveBoxes.map(g=>g.max.y)),headY:projected.y,dial:check.dial};
  },{age,label});
  assert.equal(metrics.scene,'Midnight Bell • training rig');assert.ok(metrics.colors>500&&metrics.calls>100);
  assert.notEqual(metrics.hash,previousHash);previousHash=metrics.hash;
  assert.deepEqual(metrics.state,{viewport:[3,5,375,821],scissor:[4,8,370,814],scissorOn:false,shadow:true,autoClear:false,target:null});
  assert.ok(metrics.kai&&metrics.dress,'real Kai portrait, street outfit, sneakers and protective gloves');
  assert.ok(Math.abs(metrics.headY)<1&&metrics.feet[0][0]-metrics.feet[1][0]>.36&&metrics.feet[0][2]-metrics.feet[1][2]>.25);
  assert.ok(metrics.shellGap>.10&&metrics.canopyGap>.02,'neither glove intersects the solid cabinet');
  frames[label]=metrics;
  console.log(JSON.stringify(metrics));if(process.env.GOTR_BOX_OUT)await p.locator('#shot').screenshot({path:process.env.GOTR_BOX_OUT+'/'+label+'.png'});
 }
 const {guard,windup,contact:hit,recoil,settled:rest}=frames;
 assert.ok(guard.angle<-1.45&&Math.abs(windup.angle)<.02,'bag deploys from the canopy before impact');
 assert.ok(windup.shoulder[2]<guard.shoulder[2]-.14&&hit.right[2]>windup.right[2]+.80,'shoulder leads a full driving strike');
 assert.ok(hit.feet[0][2]-guard.feet[0][2]>.22&&Math.abs(hit.feet[0][1]-guard.feet[0][1])<.012,'lead foot lands before impact');
 assert.ok(Math.abs(hit.feet[1][2]-guard.feet[1][2])<.023,'rear foot stays planted');
 assert.ok(hit.near-guard.near>.022&&hit.grip>-.078&&hit.grip<.075,'real glove contacts and compresses the leather');
 assert.ok(recoil.angle<-1.43&&rest.angle===guard.angle&&rest.near===guard.near,'pear snaps into the canopy and restores its shape');
 assert.equal(guard.dial,0);assert.equal(windup.dial,0);assert.ok(recoil.dial>0&&recoil.dial<rest.dial);assert.equal(rest.dial,1500);
 const memory=await p.evaluate(()=>{const r=app.engine.renderer;const before={...r.info.memory};stage.dispose();return {before,after:{...r.info.memory}};});
 assert.ok(memory.after.geometries<memory.before.geometries);assert.deepEqual(errors,[]);console.log(JSON.stringify(memory));
}finally{await b.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
