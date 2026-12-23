// Whole combinations: every fighter gets the identical movement, soles stay on one floor, nothing jumps.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
global.THREE=require('../assets/vendor/three.min.js');global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,key)=>key==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const file of ['boxing-footwear.js','boxing-routines.js','boxing-coach-v2.js','combos/combo-player.js'])vm.runInThisContext(fs.readFileSync(file,'utf8'));
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')),take=JSON.parse(fs.readFileSync('combos/combo-take.json'));
const fighters=['lion','rabbit'].map(species=>{const c=new LionCoach(data,{species});c.update(0,'guard','one_two',{});return c;});
const state=c=>take.names.map(k=>[...c.joints[k].position.toArray(),...c.joints[k].quaternion.toArray()]);
function sole(c,k){
  const foot=c.joints[k],mesh=foot.children.find(m=>m.name==='Boxing boot sole'),p=mesh.geometry.attributes.position,v=new THREE.Vector3();
  foot.updateWorldMatrix(true,true);let y=Infinity;
  for(let i=0;i<p.count;i++)y=Math.min(y,v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).y);
  return y;
}
assert.deepEqual(Object.keys(take.combos),['one_two','one_two_fast','slip_uppercut_hook','roll_under','double_jab']);
for(const [id,combo] of Object.entries(take.combos)){
  let previous=null,step=0,low=Infinity,high=-Infinity;
  assert.equal(combo.frames.length,combo.to-combo.from+1);
  for(let i=0;i<combo.frames.length;i++){
    const [lion,rabbit]=fighters.map(c=>{BoxingCombos.apply(c,take,id,i/take.fps);return state(c);});
    assert.deepEqual(rabbit,lion,id+' frame '+i);
    assert(lion.flat().every(Number.isFinite));
    for(const k of ['footL','footR']){const y=sole(fighters[0],k);low=Math.min(low,y);high=Math.max(high,y);}
    const hands=['handL','handR','head'].map(k=>fighters[0].point(fighters[0].joints[k]));
    if(previous)hands.forEach((p,n)=>step=Math.max(step,p.distanceTo(previous[n])));
    previous=hands;
  }
  assert(low>.015&&high<.10,id+' soles '+low+' '+high);
  assert(step<.22,id+' jump '+step);
  console.log('PASS',id,BoxingCombos.duration(take,id).toFixed(2)+'s',{low,high,step});
}
assert(!fs.readFileSync('index.html','utf8').includes('combos/'),'combinations must stay out of the game until approved');
