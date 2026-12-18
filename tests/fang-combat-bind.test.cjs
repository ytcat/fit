'use strict';
// Exercise the exact GLB on cached StoryCast Fang using LionCoach's animation
// renderer. No footage, fight AI, or phone device is simulated in this test.
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'), crypto=require('node:crypto');
process.chdir(path.join(__dirname,'..'));
global.THREE=require('../assets/vendor/three.min.js');
global.window=global;global.self=global;global.addEventListener=()=>{};
const ctx2d=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx2d}),createElementNS:()=>{const i={};return {addEventListener:(k,f)=>{i[k]=f;},removeEventListener(){},set src(u){queueMicrotask(()=>i.load?.());}};}};
const js=f=>vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
js('assets/vendor/GLTFLoader.js');
const Loader=THREE.GLTFLoader, asset='assets/models/wolf/wolf_game.glb';
let parsedWolf;
THREE.GLTFLoader=class {load(u,ok,_p,err){if(!u.includes('wolf_game.glb'))return queueMicrotask(err);if(parsedWolf)return queueMicrotask(()=>ok(parsedWolf));const b=fs.readFileSync(asset);new Loader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'',d=>{parsedWolf=d;ok(d);},err);}};
global.__castShared=process.argv.includes('--shared');
for(const f of ['boxing-routines.js','avatar-anatomy.js','avatar-detail.js','boxing-footwear.js','boxing-coach-v2.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/story/cast-market.js','adventure/story/cast-model.js','adventure/story/fang-model.js'])js(f);
const V=()=>new THREE.Vector3(),Q=()=>new THREE.Quaternion();
const near=(x,y,tol,msg)=>assert.ok(Math.abs(x-y)<=tol,msg+': '+x+' vs '+y);
(async()=>{
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(asset)).digest('hex'),'4a4ed4ee454dec96fbedad464d8aca269730cd22f450411a69b92784a8a1e778');
 const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json'));
 data.shoulderCorrectives=JSON.parse(fs.readFileSync('assets/models/shoulder-correctives-v2.json'));
 global.EQUIPMENT_SURFACES=JSON.parse(fs.readFileSync('assets/models/equipment-surfaces-r76.json'));
 const arena={models:{},fightView:{match:{}}},engine={roster:{data},arena}, scene=new THREE.Scene(), reference=new LionCoach(data,{species:'lion'}), r=StoryCast.rig('fang',engine);
 global.app={engine}; arena.rabbit=r; scene.add(r.root);
 const cases=['guard','jab','cross','hook','rear_hook','uppercut','rear_uppercut','slip','roll','duck','parry','block','step'].flatMap(m=>[.11,.29,.47,.64,.82].map(t=>[m,t,{}]));
 cases.push(['guard',.5,{hitReaction:{part:'head',amount:.9,side:1,move:'cross'}}],['guard',.5,{down:1,presentation:{mode:'loser',raise:0}}]);
 await FangModel.load(); assert.equal(FangModel.state(),'ready');
 // Without SkeletonUtils (production), each attachment must get a new
 // skeleton and cannot mutate the cached pristine source.
 assert.equal(THREE.SkeletonUtils,undefined);
 const original = new Map();
 parsedWolf.scene.traverse(b=>{if(b.isBone)original.set(b,{p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()});});
 const pristine=()=>{for(const [b,s] of original){assert.deepEqual(b.position,s.p);assert.deepEqual(b.quaternion.toArray(),s.q.toArray());assert.deepEqual(b.scale,s.s);}};
 const sceneOwnsSkin=m=>{
  assert.notEqual(m.scene,parsedWolf.scene);
  m.scene.traverse(o=>{if(o.isSkinnedMesh)for (const b of o.skeleton.bones){
   assert.ok(!original.has(b)&&m.scene.getObjectById(b.id)===b,'each mesh binds to its own new armature');
  }});
 };
 const measures=(expectBind)=>{
  let armWorst=0,worstSpan=0,ankleWorst=0,torsoMotion=0,rootJointWorst=0;
  let first={};
  const orig=r.fangModel.fightBind;
  if(expectBind!==null) assert.equal(!!orig,expectBind,'only the bout opts into legacy bind');
  if(expectBind) assert.equal(orig.length,5);
  for(const mirror of [-1,1]){
   r.root.scale.x=reference.root.scale.x=mirror;
   for(const [move,t,opts] of cases){
    const options={power:1,guardCover:1,simulationTime:t,...opts};
    __fangClock=t;
    const action=r.update(t*1.22,move,'one_two',options); reference.update(t*1.22,move,'one_two',options);
    assert.ok(action.handErrors.every(Number.isFinite));r.root.updateMatrixWorld(true);
    for(const n of Object.keys(r.joints)){
     const got=r.joints[n],want=reference.joints[n];
     rootJointWorst=Math.max(rootJointWorst,got.position.distanceTo(want.position),got.quaternion.angleTo(want.quaternion));
    }
    const probe=FangModel.probe(r);
    for(const [k,a] of Object.entries(probe.arms)){if(!Number.isFinite(a.off))throw Error(move);armWorst=Math.max(a.off,armWorst);worstSpan=Math.max(worstSpan,Math.abs(a.stretch-1));}
    for(const l of Object.values(probe.legs)){ankleWorst=Math.max(ankleWorst,Math.hypot(l.ankle[0]-l.joint[0],l.ankle[2]-l.joint[2]));}
    const rootQ=b=>{const q=Q();for(let p=b;p&&p!==r.root;p=p.parent)q.premultiply(p.quaternion);return q;};
    if(expectBind){
     for (const [side,a] of Object.entries(probe.arms)){
      near(a.off,0,.002,'closed fist tracks legacy contact '+side);
      near(V().fromArray(a.hd).distanceTo(V().setY(-1).applyQuaternion(rootQ(r.joints['hand'+side]))),0,.002,'hand axis follows legacy rolled frame');
     }
     for(const l of Object.values(probe.legs)){
      near(Math.hypot(l.ankle[0]-l.joint[0],l.ankle[2]-l.joint[2]),0,.001,'ankle follows ground support');
      near(V().fromArray(l.knee).distanceTo(V().fromArray(l.jointKnee)),0,.001,'knee follows legacy pivot');
     }
    }
    if(expectBind)for(const {b,j,p,q} of orig){
     const parentQ=rootQ(j);
     const qErr=rootQ(b).normalize().angleTo(parentQ.clone().multiply(q).normalize());
     const pos=r.root.worldToLocal(b.getWorldPosition(V())),jPos=r.root.worldToLocal(j.getWorldPosition(V()));
     near(pos.distanceTo(p.clone().applyQuaternion(parentQ).add(jPos)),0,.00001,b.name+' root-space bind position');
     near(qErr,0,.00001,b.name+' parent motion');
    }
    if(move==='guard'&&t===.29&&!opts.hitReaction&&!opts.down)first=probe;
   }
  }
  assert.ok(rootJointWorst<1e-6,'no gameplay joint edits '+rootJointWorst);
  console.log(JSON.stringify({path:expectBind?'legacy-bind':'film',armWorst,ankleWorst,armStretch:worstSpan,stockMotionDelta:rootJointWorst,guard:first.arms}));
  return {armWorst,ankleWorst};
 };
 global.__fangClock=0;
 const ownUpdate=r.update;
 // A previous film used the same cached StoryCast rig and changed its pose.
 // That must not leak into the next bout's authored skin/armature.
 FangModel.attach(r);const film=r.fangModel;sceneOwnsSkin(film);
 r.filmMove={name:'jacket_throw',t:1.8};
 r.update(.95,'cross','one_two',{simulationTime:.95});
 FangModel.probe(r);assert.ok(film.parts.loose.visible,'film still uses its approved jacket animation');
 assert.equal(film.fightBind,null);FangModel.off(r);r.filmMove=null;pristine();
 if(!global.__castShared)assert.equal(r.update,ownUpdate);
 const restore=StoryCast.asOpponent(engine,'fang',{authoredWolf:true});
 sceneOwnsSkin(r.fangModel);
 assert.notEqual(r.fangModel.B.Hips,film.B.Hips);
 assert.equal(r.fangModel.scene.parent,r.root);assert.ok(r.fangModel.parts.under.every(m=>m.visible));assert.ok((r.fangModel.parts.jacket||r.fangModel.parts.worn).every(m=>!m.visible));
 assert.equal(r.skin.layers.mask,1<<31);
 r.filmMove={name:'jacket_throw',t:1.8};r.update(.4,'guard','one_two',{simulationTime:.4});FangModel.probe(r);
 assert.ok(r.fangModel.parts.under.every(m=>m.visible)&&!r.fangModel.parts.loose.visible,'a stale film key cannot alter the bout');
 r.filmMove=null;measures(true);restore();
 assert.equal(r.fangModel,null);assert.equal(r.skin.layers.mask,1);assert.equal(r.castWear,'jacket');if(!global.__castShared)assert.equal(r.update,ownUpdate);pristine();
 FangModel.attach(r);sceneOwnsSkin(r.fangModel);measures(false);FangModel.off(r);pristine();
 console.log('PASS exact Fang skin, cinematic isolation, legacy fight motion, clean detach and repeat.');
})().catch(e=>{console.error(e);process.exitCode=1;});
