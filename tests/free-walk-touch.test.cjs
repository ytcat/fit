'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), base = process.env.GOTR_TEST_BASE || root;
const Three = require(path.join(base, 'assets/vendor/three.min.js'));
const Core = require(path.join(root, 'adventure/free-walk/free-walk-core.js'));
const win = { FreeWalkCore: Core };
const context = { window: win, THREE: Three, performance, document: { readyState:'loading', addEventListener() {} } };
vm.runInNewContext(fs.readFileSync(path.join(base,'adventure/story/dream-pose.js'), 'utf8'), context);
const f = fs.readFileSync(path.join(root,'adventure/free-walk/free-walk.js'), 'utf8'), tail = f.lastIndexOf('})();');
vm.runInNewContext(f.slice(0, tail) + 'window.touchTest={touchInput,cameraStick,bindMovement,movementIntent,stepTouchSprint,stepLookStick,step,setRun(r){run=r}};' + f.slice(tail), context);
const {touchInput, cameraStick, bindMovement, movementIntent, stepTouchSprint, stepLookStick, step, setRun} = win.touchTest;
const near = (a, b, eps = .00001) => assert.ok(Math.abs(a-b) < eps, `${a} ~= ${b}`);
const vec = (a, x, y) => { near(a[0],x); near(a[1],y); };
vec(touchInput(2, -3, 40), 0, 0);
vec(touchInput(4, -50, 40), 0, 1);
vec(touchInput(-4, -50, 40), 0, 1);
vec(touchInput(45, -45, 40), Math.SQRT1_2, Math.SQRT1_2);
vec(touchInput(-45, -45, 40), -Math.SQRT1_2, Math.SQRT1_2);
assert.ok(touchInput(13, -44, 40)[0] > 0 && touchInput(13, -44, 40)[0] < 13 / 44);
function surface(rect = {left:0,top:0,width:500,right:500,bottom:600}) {
  const listeners = {}, held = new Set();
  return {
    style:{}, classList:new Set(), getBoundingClientRect:()=>rect,
    addEventListener(type,fn) { listeners[type] = fn; },
    setPointerCapture:id=>held.add(id), hasPointerCapture:id=>held.has(id), releasePointerCapture:id=>held.delete(id),
    event(type, x, y, id = 1, pointerType = 'touch', hud = false) {
      let prevent = false;
      listeners[type]?.({pointerId:id,clientX:x,clientY:y,button:0,pointerType,target:{closest:() => hud}, preventDefault(){prevent=true;}});
      return prevent;
    }
  };
}
function harness(wall = false) {
  const host = surface(), pad = surface(), stick = surface({left:16,top:480,width:125}), thumb = surface(), glow = surface();
  pad.classList.remove = v => pad.classList.delete(v);
  const cell = .25, n = 80, walk = new Uint8Array(n*n).fill(1), heights = new Float32Array(n*n);
  if (wall) for (let i=0;i<n;i++) { walk[32*n+i]=0; heights[32*n+i]=6; } // z in [-2,-1.75)
  const grid = Core.grid({x0:-10,z0:-10,cell,nx:n,nz:n,heights,walk});
  const actor = {x:0,z:0,ry:Math.PI,walking:false};
  const r = { yaw:0, camYaw:0, keys:new Set(), analog:[0,0], full:0, poseT:0, zoom:1,zoomTarget:1,groundY:0,turn:Math.PI,
    rig:{root:new Three.Group()},blob:{position:new Three.Vector3()},s:actor,last:{hud:1e9,guide:1e9,save:1e9},
    town:{grid,update(){}},center:new Three.Vector3(),camera:new Three.PerspectiveCamera() };
  setRun(r);
  return {r,host,pad,release:bindMovement(r,host,pad,stick,thumb,glow)};
}
{
  const {r,host,pad,release}=harness();
  assert.equal(host.event('pointerdown',280,300,1,'touch',true),false,'HUD actions bypass drag');
  assert.equal(host.hasPointerCapture(1),false);
  assert.equal(host.event('pointerdown',280,300),true,'center begins relative movement');
  assert.equal(host.hasPointerCapture(1),true);
  vec(r.analog,0,0);
  host.event('pointermove',283,246);
  let ms=2000;
  for(let i=0;i<45;i++)step(1/60,ms+=17,false);
  near(r.s.x,0);
  assert.ok(r.s.z < -1.1);
  near(r.yaw,0); // already faced in the direction of this straight walk
  host.event('pointermove',281,248,2);
  const aim=r.touchAim;
  assert.equal(aim.offset,0);
  host.event('pointermove',286,245);
  assert.equal(r.touchAim,aim);
  r.camYaw=.7;
  host.event('pointermove',325,255);
  near(r.touchAim.offset,0); // no automatic offset changes throughout one held gesture
  host.event('pointermove',280,300);
  assert.equal(r.touchAim,null,'neutral re-arms');
  r.camYaw=.7; host.event('pointermove',280,242); near(r.touchAim.offset,.7);
  host.event('pointercancel',280,300);
  assert.equal(r.touchPace,null);
  assert.equal(host.hasPointerCapture(1),false);
  pad.event('pointerdown',68,540);
  pad.event('pointermove',68,495);
  vec(r.analog,0,1);
  pad.event('pointerup',68,495);
  assert.equal(pad.hasPointerCapture(1),false);
  vec(r.analog,0,0);
  pad.event('pointerdown',25,600);
  vec(r.analog,0,0);
  pad.event('pointermove',25,557);
  vec(r.analog,0,1);
  pad.event('lostpointercapture',25,557);
  vec(r.analog,0,0);
  host.event('pointerdown',200,200); host.event('pointermove',200,148);
  release(null,true);
  assert.equal(host.hasPointerCapture(1),false); vec(r.analog,0,0); assert.equal(r.touchPace,null);
  host.event('pointerdown',200,200,1,'mouse');
  host.event('pointermove',250,200,1,'mouse');
  near(r.yaw,-.4); assert.equal(r.touchAim,null);
  host.event('pointerup',250,200,1,'mouse');
  assert.equal(host.hasPointerCapture(1),false);
}
{
  const {r,pad,host}=harness(), drag=(surface,dx,dy)=>{
    surface.event('pointerdown',68,540);
    surface.event('pointermove',68+dx,540+dy);
    const value=Array.from(r.analog);
    surface.event('pointerup',68+dx,540+dy);
    return value;
  };
  const old=drag(host,15,-9), city=drag(pad,15,-9);
  near(city[1],old[1]);
  assert.ok(city[0]>0&&city[0]<old[0]*.88,'fixed pad alone eases sideways input');
  vec(drag(pad,49,-49),Math.SQRT1_2,Math.SQRT1_2);
  r.maze={active:true};
  vec(drag(pad,15,-9),...old);
}
{
  const {r,pad}=harness(true);
  r.pad = pad;
  pad.classList.contains = name => pad.classList.has(name);
  pad.classList.toggle = (name, force) => force ? pad.classList.add(name) : pad.classList.delete(name);
  pad.event('pointerdown',230,300);
  pad.event('pointermove',230,240);
  for(let i=0;i<74;i++)step(.05,2000+i*50,false);
  assert.ok(r.s.z >= -1.750001 && r.s.z < -1.60, 'brisk gait does not cross blocked grid row');
  near(r.s.x,0);
  assert.ok(pad.classList.contains('blocked'), 'held movement against a blocker gives visible feedback');
  pad.event('pointermove',175,300);
  for(let i=0;i<20;i++)step(.05,5700+i*50,false);
  assert.ok(r.s.x < -1, 'turning left can immediately leave a blocked forward direction');
  assert.ok(!pad.classList.contains('blocked'));
  pad.event('pointercancel',175,300);
  assert.equal(r.touchPace,null);
  assert.ok(!pad.classList.contains('active'));
}
{
  const { r } = harness();
  for (const [k,h,v] of [['KeyW',0,1],['ArrowUp',0,1],['KeyS',0,-1],['ArrowDown',0,-1],['KeyD',1,0],['ArrowRight',1,0],['KeyA',-1,0],['ArrowLeft',-1,0]]) {
    r.keys = new Set([k]); r.full = 0;
    const i=movementIntent(r,.016); assert.equal(i.keys,true); vec([i.h,i.v],h,v); near(i.speed,3.3966);
  }
  r.keys = new Set(['KeyW','KeyD','ShiftLeft']);
  const i=movementIntent(r,.016); vec([i.h,i.v],1,1); near(i.speed,7.104); near(Math.hypot(...Core.velocity(i.h,i.v,.9,i.speed)),i.speed);
  r.keys = new Set(['ArrowUp']); r.camYaw=.32;
  for(let i=0;i<30;i++){r.camYaw=.32; step(1/60,2000+i*17,false); }
  assert.ok(r.s.x<0 && r.s.z<-0.35);
}
console.log('Free Walk touch input: center drag, joystick, cardinal/diagonal, wall camera lock and re-aim, HUD, release, keyboard/orbit and sprint collision passed.');

