'use strict';
/* A save must reach the store when the browser's lock service refuses (a frame without an origin) or never answers (a page iOS froze). */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
function store(locks){
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)},w={navigator:{locks},localStorage:storage,console,setTimeout:(f,ms)=>setTimeout(f,Math.min(ms,30)),clearTimeout,AbortController};w.window=w;
 const domain=require('../game-domain.js');w.GameDomain=domain;vm.runInNewContext(read('career-progress.js'),w);
 return {s:new w.CareerProgress.CareerStore(storage),m,seen:()=>new w.CareerProgress.CareerStore(storage)};
}
const good={request:async(n,o,f)=>{if(!f)f=o;return f({name:n});}},refused={request:async()=>{throw Error('SecurityError');}},throwing={request(){throw Error('SecurityError');}};
const frozen={request:(n,o)=>new Promise((r,j)=>o.signal.addEventListener('abort',()=>j(Error('AbortError'))))};
(async()=>{
 for(const [name,locks] of Object.entries({good,refused,throwing,frozen})){
  const {s,seen}=store(locks);await s.withWrite(()=>s.create('Leo'));assert.equal(seen().current()?.name,'Leo',name+': the player is saved');
  const r=await s.actionAsync({type:'school',name:'Row Gym',crest:'sun',philosophy:'balance'});assert.equal(r.ok,true,name+': '+r.error);assert.equal(seen().game().school.name,'Row Gym',name);
  const bad=await s.actionAsync({type:'no such thing'});assert.equal(bad.ok,false,name+': a refused action is still refused, once');assert.equal(s.writing,false,name);
 }
 console.log('PASS saves with a good, refused, throwing and frozen lock service');
})().catch(e=>{console.error(e);process.exit(1);});
