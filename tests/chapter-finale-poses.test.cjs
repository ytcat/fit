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
function at(t){
 const sample=C.sample(D.scenes.dream_chapter_end,t); stage.before(t);
 for(const [id,a] of Object.entries(sample.actors)){
   const rig=rigs[id];rig.root.visible=a.act!=='off';if(!rig.root.visible)continue;
   rig.root.position.set(a.x,a.y,a.z);rig.root.rotation.set(0,a.ry,0);rig.root.updateMatrixWorld(true);
   DreamPose.civil(rig,{t,dist:a.dist,walk:+a.walking,arms:a.arms||{},reach:stage.reach(id,t),lean:a.lean,drop:a.drop});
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
at(20.25);
for(const id of ['fighter','bruno']) for(const side of ['L','R']) assert.ok(rigs[id].joints['hand'+side].getWorldPosition(new THREE.Vector3()).y>.77, id+' raises the chair by the back');
stage.dispose();
for(const [id,r] of Object.entries(rigs)){
 assert.deepEqual([r.gloveMeshes.R.visible,r.gloveMeshes.L.visible],cloth[id],id+' wardrobe restored');
 assert.ok(!r.joints.handR.children.some(o=>o.name==='Finale hand'),id+' temporary props removed');
}
console.log('chapter finale: actual Brick/lion/rabbit/Bruno rigs solve hand contacts, remove temporary props and restore kit');