// Sprint pace only: get up to steady speed on held full touch, cross neither the closed grid row nor
// a parked-car blocker at max speed; normal stick and keyboard pace were checked above.
{
  const {r,host}=harness();
  host.event('pointerdown',240,300); host.event('pointermove',240,258);
  for(let i=0;i<80;i++)step(.017,2000+i*17,false);
  near(r.touchPace.v,3.3966); // full deflection is still a walk
  host.event('pointermove',240,246);
  for(let i=0;i<40;i++)step(.017,3360+i*17,false);
  near(r.touchPace.v,7.104);
  assert.ok(r.s.dist>5.2);
  assert.ok(r.touchPace.v/3.3966>2);
  const last={...r.s};
  for(let i=0;i<8;i++)step(.017,4040+i*17,false);
  near(Math.hypot(r.s.x-last.x,r.s.z-last.z),7.104*.017*8);
  assert.ok(win.DreamPose.params(r.touchPace.v).S>1.5,'stride remains in run profile; the gait follows actual ground displacement');
}
{
  const {r,host}=harness(true);
  r.runOn=true;
  r.town.blocked=(x,z)=>Math.abs(x)<.45&&z< -1.2&&z> -1.6;
  host.event('pointerdown',230,300); host.event('pointermove',230,245);
  for(let i=0;i<58;i++)step(.05,2000+i*50,false);
  assert.ok(r.s.z>=-1.2&&r.s.z< -1.17,'sprint stops at car');
  r.town.blocked=undefined;
  for(let i=0;i<58;i++)step(.05,4900+i*50,false);
  assert.ok(r.s.z>=-1.75&&r.s.z< -1.71,'sprint stops at blocked grid row');
}
assert.ok(!/fw-ticks|fw-look-mark/.test(f), 'neither stick emits direction glyphs');
assert.ok(f.includes("el('span', 'fw-arrow')") && f.includes("arrow.innerHTML='<svg") && f.includes("arrow.setAttribute('aria-hidden', 'true')"), 'story navigation arrow retained as a decorative inline SVG');
const css=fs.readFileSync(path.join(root,'adventure/free-walk/free-walk.css'),'utf8');
assert.ok(!/fw-ticks|fw-look-mark|fw-stick::/.test(css), 'no stick directional pseudo-elements remain');
console.log('Faster sprint, solid collision, distance-based run profile and no joystick direction glyphs passed.');

