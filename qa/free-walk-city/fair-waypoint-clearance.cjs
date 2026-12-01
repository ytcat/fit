'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const context=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:context})};
global.FreeWalkCore=require('../../adventure/free-walk/free-walk-core.js');
global.ArenaSets=require('../../arena-sets.js');
require('../../adventure/gloryland-map.js');require('../../adventure/free-walk/free-walk-town.js');
const Nav=require('../../adventure/free-walk/free-walk-nav.js');
for(const time of ['morning','night']){
  const town=FreeWalkTown.build({renderer:{domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}},time,quality:'low',defer:true,continuousTraffic:false});
  try {
    const {grid:g,map,S,targets,roads}=town,entry=map.layout.fairCirculation.gates.find(x=>x.id==='main');
    const {x,z}=targets.fair;
    assert.deepEqual([x,z],entry.path[1].map(n=>n*S));
    assert.ok(Math.hypot(x-map.places.find(p=>p.id==='fair').anchor.x*S,z-map.places.find(p=>p.id==='fair').anchor.z*S)>20,'overview pin is still the landmark; only the walking endpoint moved');
    const h=g.height(x,z);
    for(const r of [0,1.3,1.85,2.05])for(let i=0;i<48;i++){
      const a=i*Math.PI/24,X=x+r*Math.cos(a),Z=z+r*Math.sin(a);
      assert.ok(g.allowed(X,Z)&&!town.blocked(X,Z),'the entire ring and its edge fit on reachable pavement');
      assert.ok(Math.abs(g.height(X,Z)-h)<.015,'the ring never climbs a platform or curb');
    }
    const outside=entry.path.at(-1),start={x:outside[0]*S,z:outside[1]*S};
    const route=Nav.planner(g,roads).find(start,targets.fair,{snap:0});
    assert.deepEqual(route?.target,targets.fair,'map Go reaches this exact gate landing');
    console.log(time+': Fair destination gate, complete level ring, exact route arrival');
  } finally {town.destroy();}
}
