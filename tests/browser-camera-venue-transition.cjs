'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
 const root=process.env.GOTR_ROOT||path.join(__dirname,'..');
 const baseline=process.env.GOTR_CAMERA_BASELINE==='1', browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await page.setContent('<canvas id="court"></canvas>');
 for(const f of ['assets/vendor/three.min.js','arena-sets.js','game-venues.js','club-world.js','training-arena.js','ring-camera.js','camera-director.js'])await page.addScriptTag({path:path.join(root,f)});
 const result=await page.evaluate(async()=>{
  const out=[];
  for(const id of ['street','underground']){
   const e={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.478,.1,100),animTime:0,canvas:document.querySelector('#court')};
   e.scene.background=new THREE.Color();e.scene.fog=new THREE.Fog(0,10,100);
   const gym=new THREE.Group(),arena=new THREE.Group();e.scene.add(gym,arena);
   e.world=Object.assign(Object.create(ClubWorld.prototype),{engine:e,gym,arena,mode:'',wallNodes:[]});
   e.arena=Object.assign(Object.create(TrainingArena.prototype),{engine:e,mode:'heavy',group:new THREE.Group(),fightView:null});
   e.world.update(0,'heavy');GameVenues.apply(e,id,'en');
   const stage=arena.children.find(n=>n.userData.cameraStage);
   const v=e.viewControls=new RingCamera(e);
   e.camera.position.set(0,3.3,9);v.refit(new THREE.Vector3(0,1.3,0));
   const d=e.cameraDirector=new CameraDirector(e);d.locked=false;
   const capture=()=>({stage:d.stageNode===stage,hidden:!arena.visible,top:d.limits().top,radius:d.limits().radius,fov:e.camera.fov,cam:e.camera.position.toArray(),offset:v.offset.length()});
   const frame=()=>{d.update(.02);e.world.update(0,e.arena.mode);d.refitStage()};
   e.arena.mode='fight';e.arena.fightView={match:{phase:'fight'},coaches:{}};
   frame();const cold=capture();
   // Allow the baseline to warm on actual geometry; ensures exit check is independent of entry failure.
   await new Promise(r=>setTimeout(r,1050));frame();const active=capture();
   e.arena.mode='heavy';e.arena.fightView=null;e.arena.fitCamera(e.camera);const fitted=v.offset.length();
   frame();const first=capture();
   await new Promise(r=>setTimeout(r,1050));frame();const later=capture();
   // The same actual station's cold fit with the base lens; no guessed offsets.
   e.camera.fov=38;e.camera.updateProjectionMatrix();e.arena.fitCamera(e.camera);const expected=capture();
   const was=v.offset.length();v.yaw=.3;v.apply();frame();const userOrbit={yaw:v.yaw,offset:v.offset.length(),before:was};
   out.push({id,cold,active,first,later,expected,fitted,userOrbit,geometry:stage.children.length});
   GameVenues.dispose(e);
  }
  return out;
 });
 console.log(JSON.stringify(result,null,2));
 for(const x of result){
  assert.ok(x.geometry>0);assert.equal(x.active.stage,true);assert.ok(x.active.fov>38);
  if(baseline){
   assert.equal(x.cold.stage,false,'baseline first frame misses new stage');
   assert.equal(x.first.stage,true,'baseline retained old stage under hidden hall');
   assert.ok(x.later.offset < x.expected.offset-.1,'baseline widened-lens station fit remains too close');
  }else{
   assert.equal(x.cold.stage,true);assert.ok(x.cold.fov>38);assert.equal(x.first.hidden,true);
   for(const y of [x.first,x.later]){
    assert.equal(y.stage,false);assert.equal(y.top,0);assert.equal(y.radius,0);assert.equal(y.fov,38);
    assert.ok(Math.abs(y.offset-x.expected.offset)<1e-7,'cold station framing must be restored');
    assert.ok(y.cam.every((v,i)=>Math.abs(v-x.expected.cam[i])<1e-7),'actual camera must equal clean training framing');
   }
   assert.equal(x.userOrbit.yaw,.3);assert.equal(x.userOrbit.offset,x.userOrbit.before);
  }
 }
 console.log('PASS camera venue transition '+(baseline?'baseline defects':'fixed first-frame entry, exit and user orbit')+' (native browser real Three geometry; no WebGL draw)');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
