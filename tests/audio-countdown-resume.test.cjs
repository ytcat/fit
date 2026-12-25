'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),start=html.indexOf('    class AudioEngine {'),end=html.indexOf('    /* MASTER APPLICATION CONTROLLER */',start);
assert(start>=0&&end>start);
let t=10000,requests=0,tones=0;
const E=vm.runInNewContext(html.slice(start,end)+';AudioEngine;', {window:{},localStorage:{getItem(){return null}},Date:{now:()=>t}});
const audio=new E();
const node=()=>({frequency:{},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){},start(){},stop(){}});
audio.ctx={state:'suspended',currentTime:0,destination:{},createOscillator(){tones++;return node()},createGain:node,resume(){requests++;return Promise.resolve();}};
audio.countdown(10);assert.equal(requests,0);assert.equal(tones,0);
audio.unlocked=true;audio.muted=true;audio.countdown(10);assert.equal(requests,0);assert.equal(tones,0);
audio.muted=false;audio.countdown(10);assert.equal(requests,1);assert.equal(tones,0);
t+=100;audio.countdown(9);assert.equal(requests,1);assert.equal(tones,0);
t+=500;audio.ctx.state='interrupted';audio.countdown(8);assert.equal(requests,2);assert.equal(tones,0);
audio.ctx.state='running';audio.countdown(7);assert.equal(tones,1);assert.equal(requests,2);
console.log('PASS countdown only retries previously unlocked, non-muted interrupted contexts; throttling and next warning preserved');

