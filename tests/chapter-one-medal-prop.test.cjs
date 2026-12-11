const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'); process.chdir(require('node:path').resolve(__dirname,'..')); global.THREE=require('../assets/vendor/three.min.js');global.window=global;global.addEventListener=()=>{};
global.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const f of ['boxing-routines.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js','boxing-footwear.js','padding-deformation.js','boxing-pose.js','boxing-coach-v2.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/story/street-wear.js','adventure/story/cast-market.js','adventure/story/dream-pose.js','adventure/story/market-sets.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const Core=require('../adventure/story/dream-core'),M=require('../adventure/story/market-core'),S=M.scenes.dream_market_robbery,V=(...a)=>new THREE.Vector3(...a), data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')),engine={roster:{data},arena:{models:{}}};
data.shoulderCorrectives=JSON.parse(fs.readFileSync('assets/models/shoulder-correctives-v2.json'));
global.EQUIPMENT_SURFACES=JSON.parse(fs.readFileSync('assets/models/equipment-surfaces-r76.json'));
const fang=StoryCast.rig('fang',engine),hazel=StoryCast.rig('hazel',engine),fighter=new LionCoach(data,{species:'lion'}),rigs={fighter,fang,hazel},scene=new THREE.Scene();Object.values(rigs).forEach(c=>{c.root.scale.set(-1,1,1);scene.add(c.root);});StoryCast.outfit(fighter,'street');
const reward=M.scenes.dream_market_reward;
const bag=StoryCast.market.handbag(hazel);
const props=MarketProps.create({scene,set:{},rigs,carry:reward.carry});
const medal=bag.getObjectByName('Hazel recovered medal');
assert.ok(medal&&medal.children.length>2,'physical medal attached inside her bag');
const {from,to}=reward.carry.recoveredMedal;
for(const t of [from-.01,from+.1,from+.34,to-.02,to+.01]){
 const actors=Core.sample(reward,t).actors;
 for(const [id,c] of Object.entries(rigs)){
  if(!actors[id])continue;
  const a=actors[id];
  c.root.position.set(a.x,a.y,a.z);c.root.rotation.y=a.ry;c.root.updateMatrixWorld(true);
  DreamPose.civil(c,{t,dt:1/60,dist:a.dist,walk:+a.walking,arms:a.arms,lean:a.lean,look:{yaw:0,pitch:0}});
 }
 props.frame(t,1/60);scene.updateMatrixWorld(true);
 const pos=V(),look=V(),active=t>=from&&t<to;
 assert.equal(medal.visible,active,'only visible in the cut at '+t);
 assert.equal(props.clueCamera(pos,look),active);
 if(!active)continue;
 const lens=new THREE.PerspectiveCamera(41,393/852,.05,125);
 lens.position.copy(pos);lens.lookAt(look);lens.updateMatrixWorld(true);
 const projected=medal.getWorldPosition(V()).project(lens);
 assert.ok(Math.abs(projected.x)<.25&&Math.abs(projected.y)<.3,'medal centered in narrow portrait camera');
}
props.dispose();
assert.equal(bag.getObjectByName('Hazel recovered medal'),undefined,'prop released at scene teardown');
assert.equal(bag.parent,hazel.joints.handL,'bag still belongs to Hazel');
console.log('PASS physical medal appears in localized close-up during recovered bag shot, then cleans up');
