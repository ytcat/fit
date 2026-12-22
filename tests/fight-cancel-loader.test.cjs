'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(process.env.GOTR_INDEX_SOURCE||path.join(__dirname,'../index.html'),'utf8');
const body=html.slice(html.indexOf('      ensureTrainingBoxer('),html.indexOf('      useDefaultCoach()'));
function pair(holdBody=false){
 let release,releaseBody;
 const bodyGate=new Promise(r=>releaseBody=r);
 const held=new Promise(r=>release=r);let builds=0,fetches=0,reads=0,ready=0,errors=0;
 const window={dispatchEvent(e){if(e.type==='shadowbox-ready')ready++;else errors++;}};
 const scope={window,AbortController,setTimeout,clearTimeout,CoachRoster:class {static preferred(){return 'lion';}},TrainingArena:class{setTarget(){}},LionCoach:class{constructor(){builds++;this.root={};}},URLSearchParams,location:{search:'?shoulderSurface=v1'},CustomEvent:class{constructor(type){this.type=type;}},
  document:{getElementById:()=>({})},uiSay:()=>'',console:{error(){}},
  fetch:()=>{fetches++;return held.then(ok=>({ok,json:async()=>{reads++;if(holdBody)await bodyGate;return {body:{}};}}));}};
 const Engine=vm.runInNewContext('(class Engine { get renderer(){return true;} useDefaultCoach(){}\n'+body+'})',scope);
 return {e:new Engine(),release,releaseBody,stats:()=>({builds,fetches,reads,ready,errors})};
}
(async()=>{
 let open=true, f=pair();
 const abandoned=f.e.ensureTrainingBoxer(()=>open);open=false;f.release(true);
 assert.equal(await abandoned,false);
 assert.deepEqual(f.stats(),{builds:0,fetches:3,reads:0,ready:0,errors:0});
 assert.equal(f.e.trainingBoxerLoad,null);
 // Same engine must be able to start a genuinely new demand.
 assert.equal(await f.e.ensureTrainingBoxer(),true);
 assert.deepEqual(f.stats(),{builds:1,fetches:6,reads:3,ready:1,errors:0});
 open=true;f=pair();
 const a=f.e.ensureTrainingBoxer(()=>open);open=false;
 const b=f.e.ensureTrainingBoxer();
 assert.equal(a,b,'an active training demand adopts the existing load');
 f.release(true);assert.equal(await b,true);
 assert.deepEqual(f.stats(),{builds:1,fetches:3,reads:3,ready:1,errors:0});
 open=true;f=pair(true);
 const late=f.e.ensureTrainingBoxer(()=>open);
 f.release(true);
 await new Promise(setImmediate);
 assert.equal(f.stats().builds,0);
 assert.equal(f.stats().reads,1);
 open=false;f.releaseBody();
 assert.equal(await late,false);
 assert.equal(f.stats().builds,0);
 assert.equal(f.stats().ready,0);
 open=true;f=pair();
 const failed=f.e.ensureTrainingBoxer(()=>open);
 open=false;f.release(false);
 assert.equal(await failed,false);assert.equal(f.stats().errors,0);
 f=pair();const realError=f.e.ensureTrainingBoxer();f.release(false);
 assert.equal(await realError,false);assert.equal(f.stats().errors,1);
 console.log('Abandoned Fight skips assembly; same engine retries, shares active demand, and preserves normal errors.');
})().catch(e=>{console.error(e);process.exitCode=1;});
