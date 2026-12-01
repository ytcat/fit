'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {runInNewContext} = require('node:vm');
const root = path.resolve(__dirname, '..'), Three = require(process.env.THREE_PATH || path.join(root, 'assets/vendor/three.min.js'));
const file = readFileSync(path.join(root,'adventure/free-walk/free-walk.js'),'utf8');
const tail = file.lastIndexOf('})();');
assert.ok(tail > 0);
const win = {};
runInNewContext(file.slice(0,tail) + 'window.cameraTest = { cameraView, cameraRay, place, openYaw, setRun(v) { run = v; } };' + file.slice(tail), {
  window: win, THREE: Three, document: { readyState: 'loading', addEventListener() {} }
});
const {cameraView, cameraRay, place, openYaw, setRun} = win.cameraTest;
const d = 11.5, P = .6, xEye = 0, zEye = Math.cos(P) * d, yEye = 1.25 + Math.sin(P)*d;
const abs = Math.abs;
const scene = (wall = () => false, cover = () => false, land = () => 0) => ({
  grid: { top: (x,z) => wall(x,z) ? 22 : land(x,z), allowed: (x,z) => !wall(x,z), height: () => 0 },
  cameraCover: cover
});
const query = (town,yaw=0,distance=d) => cameraView(town,0,1.25,0,yaw,distance);
const desired = query(scene());
assert.equal(desired.yaw,0); assert.equal(desired.pitch,P); assert.equal(desired.free,d);

// Procedural gym façades have a sight-only bake; every point below is
// pedestrian-allowed. The brick must still behave like a wall, not a hill.
const structureOnly=scene();
let shellRays=0;
structureOnly.gymCameraShell = {
  near:(x,z,d)=>Math.abs(x)<20+d && Math.abs(z)<20+d,
  top:(x,z)=>{shellRays++;return Math.abs(x)<1.2&&z>=3&&z<=5?15:-Infinity;}
};
const gymHit=cameraRay(structureOnly,0,1.25,0,0,P,d,false);
assert.equal(gymHit.kind,1);
assert.ok(gymHit.free<3.7 && gymHit.free>2);
assert.ok(shellRays>0);
shellRays=0;
assert.equal(cameraRay(structureOnly,100,1.25,0,0,P,d,false).free,d);
assert.equal(shellRays,0,'other districts do not sample the local façade grid');
assert.equal(structureOnly.grid.allowed(0,4),true,'camera uses a separate grid');

const tree = (x,y,z) => abs(x-xEye)<2.1 && abs(z-zEye)<2.1 && y>yEye-2 && y<yEye+3;
const branch = query(scene(undefined,tree));
assert.ok(abs(branch.yaw) >= .32, JSON.stringify(branch)); assert.equal(branch.pitch,P); assert.equal(branch.free,d);
assert.equal(openYaw(scene(undefined,tree),{x:0,z:0},0),branch.yaw);
const solidLeaves = query(scene(undefined,() => true));
assert.equal(solidLeaves.pitch,P); assert.equal(solidLeaves.free,d);

let active = scene();
const rig = {town:active, s:{x:0,z:0}, groundY:0, yaw:0, zoom:1, center:new Three.Vector3(),camera:new Three.PerspectiveCamera()};
setRun(rig);
place(true);
active = rig.town = scene(undefined,tree);
for (let j=0;j<40;j++) { place(false,1/60); assert.equal(rig.camD,d); assert.equal(rig.camP,P); }
assert.ok(abs(rig.camYaw) >= .30);
const eased=rig.camYaw;
rig.town=scene();
place(false,1/60);
assert.ok(abs(rig.camYaw) <= abs(eased) + .003 && abs(rig.camYaw) > .1, 'camera should hold briefly, then ease back');
for (let j=0;j<95;j++) place(false,1/60);
assert.ok(abs(rig.camYaw)<.001);
assert.ok(rig.camera.position.distanceTo(new Three.Vector3(0,yEye,zEye))<.025);
for (const m of [.55,1.45]) {
 rig.zoom=m;
 place(true);
 assert.ok(abs(rig.camD - d*m)<1e-8);
 assert.equal(rig.camP,P);
}

// If old eased yaw crosses a wooden wall, never render through it. A normal-height side is available.
rig.zoom=1; place(true);
const wall=(x,z)=>abs(x)<1.8&&z>=.75&&z<=6;
rig.town=scene(wall);
for (let j=0;j<70;j++) {
 const previous = rig.camYaw;
 place(false,1/60);
 const delta = Math.atan2(Math.sin(rig.camYaw-previous), Math.cos(rig.camYaw-previous));
 assert.ok(Math.abs(delta)<.45, 'never snap to a distant avoidance heading');
 const hit = cameraRay(rig.town,0,1.25,0,rig.camYaw,rig.camP,d,false);
 assert.ok(rig.camD<=hit.free+1e-6,'actual interpolated ray stayed before wall');
 assert.equal(rig.camP,P);
}
assert.ok(rig.camD>10.8,'side escape restores distance without player movement');
assert.ok(!wall(rig.camera.position.x,rig.camera.position.z));
const incline = query(scene(undefined,undefined,(x,z) => Math.hypot(x,z)*1.05));
assert.ok(incline.pitch>P && incline.pitch<=.96,'can raise horizon for real steep walkable grade, within bound');
const boxed = query(scene((x,z)=>z>=.70 || abs(x)>=.6),0);
assert.ok(boxed.free>=d*.9 && abs(boxed.yaw)>1.6,'solid corridor can choose a front-facing safe shot');
console.log('PASS Free Walk camera: tree side escape without zoom or pitch, standing recovery, manual endpoints, protective eased wall ray, walkable incline and narrow corner.');

