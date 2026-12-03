'use strict';
// Real stock rig/actor/scene at 393x852; not an end-to-end city/ticket test.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
const s=await serve(),url='http://127.0.0.1:'+s.address().port+'/';
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const p=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const frames=process.env.GOTR_STRIKER_SWEEP?Array.from({length:38},(_,i)=>['sweep'+i,i*28,0,0]).concat(Array.from({length:12},(_,i)=>['load'+i,-1,i/11,0])):[];
 const shots=[['ready',-1,0,0],['half-load',-1,.5,0],['windup',-1,1,0],['above',247,0,0],['forward',299,0,0],['drive',326,0,0],['contact',365,0,0],['compression',389,0,35],['rebound',476,0,112],['recovery',664,0,196],['bell',1030,0,262],...frames];
 const scripts=['assets/vendor/three.min.js','boxing-routines.js','boxing-input.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js','boxing-footwear.js','padding-deformation.js','boxing-pose.js','boxing-coach-v2.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/free-walk/fair-striker-game.js'];
 await p.route('**/fair-striker-rig',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:8px;background:#223339}canvas[data-only]{display:none}</style><canvas id="shot" width="720" height="630" style="width:100%"></canvas>'+scripts.map(s=>'<script src="'+s+'"></script>').join('')}));
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url+'fair-striker-rig',{waitUntil:'domcontentloaded'});
 // Production streams real paw geometry on a worker. The initial idle/fist
 // stand-in is not the reviewed bare-paw mallet hold. Wait for the exact
 // Lion grip mesh so the render and contact assertions use matching assets.
 await p.evaluate(()=>Paws.prefetch([{who:'lion',wraps:false}],{prio:0,shapes:['grip']}));
 await p.waitForFunction(()=>Paws.isReady('lion','grip',false),null,{polling:100,timeout:120000});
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
 for(const [label,age,charge,height] of shots){
  const metrics=await p.evaluate(({age,label,charge,height})=>{
   const t=performance.now();stage.paint(t,age,charge,height,true);
   const r=app.engine.renderer, c=document.querySelector('#shot');
   const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   const colors=new Set();let hash=0;for(let i=0;i<d.length;i+=64){hash=(hash*31+d[i]*9+d[i+1]*23+d[i+2]*47)>>>0;colors.add((d[i]<<16)+(d[i+1]<<8)+d[i+2]);}
   const state={viewport:r.getViewport(new THREE.Vector4()).toArray(),scissor:r.getScissor(new THREE.Vector4()).toArray(),scissorOn:r.getScissorTest(),shadow:r.shadowMap.enabled};
   const rig=__frame.scene.getObjectByName('Lion boxing coach');
   const right=rig.getObjectByName('handR').getWorldPosition(new THREE.Vector3());
   const m=stage.measure(),cam=m.cam;delete m.cam;
   // Paw wrist bones and the skin-shader uniforms must follow in the same
   // frame. In the rejected rig the move in the scene graph looked correct to
   // an anchor-only check, but the GPU still rendered the forearms in guard.
   const body=rig.children.find(o=>o.isSkinnedMesh);
   const sk=body.skeleton,bone=sk.bones.findIndex(o=>o.name==='handR');
   const expected=new THREE.Matrix4().multiplyMatrices(sk.bones[bone].matrixWorld,sk.boneInverses[bone]);
   const actual=sk.boneMatrices.slice(bone*16,bone*16+16);
   const skinGap=Math.max(m.skinGap,...[...actual].map((v,j)=>Math.abs(v-expected.elements[j])));
   const inFrame=q=>{const c=new THREE.Vector3(...q).project(cam);return Math.abs(c.x)<.98&&Math.abs(c.y)<.98;};
   const fullGear=inFrame(m.hammerMax)&&inFrame(m.hammerMin)&&inFrame(m.towerTop)&&inFrame([-.55,.02,.25]);
   return {m,label,hash,colors:colors.size,rig:!!rig,right:right.toArray(),calls:r.info.render.calls,triangles:r.info.render.triangles,state,skinGap,fullGear};
  },{age,label,charge,height});
  assert.ok(metrics.rig&&metrics.colors>500&&metrics.calls>100);assert.notEqual(metrics.hash,previousHash);previousHash=metrics.hash;
  assert.ok(metrics.skinGap<1e-5,'the rendered arms drifted away from the solved grip');
  assert.ok(metrics.fullGear,'the shot cropped the lion or equipment');
  assert.ok(metrics.m.gaps.every(v=>v<.039),'mallet grip lost the constrained palm');
  if(!process.env.STRIKER_R3_DIAG) assert.ok(metrics.m.surface.every(x=>x.ring>0&&x.near<.005),'bare paw surface is not next to the wrapped shaft');
  const {actorClear,obstacles,headCenter}=metrics.m;
  if(!process.env.STRIKER_R3_DIAG) assert.ok(actorClear.skullToShaft>.024&&actorClear.skullToHead>.055,'visible mane/face touched the shaft or mallet');
  if(!process.env.STRIKER_R3_DIAG) assert.ok(obstacles.every(x=>x.boot>.19&&x.glove>.15&&Math.abs(x.soleY)<.014),'boot or glove entered the cabinet/plinth or the foot left its planted deck');
  if(label==='windup')assert.ok(actorClear.head[2]-headCenter[2]>.31,'mallet center must load visibly behind the head');
  if(label==='above')assert.ok(headCenter[1]-actorClear.head[1]>.73,'mallet must travel in a generous overhead arc');
  assert.equal(metrics.m.outfit,'street');assert.deepEqual(metrics.m.paws,['grip','grip']);
  assert.ok(Math.abs(metrics.m.deck.planeY-metrics.m.deck.plinthY)<.007&&metrics.m.deck.mastUp[1]>.999,'level, grounded deck and vertical mast');
  if(label==='contact'||label==='compression'){
   const {m}=metrics;assert.ok(Math.abs(m.hammerMin[1]-m.padTop)<.0006,'actual rubber vertices must rest on pad at impact');
   assert.ok(Math.hypot(m.faceContact.center[0]-m.pad[0],m.faceContact.center[1]-m.pad[1])<.002,'face strike must be centered');
   assert.ok(m.faceContact.normal[1]<-.9999&&m.faceContact.span<.0005&&Math.abs(m.faceContact.y-m.padTop)<.0006&&m.faceContact.barrelY-m.padTop>.055,'flat striking face, never barrel, must contact floor pad');
  }
  assert.deepEqual(metrics.state,{viewport:[3,5,375,821],scissor:[4,8,370,814],scissorOn:false,shadow:true});
  console.log(JSON.stringify(metrics));if(process.env.GOTR_STRIKER_OUT&&!/^sweep|^load[0-9]/.test(label))await p.locator('#shot').screenshot({path:process.env.GOTR_STRIKER_OUT+'/'+label+'.png'});
 }
 const memory=await p.evaluate(()=>{const r=app.engine.renderer;const before={...r.info.memory};stage.dispose();return {before,after:{...r.info.memory}};});
 assert.ok(memory.after.geometries<memory.before.geometries);assert.deepEqual(errors,[]);console.log(JSON.stringify(memory));
}finally{await b.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
