'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../adventure/free-walk/free-walk.js'),'utf8');
const start=source.indexOf('function touchInput('),end=source.indexOf('  // Remember the wall offset',start);
assert.ok(start>0&&end>start);
const {touchInput,walkingStickGain}=vm.runInNewContext(source.slice(start,end)+';({touchInput,walkingStickGain});');
const walk=(x,y)=>Array.from(walkingStickGain(...touchInput(x,y,33,true)));
const cityPad=(x,y)=>Array.from(walkingStickGain(...touchInput(x,y,33,true),true,Math.hypot(x,y)/33));
const look=(x,y)=>Array.from(touchInput(x,y,33));
assert.deepEqual(walk(3,3),[0,0]);
for(const s of [-1,1]){
 let prev=0;
 for(let i=0;i<=66;i++){
  const d=i*.7,[h,v]=walk(d*s,0);
  assert.ok(Math.abs(h)>=prev-1.e-12);
  assert.equal(v,0);
  prev=Math.abs(h);
 }
 assert.deepEqual(walk(9*s,29),[0,walk(0,Math.hypot(9,29))[1]]);
 assert.deepEqual(walk(9*s,-29),[0,walk(0,-Math.hypot(9,29))[1]]);
 assert.deepEqual(walk(50*s,0),[s,0]);
 assert.deepEqual(walk(0,50*s),[0,-s]);
 const v=walk(0,16*s),raw=touchInput(0,16*s,33,true)[1];
 assert.equal(v[0],0);
 assert.equal(Math.sign(v[1]),Math.sign(raw));
 assert.ok(Math.abs(v[1])<Math.abs(raw) && Math.abs(v[1])>Math.abs(raw)*.70,'short vertical movement is gentler, not eliminated');
 let up=0;
 for(let i=0;i<=40;i++){
  const vertical=Math.abs(walk(0,i*s)[1]);assert.ok(vertical>=up-1e-12,'vertical response remains monotone');up=vertical;
 }
 assert.ok(Math.abs(walk(9*s,0)[0])<Math.abs(look(9*s,0)[0])*.42);
}
for(const side of [-37,37])for(const forward of [-37,37]){
 const c=walk(side,forward);
 assert.ok(c.every((v,i)=>Math.abs(v-look(side,forward)[i])<1e-12));
 assert.ok(Math.abs(Math.hypot(...c)-1)<1e-12,'full diagonal speed remains saturated');
}
console.log('PASS lateral precision monotone, center dead zone and monotone eased vertical, guarded drift, intentional cardinal/diagonal preserved');

// Same old response outside the fixed city pad; compare to the existing
// production curve at every direction and partial radius.
for(const side of [-1,1]){
 let previous=0;
 for(let i=0;i<=440;i++){
  const x=i*.12*side, [h,v]=cityPad(x,0);
  assert.ok(Math.abs(h)>=previous-1e-12,'city lateral gain is monotone');
  assert.equal(v,0); previous=Math.abs(h);
 }
}
for(let x=-50;x<=50;x++)for(let y=-50;y<=50;y++){
 const [h,v]=walk(x,y),[H,V]=cityPad(x,y);
 assert.equal(V,v,'the vertical component is unchanged even on a mixed input');
 assert.ok(Math.abs(H)<=Math.abs(h)+1e-12,'no lateral amplification');
 if(Math.hypot(x,y)>=33*1.29 || Math.abs(h)<=Math.abs(v)) assert.ok(Math.abs(H-h)<1e-12,'same deliberate outer and normal diagonal authority');
}
for(const x of [9,14,19]){
 const ratio=cityPad(x,0)[0]/walk(x,0)[0];
 if(x===9) assert.ok(ratio>.52&&ratio<.59,'tiny intentional nudge remains usable');
 else assert.ok(ratio>.39&&ratio<.48,'ordinary short lateral strokes get stronger precision');
}
assert.ok(Math.abs(cityPad(33,0)[0]-.74)<1e-12,'normal rim retains precision');
assert.ok(Math.abs(cityPad(44,0)[0]-1)<1e-12,'intentional outer stroke restores full walk');
