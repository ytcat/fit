'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const a=html.indexOf('    class AudioEngine {'),b=html.indexOf('    /* MASTER APPLICATION CONTROLLER */',a);
assert(a>=0&&b>a);
let now=10000;
const sandbox={Date:{now:()=>now},localStorage:{getItem(){return '0'},setItem(){}},window:{},Map,Set};
const AudioEngine=vm.runInNewContext(html.slice(a,b)+'\nAudioEngine',sandbox);
const flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
function fixture(state='suspended',unlocked=true){
 const audio=new AudioEngine(),calls=[],pending=[];
 const ctx={state,currentTime:2,resume(){return new Promise((resolve,reject)=>pending.push({resolve,reject}));}};
 audio.ctx=ctx;audio.unlocked=unlocked;audio.samples.set('bell',{});
 audio.prepareSamples=()=>{};
 audio.playSample=(name,level,rate,delay)=>{assert.equal(name,'bell');calls.push([level,rate,delay]);return true;};
 const resume=async()=>{ctx.state='running';pending.splice(0).forEach(v=>v.resolve());await flush();};
 return {audio,ctx,calls,pending,resume};
}
(async()=>{
 for(const kind of ['start','end','final']){
  let f=fixture();f.audio.bell(kind);assert.equal(f.calls.length,0);assert(f.pending.length>0);
  await f.resume();const expected=kind==='start'?[[.40,1,0]]:[[.31,1,0],[.31,1,.28],[.31,1,.56]];
  assert.deepEqual(f.calls,baseline?[]:expected);
  console.log('INTERRUPTED',kind,JSON.stringify(f.calls));
  f=fixture('running');f.audio.bell(kind);assert.deepEqual(f.calls,expected);
 }
 for(const cancel of ['stop','mute','release','replace','expired','reject','superseded','locked']){
  const f=fixture('suspended',cancel!=='locked');f.audio.bell('end');
  if(cancel==='stop')f.audio.stopGameplayVoices();
  if(cancel==='mute'){f.audio.setMuted(true);f.audio.setMuted(false);}
  if(cancel==='release')f.audio.releaseSceneSamples();
  if(cancel==='replace')f.audio.ctx={state:'running'};
  if(cancel==='expired')now+=751;
  if(cancel==='reject'){for(const p of f.pending.splice(0))p.reject(Error('denied'));await flush();}
  if(cancel==='superseded')f.audio.bell('start');
  await f.resume();
  assert.deepEqual(f.calls,(!baseline&&cancel==='superseded')?[[.40,1,0]]:[],cancel);
  console.log('CANCELLATION',cancel,JSON.stringify(f.calls));
 }
 console.log(baseline?'REPRODUCED lost one-off round cue despite successful resume':'PASS resumed round cue exactly once, normal cadence untouched, no stale/locked/muted cue');
})().catch(e=>{console.error(e);process.exitCode=1;});