// One-thumb follow: a held lateral move stays on the original world line
// as the camera rotates behind it. A new gesture is screen-relative again.
for(const direction of [-1,1]){
  const {r,pad}=harness();
  let ms=8000;
  const tick=n=>{ for(let i=0;i<n;i++)step(1/60,ms+=17,false); };
  pad.event('pointerdown',68,540);
  pad.event('pointermove',68+direction*44,540);
  tick(86);
  assert.ok(r.s.x*direction>4&&Math.abs(r.s.z)<1e-6,'no steering feedback loop on a held side input');
  near(r.yaw,-direction*Math.PI/2);
  assert.ok(Math.abs(r.camYaw-r.yaw)<.025,'rendered angle catches up smoothly with actual motion');
  pad.event('pointerup',68+direction*44,540);
  tick(20);
  const rest={...r.s},heading=r.yaw;
  tick(30);
  near(r.yaw,heading);near(r.s.x,rest.x);near(r.s.z,rest.z);
  // New "up" from the current view keeps going along the direction visible at the centre.
  pad.event('pointerdown',68,540,2);pad.event('pointermove',68,494,2);
  tick(24);
  assert.ok((r.s.x-rest.x)*direction>.65&&Math.abs(r.s.z-rest.z)<.05);
  // Right-angle deflection on the same press rebases to the newly turned view, not noise.
  pad.event('pointermove',68+direction*44,540,2);
  const turn={...r.s};
  tick(40);
  assert.ok(r.s.z-turn.z>1&&Math.abs(r.s.x-turn.x)<.95,'deliberate second turn bends promptly to the current screen');
  const settled={...r.s};
  tick(12);
  assert.ok(r.s.z-settled.z>.55&&Math.abs(r.s.x-settled.x)<.025,'the deliberate second turn settles on the correct axis');
}
console.log('PASS left-only camera follow, straight held direction, stationary framing and deliberate re-steer.');

