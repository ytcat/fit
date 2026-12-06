'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync('adventure/free-walk/city-ambience.js','utf8');
const window={addEventListener(){}};
vm.runInNewContext(src,{window,document:{hidden:false,addEventListener(){}}});
const A=window.CityAmbience;
function context() {
  const calls={buffers:0,starts:0,stops:0}, gains=[];
  const param={value:0,setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},cancelScheduledValues(){}};
  return {calls,gains,state:'running',currentTime:1,destination:{},
    createGain(){const g={gain:{...param},connect(){},disconnect(){}};gains.push(g);return g;},
    createBuffer(ch,len,rate){calls.buffers++;assert.equal(ch,1);assert.equal(rate,12000);const x=new Float32Array(len);return {getChannelData:()=>x};},
    createBufferSource(){return {connect(){},disconnect(){},start(){calls.starts++;},stop(){calls.stops++;}};}
  };
}
function state(ctx=context()) { return {ctx,unlocked:false,muted:false}; }

const examples=[['oldtown',false,'street-day'],['market',true,'street-night'],['fair',true,'fair-night'],['fair',false,'fair-day'],['docks',false,'coast-day'],['cove',true,'coast-night']];
const signatures=new Set();
for (const [district,night,expected] of examples) {
  assert.equal(A.bedFor(district,night),expected);
  const y=A.synthesize(expected);
  assert.equal(y.length,240000);
  let power=0,peak=0,hash=0;
  for (let i=0;i<y.length;i++) {const x=y[i];assert.ok(Number.isFinite(x));power+=x*x;peak=Math.max(peak,Math.abs(x));hash+=x*(i%251);}
  const rms=Math.sqrt(power/y.length);
  assert.ok(rms>.012 && rms<.19 && peak<.60,{expected,rms,peak});
  assert.ok(Math.abs(y[0])<1e-6 && Math.abs(y.at(-1))<1e-6,'click-free loop edges');
  signatures.add(hash);
}
assert.equal(signatures.size,6);
const a=state(), front={onmessage:null,postMessage(data){back.onmessage?.({data});}}, back={onmessage:null,postMessage(data){front.onmessage?.({data});}};
let visible=true;
const m=A.createMixer({engine:()=>a,visible:()=>visible,channel:front});
m.sync('street-day');
assert.equal(a.ctx.calls.buffers,0,'locked street never allocates; no independent context');
a.unlocked=true;
m.claim();m.sync('street-day');
assert.equal(m.snapshot().bed,'street-day');
m.sync('street-day');assert.equal(a.ctx.calls.starts,1);
a.muted=true;m.sync('street-day');assert.equal(m.snapshot().bed,null);
a.muted=false;m.sync('street-day');assert.equal(a.ctx.calls.starts,2);assert.equal(a.ctx.calls.buffers,1);
m.sync('fair-night');assert.equal(m.snapshot().bed,'fair-night');assert.equal(m.snapshot().cached,2);
m.sync('coast-day');assert.equal(m.snapshot().cached,2);
const b=state();b.unlocked=true;
const other=A.createMixer({engine:()=>b,visible:()=>true,channel:back});
other.sync('fair-day');
assert.equal(other.snapshot().bed,'fair-day');assert.equal(m.snapshot().bed,null,'foreground tab steals ambient ownership');
m.sync('coast-day');assert.equal(m.snapshot().bed,null,'losing tab cannot restart on its next frame');
m.claim();m.sync('coast-day');assert.equal(m.snapshot().bed,'coast-day');assert.equal(other.snapshot().bed,null);
visible=false;m.focus(false);m.sync('coast-day');assert.equal(m.snapshot().bed,null);
visible=true;m.focus(true);m.sync('coast-day');assert.equal(m.snapshot().bed,'coast-day');
a.ctx.state='interrupted';m.sync('coast-day');assert.equal(m.snapshot().bed,null);
const old=a.ctx;a.ctx=context();m.sync('coast-day');assert.equal(m.snapshot().bed,'coast-day');assert.equal(a.ctx.calls.buffers,1,'outputs never reuse closed context buffers');
m.sync(null);assert.equal(m.snapshot().bed,null);assert.ok(old.calls.stops>=4);
console.log('PASS all 6 distinct seamless beds; lazy gesture gate; single foreground owner; mute, hidden, interruption, mode exit and context recovery.');
