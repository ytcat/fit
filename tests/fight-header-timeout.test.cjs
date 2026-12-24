'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(process.env.GOTR_INDEX_SOURCE||path.join(__dirname,'../index.html'),'utf8');
const body=html.slice(html.indexOf('      ensureTrainingBoxer('),html.indexOf('      useDefaultCoach()'));
const flush=()=>new Promise(setImmediate);
function harness(holdBody){
 const timers=new Map(), signals=[], first=new Set(), events=[];
 let release;const gate=new Promise(r=>release=r);
 let builds=0;
 const scope={window:{dispatchEvent(e){events.push(e.type);}},AbortController,
 setTimeout(cb,ms){assert.equal(ms,45000);const k=Symbol();timers.set(k,cb);return k;},clearTimeout(k){timers.delete(k);},
 CoachRoster:class{static preferred(){return 'lion';}},TrainingArena:class{setTarget(){}},LionCoach:class{constructor(){builds++;this.root={};}},URLSearchParams,location:{search:'?shoulderSurface=v1'},CustomEvent:class{constructor(type){this.type=type;}},
 document:{getElementById:()=>({})},uiSay:()=>'',console:{error(){}},
 fetch(url,opt){
  signals.push(opt?.signal);
  const isHeld=url.includes('rabbit-surface')&&!first.has(url);first.add(url);
  const response=()=>({ok:true,json:()=>isHeld&&holdBody?gate:Promise.resolve({body:{}})});
  if(!isHeld||holdBody)return Promise.resolve(response());
  return new Promise((resolve,reject)=>opt?.signal.addEventListener('abort',()=>reject(opt.signal.reason),{once:true}));
 }};
 const Engine=vm.runInNewContext('(class Engine { get renderer(){return true;} useDefaultCoach(){}\n'+body+'})',scope);
 return {engine:new Engine(),timers,signals,events,release,builds:()=>builds};
}
(async()=>{
 const h=harness(false);let open=true;
 const a=h.engine.ensureTrainingBoxer(()=>open);
 const b=h.engine.ensureTrainingBoxer();open=false;
 assert.equal(a,b,'training adopts active Fight attempt');
 await flush();
 assert.equal(h.timers.size,1,'only the request still missing headers has a timer');
 [...h.timers.values()][0]();
 assert.equal(await b,false);
 assert.equal(h.timers.size,0);
 assert.deepEqual(h.signals.map(s=>s.aborted),[true,true,true]);
 assert.deepEqual(h.events,['shadowbox-load-error']);
 assert.equal(h.builds(),0);
 assert.equal(await h.engine.ensureTrainingBoxer(),true);
 assert.equal(h.builds(),1);
 assert.equal(h.timers.size,0);
 assert.deepEqual(h.events,['shadowbox-load-error','shadowbox-ready']);
 const slow=harness(true);
 const pending=slow.engine.ensureTrainingBoxer();
 await flush();
 assert.equal(slow.timers.size,0,'legacy non-stream response mocks release header timers');
 assert.equal(slow.builds(),0);
 slow.release({body:{}});
 assert.equal(await pending,true);
 assert.equal(slow.builds(),1);
 console.log('Held headers expire and a shared attempt can retry; companion requests cancel after failure; legacy non-stream mock remains supported.');
})().catch(e=>{console.error(e);process.exitCode=1;});
