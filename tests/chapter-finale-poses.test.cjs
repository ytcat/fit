'use strict';
const assert = require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const path=require('node:path'); process.chdir(path.join(__dirname,'..'));
global.THREE=require('../assets/vendor/three.min.js'); global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,key)=>key==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
window.addEventListener=()=>{};
for (const f of ['boxing-routines.js','boxing-footwear.js','boxing-coach-v2.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/story/dream-pose.js','adventure/story/docks-sets.js']) vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const D = require('../adventure/story/docks-core.js'), C = require('../adventure/story/dream-core.js');
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json'));
const engine={roster:{data},arena:{models:{}}}, scene=new THREE.Scene();
const rigs={fighter:new LionCoach(data,{species:'lion'}),brick:StoryCast.rig('brick',engine),pip:new LionCoach(data,{species:'rabbit'}),bruno:StoryCast.rig('bruno',engine)};
for(const rig of Object.values(rigs)){rig.root.scale.x=-1;scene.add(rig.root);}
const cloth=Object.fromEntries(Object.entries(rigs).map(([id,r])=>[id,[r.gloveMeshes.R.visible,r.gloveMeshes.L.visible]]));
const stage=ChapterFinaleStage.create({scene,rigs,kind:'outro'});
function at(t, dt=0){
 const sample=C.sample(D.scenes.dream_chapter_end,t); stage.before(t);
 for(const [id,a] of Object.entries(sample.actors)){
   const rig=rigs[id];rig.root.visible=a.act!=='off';if(!rig.root.visible)continue;
   rig.root.position.set(a.x,a.y,a.z);rig.root.rotation.set(0,a.ry,0);rig.root.updateMatrixWorld(true);
   DreamPose.civil(rig,{t,dt,dist:a.dist,walk:+a.walking,arms:a.arms||{},reach:stage.reach(id,t),lean:a.lean,drop:a.drop});
 }
 stage.frame(t);
}
const pair=(a,b)=>{
 const point=id=>rigs[id].joints.handR.getWorldPosition(new THREE.Vector3());
 return point(a).distanceTo(point(b));
};
if(process.env.DEBUG_FINALE) DreamPose.debug=true;
at(0);assert.equal(rigs.brick.gloveMeshes.R.visible,true,'Brick starts with a glove');
at(3.68);assert.equal(rigs.brick.gloveMeshes.R.visible,false,'Brick removed the glove before the shake');
assert.equal(rigs.brick.joints.handR.children.find(o=>o.name==='Finale hand')?.visible,true);
if(process.env.DEBUG_FINALE) console.log('hands',Object.fromEntries(Object.entries(rigs).map(([k,r])=>[k,[r.root.position.toArray(),r.root.rotation.y,r.joints.handR.getWorldPosition(new THREE.Vector3()).toArray(),r.armDebug?.R,stage.reach(k,3.68)]])));
assert.ok(pair('fighter','brick')<.21,'shake wrists must meet: '+pair('fighter','brick'));
at(7.25);assert.ok(pair('fighter','pip')<.25,'wrap handoff wrists must meet: '+pair('fighter','pip'));
const holder=scene.children.find(g=>g.isGroup&&g.children.length===4&&g.children[2].position.distanceTo(new THREE.Vector3(.25,0,.84))<.002);
assert.ok(holder,'the authored chair remains in the set');
const chair=holder.children[2],lion=rigs.fighter;
const ahead=()=>new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),lion.root.rotation.y)
 .dot(chair.position.clone().sub(lion.root.position).setY(0).normalize());
for(let f=990;f<1065;f++)at(f/60,1/60);
at(17.75,1/60);assert.ok(ahead()>.99&&chair.position.y===0,'Lion faces the chair on the floor before reaching');
let last=17.75,maxGap=0;
for(const [time,y] of [[18.62,0],[19.36,.183],[19.70,.245],[20.25,.245],[21.40,.245]]){
 for(let t=last+1/60;t<time;t+=1/60)at(t,1/60);
 at(time,1/60);last=time;chair.updateWorldMatrix(true,false);
 assert.ok(Math.abs(chair.position.y-y)<.04,'correct chair height at '+time+' ('+chair.position.y+')');
 assert.ok(ahead()>.95,'chair stays in front at '+time);
 if(time<19.8)assert.ok(Math.abs(chair.rotation.y-Math.PI)<.001,'chair remains fixed in yaw through the lift');
 else assert.ok(Math.abs(chair.rotation.y-Math.PI)>.2,'chair rotates after completing the lift');
 for(const [side,x] of [['L',.131],['R',-.131]]){
  const grip=chair.localToWorld(new THREE.Vector3(x,.904,-.132)),wrist=lion.joints['hand'+side].getWorldPosition(new THREE.Vector3());
  const d=grip.distanceTo(wrist);maxGap=Math.max(maxGap,d);
  if(process.env.CHAIR_TRACE)console.log(time,side,d,grip.toArray(),wrist.toArray(),chair.position.toArray(),lion.root.position.toArray());
  else assert.ok(d<.040,side+' grip slip at '+time+': '+d);
 }
}
console.log('chair first grip, lift then turn; maximum sampled wrist gap',maxGap);
at(20.25);
for(const id of ['fighter','bruno']) for(const side of ['L','R']) assert.ok(rigs[id].joints['hand'+side].getWorldPosition(new THREE.Vector3()).y>.77, id+' raises the chair by the back');
stage.dispose();
for(const [id,r] of Object.entries(rigs)){
 assert.deepEqual([r.gloveMeshes.R.visible,r.gloveMeshes.L.visible],cloth[id],id+' wardrobe restored');
 assert.ok(!r.joints.handR.children.some(o=>o.name==='Finale hand'),id+' temporary props removed');
}
console.log('chapter finale: actual Brick/lion/rabbit/Bruno rigs solve hand contacts, remove temporary props and restore kit');
