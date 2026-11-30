'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),vm=require('node:vm'),path=require('node:path');
const {CareerStore}=require('../career-progress.js'),domain=require('../game-domain.js');
const root=path.resolve(__dirname,'..'),base='ce9162fe8341fcd826bae3e025fbc5360769c874';
const saved=key=>execFileSync('git',['show',base+':'+key],{cwd:root,encoding:'utf8'});
// Execute the previous release's actual CommonJS sources and all their local
// dependencies, not a copy of today's validator or a modified fixture.
const modules=new Map();
function old(key){
 if(modules.has(key))return modules.get(key).exports;
 const m={exports:{}};modules.set(key,m);
 if(key.endsWith('.json'))return m.exports=JSON.parse(saved(key));
 const requireOld=child=>child.startsWith('.')?old(path.posix.normalize(path.posix.join(path.posix.dirname(key),child))):require(child);
 vm.runInThisContext('(function(require,module,exports){'+saved(key)+'\n})',{filename:'v2.04/'+key})(requireOld,m,m.exports);
 return m.exports;
}
assert.match(saved('version.js'),/number:'2\.04'/);
const prior=old('game-domain.js'),PreviousStore=old('career-progress.js').CareerStore;
const skus=[['gloves','delivery-glove-oxblood'],['belt','belt_midnight']];
assert.deepEqual(domain.catalog,prior.catalog,'2.05 must preserve every 2.04 item definition');
function disk(){return {data:new Map(),getItem(k){return this.data.get(k)||null;},setItem(k,v){this.data.set(k,v);}};}
for(const channel of ['dev','live']){
 const storage=disk();global.APP_VERSION={number:'2.05',channel};
 const current=new CareerStore(storage);current.create('Otto rollback player');
 for(let i=0;i<4;i++)assert.ok(current.award({id:'otto-rollback-'+i,profileId:current.current().id,species:'lion',mode:'heavy',seconds:60,hits:30,attempts:40}));
 for(const [slot,id] of skus){
  assert.ok(current.gameAction({type:'buy',itemId:id}).ok);
  assert.ok(current.gameAction({type:'equip',slot,itemId:id}).ok);
 }
 const raw=storage.getItem(current.key),coins=channel==='dev'?140:79;
 assert.equal(current.wallet().coins,coins);
 global.APP_VERSION={number:'2.04',channel};
 const previous=new PreviousStore(storage);
 assert.equal(previous.error||'','');
 assert.equal(previous.current().id,current.current().id);
 assert.equal(previous.wallet().coins,coins);
 assert.deepEqual(previous.game().inventory,current.game().inventory);
 assert.deepEqual(previous.game().equipment,current.game().equipment);
 assert.deepEqual(previous.game().ledger,current.game().ledger);
 assert.equal(storage.getItem(current.key),raw,'old boot does not rewrite or recover over the original save bytes');
 assert.equal(previous.gameAction({type:'equip',slot:'gloves',itemId:'gloves_default'}).ok,true);
 assert.equal(previous.gameAction({type:'equip',slot:'gloves',itemId:skus[0][1]}).ok,true,'2.04 also re-equips purchased stock');
 global.APP_VERSION={number:'2.05',channel};
 const forward=new CareerStore(storage);
 assert.equal(forward.error||'','');assert.equal(forward.wallet().coins,coins);
 assert.deepEqual(forward.game().equipment,current.game().equipment);
}
delete global.APP_VERSION;
console.log('Otto 2.05 free/paid purchases both boot and re-equip in exact 2.04; forward reload keeps both items, ledger and balance.');
