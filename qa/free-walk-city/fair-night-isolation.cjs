'use strict';
// The city uses a seeded draw stream. Changes to the Fair must not reshuffle
// unrelated vegetation, parked traffic, street decoration, or lamp twinkles.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const ROOT=path.resolve(__dirname,'../..');
const THREE=require('../../assets/vendor/three.min.js');
const old=process.env.FAIR_ISOLATION_BASE||'b645e17',mapFile='adventure/gloryland-map.js';
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
function check(code,walk){
  const root={THREE,document:{createElement:()=>({getContext:ctx})}};
  root.window=root;vm.runInNewContext(code,root);
  const scene=new THREE.Scene(),m=root.GlorylandMap.build(scene,{time:'night',quality:'low',walk,scale:walk?3:1});
  const outside=(x,z)=>x<72.50||x>103.50||z< -33.50||z>3.50;
  function hex(payload){return createHash('sha256').update(JSON.stringify(payload)).digest('hex');}
  const keep=Object.fromEntries(Object.entries(m.layout.inst).filter(([,r])=>r.list)
    .map(([k,r])=>[k,r.list.filter(q=>outside(q.x,q.z))]));
  let gl=m.group.getObjectByName('glows'),a=gl.geometry.attributes;
  const P=a.position, ids=[];
  for(let i=0;i<P.count;i++)if(outside(P.getX(i),P.getZ(i)))ids.push(i);
  const points=Object.fromEntries(Object.entries(a).map(([k,{array,itemSize}])=>[k,ids.map(i=>Array.from(array.slice(i*itemSize,(i+1)*itemSize)))]));
  const result={objects:hex(keep),lights:hex(points),lightCount:ids.length,points};
  m.dispose();return result;
}
const baseline=execFileSync('git',['show',old+':'+mapFile],{encoding:'utf8',cwd:ROOT});
const staged=fs.readFileSync(path.join(ROOT,mapFile),'utf8');
for(const walk of [false,true]){
  const left=check(baseline,walk),right=check(staged,walk);
  for(const k of Object.keys(left.points)){
    const bad=left.points[k].flatMap((r,i)=>JSON.stringify(r)===JSON.stringify(right.points[k][i])?[]:[i]);
    if(bad.length)console.log(k,bad.length,bad.slice(0,6).map(i=>[left.points.position[i],left.points[k][i],right.points[k][i]]));
  }
  delete left.points;delete right.points;
  assert.deepEqual(right,left,(walk?'street':'overview')+' placements and light phases outside the Fair must not move');
  console.log((walk?'Street':'Overview')+' matches the selected baseline outside Fair: '+JSON.stringify(right));
}
