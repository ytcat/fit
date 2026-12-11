'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
global.THREE=require('../assets/vendor/three.min.js');global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const file of ['boxing-routines.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js'])
 vm.runInThisContext(fs.readFileSync(file,'utf8'));
const model=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json'));
const coach=new LionCoach(model),e={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),coach,animTime:0,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};
e.demoModel=coach.root;e.scene.add(coach.root);
const arena=e.arena=new TrainingArena(e,model),name='Boxing ring padded corner fittings';
for(let n=0;n<2;n++){
 e.fightOptions={seed:37+n,preset:'quick'};
 arena.setTarget('fight');
 const ring=arena.fightView.ring,part=ring.children.find(n=>n.name===name);
 assert.ok(part);
 assert.equal(ring.children.filter(n=>n.name===name).length,1);
 assert.equal(ring.children.filter(n=>n.userData.ringPost).length,4);
 const ropes=ring.children.filter(n=>n.geometry?.parameters?.radiusTop===.012);
 const heights=[.36,.65,.94,1.23];
 assert.equal(ropes.length,16);
 for(const y of heights)assert.equal(ropes.filter(n=>Math.abs(n.position.y-y)<1e-6&&Math.abs(n.geometry.parameters.height-3.3)<1e-6).length,4);
 const {geometry:g,material:m}=part,p=g.attributes.position,c=g.attributes.color,N=g.attributes.normal;
 assert.ok(m.vertexColors&&!m.map&&g.groups.length===0);
 assert.equal(g.index.count/3,4736);
 assert.ok([...p.array,...N.array].every(Number.isFinite));
 g.computeBoundingBox();const {min,max}=g.boundingBox;
 assert.ok(min.y>.02&&max.y<1.31&&Math.abs(max.x-1.65)<.1&&Math.abs(min.z+1.65)<.1);
 for(const [x,z] of [[1,-1],[-1,1],[1,1],[-1,-1]]){
  const at=[...Array(p.count).keys()].filter(i=>p.getX(i)*x>1.54&&p.getZ(i)*z>1.54&&Math.abs(p.getY(i)-.391)<.00001);
  assert.equal(at.length,8);
  const a=at[0],r=c.getX(a),b=c.getZ(a);
  assert.ok(x>0&&z<0?r>b*2:x<0&&z>0?b>r*2:Math.abs(r-b)<.12);
  for(const y of heights)assert.ok([...Array(p.count).keys()].some(i=>Math.abs(p.getX(i)-x*(1.65-.174))<.00001&&Math.abs(p.getZ(i)-z*1.65)<.00001&&Math.abs(p.getY(i)-y-.025)<.00001));
 }
 // Winding, degenerate-free profiles and lifecycle.
 const ta=new THREE.Vector3(),tb=new THREE.Vector3(),tc=new THREE.Vector3();
 for(let i=0;i<g.index.count;i+=3){
  ta.fromBufferAttribute(p,g.index.getX(i));tb.fromBufferAttribute(p,g.index.getX(i+1));tc.fromBufferAttribute(p,g.index.getX(i+2));
  assert.ok(tb.sub(ta).cross(tc.sub(ta)).lengthSq()>1e-15);
 }
 let geo=0,mat=0;g.addEventListener('dispose',()=>geo++);m.addEventListener('dispose',()=>mat++);
 arena.setTarget('none');
 assert.equal(geo,1);assert.equal(mat,1);assert.equal(e.scene.getObjectByName(name),undefined);
}
console.log('PASS ring junction palette, scoped contours, 16 unchanged ropes and resource disposal');
