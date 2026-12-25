'use strict';
const assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{execFileSync}=require('node:child_process'),vm=require('node:vm'),fs=require('node:fs');
const THREE=require('../../assets/vendor/three.min.js');
const FILE='adventure/gloryland-map.js', BEFORE='20acfc58712a627dd26e1876f5ef356edced0fea', BASE64='ba05ee0801423845efbbcb3bc43931ae3d0bc957';
const before=execFileSync('git',['show',BEFORE+':'+FILE],{encoding:'utf8'}),base64=execFileSync('git',['show',BASE64+':'+FILE],{encoding:'utf8'}),after=fs.readFileSync(FILE,'utf8');
const bytes=a=>a?Buffer.from(a.buffer,a.byteOffset,a.byteLength):Buffer.alloc(0);
const sha=a=>createHash('sha256').update(a).digest('hex');
const ROAD_OWNERS=['cars moving','carlights moving'];

// Independent analytic reference for the existing lane phase at map build t=0.
// Only the two actual road instance owners may use the new tangent turn.
function expectedRoadMatrix(o,curved){
 const m=o.mv,L=Math.hypot(m.b[0]-m.a[0],m.b[1]-m.a[1]),ux=(m.b[0]-m.a[0])/L,uz=(m.b[1]-m.a[1])/L;
 const s=m.s0%(2*L),r=Math.min(Math.abs(m.off),L*.49),e=s-L,wrap=s>L?s-2*L:s;
 let q=s<L?s:2*L-s,side=s<L?m.off:-m.off,forward=s<L?1:-1,lateral=0;
 if(curved&&r>0&&Math.abs(e)<=r){
  const a=e/r*Math.PI/2;
  q=L-r+r*Math.cos(a);side=-m.off*Math.sin(a);
  forward=-r*Math.sin(a);lateral=-m.off*Math.cos(a);
 }else if(curved&&r>0&&Math.abs(wrap)<=r){
  const a=wrap/r*Math.PI/2;
  q=r-r*Math.cos(a);side=m.off*Math.sin(a);
  forward=r*Math.sin(a);lateral=m.off*Math.cos(a);
 }
 const xyz=new THREE.Vector3(m.a[0]+ux*q-uz*side,o.y,m.a[1]+uz*q+ux*side);
 const yaw=Math.atan2(ux*forward-uz*lateral,uz*forward+ux*lateral);
 return Float32Array.from(new THREE.Matrix4().compose(xyz,new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw),new THREE.Vector3(o.s,o.s,o.s)).elements);
}
function roadRow(owner,curved){
 const {mesh,list}=owner;
 assert(mesh.isInstancedMesh&&mesh.count===list.length&&mesh.count>0,'road matrix owner must equal its original authored instance list');
 assert(mesh.instanceMatrix.array.length===16*mesh.count,'complete road instance matrix payload');
 const array=mesh.instanceMatrix.array,slots=[];
 for(let j=0;j<list.length;j++){
  assert.equal(list[j].mv.type,'lane');
  const actual=array.subarray(j*16,j*16+16),expected=expectedRoadMatrix(list[j],curved);
  for(let k=0;k<16;k++)assert(Math.abs(actual[k]-expected[k])<.00002,mesh.name+' slot '+j+' matrix element '+k+' differs from analytic lane pose');
  slots.push(sha(bytes(actual)));
 }
 return {spec:JSON.stringify(list),count:mesh.count,slots};
}
function digest(code,time,quality='low',curved=null){
 const hash=createHash('sha256'),paint=createHash('sha256');
 const record=(key,args)=>paint.update(JSON.stringify([key,...args])+'\n');
 const ctx=()=>new Proxy({}, {set:(a,k,v)=>(a[k]=v,record('='+k,[v]),true),get:(o,k)=>{
  if(k in o)return o[k];
  if(k==='createImageData'||k==='getImageData')return (w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)});
  if(k==='measureText')return ()=>({width:14});
  if(/^create(Linear|Radial)Gradient$/.test(k))return (...a)=>{record(k,a);return {addColorStop(...v){record('stop',v);}}};
  return (...a)=>{record(k,a);if(k==='createPattern')return 'pattern';};
 }});
 const window={THREE}, document={createElement:()=>({getContext:ctx})};
 vm.runInNewContext(code,{window,document,THREE,location:{search:''},navigator:{deviceMemory:2}},{filename:FILE});
 const city=window.GlorylandMap.build(new THREE.Scene(),{time,quality,walk:false});
 const immutable=[],matrices=[],road={};
 const owners=curved===null?{}:Object.fromEntries(ROAD_OWNERS.filter(k=>city.layout.inst[k]).map(k=>[k,city.layout.inst[k]]));
 if(curved!==null){
  assert.deepEqual(Object.keys(owners),time==='night'?ROAD_OWNERS:[ROAD_OWNERS[0]]);
  for(const [k,owner] of Object.entries(owners)){assert.equal(k,owner.mesh.name);road[k]=roadRow(owner,curved);}
 }
 city.group.updateMatrixWorld(true);
 city.group.traverse(o=>{
  if(!o.geometry)return;
  const header=o.name+'|'+o.type+'|'+o.matrixWorld.elements.join(',')+'|'+(o.count??0)+'\n';
  const art=createHash('sha256');hash.update(header);art.update(header);
  for(const k of Object.keys(o.geometry.attributes).sort()){
   hash.update(k);art.update(k);
   const a=bytes(o.geometry.attributes[k].array);hash.update(a);art.update(a);
  }
  const index=bytes(o.geometry.index?.array),matrix=bytes(o.instanceMatrix?.array),color=bytes(o.instanceColor?.array);
  // Preserve the historical whole-scene digest, byte-for-byte.
  hash.update(index);hash.update(matrix);hash.update(color);
  // Separately compare every mesh's immutable geometry, matrixWorld, count,
  // instance colors AND all instance matrix data except the two named,
  // identity-checked actual moving road body/light owners.
  art.update(index);art.update(color);
  immutable.push({name:o.name,geometry:art.digest('hex')});
  matrices.push({name:o.name,sha:sha(matrix),road:!!(owners[o.name]?.mesh===o)});
 });
 const places=JSON.stringify(city.places),totals=JSON.stringify(city.stats());
 city.dispose();
 return {original:{geometry:hash.digest('hex'),paint:paint.digest('hex'),places,totals},immutable,matrices,road};
}
function proveScope(released,current,time,quality){
 const label=quality+' '+time;
 const {geometry:legacyDigest,...legacyArt}=released.original,{geometry:newDigest,...newArt}=current.original;
 assert.notEqual(newDigest,legacyDigest,'whole scene digest must detect the real road matrix change: '+label);
 assert.deepEqual(newArt,legacyArt,'paint, places and counts unchanged: '+label);
 assert.deepEqual(current.immutable,released.immutable,'all mesh geometry/indices, world transforms, counts and instance colors unchanged: '+label);
 // Every non-road matrix remains byte-exact; each allowed row is separately
 // validated above against all authored instance poses, not silently ignored.
 assert.equal(current.matrices.length,released.matrices.length);
 const changed=[];
 for(let j=0;j<released.matrices.length;j++){
  const a=released.matrices[j],b=current.matrices[j];
  assert.equal(a.name,b.name);assert.equal(a.road,b.road);
  if(a.sha!==b.sha){assert(a.road,'unexpected changed instance matrix: '+a.name+' '+label);changed.push(a.name);}
 }
 const expected=time==='night'?ROAD_OWNERS:[ROAD_OWNERS[0]];
 assert.deepEqual(changed.slice().sort(),expected.slice().sort(),'actual changed matrix owners: '+label);
 const summary={};
 for(const name of expected){
  const a=released.road[name],b=current.road[name];assert.equal(b.spec,a.spec,'original authored lane routes/instances/speeds must stay byte-identical');
  assert.equal(b.count,a.count);assert.equal(b.slots.length,a.slots.length);
  const slots=b.slots.flatMap((v,i)=>v===a.slots[i]?[]:[i]);assert(slots.length>0);
  summary[name]={count:b.count,changedSlots:slots};
 }
 if(time==='night'){
  assert.deepEqual(current.road['cars moving'].slots,current.road['carlights moving'].slots,'night body and lights share every exact matrix');
  assert.deepEqual(released.road['cars moving'].slots,released.road['carlights moving'].slots);
 }
 console.log('PASS immutable overhead art and narrowly scoped analytic road poses',label,JSON.stringify({meshRows:current.immutable.length,legacyDigest,newDigest,road:summary}));
}
for(const time of ['day','night']){
 const historic=digest(before,time),released=digest(base64,time,'low',false),current=digest(after,time,'low',true);
 // Retain the entire original immutable historical check on the exact
 // last public build, not a changed hash or a narrower historical predicate.
 assert.deepEqual(released.original,historic.original,'public .64 whole original overhead scene geometry, paint, marker list and counts versus historical: '+time);
 console.log('PASS exact historical public 2.17.1 versus public 2.22.64 whole digest',time,released.original.geometry);
 proveScope(released,current,time,'low');
}
// High quality actually animates traffic (low is static). Preserve all other
// high-quality assets and instance transforms against .64 as well.
for(const time of ['day','night'])proveScope(digest(base64,time,'high',false),digest(after,time,'high',true),time,'high');
console.log('PASS historic whole scene invariant plus exact road body/light-only matrix change, all other art and transforms identical (day/night; low/high)');
