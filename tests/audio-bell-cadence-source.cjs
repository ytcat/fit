'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const [root,mode]=process.argv.slice(2),baseline=mode==='baseline';assert(root&&['baseline','candidate'].includes(mode));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const src=html.slice(html.indexOf('    class AudioEngine {'),html.indexOf('    /* MASTER APPLICATION CONTROLLER */'));
assert(src.startsWith('    class AudioEngine {'));
const sandbox={window:{},localStorage:{getItem(){return null;},setItem(){}},Date};vm.runInNewContext(src+';globalThis.Engine=AudioEngine;',sandbox);
const params=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
let oscillatorStarts=[],sampleStarts=[],created=[],explicitStops=[];
const node=(kind)=>{const n={kind,frequency:params(),playbackRate:params(),gain:params(),connections:0,disconnections:0,
 connect(){this.connections++;},disconnect(){this.disconnections++;},start(t){if(kind==='oscillator')oscillatorStarts.push([t,this.frequency.value]);if(kind==='sample')sampleStarts.push(t);},stop(t){if(t===undefined)explicitStops.push(this);}};
 created.push(n);return n;};
const a=new sandbox.Engine(),ctx={state:'running',currentTime:2,sampleRate:48000,destination:{},createGain:()=>node('gain'),createOscillator:()=>node('oscillator'),createBufferSource:()=>node('sample')};
a.ctx=ctx;a.unlocked=true;
const offsets=times=>times.map(t=>Math.round((t-ctx.currentTime)*1000));
const resonances=[540,797,1115,1507,2130];
const results={};
for(const kind of ['start','end','final']){
 const from=created.length;oscillatorStarts=[];a.bell(kind);
 const strikeCount=baseline||kind==='start'?1:3,expectedOffsets=Array.from({length:strikeCount},(_,i)=>Array(5).fill(i*280)).flat();
 assert.deepEqual(offsets(oscillatorStarts.map(x=>x[0])),expectedOffsets);
 assert.deepEqual(oscillatorStarts.map(x=>x[1]),Array.from({length:strikeCount},()=>resonances).flat());
 const nodes=created.slice(from),master=nodes[0];assert.equal(master.kind,'gain');assert.equal(master.connections,1);
 assert.equal(a.fallbackVoices.size,strikeCount*5);
 // Ordinary native onended invokes every retire callback and disconnects the shared bus only once.
 for(const n of nodes.filter(x=>x.kind==='oscillator').slice(0,-1))n.onended();
 assert.equal(master.disconnections,0);nodes.filter(x=>x.kind==='oscillator').at(-1).onended();
 assert.equal(master.disconnections,1);assert.equal(a.fallbackVoices.size,0);
 results[kind]={strikes:strikeCount,offsets:[...new Set(expectedOffsets)]};
}
oscillatorStarts=[];const from=created.length;a.bell('final');const master=created[from];a.setMuted(true);
assert.equal(explicitStops.length,baseline?5:15,'including the future scheduled strikes on candidate');
assert.equal(master.disconnections,1);assert.equal(a.fallbackVoices.size,0);assert(explicitStops.every(n=>n.disconnections===1));
a.bell('end');assert.equal(oscillatorStarts.length,baseline?5:15,'muted call adds no oscillators');
a.setMuted(false);assert.equal(a.ctx,ctx);assert.equal(a.unlocked,true);assert.equal(a.fallbackVoices.size,0);
// Warm path already has the proper cadence, must remain unchanged.
a.samples.set('bell',{duration:1.4});
for(const kind of ['start','end','final']){
 sampleStarts=[];a.bell(kind);assert.deepEqual(offsets(sampleStarts),kind==='start'?[0]:[0,280,560]);a.stopGameplayVoices();
}
console.log(mode,JSON.stringify(results),'warm 1/3/3 unchanged; all cold modes retire exactly once; queued strikes cancel on mute');