// After the follow camera has moved by ~90 degrees, a slight continuing
// thumb stroke must still use its original axes. Near-center jitter cannot
// turn that into a backwards or sharply diagonal jump.
for (const passesThroughCenter of [false,true]) {
  const {r,pad}=harness();
  let ms=11000;
  const tick=()=>step(1/60,ms+=17,false);
  pad.event('pointerdown',68,540);
  pad.event('pointermove',23,540);
  for(let i=0;i<66;i++)tick();
  assert.ok(r.camYaw>1.40);
  if(passesThroughCenter) {
    pad.event('pointermove',68,540);
    for(let i=0;i<12;i++)tick();
  }
  pad.event('pointermove',59,532);
  let last={...r.s}, previous=-Math.PI/2;
  for(let i=0;i<43;i++){
    tick();
    const bearing=Math.atan2(r.s.x-last.x,-(r.s.z-last.z));
    if(!passesThroughCenter || i>0) assert.ok(Math.abs(bearing-previous)<.08,'small drag cannot snap the world heading in one tick');
    previous=bearing;last={...r.s};
  }
  assert.ok(previous>-.97&&previous<-.60,'settles into the intended diagonal in original screen axes');
  assert.ok(Math.abs(r.moveBasis.yaw)<1e-6,'camera follow cannot rebase the continuing slight gesture');
  pad.event('pointerup',59,532);
  assert.equal(r.moveBasis,null,'lift disarms the original gesture axes');
}

{
  const R={keys:new Set(),pitchTarget:.6};
  vec(cameraStick(4,4,35),0,0);
  const tiny=cameraStick(9,0,35)[0];
  assert.ok(tiny>.004&&tiny<.02);
  vec(cameraStick(60,0,35),1,0);
  const diagonal=cameraStick(12,-11,35);
  assert.ok(diagonal[0]>0&&diagonal[1]>0);
  near(diagonal[0]/diagonal[1],12/11);
  R.yaw=0;R.lookStick=cameraStick(60,0,35);
  stepLookStick(R,1/60);
  assert.ok(R.yaw>-.008&&R.yaw<-.004,'full deflection accelerates into its turn, rather than jerking');
  for(let i=0;i<59;i++)stepLookStick(R,1/60);
  assert.ok(R.yaw>-1.9&&R.yaw<-1.65,'full camera throw remains responsive');
  const rest=R.yaw;
  R.lookStick=[0,0];stepLookStick(R,1/60);near(rest,R.yaw);
  assert.equal(R.lookRate,null);
}
{
  const R={keys:new Set(),analog:[0,1],moveContact:true,moveThrow:1.04};
  for(let i=0;i<120;i++)stepTouchSprint(R,1/60,false);
  assert.equal(R.autoRun,false,'full ordinary walk never runs');
  R.moveThrow=1.42;
  for(let i=0;i<8;i++)stepTouchSprint(R,1/60,false);
  assert.equal(R.autoRun,false,'quick outer gesture does not run');
  R.moveThrow=1.3;stepTouchSprint(R,1/60,false);
  assert.equal(R.sprintHeld,0,'retreat before dwell resets the timer');
  R.moveThrow=1.42;
  for(let i=0;i<11;i++)stepTouchSprint(R,1/60,false);
  assert.equal(R.autoRun,true);
  near(movementIntent(R).speed,7.104);
  R.moveThrow=1.24;stepTouchSprint(R,1/60,false);assert.equal(R.autoRun,true,'outer hysteresis');
  R.moveThrow=1.05;stepTouchSprint(R,1/60,false);assert.equal(R.autoRun,false);
  near(movementIntent(R).speed,3.3966);
  R.moveThrow=1.6;
  for(let i=0;i<30;i++)stepTouchSprint(R,1/60,true);
  assert.equal(R.autoRun,false,'venue locks also keep touch at walking pace');
  assert.match(f,/stepTouchSprint\(R,dt,fixedAtFrameStart&&!R\.maze\?\.active\)/,'the maze is against the clock: its fixed camera does not lock the sprint');
  R.keys=new Set(['KeyW','ShiftLeft']);near(movementIntent(R).speed,7.104);
}
console.log('PASS progressive camera gain, zero coast after neutral, touch sprint timing/hysteresis, venue locks and Shift.');
