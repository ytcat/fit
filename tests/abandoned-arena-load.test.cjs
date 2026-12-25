'use strict';
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict'), path=require('node:path');
const root=process.argv[2]||path.join(__dirname,'..'),baseline=process.argv[3]==='baseline';
const html=fs.readFileSync(root+'/index.html','utf8'),src=html.slice(html.indexOf('      ensureTrainingBoxer(stillNeeded)'),html.indexOf('      useDefaultCoach()'));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const envFor=(shoulder=false)=>{
  let q={pending:[],aborts:0,events:[],coaches:0,arenas:0};
  const fetch=(url,{signal})=>new Promise((resolve,reject)=>{
    const req={url,signal,resolve:()=>resolve({ok:true,body:null,json:async()=>({body:{}})}),reject};
    signal.addEventListener('abort',()=>{q.aborts++;reject(new Error('AbortError'));},{once:true});
    q.pending.push(req);
  });
  const env={console:{error(){},warn(){}},setTimeout,clearTimeout,AbortController,URLSearchParams,location:{search:shoulder?'':'?shoulderSurface=v1'},
    document:{getElementById:()=>({textContent:''})},uiSay:x=>x,window:{dispatchEvent:e=>q.events.push(e.type)},
    CustomEvent:class{constructor(type){this.type=type}},fetch,LionCoach:class{constructor(){q.coaches++;this.root={}}},
    CoachRoster:class{static preferred(){return 'lion'}},TrainingArena:class{constructor(){q.arenas++}setTarget(){}}};
  const Engine=vm.runInNewContext('class Engine{constructor(){this.renderer={};this.targetMode="none"}useDefaultCoach(){} '+src+'}; Engine',env);
  return {e:new Engine(),q};
};
(async()=>{
 const {e,q}=envFor();let wanted=true;
 const first=e.ensureTrainingBoxer(()=>wanted);
 assert.equal(q.pending.length,3);
 wanted=false;await delay(600);
 console.log('ABANDONED BEFORE HEADERS',JSON.stringify({aborts:q.aborts,pending:!!e.trainingBoxerLoad,events:q.events,coaches:q.coaches}));
 if(baseline){
   assert.equal(q.aborts,0);assert.equal(!!e.trainingBoxerLoad,true);
   q.pending.forEach(r=>r.resolve());assert.equal(await first,false);
   console.log('REPRODUCED abandoned chooser did not cancel three in-flight requests');return;
 }
 assert.equal(q.aborts,3);assert(!e.trainingBoxerLoad);assert.deepEqual(q.events,[]);assert.equal(q.coaches,0);assert.equal(await first,false);
 const second=e.ensureTrainingBoxer(()=>true);assert.equal(q.pending.length,6);q.pending.slice(3).forEach(r=>r.resolve());assert.equal(await second,true);
 assert.equal(q.coaches,1);assert.equal(q.arenas,1);assert.deepEqual(q.events,['shadowbox-ready']);
 // Sharing must not cancel a legitimate, still-open consumer.
 const y=envFor();let a=true,b=true;
 const p1=y.e.ensureTrainingBoxer(()=>a),p2=y.e.ensureTrainingBoxer(()=>b);assert.equal(p1,p2);
 a=false;await delay(600);assert.equal(y.q.aborts,0);assert.equal(y.q.pending.length,3);
 y.q.pending.forEach(r=>r.resolve());assert.equal(await p2,true);assert.equal(y.q.coaches,1);assert.equal(await p1,true);
 // New demand that arrives while abort is being handled must wait for a fresh load, not be trapped in the aborted one.
 const z=envFor();let active=true,secondRequest;
 const a1=z.e.ensureTrainingBoxer(()=>active);
 z.q.pending[0].signal.addEventListener('abort',()=>{if(!secondRequest)secondRequest=z.e.ensureTrainingBoxer(()=>true);});
 active=false;await delay(600);assert(secondRequest);assert.equal(await a1,false);assert.equal(z.q.pending.length,6);
 z.q.pending.slice(3).forEach(r=>r.resolve());assert.equal(await secondRequest,true);assert.equal(z.q.coaches,1);assert.deepEqual(z.q.events,['shadowbox-ready']);
 const missed=envFor();assert.equal(await missed.e.ensureTrainingBoxer(()=>false),false);assert.equal(missed.q.pending.length,0);
 // Optional corrective transfer is also owned by the chooser and must not construct an arena after abandonment.
 const o=envFor(true);let still=true;
 const po=o.e.ensureTrainingBoxer(()=>still);o.q.pending.forEach(r=>r.resolve());
 for(let i=0;i<20&&o.q.pending.length<4;i++)await delay(10);
 assert.equal(o.q.pending.length,4);assert.match(o.q.pending[3].url,/shoulder-correctives/);
 still=false;await delay(600);assert.equal(await po,false);assert.equal(o.q.aborts,4);assert.equal(o.q.coaches,0);assert.deepEqual(o.q.events,[]);
 console.log('PASS idle abandonment, new retry, shared consumer, reentry during abort, no-demand entry, optional corrective abort');
})().catch(e=>{console.error(e);process.exitCode=1});
