'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('approved-fight-audio.js','utf8'),key=lang=>'approved:referee-fight-'+lang;
const start={type:'bell',kind:'start'}, make=()=>{const played=[];return {ctx:{decodeAudioData:async url=>({url})},samples:new Map(),played,playSample(k){played.push(k);return true;}};};
function api(fetch){
 const window={};vm.runInNewContext(src,{window,fetch});return window.ApprovedFightAudio;
}
const reply=url=>({ok:true,arrayBuffer:async()=>url});
test('retry only a failed language on the same context; no replay or refetch of ready samples',async()=>{
 const requests=[];let off=true;
 const a=make(),A=api(async(url,opts)=>{requests.push([url,opts.cache]);return off&&url.includes('-ru-')?{ok:false}:reply(url);});
 assert.equal(await A.preload(a),false);
 const en=a.samples.get(key('en')),crowd=a.samples.get('approved:fang-victory-crowd');
 assert.equal(a.samples.size,2);assert.ok(en&&crowd);assert.equal(A.handle(start,{audio:a,lang:'he'}),false); /* no Hebrew voice on purpose */assert.equal(A.handle(start,{audio:a,lang:'ru'}),false);
 off=false;const n=requests.length,x=A.preload(a),y=A.preload(a);
 assert.equal(x,y);assert.equal(await x,true);
 assert.deepEqual(requests.slice(n),[['./assets/audio/approved/referee-fight-ru-v2.opus','reload']]);
 assert.equal(a.samples.get(key('en')),en);assert.equal(a.samples.get('approved:fang-victory-crowd'),crowd);
 assert.deepEqual(a.played,[]);assert.equal(A.handle(start,{audio:a,lang:'ru'}),true);assert.deepEqual(a.played,[key('ru')]);
});
test('stale context decode and finally cannot write or clear the current owner/context operation',async()=>{
 const oldDecodes=[],requests=[],gate=[];
 const a=make(),A=api(url=>{
   requests.push(url);
   if(requests.length<=3)return Promise.resolve(reply('old:'+url));
   return new Promise(resolve=>gate.push(()=>resolve(reply('new:'+url))));
 });
 a.ctx.decodeAudioData=url=>new Promise(resolve=>oldDecodes.push(()=>resolve({url})));
 const old=A.preload(a);await new Promise(r=>setImmediate(r));
 assert.equal(oldDecodes.length,3);
 a.ctx=make().ctx;const now=A.preload(a);
 assert.equal(requests.length,6);
 oldDecodes.forEach(fn=>fn());assert.equal(await old,false);assert.equal(a.samples.size,0);
 assert.equal(A.preload(a),now);assert.equal(requests.length,6);
 gate.forEach(fn=>fn());assert.equal(await now,true);
 for(const value of a.samples.values())assert.match(value.url,/^new:/);
});
test('different owners sharing a context isolate buffers and muted/no-context never fetch',async()=>{
 const calls=[],A=api(async url=>{calls.push(url);return reply(url);}),a=make(),b=make();
 b.ctx=a.ctx;const x=A.preload(a),y=A.preload(b);assert.notEqual(x,y);
 await Promise.all([x,y]);assert.equal(calls.length,6);assert.equal(a.samples.size,3);assert.equal(b.samples.size,3);
 const c=make();c.muted=true;assert.equal(await A.preload(c),false);c.muted=false;c.ctx=null;
 assert.equal(await A.preload(c),false);assert.equal(calls.length,6);
});
test('all six offline misses recover all three Opus clips without reconstructing the context',async()=>{
 const calls=[];let offline=true;
 const A=api(async url=>{calls.push(url);return offline?{ok:false}:reply(url);}),a=make(),ctx=a.ctx;
 assert.equal(await A.preload(a),false);assert.equal(calls.length,6);assert.equal(a.samples.size,0);
 offline=false;assert.equal(await A.preload(a),true);
 assert.equal(a.ctx,ctx);assert.equal(a.samples.size,3);assert.equal(calls.length,9);
 assert.ok(calls.slice(6).every(url=>url.endsWith('.opus')));assert.deepEqual(a.played,[]);
});
