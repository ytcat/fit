'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(process.argv[2]||path.resolve(__dirname,'../adventure/gloryland-map.js'),'utf8');
const start=source.indexOf('function roadCarTurn('),end=source.indexOf('/** Life:',start);
assert(start>=0&&end>start);
const turn=vm.runInNewContext(source.slice(start,end)+'\nroadCarTurn');
const rad=Math.PI/180;
for(const L of [6.01,10,86.5])for(const off of [.75,1.25,3.6]){
 const r=Math.min(off,L*.49), period=2*L;
 const pose=s=>{
  s=(s%period+period)%period;
  return turn(s,L,off)||(s<L?{along:s,side:off,forward:1,lateral:0}:{along:period-s,side:-off,forward:-1,lateral:0});
 };
 // Every pose remains within the already authored road center and lane bounds.
 for(let i=0;i<=2048;i++){
  const p=pose(period*i/2048);
  assert(p.along>=-1e-10&&p.along<=L+1e-10);
  assert(Math.abs(p.side)<=off+1e-10);
  assert(Math.hypot(p.forward,p.lateral)>0);
 }
 // All four tangent seams and the two prior jumps are position/heading continuous.
 for(const seam of [0,r,L-r,L,L+r,period-r]){
  const eps=1e-6,a=pose(seam-eps),b=pose(seam+eps);
  assert(Math.hypot(a.along-b.along,a.side-b.side)<1e-4);
  const az=Math.atan2(a.lateral,a.forward),bz=Math.atan2(b.lateral,b.forward);
  assert(Math.abs(Math.atan2(Math.sin(bz-az),Math.cos(bz-az)))<rad*.01);
 }
 assert.equal(turn(L/2,L,off),null);
 assert.equal(turn(3*L/2,L,off),null);
 assert.equal(turn(L,L,0),null);
}
assert.match(source,/!W\.walk && \(mesh\.name === 'cars moving' \|\| mesh\.name === 'carlights moving'\) \? roadCarTurn/);
assert.match(source,/const s = \(m\.s0 \+ m\.speed \* t\) % \(2 \* L\)/);
console.log('PASS road turn bounds, heading/position continuity at all tangent seams, same period and exclusive overhead cars/lights scope');