// A manually selected low view must still avoid solids and recover the same view on clearance.
rig.zoom=1; rig.pitchTarget=-.22; rig.town=scene(); rig.yaw=0;
place(true);
assert.ok(rig.camera.position.y>1.25&&rig.skyTilt>.22);
const retired=rig.camera.position.clone();
rig.town=scene((x,z)=>Math.abs(x)<.9&&z>2.1&&z<5);
for(let i=0;i<90;i++) {
  place(false,1/60);
  const safe=cameraRay(rig.town,0,1.25,0,rig.camYaw,rig.camP,rig.camD,false);
  assert.equal(safe.free,rig.camD);
}
assert.ok(rig.camera.position.distanceTo(retired)>1&&rig.pitchTarget===-.22);
rig.town=scene(); place(false,1/60);
assert.ok(rig.camera.position.distanceTo(retired)>.2,'underlying target should ease back after occluder');
for(let i=0;i<135;i++)place(false,1/60);
assert.ok(rig.camera.position.distanceTo(retired)<.01&&rig.pitchTarget===-.22);
console.log('PASS manual pitch is preserved through hard wall avoidance and easing.');

// A local boarding-platform clearance changes only the elevation target.
// Enter smoothly, keep the manual camera bearing, and retain the hard solid test.
rig.zoom=1;rig.yaw=.42;rig.pitchTarget=.6;rig.town=scene();rig.s={x:0,z:0};place(true);
const previousY=rig.camera.position.y;
rig.town.wheelDolly=()=>.66;
place(false,1/60);
assert.ok(rig.camera.position.y-previousY<.15);
assert.ok(rig.camera.position.y>previousY);
for(let i=0;i<90;i++)place(false,1/60);
assert.ok(Math.abs(rig.camera.position.y-previousY-.66)<.001);
assert.ok(Math.abs(rig.camYaw-.42)<.0001 && rig.camP===.6 && rig.camD===d);
const platform={x:0,z:0};
rig.town=scene((x,z)=>Math.abs(x-platform.x)<.9&&z>2.1&&z<5);
rig.town.wheelDolly=()=>.66;
for(let i=0;i<90;i++){
 place(false,1/60);
 assert.ok(rig.camD<=cameraRay(rig.town,rig.center.x,rig.center.y,rig.center.z,rig.camYaw,rig.camP,d,false).free+1e-6);
}
console.log('PASS boarding platform camera-only elevation eases without changing manual bearing or disabling the hard safe ray.');

// Near-vertical escape uses a smaller physical eye footprint, not an exemption
// from the hard centre line. A roof beside the eye is not a roof over it.
const narrowLane=scene((x,z)=>x<-.38);
const over=1.565;
assert.ok(cameraRay(narrowLane,0,1.25,0,0,over,d,false).free<1);
assert.equal(cameraRay(narrowLane,0,1.25,0,0,over,d,false,true).free,d);
const underRoof=scene((x,z)=>Math.abs(x)<.1);
assert.ok(cameraRay(underRoof,0,1.25,0,0,over,d,false,true).free<1);
console.log('PASS steep eye envelope excludes adjacent cell without allowing a solid centre ray.');

// Maze lens stays on its own local camera even in a town whose camera
// collision raster would completely occlude the standard street shot.
const mazeRig={
  town:{wheelDolly(){assert.fail('street platform camera must not run in the maze');},grid:{top(){assert.fail('maze camera must not probe street collision');}}},
  maze:{active:true},mazeView:{target:9.7,distance:9.7},s:{x:268,z:-9},groundY:0,yaw:2.5,zoom:.55,
  center:new Three.Vector3(),camera:new Three.PerspectiveCamera(50,393/852,.1,520)
};
setRun(mazeRig);place(true);
for(const target of [9.7,7.4,11.5]){
  mazeRig.mazeView.target=target;
  for(let n=0;n<85;n++){
    mazeRig.yaw=2;mazeRig.s.x+=.025;mazeRig.s.z-=.01;place(false);
    assert.equal(mazeRig.camYaw,-Math.PI/2);
    assert.equal(mazeRig.camP,1.12);
    assert.ok(Math.abs(mazeRig.camera.position.distanceTo(mazeRig.center)-mazeRig.camD)<1e-9);
  }
  assert.ok(Math.abs(mazeRig.camD-target)<1e-4);
}
// At maximum zoom out a portrait view is still local rather than a whole map.
const halfWidth=11.5*Math.tan(25*Math.PI/180)*393/852;
assert.ok(2*halfWidth<6);
console.log('PASS maze view bypasses street occlusion, remains fixed while translating, eases only explicit distance, and has a local portrait field of view.');
