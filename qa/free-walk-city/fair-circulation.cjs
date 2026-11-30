'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx})};
global.FreeWalkCore=require('../../adventure/free-walk/free-walk-core.js');
global.ArenaSets=require('../../arena-sets.js');
for(const f of ['story/dog-walker.js','story/street-life.js','free-walk/street-bins.js','free-walk/fair-families.js'])require('../../adventure/'+f);
if(process.env.FAIR_BASELINE){
 const fs=require('node:fs'),vm=require('node:vm'),current=fs.readFileSync(require.resolve('../../adventure/gloryland-map.js'),'utf8'),prior=fs.readFileSync(process.env.FAIR_BASELINE,'utf8');
 const spec=current.slice(current.indexOf('const FAIR_GATEWAYS'),current.indexOf('const FAIR_STONE')),rest=current.slice(current.indexOf('const FAIR_STREET_REST'),current.indexOf('const FAIR_KIOSK_SCALE'));
 vm.runInThisContext(prior.replace('const FAIR_STONE',spec+'const FAIR_STONE').replace('const FAIR_KIOSK_SCALE',rest+'const FAIR_KIOSK_SCALE')
  .replace('  W.fair = {','  if(W.walk)W.fairCirculation={gates:FAIR_GATEWAYS,rest:FAIR_STREET_REST,strands:FAIR_STREET_STRANDS,lanes:FAIR_WALK_LANES};\n  W.fair = {').replace('marketFrame: W.marketFrame, fairMaze:', 'marketFrame: W.marketFrame, fairCirculation: W.fairCirculation, fairMaze:'));
}else require('../../adventure/gloryland-map.js'); require('../../adventure/free-walk/free-walk-town.js');
const inMetres=([x,z])=>[x*3,z*3];
const lerp=(a,b,t)=>a+(b-a)*t;
const lines=(path,check)=>{for(let k=1;k<path.length;k++){const a=inMetres(path[k-1]),b=inMetres(path[k]); const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.3);for(let i=0;i<=n;i++)check(lerp(a[0],b[0],i/n),lerp(a[1],b[1],i/n));}};
for(const time of ['day','night']){
  const town=FreeWalkTown.build({renderer:{domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}},time,quality:'low',defer:true}), {grid, map}=town;
  const cfg=map.layout.fairCirculation;
  if(!process.env.FAIR_BASELINE){
    const families=FreeWalkFairFamilies.plan(map.layout,grid,town.S);
    assert.deepEqual(families.map(f=>f.id),['arrival','midway','lagoon'],'all 3 Fair promenades safely coexist with the integrated gates and verges');
    assert.ok(families.every(f=>f.len>=19),'retain full size strolls; no constrained fallback');
  }
  assert.equal(cfg.gates.length,4);assert.equal(cfg.rest.length,7);
  const bad=[];
  for(const a of [...cfg.gates,...map.layout.fairAttractions]){
    let total=0,blocked=0,first;lines(a.path,(x,z)=>{total++;if(!grid.allowed(x,z)){blocked++;first??=[x/3,z/3];}});
    if(blocked)bad.push({id:a.id,total,blocked,first});
  }
  const fixture=town.scene.getObjectByName('Midnight Fair festoon poles');
  const anchors=new Set(fixture.userData.anchors.map(a=>a.join(',')));
  assert.ok(fixture.userData.fwSolid);
  if(!process.env.FAIR_BASELINE)for(const span of cfg.strands)for(const p of span)assert.ok(anchors.has(p.join(',')));
  if(!process.env.FAIR_BASELINE) {
    assert.ok(!anchors.has('80,-14')&&!anchors.has('96,-6')&&!anchors.has('83,-4'));
    for(const g of cfg.gates){
      const ux=Math.sin(g.yaw),uz=Math.cos(g.yaw);
      // Walk through the centre AND a two-metre-wide band without the gate snapping/blocking actors.
      for(const off of [-1,0,1]){
        const pos={x:g.x*3+uz*off-ux*1.2,z:g.z*3-ux*off-uz*1.2,dist:0,ry:0,walking:false};
        const dst={x:pos.x+ux*2.4,z:pos.z+uz*2.4};
        for(let i=0;i<36;i++)grid.move(pos,ux*2,uz*2,1/30,town.blocked);
        assert.ok(Math.hypot(pos.x-dst.x,pos.z-dst.z)<.13,g.id+' portal movement '+off);
      }
    }
  }
  const kiosks=town.scene.getObjectByName('Fair kiosks collision').userData.rows;
  for(let i=0;i<kiosks.length;i++){
    const [x,z,yaw]=kiosks[i], nx=Math.sin(yaw), nz=Math.cos(yaw);
    let total=0,blocked=0,first;
    lines([[x+.64*nx,z+.64*nz],[x+1.55*nx,z+1.55*nz]],(x,z)=>{total++;if(!grid.allowed(x,z)){blocked++;first??=[x/3,z/3];}});
    if(blocked)bad.push({id:'booth-'+(i+1),total,blocked,first});
  }
  console.log(time,'gates/rest/spans',cfg.gates.length,cfg.rest.length,cfg.strands.length,'blocked routes',JSON.stringify(bad));
  if(!process.env.FAIR_AUDIT_REPORT)assert.deepEqual(bad,[]);
}
