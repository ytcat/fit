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
 setTimeout(cb,ms){assert.ok(ms===45000||ms===150,'unexpected timer '+ms);const k=Symbol();timers.set(k,{cb,ms});return k;},clearTimeout(k){timers.delete(k);},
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
 const count=ms=>[...timers.values()].filter(t=>t.ms===ms).length;
 const fire=ms=>{const matching=[...timers].filter(([,t])=>t.ms===ms);assert.equal(matching.length,1);const [k,t]=matching[0];timers.delete(k);t.cb();};
 return {engine:new Engine(),timers,signals,events,release,count,fire,builds:()=>builds};
}
(async()=>{
 const h=harness(false);let open=true;
 const a=h.engine.ensureTrainingBoxer(()=>open);
 const b=h.engine.ensureTrainingBoxer();open=false;
 assert.equal(a,b,'training adopts active Fight attempt');
 await flush();
 assert.equal(h.signals.length,3);
 assert.equal(h.count(45000),1,'only the request still missing headers has a deadline timer');
 assert.equal(h.count(150),1,'the shared in-flight load has one demand-owner poll');
 assert.equal(h.timers.size,2);
 h.fire(150); // Training is still waiting for the abandoned Fight chooser's shared request.
 assert.equal(h.count(150),1,'demand poll re-arms while Training still owns the load');
 assert.equal(h.count(45000),1,'ownership poll does not replace or reset the request deadline');
 assert.deepEqual(h.signals.map(s=>s.aborted),[false,false,false]);
 assert.deepEqual(h.events,[]);
 assert.equal(h.builds(),0);
 h.fire(45000);
 assert.equal(h.signals[2].aborted,true,'the missing rabbit headers cause the deadline abort');
 assert.deepEqual(h.signals.slice(0,2).map(s=>s.aborted),[false,false],'companions are not aborted until failed load unwinds');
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
 assert.equal(slow.count(45000),0,'legacy non-stream response mocks release header timers');
 assert.equal(slow.count(150),1,'body awaiting completion still has the demand-owner poll');
 assert.equal(slow.timers.size,1);
 slow.fire(150);
 assert.equal(slow.count(150),1);
 assert.deepEqual(slow.signals.map(s=>s.aborted),[false,false,false]);
 assert.equal(slow.builds(),0);
 slow.release({body:{}});
 assert.equal(await pending,true);
 assert.equal(slow.builds(),1);
 assert.equal(slow.timers.size,0,'both deadline and demand-owner timers clear on success');
 const idle=harness(false);let wanted=true;
 const abandoned=idle.engine.ensureTrainingBoxer(()=>wanted);
 await flush();
 assert.equal(idle.count(45000),1);
 assert.equal(idle.count(150),1);
 wanted=false;
 idle.fire(150); // No other mode adopted this attempt.
 assert.deepEqual(idle.signals.map(s=>s.aborted),[true,true,true],'last-owner poll aborts all companion requests before their header deadline');
 assert.equal(await abandoned,false);
 assert.equal(idle.timers.size,0);
 assert.deepEqual(idle.events,[],'an intentional idle abort is not a load error');
 assert.equal(idle.builds(),0);
 console.log('Held headers expire and a shared attempt can retry; companion requests cancel after failure; legacy non-stream mock remains supported; last-owner poll aborts only abandoned loads.');
})().catch(e=>{console.error(e);process.exitCode=1;});
