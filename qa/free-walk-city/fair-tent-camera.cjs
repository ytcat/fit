'use strict';
// Real Fair map + FreeWalk field and instanced animals; no WebGL contexts.
const assert=require('node:assert/strict');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx})};
global.ArenaSets=require('../../arena-sets.js');
global.FreeWalkCore=require('../../adventure/free-walk/free-walk-core.js');
for(const file of ['gloryland-map.js','story/dog-walker.js','free-walk/venue-attendants.js','free-walk/free-walk-town.js'])require('../../adventure/'+file);
const renderer={domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}},run=time=>FreeWalkTown.build({renderer,time,quality:'low',defer:true});
const groups=scene=>scene.children.filter(o=>/^Fair (attendants|maze daytime attendant)$/.test(o.name));
const fs=require('node:fs'),vm=require('node:vm'),T=THREE;
for(const n of ['boxing-routines.js','boxing-footwear.js','boxing-coach-v2.js']) vm.runInThisContext(fs.readFileSync(n,'utf8'));
const c=new LionCoach(JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')));
const lion=new T.Box3().setFromObject(c.root).getSize(new T.Vector3()).y;
assert.ok(lion>2.15&&lion<2.40);


const src=fs.readFileSync('adventure/free-walk/free-walk.js','utf8');
const start=src.indexOf('  const CAMERA_BODY'),end=src.indexOf('  // Only a real arrival',start);
const config=src.slice(src.indexOf('  const VENUE_VIEW'),src.indexOf('  const lockedView')+0)+src.match(/  const lockedView =[^;]+;/)[0];
const inExhibit=src.slice(src.indexOf('  function inExhibit('),src.indexOf('  let run = null'));
const place=new Function('THREE','obj','let run=obj;const Core=()=>FreeWalkCore,DIST=11.5,PITCH=.6,PITCH_DOWN=1.02,PITCH_ORBIT_MIN=.018;'+src.match(/  const fairStory =[^;]+;/)[0]+inExhibit+config+src.slice(start,end)+';return place;');
for(const hour of ['day','night']){
const town=run(hour);
try{
 const {x,z,frontZ,radius}=town.map.layout.fairTentEntrance, map=town.map.group, over=map.getObjectByName('overhead'), solid=map.getObjectByName('solid'), roof=map.getObjectByName('Crimson Big Top cutaway roof'),S=town.S;
 town.scene.updateMatrixWorld(true);assert.ok(over&&solid&&roof&&roof.visible);
 const s={x:x*S,z:frontZ*S+1.20,walking:false};
 const R={s,town,opts:{},center:new T.Vector3(),groundY:town.grid.height(s.x,s.z),yaw:.06,zoom:.85,zoomTarget:.85,keys:new Set(['KeyQ']),camera:new T.PerspectiveCamera(50,393/852,.1,520)};
 const look=place(T,R);look(true);
 assert.ok(roof.visible&&!R.pavilionView);
 const inspect=()=>{
    R.groundY=town.grid.height(s.x,s.z);look(true);assert.ok(R.pavilionView&&!roof.visible);
    const at=R.camera.position;
    assert.equal(R.camYaw,-Math.PI/2);assert.equal(R.camP,1.12);
    for(const y of [.54,1.43,lion-.17]){
      const target=new T.Vector3(s.x,R.groundY+y,s.z),delta=target.clone().sub(at);
      const ray=new T.Raycaster(at,delta.clone().normalize(),.10,delta.length()-.12);
      const hit=ray.intersectObjects([over,solid],false)[0];
      assert.ok(!hit,JSON.stringify({hour,s,y,at:at.toArray(),hit:hit?.point?.toArray(),mesh:hit?.object?.name}));
    }
 };
 let cases=0;
 const edges=[]; for(const r of [1.3,1.53])for(let k=0;k<12;k++){const a=k*Math.PI/6,dx=r*Math.cos(a),dz=r*Math.sin(a);if(town.grid.allowed((x+dx)*S,(z+dz)*S))edges.push([dx,dz]);}
 const required=[[0,0],[.18,frontZ-z-.14],[-.18,frontZ-z-.14]], open=(dx,dz)=>town.grid.allowed((x+dx)*S,(z+dz)*S);
 assert.ok(required.every(a=>open(...a)),'central aisle and both sides of the entrance remain walkable');
 const aisles=[];
 for(const dx of [-.50,-.25,0,.25,.50])for(const dz of [-1,-.75,-.50,-.25,0,.25,.50,.75,1])aisles.push([dx,dz]);
 const candidates=[[-1.10,0],[1.10,0],[0,1.12],[0,-1.25],...edges,...aisles].filter(a=>open(...a));
 assert.ok(candidates.length>=10,'substantial surrounding exhibit floor remains accessible');
 for(const a of [...required,...candidates]){
   Object.assign(s,{x:(x+a[0])*S,z:(z+a[1])*S});assert.ok(town.grid.allowed(s.x,s.z),JSON.stringify(s));
   inspect();
   for(const D of [6.4,8.8,11.2]){R.pavilionView.target=D;inspect();assert.equal(R.camD,D);cases++;}
 }
 assert.equal(R.keys.has('KeyQ'),false,'outside orbit cannot linger in locked mode');
 assert.equal(R.zoomTarget,.85);
 s.z=frontZ*S+1.20;R.groundY=town.grid.height(s.x,s.z);look(true);
 assert.ok(roof.visible&&!R.pavilionView);assert.equal(R.zoomTarget,.85);assert.equal(R.zoom,.85);
 console.log(hour+': '+cases+' clear cutaway camera positions; original outdoor zoom and full roof return');
}finally{town.destroy();}
}
