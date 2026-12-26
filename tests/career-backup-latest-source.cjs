'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.argv[2]),source=path.resolve(process.argv[3]),baseline=process.argv[4]==='baseline';
// Load exact career source in its own directory; a sparse local patch may
// need its unchanged dependency supplied from the checked-out baseline.
const fs=require('node:fs'),vm=require('node:vm');const moduleStub={exports:{}};
vm.runInNewContext(fs.readFileSync(source,'utf8'),{module:moduleStub,require:id=>require(path.join(root,id))},{filename:source});
const {CareerStore}=moduleStub.exports;
const makeStorage=()=>{const map=new Map();return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))};};
const storage=makeStorage(),seed=new CareerStore(storage),p=seed.create('Original boxer',false,'lion');
const stale=new CareerStore(storage),other=new CareerStore(storage),known=stale.export();
other.rename('Updated boxer');const award=other.award({id:'real-robe',profileId:p.id,species:'lion',mode:'rope',seconds:60,jumps:100,control:'play'});assert(award?.xp>0);other.create('Other boxer',false,'rabbit');
const oldData=JSON.stringify(stale.data),oldPersisted=stale.persisted,keys=JSON.stringify([...storage.map]);
const raw=stale.export(),result=JSON.parse(raw).data,expected=JSON.parse(other.export()).data;
const old=result.profiles.find(p0=>p0.id===p.id),latest=expected.profiles.find(p0=>p0.id===p.id);
assert.equal(JSON.stringify(stale.data),oldData);assert.equal(stale.persisted,oldPersisted);assert.equal(JSON.stringify([...storage.map]),keys);assert.equal(result.active,p.id);
console.log('export',JSON.stringify({profiles:result.profiles.length,name:old.name,xp:old.boxers.lion.xp,live:stale.current().name,expected:expected.profiles.length}));
if(baseline){assert.equal(result.profiles.length,1);assert.equal(old.name,'Original boxer');assert.equal(old.boxers.lion.xp,0);console.log('REPRODUCED: successful saved reward and second player missing from downloaded document');}
else{assert.equal(result.profiles.length,2);assert.equal(old.name,'Updated boxer');assert.equal(old.boxers.lion.xp,award.xp);assert.equal(JSON.stringify(old),JSON.stringify(latest));
 const recovered=new CareerStore(makeStorage());assert.equal(recovered.import(raw),2);assert.equal(recovered.data.profiles[0].boxers.lion.xp,award.xp);console.log('PASS: newest committed records with real reward, active editor stays unchanged and checksummed import succeeds');}
// Preserve a last-known valid local backup on read failure/corruption.
storage.map.set(stale.key,'invalid JSON');assert.equal(stale.export(),known);storage.getItem=()=>{throw Error('blocked');};assert.equal(stale.export(),known);
console.log('PASS: corrupt or unavailable disk does not erase otherwise exportable local recovery data');
