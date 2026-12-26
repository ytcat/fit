'use strict';
// Exact CareerStore A/B: a profile reference captured by a queued UI action
// must be checked against the freshly read document, not the old object.
const assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.argv[2]),mode=process.argv[3];assert(['baseline','candidate'].includes(mode));
const {CareerStore}=require(path.join(root,'career-progress.js'));
const map=new Map();let writes=0;
const shared={getItem:k=>map.get(k)??null,setItem:(k,v)=>{writes++;map.set(k,String(v));},removeItem:k=>map.delete(k)};
const local=new CareerStore(shared),a=local.create('Queue QA',false,'lion'),other=local.create('Other QA',false,'rabbit');
assert(local.select(a.id));const old=local.current(),expectedGame=JSON.stringify(local.game()),expectedOther=JSON.stringify(local.data.profiles.find(p=>p.id===other.id));
const remote=new CareerStore(shared);assert(remote.setSpecies('rabbit'));assert(local.refresh(a.id));
assert.equal(old.species,'lion');assert.equal(local.current().species,'rabbit');assert.notEqual(old,local.current());
const result=local.setSpecies('lion',old),saved=new CareerStore(shared),actual=saved.current().species;
assert.equal(result,true);assert.equal(actual,mode==='baseline'?'rabbit':'lion');assert.equal(local.current().id,a.id);assert.equal(saved.current().id,a.id);
assert.equal(JSON.stringify(saved.game()),expectedGame);assert.equal(JSON.stringify(saved.data.profiles.find(p=>p.id===other.id)),expectedOther);
console.log('QUEUED FIGHTER',JSON.stringify({mode,old:old.species,afterRefresh:'rabbit',requested:'lion',result,persisted:actual,profile:a.id}));
if(mode==='candidate'){
 const before=writes;assert(local.setSpecies('lion',{id:a.id,species:'rabbit'}));assert.equal(writes,before,'already persisted choice must not rewrite the career');
 assert.equal(local.setSpecies('lion',{id:'missing',species:'lion'}),false,'missing profile cannot return a false success');
 console.log('PASS fresh saved fighter equals request; no wallet/progress side effects or redundant write');
}else console.log('REPRODUCED: stale pre-queue fighter object returns success without persisting the selected fighter');
