'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../adventure/free-walk/free-walk.js'),'utf8');
const start=source.indexOf('function touchInput('),end=source.indexOf('  // Remember the wall offset',start);
assert.ok(start>0&&end>start);
const {touchInput,walkingStickGain}=vm.runInNewContext(source.slice(start,end)+';({touchInput,walkingStickGain});');
const walk=(x,y)=>Array.from(walkingStickGain(...touchInput(x,y,33,true)));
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
 assert.deepEqual(walk(0,16*s),look(0,16*s));
 assert.ok(Math.abs(walk(9*s,0)[0])<Math.abs(look(9*s,0)[0])*.42);
}
for(const side of [-37,37])for(const forward of [-37,37]){
 const c=walk(side,forward);
 assert.ok(c.every((v,i)=>Math.abs(v-look(side,forward)[i])<1e-12));
 assert.ok(Math.abs(Math.hypot(...c)-1)<1e-12,'full diagonal speed remains saturated');
}
console.log('PASS lateral precision monotone, center/pure vertical unchanged, guarded drift, intentional cardinal/diagonal preserved');
