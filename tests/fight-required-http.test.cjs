'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(process.env.GOTR_INDEX_SOURCE||path.join(__dirname,'../index.html'),'utf8');
const body=html.slice(html.indexOf('      ensureTrainingBoxer('),html.indexOf('      useDefaultCoach()'));
const names=['coach-surface','equipment-surfaces','rabbit-surface'];
async function exercise(failIndex){
 let release;
 const held=new Promise(r=>release=r);
 const first=new Set();
 const counts={errors:0,ready:0,builds:0,reads:0};
 const asset={ok:true,json:async()=>{counts.reads++;return {body:{}};}};
 const errors=[];
 const window={dispatchEvent(e){if(e.type==='shadowbox-load-error')counts.errors++;else if(e.type==='shadowbox-ready')counts.ready++;}};
 const scope={window,AbortController,setTimeout,clearTimeout,CoachRoster:class{static preferred(){return 'lion';}},TrainingArena:class{setTarget(){}},LionCoach:class{constructor(){counts.builds++;this.root={};}},URLSearchParams,location:{search:'?shoulderSurface=v1'},CustomEvent:class{constructor(type){this.type=type;}},
 document:{getElementById:()=>({})},uiSay:()=>'',console:{error(e){errors.push(e.message);}},
 async fetch(url){
  const idx=names.findIndex(n=>url.includes(n));
  assert.notEqual(idx,-1);
  if(first.has(idx))return asset;
  first.add(idx);
  if(idx===failIndex)return {ok:false,status:503};
  if(idx===(failIndex+1)%3)return held;
  return asset;
 }};
 const Engine=vm.runInNewContext('(class Engine { get renderer(){return true;} useDefaultCoach(){}\n'+body+'})',scope);
 const e=new Engine();
 try{
  const rejected=e.ensureTrainingBoxer();
  const outcome=await Promise.race([rejected,new Promise(r=>setImmediate(()=>r('still waiting')))]);
  assert.equal(outcome,false,names[failIndex]+' failure should surface with unrelated request still held');
  assert.deepEqual(counts,{errors:1,ready:0,builds:0,reads:0});
  assert.equal(e.trainingBoxerLoad,null);
  assert.match(errors[0],/unavailable/);
  assert.equal(await e.ensureTrainingBoxer(),true);
  assert.deepEqual(counts,{errors:1,ready:1,builds:1,reads:3});
 }finally{release(asset);}
}
(async()=>{for(let i=0;i<names.length;i++)await exercise(i);console.log('All 3 required HTTP failures permit retry without waiting on held companion response.');})().catch(e=>{console.error(e);process.exitCode=1;});
