'use strict';
const assert=require('node:assert/strict');
global.window=global;global.THREE=require('../assets/vendor/three.min.js');
const canvas=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:10}):/^create(Linear|Radial)Gradient$|^createPattern$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:canvas})};
global.FreeWalkCore=require('../adventure/free-walk/free-walk-core.js');
for(const path of ['gloryland-map.js','story/story-sets.js','free-walk/free-walk-look.js','free-walk/free-walk-sets.js','free-walk/free-walk-town.js'])require('../adventure/'+path);
// No renderer frame on Node: preserve the production solid meshes, story
// overlays, discs, cuts, height bake, walk grid, paint filter, and movement.
window.FreeWalkLook.attach=()=>null;
const renderer={capabilities:{getMaxAnisotropy:()=>1,isWebGL2:true}};
const town=FreeWalkTown.build({renderer,quality:'low',time:'morning',lang:'en',defer:true,continuousTraffic:false});
try{
  const {grid,S,targets}=town,layout=town.map.layout,districts=new Set();
  const C=FreeWalkCore, boulevard=layout.roads.find(r=>r.pts[0][0]===26&&r.pts[0][1]===26);
  assert.ok(boulevard?.lanes.length===2,'authored boulevard has two opposing lanes');
  const offset=boulevard.lanes[1]*S, road=town.trafficRoads;
  const coastalEdges=road.edges.filter(e=>Math.abs(e.laneOffset-offset)<1e-6);
  assert.ok(coastalEdges.length>0,'authored lane centers reach the runtime traffic graph');
  assert.ok(road.edges.some(e=>e.laneOffset===undefined&&C.laneOffset(e)===Math.min(e.w/4,2.2)),
    'unmarked streets retain the existing lane positions');
  for(const e of coastalEdges)for(const dir of [-1,1]) {
    const lane=C.lanePose(road,e.id,dir,e.len/2);
    assert.ok(Math.abs(Math.abs(lane.z-26*S)-offset)<1e-6);
    for(const kind of Object.keys(C.FLEET)){
      assert.ok(C.roadFits(e,{kind}),kind+' fits the boulevard');
      for(const p of C.footprint(lane,{kind})){
        const lateral=Math.abs(p.z-26*S);
        assert.ok(lateral>.85*S&&lateral<e.w/2,
          kind+' stays off the planted median and the promenade');
      }
    }
  }
  const crossings=layout.sidewalkCrossings.filter(c=>c.marked);
  assert.ok(crossings.length>=64&&crossings.length<layout.sidewalkCrossings.length,'honor obstructions without losing the network');
  assert.ok(town.scene.getObjectByName('Verified sidewalk crossing paint'));
  for(const {ends} of crossings){
    const [a,b]=ends.map(e=>e.walk.map(k=>k*S));
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(a[0]-b[0],a[1]-b[1]),n=Math.ceil(d*35);
    const [vx,vz]=FreeWalkCore.velocity(0,1,yaw,d*60/n);
    for(const sign of [-1,1]){
      const p=sign>0?a:b,q=sign>0?b:a,state={x:p[0],z:p[1]};
      let max=grid.height(state.x,state.z),min=max;
      for(let j=0;j<n;j++){
        grid.move(state,vx*sign,vz*sign,1/60,()=>false,'straight');
        const h=grid.height(state.x,state.z);min=Math.min(min,h);max=Math.max(max,h);
      }
      assert.ok(Math.hypot(state.x-q[0],state.z-q[1])<.14,'straight-stick transfer reaches the opposite sidewalk');
      assert.ok(min<=layout.landY*S+.023&&max>=layout.blockY*S-.029,'roots descend to street and return to curb elevation');
    }
    for(const e of ends)districts.add(e.district);
  }
  assert.deepEqual([...districts].sort(),['downtown','market','neon','oldtown','park','seafront']);
  assert.ok(Object.values(targets).every(p=>grid.allowed(p.x,p.z)));
  console.log('production walking grid:',crossings.length,'marked crossings,',crossings.length*2,'movement transfers');
}finally{town.destroy();}
