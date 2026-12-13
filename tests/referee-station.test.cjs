'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base=path.join(__dirname,'..');
const src=name=>fs.readFileSync(path.join(base,name),'utf8');
global.THREE=require('../assets/vendor/three.min.js');global.window=global;global.self=global;
global.document={baseURI:'https://example.test/fit/',createElement(){return {getContext:()=>new Proxy({}, {get:()=>()=>{}})};}};
global.createImageBitmap=async()=>({width:2,height:2});
global.TrainingArena=class {};
global.CoachSurface=()=>new THREE.SphereGeometry(.2,16,12);
vm.runInThisContext(src('assets/vendor/GLTFLoader.js'));
vm.runInThisContext(src('fight-referee.js'));
vm.runInThisContext(src('fight-arena.js'));
vm.runInThisContext(src('ring-camera.js'));
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const glb=fs.readFileSync(path.join(base,'assets/characters/referee/rhino-referee.glb'));
const bytes=glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength);

async function main(){
 const M=RhinoReferee.MODEL;
 let asked=0,deliver;
 const nativeFetch=global.fetch;
 global.fetch=url=>{
  if(String(url).startsWith('blob:'))return nativeFetch(url);
  asked++;
  return new Promise(resolve=>{deliver=()=>resolve({ok:true,arrayBuffer:async()=>bytes});});
 };
 assert.equal(asked,0,'Home does not fetch or parse a referee');
 const pending=RhinoReferee.prepareModel();
 assert.strictEqual(pending,RhinoReferee.prepareModel(),'chooser shares its preparation');
 assert.equal(asked,1);
 // Mimics an accepted bounded wait ending before slow bytes are ready.
 const fallback=new RhinoReferee({preparedOnly:true});
 assert.equal(fallback.isModel,undefined);
 assert.equal(fallback.root.visible,true);
 deliver();
 assert.equal(await pending,true,'the exact released GLB prepares successfully');
 assert.equal(fallback.isModel,undefined,'the old referee is never swapped late');
 const ref=new RhinoReferee({preparedOnly:true,maxAnisotropy:4});
 assert.equal(ref.isModel,true,'the ready official is used synchronously on the first rendered frame');
 assert.equal(ref.model.scene.visible,true);
 const model=ref.model.scene;
 for(const old of ref.model.shapes){
  if(old===ref.arms[-1].wrist||old===ref.arms[1].wrist)assert.ok(old.children.every(child=>!child.visible));
  else assert.equal(old.visible,false);
 }
 const next=RhinoReferee.prepareModel();assert.equal(await next,true);
 const newer=new RhinoReferee({preparedOnly:true});
 assert.notStrictEqual(newer.model.scene,model,'never share posed or disposable rigs across matches');
 assert.equal(asked,1,'later bouts reuse bytes, not parsed rigs');
 const world=new THREE.Group();world.rotation.y=.90;
 const cast=new THREE.Group();cast.scale.x=-1;world.add(cast);cast.add(ref.root);
 const camera=new THREE.PerspectiveCamera(38,.46,.1,100),view=Object.create(FightArena.prototype);
 camera.position.set(0,3.6,5);
 global.addEventListener=()=>{};
 const e={camera,canvas:{style:{},addEventListener(){}},arena:{fightView:view}},orbit=new RingCamera(e);
 Object.assign(view,{engine:e,fastLab:true,referee:ref});
 for(const scale of [1,1.15]){
  view.distanceLab={scale};
  view.placeReferee(false,0);world.updateMatrixWorld(true);
  const first=ref.root.getWorldPosition(V()),angle=ref.root.rotation.y;
  for(let i=0;i<24;i++){
   orbit.rotate(Math.PI/12);
   view.placeReferee(false,0);world.updateMatrixWorld(true);
   assert.ok(ref.root.getWorldPosition(V()).distanceTo(first)<1e-9,'24 camera headings keep a fixed ring and world position');
   assert.equal(ref.root.rotation.y,angle,'camera never moves the roots or hips');
  }
  assert.notDeepEqual(first.toArray(),[0,0,0],'the official is not placed in the fighters’ starting spot');
  const rope=1.65*scale;
  const v=V();
  const clearance=()=>{
   let margin=Infinity,n=0;
   model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const position=mesh.geometry.attributes.position;
    for(let i=0;i<position.count;i++){
     v.fromBufferAttribute(position,i);
     mesh.boneTransform(i,v);
     cast.worldToLocal(mesh.localToWorld(v));
     margin=Math.min(margin,rope-Math.abs(v.x),rope-Math.abs(v.z));
     n++;
    }
   });
   assert.ok(n>0,'clearance checks the actual skinned geometry');
   return margin;
  };
  const cases=[[.0,null],[1.2,null],[2.4,ref.root.localToWorld(V(.32,1.76,.27))]];
  for(const [t,grip] of cases){
   ref.update(t,grip,1,{lookAt:cast.localToWorld(V(0,1.5,0)),alert:.25});
   const margin=clearance();
   assert.ok(margin>.07,'actual model, including hands, stays inside rope planes: '+margin);
   console.log({scale,pose:grip?'count':'idle',margin});
  }
  view.placeReferee(true,0);assert.ok(ref.root.getWorldPosition(V()).distanceTo(first)<1e-9,'ceremony begins at the station without a jump');
  view.placeReferee(true,1);assert.ok(ref.root.position.distanceTo(V(0,0,-.12))<1e-10);
 }
 console.log('referee-station: exact GLB first-pose selection, no late swap, fixed orbit, skinned clearance, ceremony path');
}
const deadline=setTimeout(()=>{console.error('referee-station: timed out waiting for model');process.exit(1);},60000);
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>clearTimeout(deadline));
