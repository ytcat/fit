'use strict';
const assert=require('assert/strict'), fs=require('fs'), vm=require('vm');
const window={addEventListener(){}};
vm.runInNewContext(fs.readFileSync('adventure/free-walk/city-ambience.js','utf8'),{window,document:{hidden:false,addEventListener(){}}});
const A=window.CityAmbience;
const L=A.stepSample(false),R=A.stepSample(true);
assert.notDeepEqual(L,R);
for(const sample of [L,R]){
  assert.equal(sample.length,1728);
  assert.equal(Math.abs(sample.at(0)),0);assert.equal(Math.abs(sample.at(-1)),0);
  assert.ok(sample.every(Number.isFinite));assert.ok(Math.max(...sample.map(Math.abs))<.7);
}
const param={value:.1,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}};
const started=[],stopped=[],ctx={state:'running',currentTime:0,destination:{},createGain(){return{gain:{...param},connect(){},disconnect(){}};},
  createBuffer(_n,len){const x=new Float32Array(len);return {len,getChannelData:()=>x};},
  createBufferSource(){return{connect(){},disconnect(){},start(){started.push(this.buffer.len)},stop(){stopped.push(this.buffer.len)}};}};
const audio={muted:false,unlocked:true,ctx};
const m=A.createMixer({engine:()=>audio,visible:()=>true});
assert.equal(m.footfall('R',4),false,'never start a step on Home');
m.sync('street-day');
assert.equal(m.footfall('L',.1),false,'blocked or near-idle never sounds');
assert.equal(m.footfall('L',2),true);
assert.equal(m.footfall('L',2),false,'suppress duplicate toe contact');
ctx.currentTime=.25;
assert.equal(m.footfall('R',4),true);
assert.equal(m.snapshot().stepVoices,2);
ctx.currentTime=.5;
assert.equal(m.footfall('L',4),false,'cap noise burst at two voices');
audio.muted=true;m.sync('street-day');
assert.equal(m.footfall('L',4),false);
assert.equal(m.snapshot().stepVoices,0);
assert.deepEqual(started,[240000,1728,1728]);assert.equal(stopped.filter(n=>n===1728).length,2);
console.log('PASS alternating original footsteps, physical-speed gate, duplicate guard, voice cap, Home and shared mute.');
