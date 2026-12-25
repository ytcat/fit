'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const T=require('../assets/vendor/three.min.js'),C=require('../adventure/free-walk/free-walk-core.js');
const path='adventure/gloryland-map.js';
function open(src){
 const made=[],box={THREE:T};box.window=box;
 box.document={createElement:()=>{const draws=[],strokes=[],filledPaths=[],ctx=new Proxy({fillRect(){draws.push(this.fillStyle);},fill(){filledPaths.push(this.fillStyle);},stroke(){strokes.push(this.strokeStyle);},createPattern(img){return img;},getImageData:(a,b,w,h)=>({data:new Uint8Array(w*h*4).fill(255)})},{get:(obj,k)=>obj[k]||(()=>{})});const cv={draws,strokes,filledPaths,getContext:()=>ctx};made.push(cv);return cv;}};
 const p=src.lastIndexOf('root.GlorylandMap =');
 vm.runInNewContext(src.slice(0,p)+'root.qa={squareLimestone,frame,roundRect,buildVegetation,buildInstances,initProtos,Batch,seed:v=>{R=mulberry(v)},blockY:BLOCK_Y,get next(){return R();},patterns:typeof cityGroundPatterns===\'function\'?cityGroundPatterns:null};\n'+src.slice(p),box);
 return box.qa;
}
// Fixture fingerprint captured from pre-landscaping map blob
// 7939e1a5b45462754191a126623343305d0342de (original development commit 3213c61).
const baseline={random:0.41241261176764965,triangles:264,farSha:'676ea06e02aa4dffea75e43dbfee67e1ef8ba57f88b72fb450c033735bd85960'};
const cur=open(fs.readFileSync(path,'utf8'));
const pavement=cur.patterns({createPattern:canvas=>canvas});
assert.equal(pavement.asphalt.draws[0],'#4d5661');
assert.equal(pavement.sidewalk.draws[0],'#aba79d','new route uses the intended concrete-flag mortar');
assert.equal(new Set(['sidewalk','coastwalk','neonwalk','marketwalk'].map(k=>pavement[k].draws[0])).size,4,'district paving still has distinct materials');
assert.ok(new Set(pavement.asphalt.draws).size>=6&&new Set(pavement.sidewalk.draws).size>=7);
assert.equal(pavement.oldtown.draws[0],'#a59a8a');
assert.equal(pavement.oldtown.filledPaths.length,27,'24 irregular beveled stones plus 3 exact side wraps');
assert.ok(new Set(pavement.oldtown.filledPaths).size>=4,'the limestone faces have warm/cool variation');
assert.ok(new Set(pavement.oldtown.draws).size>=6,'edge shade, mortar and aggregate remain distinct');
const grassKinds=[pavement.grass,pavement.park,pavement.lawn];
assert.equal(new Set(grassKinds.map(x=>x.draws[0])).size,3,'park, verge and lawn have distinct green palettes');
for(const turf of grassKinds)assert.ok(turf.strokes.length>=760&&new Set(turf.strokes).size===3,'turf reads as three shades of directional blades');
assert.equal(pavement.asphalt.strokes.length,0,'road aggregate does not reuse turf blades');

const sq={w:8.5,d:8.5,x:62,z:-54,ang:.021};
sq.pts=cur.roundRect(sq.x,sq.z,sq.w,sq.d,sq.ang,1.6);
const f=cur.frame(sq.x,sq.z,sq.ang),slabs={walk:true,parkTrim:new cur.Batch()},oldMap={walk:false,parkTrim:new cur.Batch()};
assert.equal(cur.squareLimestone(oldMap,sq,f),0,'overhead view never receives the square slabs');
const count=cur.squareLimestone(slabs,sq,f),geo=slabs.parkTrim.geometry(),normals=geo.attributes.normal.array;
assert.ok(count>=170&&count*8<=4200,'covered square, geometry budget bounded, count='+count);
assert.equal(geo.attributes.position.count,count*24);
for(let i=1;i<normals.length;i+=3)assert.ok(normals[i]>.98,'all bevel normals point upwards');

function fixture(api){
 api.initProtos();api.seed(20261111);
 const group=new T.Group(), W={group,solid:new api.Batch(),disposables:[],inst:{},occ:[],animated:[],movers:[],NIGHT:false,walk:true,low:true,
   blocks:[27,44,61].map((x,i)=>({district:'park',kind:'park',x,z:-1,w:14,d:10,ang:0,street:3,i,j:0})),
   marketFrame:{o:[17,-24],U:[Math.cos(.06),Math.sin(.06)],Wv:[-Math.sin(.06),Math.cos(.06)]}};
 api.buildVegetation(W);api.buildInstances(W,o=>group.add(o));
 return W;
}
const b=fixture(cur);
assert.equal(cur.next,baseline.random,'same shared RNG state after all geometry, new pines, retirement, and colors');
const outside=o=>o.x<20||o.x>68||o.z< -6||o.z>4;
function far(W){
 return Object.entries(W.instMeshes).map(([name,m])=>[name,m.list.flatMap((o,i)=>outside(o)?[
  [m.mesh.instanceMatrix.array.slice(i*16,i*16+16).join(),m.mesh.instanceColor?.array.slice(i*3,i*3+3).join()]
 ]:[]) ]).filter(([,list])=>list.length);
}
assert.equal(crypto.createHash('sha256').update(JSON.stringify(far(b))).digest('hex'),baseline.farSha,'unrelated installed transforms and colors remain byte stable');
const trees=b.instMeshes.trees.list.filter(o=>!outside(o)), pines=b.instMeshes.pines.list.filter(o=>!outside(o));
assert.ok(trees.length>10&&pines.length>=2);
assert.ok(new Set(trees.map(o=>o.parkTone)).size>=4);
assert.ok(new Set(trees.map(o=>o.sy)).size>=3);
assert.equal(b.solid.tris-baseline.triangles,1360,'four wood benches and four slatted bins, in one pre-existing draw call');
const seatGeo=b.solid.geometry().attributes.position.array; // once: the batch gives its number lists up with the mesh
for(const P of [27,61]){
 const x0=(P-6.6)*3,z0=-17,cell=.33,nx=120,nz=92, Y=cur.blockY*3;
 const H=C.heightRaster({x0,z0,cell,nx,nz}), x1=x0+nx*cell+1,z1=z0+nz*cell+1;
 H.triangle(x0-1,Y,z0-1,x1,Y,z0-1,x1,Y,z1);H.triangle(x0-1,Y,z0-1,x1,Y,z1,x0-1,Y,z1);
 for(let i=0;i<seatGeo.length;i+=9)H.triangle(...seatGeo.slice(i,i+9).map(v=>v*3));
 const g=C.grid({x0,z0,cell,nx,nz,heights:H.heights,walk:C.walkGrid(H.heights,nx,nz,{step:.32,sea:.15,seeds:[0],erode:1})});
 for(const side of [-1,1])assert.equal(g.allowed(P*3,(-1+2.7*side)*3),false,'seat stands on solid ground, not inside paths');
 for(const side of [-1,1]){
  const s={x:(P-6.15)*3,z:(-1-side*4.39)*3,dist:0,ry:0};
  for(let j=0;j<180;j++)g.move(s,2.46,side*1.756,1/12);
  assert.ok(Math.abs(s.x-(P+6.15)*3)<.1&&Math.abs(s.z-(-1+side*4.39)*3)<.1,'clear diagonal traversal');
 }
}
console.log('PASS local park bays, outside RNG/instances unchanged, material pattern separation and both parks diagonals walkable');
