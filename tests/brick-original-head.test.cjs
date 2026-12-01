// Brick keeps his stock rig and fallback while his recovered TRELLIS head loads.
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), {createHash}=require('node:crypto');
const L=require('../qa/avatar-joins/lib.cjs');L.load();
global.document.createElementNS=()=>{const o={addEventListener:(k,f)=>o[k]=f,removeEventListener(){},set src(v){setTimeout(()=>o.load?.(),0);}};return o;};
global.self=global; vm.runInThisContext(fs.readFileSync('assets/vendor/GLTFLoader.js','utf8'));
const Real=THREE.GLTFLoader;let want=false;const binary=fs.readFileSync('assets/characters/brick/brick-head.glb');
THREE.GLTFLoader=class {load(url,ok,_prog,err){if(!want||!/\/brick\//.test(url)){setTimeout(()=>err(Error('stub 404')),1);return;}new Real().parse(binary.buffer.slice(binary.byteOffset,binary.byteOffset+binary.byteLength),'',ok,err);}};
const H=StoryCast.market.heads.brick,V=()=>new THREE.Vector3();
(async()=>{
  assert.equal(binary.toString('ascii',0,4),'glTF');
  assert.equal(createHash('sha256').update(binary).digest('hex'),'d19a9fdbe4f8642123bafcbecdedb787646b3ad499b2719562fd71be913297e2','the approved head is the exact shipped GLB');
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
  const F=h.group.userData.face, part=F.jaw[0][0], shown=part.geometry, nape=h.group.userData.nape[0];
  const attr=(i,k)=>{
    const ac=by[i], bv=j.bufferViews[ac.bufferView], start=28+binary.readUInt32LE(12), stride=bv?.byteStride||k*4;
    const offset=desc=>start+(j.bufferViews[desc.bufferView]?.byteOffset||0)+(desc.byteOffset||0);
    assert.equal(ac.componentType,5126);
    if(!ac.sparse)return (vertex,component)=>binary.readFloatLE(offset(ac)+vertex*stride+component*4);
    const {indices,values,count}=ac.sparse, mapped=new Map(), width={5121:1,5123:2,5125:4}[indices.componentType];
    for(let v=0;v<count;v++) mapped.set(binary.readUIntLE(offset(indices)+v*width,width),offset(values)+v*k*4);
    return (vertex,component)=>mapped.has(vertex)?binary.readFloatLE(mapped.get(vertex)+component*4):bv?binary.readFloatLE(offset(ac)+vertex*stride+component*4):0;
  };
  const authored=attr(p.attributes.POSITION,3), authoredNormal=attr(p.attributes.NORMAL,3), uv=attr(p.attributes.TEXCOORD_0,2);
  const P=shown.attributes.position, N=shown.attributes.normal, W=shown.attributes.brickNeckWeight, U=shown.attributes.uv;
  assert.equal(shown.index.count/3,39480);
  assert.equal(P.count,a.count);
  let localized=0, rooted=0, face=0;
  for(let i=0;i<P.count;i++){
    const x=authored(i,0), y=authored(i,1), z=authored(i,2);
    const changed=P.getX(i)!==x||P.getY(i)!==y||P.getZ(i)!==z;
    if(changed){
      assert.ok(y<.142&&z<-.110,'only the low posterior underside can change');
      assert.ok(P.getY(i)<=y+.00001&&Math.hypot(P.getX(i)-x,P.getY(i)-y,P.getZ(i)-z)<.152);
      assert.ok(Math.abs(Math.hypot(N.getX(i),N.getY(i),N.getZ(i))-1)<1e-5);
      localized++;
    } else {
      assert.equal(W.getX(i),0);assert.equal(N.getX(i),authoredNormal(i,0));assert.equal(N.getY(i),authoredNormal(i,1));assert.equal(N.getZ(i),authoredNormal(i,2));face++;
    }
    assert.equal(U.getX(i),uv(i,0));assert.equal(U.getY(i),uv(i,1));
    if(W.getX(i)>.7)rooted++;
  }
  assert.ok(localized>200&&rooted>40&&face/P.count>.87);
  assert.equal(shown.morphTargetsRelative,true);assert.equal(shown.morphAttributes.position.length,6);
  for(let t=0;t<p.targets.length;t++){
    const M=shown.morphAttributes.position[t], original=attr(p.targets[t].POSITION,3);
    for(let i=0;i<M.count;i++){assert.equal(M.getX(i),original(i,0));assert.equal(M.getY(i),original(i,1));assert.equal(M.getZ(i),original(i,2));}
  }
  for(const m of [part.material,part.customDepthMaterial,part.customDistanceMaterial]){
    const sh={uniforms:{},vertexShader:'#include <common>\n#include <morphnormal_vertex>\n#include <begin_vertex>\n#include <morphtarget_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>'};
    m.onBeforeCompile(sh);
    assert.equal(sh.uniforms.brickNeck.value,nape.joint);
    assert.match(sh.vertexShader,/vec4\(transformed, 1\.0\).*brickNeckWeight/);
  }
  c.update(0,'guard','one_two');StoryCast.talk(c,1);c.updateMane(1);c.updateMane(1.08);
  assert.ok(F.jaw[0][0].morphTargetInfluences[F.jaw[0][1]]>.5,'speech still drives jaw');
  assert.ok(F.ears[0][0].morphTargetInfluences[F.ears[0][1]]>.08);
  const before=nape.joint.clone();
  c.joints.head.rotation.y=.24;c.updateMane(1.14);
  assert.ok(nape.joint.elements.some((v,i)=>Math.abs(v-before.elements[i])>.025),'bottom neck tracks the torso rather than rotating rigidly with the head');
  assert.ok(Math.max(...[...F.gazeLeft,...F.gazeRight].map(([o,i])=>o.morphTargetInfluences[i]))>.05);
  c.updateMane(4.50);assert.ok(F.blink[0][0].morphTargetInfluences[F.blink[0][1]]>.4);
  assert.ok(!H.on(c,false)&&h.hidden.length===0);assert.deepEqual(old.array,bits);assert.deepEqual(geo.attributes.color.array,bodyColor);if(c.bodyFur)assert.equal(c.bodyFur.visible,coat);
  assert.ok(H.on(c,true)&&h.group.parent===c.joints.head);
  c.root.updateMatrixWorld(true);
  const q=h.group.getWorldPosition(V()),bow=c.joints.head.getWorldPosition(V());assert.ok(q.distanceTo(bow)<.001);
  assert.ok(JSON.parse(fs.readFileSync('offline-manifest.json')).urls.includes(H.url));
  console.log('PASS real r128 GLB, failed-download fallback and retry, original head isolation, localized nape with the exact six glTF morphs and shadow deformation, speech and blink, fixed body index, exact revert and offline');
})().catch(e=>{console.error(e);process.exitCode=1;});
