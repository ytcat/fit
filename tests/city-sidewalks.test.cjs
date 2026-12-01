'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
global.THREE=require('../assets/vendor/three.min.js');global.window=global;
const ctx2d=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:10}):/^create(Linear|Radial)Gradient$|^createPattern$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx2d})};
require('../adventure/gloryland-map.js');
const {heightRaster}=require('../adventure/free-walk/free-walk-core.js');
const scene=new THREE.Scene(),opts={walk:true,time:'day',scale:3,curb:.05,quality:'low'};
const map=GlorylandMap.build(scene,opts),S=opts.scale;
const layout=map.layout,ramp=map.meshes['Sidewalk crossing ramps'],trim=map.meshes['Sidewalk joints and repair marks'];
assert.ok(ramp?.userData.fwSolid,'physical ramps are part of the collision bake');
assert.equal(trim?.userData.fwSolid,false,'joints and tactile studs do not block walking');
const position=m=>m.geometry.attributes.position.array;
// The global crossing batch also carries three small Fair curb wings (two
// triangles each). Validate those exact authored feet separately, not a loose
// city-wide triangle budget.
const wings=[[85.33,86.67,8.12,8.54],[79.36,80.64,-38.73,-38.33],[66.02,66.41,-28.54,-27.26]];
const bucket=wings.map(()=>0), vertices=position(ramp);
for(let i=0;i<vertices.length;i+=9){
  const j=wings.findIndex(([ax,bx,az,bz])=>[0,3,6].every(k=>{
    const x=vertices[i+k],z=vertices[i+k+2];
    return x>=ax-.002&&x<=bx+.002&&z>=az-.002&&z<=bz+.002;
  }));
  if(j!==-1)bucket[j]++;
}
assert.deepEqual(bucket,[2,2,2],'three authored Fair curb wings have two real ramp triangles each');
assert.equal(vertices.length/9-bucket.reduce((sum,n)=>sum+n,0),layout.sidewalkCrossings.length*16);
assert.ok(position(trim).length/9<20000,'one shared street finishing batch; no individual paver meshes or textures');
assert.equal(layout.blocks.length,56);
const pedestrianSpur=layout.roads.filter(r=>r.pedestrianSpur);
assert.deepEqual(pedestrianSpur,[{pts:[[86,5.5],[86,2]],w:2.6,pedestrianSpur:true}],
  'only the existing Fair entrance spur opts out of asphalt in the walking view');
const stablePlan=createHash('sha256').update(JSON.stringify({
  blocks:layout.blocks.map(({district,x,z,w,d,kind,pts})=>({district,x,z,w,d,kind,pts})),
  streets:layout.streets, roads:layout.roads.map(({pedestrianSpur,...r})=>r), anchors:map.places.map(({id,anchor})=>({id,anchor})),
})).digest('hex');
const terrain=[...position(map.meshes.ground),...position(ramp)];
const at=(p,t,q)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
const tested=new Map();
for(const {center,ends} of layout.sidewalkCrossings){
  assert.equal(ends.length,2);
  assert.ok(GlorylandMap.marketRoadClear(layout.marketFrame,ends[0].toe,ends[1].toe,.37));
  const [u,v]=ends.map(e=>e.walk);
  const xmin=Math.min(u[0],v[0])*S-2,zmin=Math.min(u[1],v[1])*S-2;
  const xmax=Math.max(u[0],v[0])*S+2,zmax=Math.max(u[1],v[1])*S+2;
  // Resolve curbs more finely than the production .5 m grid to check against
  // the actual rendered triangles (including the toe-to-kerb contact).
  const cell=.10,field=heightRaster({x0:xmin,z0:zmin,cell,nx:Math.ceil((xmax-xmin)/cell),nz:Math.ceil((zmax-zmin)/cell)});
  for(let i=0;i<terrain.length;i+=9){
    const a=terrain[i]*S,b=terrain[i+3]*S,c=terrain[i+6]*S,d=terrain[i+2]*S,e=terrain[i+5]*S,f=terrain[i+8]*S;
    if(Math.max(a,b,c)<xmin||Math.min(a,b,c)>xmax||Math.max(d,e,f)<zmin||Math.min(d,e,f)>zmax)continue;
    field.triangle(a,terrain[i+1]*S,d,b,terrain[i+4]*S,e,c,terrain[i+7]*S,f);
  }
  const sample=([X,Z])=>field.heights[Math.floor((Z*S-zmin)/cell)*field.nx+Math.floor((X*S-xmin)/cell)];
  assert.ok(Math.abs(sample(center)-layout.landY*S)<.012,'zebra stays at road height');
  for(const e of ends){
    tested.set(e.district,1+(tested.get(e.district)||0));
    assert.ok(e.halfWidth*S>=1.1,'minimum clear apron width 2.2 m');
    const run=Math.hypot(e.toe[0]-e.edge[0],e.toe[1]-e.edge[1]);
    assert.ok(run>=.20&&run<1.1);
    assert.ok(Math.abs(sample(e.walk)-layout.blockY*S)<.012,'landing meets real sidewalk top');
    const y0=sample(at(e.toe,.16,e.edge)),y1=sample(at(e.toe,.53,e.edge)),y2=sample(at(e.toe,.86,e.edge));
    assert.ok(y0>=layout.landY*S&&y0<y1&&y1<y2&&y2<layout.blockY*S,
      `toe, rising surface, flush heel: ${e.district} ${[y0,y1,y2].join('/')} ${JSON.stringify(e)}`);
  }
}
assert.deepEqual([...tested.keys()].sort(),['downtown','market','neon','oldtown','park','seafront']);
assert.equal(stablePlan,'4a5469330b233bcc5601d5d9a032ff49f8b0ab01c1299228bcb47ae7f1da6d1e','road widths, blocks, story paths and landmarks stay on original plan');
console.log('city sidewalks:',layout.sidewalkCrossings.length,'paired crossings,',Object.fromEntries(tested),'plan',stablePlan);

const overhead=GlorylandMap.build(new THREE.Scene(),{time:'night'});
assert.deepEqual(overhead.layout.sidewalkCrossings,[]);
assert.ok(!overhead.meshes['Sidewalk crossing ramps']&&!overhead.meshes['Sidewalk joints and repair marks'],'no additional overhead detail or collision');
