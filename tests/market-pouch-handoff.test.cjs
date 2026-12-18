const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'); process.chdir(require('node:path').resolve(__dirname,'..')); global.THREE=require('../assets/vendor/three.min.js');global.window=global;global.addEventListener=()=>{};
global.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const f of ['boxing-routines.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js','boxing-footwear.js','padding-deformation.js','boxing-pose.js','boxing-coach-v2.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/story/street-wear.js','adventure/story/cast-market.js','adventure/story/dream-pose.js','adventure/story/market-sets.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const Core=require('../adventure/story/dream-core'),M=require('../adventure/story/market-core'),V=(...a)=>new THREE.Vector3(...a), data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')),engine={roster:{data},arena:{models:{}}};
data.shoulderCorrectives=JSON.parse(fs.readFileSync('assets/models/shoulder-correctives-v2.json'));
global.EQUIPMENT_SURFACES=JSON.parse(fs.readFileSync('assets/models/equipment-surfaces-r76.json'));
const fang=StoryCast.rig('fang',engine),hazel=StoryCast.rig('hazel',engine),fighter=new LionCoach(data,{species:'lion'}),rigs={fighter,fang,hazel},scene=new THREE.Scene();Object.values(rigs).forEach(c=>{c.root.scale.set(-1,1,1);scene.add(c.root);});StoryCast.outfit(fighter,'street');

// Default verifies the production fallback. Opt into the heavier exact Hazel
// GLB check to run the same steps through the real cast-retarget layer.
const actual=process.env.GOTR_MARKET_POUCH_GLB==='1';
(async()=>{
 if(actual){
  global.document.createElementNS=()=>{const l={};return {addEventListener:(k,f)=>{l[k]=f;},removeEventListener(){},set src(v){setTimeout(()=>l.load?.(),0);}};};
  global.self=global;
  vm.runInThisContext(fs.readFileSync('assets/vendor/GLTFLoader.js','utf8'));
  const RealLoader=THREE.GLTFLoader;
  THREE.GLTFLoader=class { load(url,ok,_p,err){const b=fs.readFileSync(url.replace(/^\.\//,'').split('?')[0]);new RealLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'',ok,err);}};
  for(const f of ['adventure/story/cast-model.js','adventure/story/hazel-model.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
  assert.equal(await HazelModel.ready(20000),'ready');
  HazelModel.attach(hazel);
  assert.ok(hazel.castModel);
 }
const reward=M.scenes.dream_market_reward, props=MarketProps.create({scene,set:{},rigs,carry:reward.carry}), dt=1/30;
let prev, exchange=null, peak=0;
for(let i=339;i<435;i++){
 const t=i*dt,s=Core.sample(reward,t);
 for(const [id,a] of Object.entries(s.actors)){
  const c=rigs[id];if(!c)continue;
  c.root.position.set(a.x,a.y,a.z);c.root.rotation.y=a.ry;c.root.updateMatrixWorld(true);
  const reach=props.reach(id,t);
  if(actual){c.castReach=reach;window.__castClock=t;}
  DreamPose.civil(c,{t,dt,dist:a.dist,plant:true,walk:+a.walking,arms:a.arms,reach,lean:a.lean,look:{yaw:0,pitch:0}});
 }
 props.frame(t);scene.updateMatrixWorld(true);
 if(actual){scene.onBeforeRender();scene.updateMatrixWorld(true);}
 const v=props.items.find(x=>x.name==='pouch')?.obj;
 if(!v?.visible || t<13.8)continue;
 const f=fighter.joints.handL.localToWorld(V(0,-.105*1.18,.045*1.18)),q=v.getWorldPosition(V());
 const A=hazel.castModel?.arms.find(a=>a.rs==='R');
 const h=A?A.ha.getWorldPosition(V()).lerp(A.fingers[0].getWorldPosition(V()),.8):hazel.joints.handR.localToWorld(V(0,-.105*.87,.045*.87));
 const owner=t<14.1?hazel:fighter, side=t<14.1?'R':'L';
 assert.equal(v.parent,owner.joints['hand'+side]);
 assert.equal(owner.pawHold[side],v);
 if(prev)peak=Math.max(peak,prev.distanceTo(q));
 if(t===14.1) {
  exchange=f.distanceTo(h);
  assert.ok(exchange<(actual ? .022 : .012),'palms meet at the transfer: '+exchange);
  assert.ok(q.distanceTo(f)<.006&&q.distanceTo(h)<(actual ? .020 : .006),'both palms meet the drawstring');
 }
 prev=q;
}
assert.notEqual(exchange,null);
assert.ok(peak<.11,'drawstring does not teleport between 30fps poses: '+peak);
props.dispose();
console.log('PASS real mirrored-rig Market film handover at 30fps; palm gap', (exchange*1000).toFixed(1),'mm');

})().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1);});
