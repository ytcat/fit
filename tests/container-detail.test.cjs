const assert = require('node:assert/strict');
global.window = global;
global.THREE = require('../assets/vendor/three.min.js');
require('../adventure/free-walk/container-detail.js');
const list = [-3,-2,-1,0,1].map(x=>({x,y:.4,z:41,ry:Math.PI/2,quayLivery:x!==-2,sx:6.058/4.5,sy:2.591/1.92,sz:2.438/1.86}));
list.push({x:-2,y:1.264,z:41,ry:Math.PI/2});
const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1.5,.64,.62).translate(0,.32,0),new THREE.MeshBasicMaterial(),list.length);
const stock=o=>new THREE.Matrix4().compose(new THREE.Vector3(o.x,o.y,o.z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),o.ry),new THREE.Vector3(o.sx||1,o.sy||1,o.sz||1));
list.forEach((o,i)=>mesh.setMatrixAt(i,stock(o)));
const group=new THREE.Group(), b=new THREE.Box3(), vec=()=>new THREE.Vector3();
group.add(mesh);group.scale.setScalar(3);
const liveries=['h','t','n','s'].map(slug=>({slug,id:slug+'01',paint:'#224466'}));
const map={group,layout:{landY:.4,inst:{containers:{list,mesh}}}};
const fake=slug=>{const root=new THREE.Group();root.name=slug;
 root.add(new THREE.Mesh(new THREE.BoxGeometry(6.22,2.63,2.56).translate(.066,1.34,0),new THREE.MeshBasicMaterial()));
 return root;
};
assert.equal(FreeWalkContainerDetail.mount(map,3,null),null);
const rig=FreeWalkContainerDetail.mount(map,3,{liveries,create:fake});
const near=()=>rig.snapshot().filter(e=>e.near);
group.updateMatrixWorld(true);
assert.equal(group.children.length,5);
assert.equal(new Set(rig.snapshot().map(e=>e.id)).size,4);
assert(!rig.snapshot().some(e=>e.index===1),'the layout only tags freestanding boxes');
for(const e of rig.snapshot()){
 const ob=group.getObjectByName(e.slug);const model=b.setFromObject(ob), size=model.getSize(vec());
 assert.ok(size.distanceTo(new THREE.Vector3(2.438,2.591,6.058))<.0001,'the real livery is fitted to the collision stock length, width and height');
 assert.ok(Math.abs(model.min.y-list[e.index].y*3)<.0001,'the feet of each shell sit on the quay');
 assert.ok(Math.abs(model.getCenter(vec()).x-e.x)<.0001&&Math.abs(model.getCenter(vec()).z-e.z)<.0001,'same center as collision');
}
function move(x,z,n){
 rig.update({x,z});assert.equal(near().length,n);
 for(const e of rig.snapshot()){
  const m=new THREE.Matrix4();mesh.getMatrixAt(e.index,m);
  if(e.near) assert.equal(m.determinant(),0);
  else assert.ok(Math.abs(m.determinant()-stock(list[e.index]).determinant())<1e-5);
  assert.equal(group.getObjectByName(e.slug).visible,e.near);
 }
}
move(0,123,2);move(0,140,2);move(0,160,0);move(0,140,0);move(0,123,2);
rig.dispose();assert.equal(group.children.length,1);
for(const e of rig.snapshot()){
 const m=new THREE.Matrix4();mesh.getMatrixAt(e.index,m);
 assert.ok(m.elements.every((x,j)=>Math.abs(x-stock(list[e.index]).elements[j])<1e-5));
}
const bad=FreeWalkContainerDetail.mount(map,3,{liveries,create:()=>new THREE.Group()});
assert.equal(bad.snapshot().length,0,'failed livery keeps the stock mesh available');
console.log('PASS correct detail-LOD fit to bigger stock, unique IDs, cap, hysteresis, no overlap, stock restoration');
