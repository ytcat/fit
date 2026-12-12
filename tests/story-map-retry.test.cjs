'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../adventure/story/story-sets.js'),'utf8');
(async()=>{
 const loads=[], timers=new Map();let seq=0,appendsThrow=false;
 const doc={
  head:{append(script){loads.push(script);if(appendsThrow)throw Error('append unavailable');}},
  createElement(type){assert.equal(type,'script');return {remove(){this.removed=true;}};}
 };
 const w={};vm.runInNewContext(source,{window:w,document:doc,setTimeout:(fn,delay)=>{assert.equal(delay,10000);timers.set(++seq,fn);return seq;},clearTimeout:id=>timers.delete(id)});
 const retry=w.StorySets.ready;
 const a=retry(),b=retry();
 assert.equal(a,b,'two callers share one script');
 assert.equal(loads.length,1);assert.equal(timers.size,1);
 const first=loads[0], late=first.onload;
 const stopped=assert.rejects(a,{code:'STORY_MAP_LOAD',message:'story map timed out'});
 timers.values().next().value();await stopped;
 assert.ok(first.removed);assert.equal(first.onload,null);assert.equal(timers.size,0);
 const d=retry(),badKit=assert.rejects(d,{code:'STORY_MAP_LOAD',message:'story map kit missing'});
 assert.equal(loads.length,2);
 assert.notEqual(loads[0].src,loads[1].src);assert.match(loads[1].src,/storyRetry=\d+-1$/);
 late(); // late obsolete callback cannot settle a new attempt
 assert.equal(timers.size,1);
 w.GlorylandMap={kit:{}};loads[1].onload();await badKit;assert.ok(loads[1].removed);
 appendsThrow=true;
 await assert.rejects(retry(),{code:'STORY_MAP_LOAD',message:'story map script unavailable'});
 appendsThrow=false;
 const internet=retry(),offline=assert.rejects(internet,{code:'STORY_MAP_LOAD',message:'story map script unavailable'});
 loads[3].onerror();await offline;
 assert.ok(loads[3].removed);assert.equal(timers.size,0);
 const e=retry();
 w.GlorylandMap={kit:{},build(){}};loads[4].onload();await e;
 await retry();assert.equal(loads.length,5,'previously loaded kit is reused without another request');
 assert.equal(timers.size,0);
 console.log('PASS hung, empty, append, network, late duplicate, and ready story map checks');
})().catch(err=>{console.error(err);process.exitCode=1;});
