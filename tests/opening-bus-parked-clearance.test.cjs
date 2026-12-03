'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
process.chdir(path.join(__dirname,'..'));
global.THREE=require('../assets/vendor/three.min.js');global.window=global.self=global;
global.ArenaSets=require('../arena-sets.js');
const noop=()=>{},canvas=()=>new Proxy({},{get:(_,k)=>(k==='createImageData'||k==='getImageData')?((...a)=>({data:new Uint8ClampedArray(a.at(-2)*a.at(-1)*4)})):/^create(Linear|Radial)Gradient$/.test(k)?(()=>({addColorStop:noop})):noop});
global.document={createElement:()=>({getContext:canvas}),createElementNS:()=>{const l={};return {addEventListener:(n,f)=>l[n]=f,removeEventListener:noop,set src(_){setTimeout(()=>l.load?.(),0);}};}};
const src=f=>fs.readFileSync(f,'utf8'),run=(f,s=src(f))=>vm.runInThisContext(s,{filename:f});
for(const f of ['assets/vendor/GLTFLoader.js','adventure/gloryland-map.js','adventure/story/story-sets.js','adventure/story/opening-bus.js','adventure/story/city-assets.js'])run(f);
let cars=[];
const orig=StorySets.register;
StorySets.register=(id,builder)=>orig(id,id!=='dream_street'?builder:c=>builder({...c,car:(...p)=>{cars.push(p);return c.car(...p);}}));
const core=require('../adventure/story/dream-core.js'),base=core.scenes.dream_opening;
const old=src('adventure/story/dream-sets.js').replace('const arrivalParkZ = c.opts.openingBus ? -2.45 : 2.45;','const arrivalParkZ = 2.45;');
function bind(s){StorySets.ids=()=>[];run('adventure/story/dream-sets.js',s);}
const parse=async f=>{const b=fs.readFileSync(f);return await new Promise((ok,no)=>new THREE.GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'./',ok,no));};
const vehicleHalf={x:2.13,z:1.02};
function capture(city,source,openingBus=true){
 bind(source);cars=[];
 const scene=new THREE.Scene(),set=StorySets.build('dream_street',scene,{openingBus,lang:'he',city});
 const bus=set.objects.bus;
 scene.updateMatrixWorld(true);
 const hull=new THREE.Box3().setFromObject(bus);
 assert.ok(hull.max.z-hull.min.z<4);
 const b={x0:hull.min.x-bus.position.x,x1:hull.max.x-bus.position.x,z0:hull.min.z,z1:hull.max.z};
 set.dispose();return {cars:cars.slice(),b};
}
(async()=>{
 const authored=await parse('assets/street/ch01-bus/gloryland-bus.glb');
 for(const city of [null,{bus:authored}]){
  const name=city?'authored':'fallback',before=capture(city,old),after=capture(city,src('adventure/story/dream-sets.js')),sc=city?core.withCity(base):base;
  let overlap=0,minClear=Infinity;
  for(let k=0;k<=Math.round(base.duration*120);k++){
   const x=core.sample(sc,k/120).props.bus[0];
   for(const [cx,cz] of before.cars){
    if(x+before.b.x1>cx-vehicleHalf.x&&x+before.b.x0<cx+vehicleHalf.x&&before.b.z1>cz-vehicleHalf.z&&before.b.z0<cz+vehicleHalf.z)overlap++;
   }
   for(const [cx,cz] of after.cars){
    const lateral=Math.max(after.b.z0-(cz+vehicleHalf.z),(cz-vehicleHalf.z)-after.b.z1);
    if(x+after.b.x1>cx-vehicleHalf.x&&x+after.b.x0<cx+vehicleHalf.x)minClear=Math.min(minClear,lateral);
   }
  }
  assert.ok(overlap>80,name+' reproduces stock overlap');
  assert.ok(minClear>1.3,name+' exact coach bounds clear every created car');
  const colors=after.cars.filter(c=>['#d9473b','#f2b632'].includes(c[2]));
  assert.equal(colors.length,2);assert.ok(colors.every(c=>c[1]===-2.45));
  const normal=capture(city,src('adventure/story/dream-sets.js'),false);
  assert.ok(normal.cars.filter(c=>['#d9473b','#f2b632'].includes(c[2])).every(c=>c[1]===2.45),'non-opening scenery untouched');
  console.log(name,JSON.stringify({beforeOverlapSamples:overlap,minClearMetres:+minClear.toFixed(3),samples:Math.round(base.duration*120)+1}));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
