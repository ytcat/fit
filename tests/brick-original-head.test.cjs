// Brick keeps his stock rig and fallback while his recovered TRELLIS head loads.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const L=require('../qa/avatar-joins/lib.cjs');L.load();
global.document.createElementNS=()=>{const o={addEventListener:(k,f)=>o[k]=f,removeEventListener(){},set src(v){setTimeout(()=>o.load?.(),0);}};return o;};
global.self=global; vm.runInThisContext(fs.readFileSync('assets/vendor/GLTFLoader.js','utf8'));
const Real=THREE.GLTFLoader;let want=false;const binary=fs.readFileSync('assets/characters/brick/brick-head.glb');
THREE.GLTFLoader=class {load(url,ok,_prog,err){if(!want||!/\/brick\//.test(url)){setTimeout(()=>err(Error('stub 404')),1);return;}new Real().parse(binary.buffer.slice(binary.byteOffset,binary.byteOffset+binary.byteLength),'',ok,err);}};
const H=StoryCast.market.heads.brick,V=()=>new THREE.Vector3();
(async()=>{
  assert.equal(binary.toString('ascii',0,4),'glTF');
  const j=JSON.parse(binary.subarray(20,20+binary.readUInt32LE(12)));
  assert.ok(binary.length<4e6 && !j.extensionsRequired?.length && j.images.length===2);
  assert.equal(j.meshes.length,1);
  const p=j.meshes[0].primitives[0],a=j.accessors[p.attributes.POSITION];
  assert.equal(j.accessors[p.indices].count/3,39480);
  assert.deepEqual(j.meshes[0].extras.targetNames,['jaw','blink','jowls','ears','gazeLeft','gazeRight']);
  const by=j.accessors;for(const t of p.targets)assert.equal(by[t.POSITION].count,a.count);
  for (const [n,t] of Object.entries(Object.fromEntries(j.meshes[0].extras.targetNames.map((n,i)=>[n,p.targets[i]])))) {
    const d=by[t.POSITION], amplitude=Math.max(...d.max.map(Math.abs),...d.min.map(Math.abs));
    assert.ok(amplitude>=.002&&amplitude<.022,n+' is subtle motion on the original wrinkles');
  }
  assert.ok(a.min[1]<-.08 && a.max[1]>.30 && a.max[2]>.30, 'head-joint +Y up, +Z forward, deep neck overlap');
  const e={roster:{data:L.data()}}, c=StoryCast.rig('brick',e),h=c.castHead, geo=c.skin.geometry, bits=geo.attributes.position.array.slice();
  const idx=geo.index, bodyColor=geo.attributes.color.array.slice(), coat=c.bodyFur?.visible;assert.equal(await H.ready(),'failed');assert.ok(!h.on&&h.hidden.length===0);
  want=true;assert.equal(await H.ready(),'ready');assert.ok(h.on&&h.hidden.length>0&&h.hidden.every(([obj])=>!obj.layers.mask));
  const old=geo.attributes.position;
  let crown=0;
  for(let i=0;i<old.count;i++) if(bits[i*3+1]>1.85) {
    assert.ok(old.getY(i)<1.847,'the old crown no longer shows');
    assert.ok(Math.hypot(old.getX(i), old.getZ(i)+.032)<.002,'collapsed crown cannot make side cheek spikes');crown++;
  }
  assert.ok(crown>1000);
  assert.equal(geo.index,idx,'no live body index recreation');
  let chest=0;for(let i=0;i<old.count;i++)if(bits[i*3+1]<1.74){assert.equal(old.getX(i),bits[i*3]);assert.equal(old.getY(i),bits[i*3+1]);assert.equal(old.getZ(i),bits[i*3+2]);chest++;}assert.ok(chest>0);
  const F=h.group.userData.face;
  c.update(0,'guard','one_two');StoryCast.talk(c,1);c.updateMane(1);c.updateMane(1.08);
  assert.ok(F.jaw[0][0].morphTargetInfluences[F.jaw[0][1]]>.5,'speech still drives jaw');
  assert.ok(F.ears[0][0].morphTargetInfluences[F.ears[0][1]]>.08);
  c.joints.head.rotation.y=.24;c.updateMane(1.14);
  assert.ok(Math.max(...[...F.gazeLeft,...F.gazeRight].map(([o,i])=>o.morphTargetInfluences[i]))>.05);
  c.updateMane(4.50);assert.ok(F.blink[0][0].morphTargetInfluences[F.blink[0][1]]>.4);
  assert.ok(!H.on(c,false)&&h.hidden.length===0);assert.deepEqual(old.array,bits);assert.deepEqual(geo.attributes.color.array,bodyColor);if(c.bodyFur)assert.equal(c.bodyFur.visible,coat);
  assert.ok(H.on(c,true)&&h.group.parent===c.joints.head);
  c.root.updateMatrixWorld(true);
  const q=h.group.getWorldPosition(V()),bow=c.joints.head.getWorldPosition(V());assert.ok(q.distanceTo(bow)<.001);
  assert.ok(JSON.parse(fs.readFileSync('offline-manifest.json')).urls.includes(H.url));
  console.log('PASS real r128 GLB, failed-download fallback and retry, original head isolation, speech and blink, fixed body index, exact revert and offline');
})().catch(e=>{console.error(e);process.exitCode=1;});
