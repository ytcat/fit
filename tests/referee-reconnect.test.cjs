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
 const a=make(),A=api(async(url,opts)=>{requests.push([url,opts.cache]);return off&&url.includes('ru.')?{ok:false}:reply(url);});
 assert.equal(await A.preload(a),false);
 const en=a.samples.get(key('en')),he=a.samples.get(key('he'));
 assert.equal(a.samples.size,3);assert.ok(en&&he&&a.samples.has('approved:fang-victory-crowd'));assert.equal(A.handle(start,{audio:a,lang:'ru'}),false);
 off=false;const n=requests.length,x=A.preload(a),y=A.preload(a);
 assert.equal(x,y);assert.equal(await x,true);
 assert.deepEqual(requests.slice(n),[['./assets/audio/approved/referee-fight-ru.opus','reload']]);
 assert.equal(a.samples.get(key('en')),en);assert.equal(a.samples.get(key('he')),he);
 assert.deepEqual(a.played,[]);assert.equal(A.handle(start,{audio:a,lang:'ru'}),true);assert.deepEqual(a.played,[key('ru')]);
});
test('stale context decode and finally cannot write or clear the current owner/context operation',async()=>{
 const oldDecodes=[],requests=[],gate=[];
 const a=make(),A=api(url=>{
   requests.push(url);
   if(requests.length<=4)return Promise.resolve(reply('old:'+url));
   return new Promise(resolve=>gate.push(()=>resolve(reply('new:'+url))));
 });
 a.ctx.decodeAudioData=url=>new Promise(resolve=>oldDecodes.push(()=>resolve({url})));
 const old=A.preload(a);await new Promise(r=>setImmediate(r));
 assert.equal(oldDecodes.length,4);
 a.ctx=make().ctx;const now=A.preload(a);
 assert.equal(requests.length,8);
 oldDecodes.forEach(fn=>fn());assert.equal(await old,false);assert.equal(a.samples.size,0);
 assert.equal(A.preload(a),now);assert.equal(requests.length,8);
 gate.forEach(fn=>fn());assert.equal(await now,true);
 for(const value of a.samples.values())assert.match(value.url,/^new:/);
});
test('different owners sharing a context isolate buffers and muted/no-context never fetch',async()=>{
 const calls=[],A=api(async url=>{calls.push(url);return reply(url);}),a=make(),b=make();
 b.ctx=a.ctx;const x=A.preload(a),y=A.preload(b);assert.notEqual(x,y);
 await Promise.all([x,y]);assert.equal(calls.length,8);assert.equal(a.samples.size,4);assert.equal(b.samples.size,4);
 const c=make();c.muted=true;assert.equal(await A.preload(c),false);c.muted=false;c.ctx=null;
 assert.equal(await A.preload(c),false);assert.equal(calls.length,8);
});
test('all eight offline misses recover all four Opus clips without reconstructing the context',async()=>{
 const calls=[];let offline=true;
 const A=api(async url=>{calls.push(url);return offline?{ok:false}:reply(url);}),a=make(),ctx=a.ctx;
 assert.equal(await A.preload(a),false);assert.equal(calls.length,8);assert.equal(a.samples.size,0);
 offline=false;assert.equal(await A.preload(a),true);
 assert.equal(a.ctx,ctx);assert.equal(a.samples.size,4);assert.equal(calls.length,12);
 assert.ok(calls.slice(8).every(url=>url.endsWith('.opus')));assert.deepEqual(a.played,[]);
});
