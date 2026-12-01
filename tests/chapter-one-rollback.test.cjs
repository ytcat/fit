'use strict';
const assert=require('node:assert/strict'), {execFileSync}=require('node:child_process'), vm=require('node:vm'), path=require('node:path');
const root=path.resolve(__dirname,'..'),base='0cb6dbe0b36cd91d187de2358c7eeae2831ab009';
const sources=new Map();
function source(key){
 if(!sources.has(key))sources.set(key,execFileSync('git',['show',base+':'+key],{cwd:root,encoding:'utf8'}));
 return sources.get(key);
}
function previousStore(bridge=false){
 const modules=new Map();
 function load(key){
  if(bridge&&key==='adventure-progress.js')return require('../adventure-progress.js');
  if(modules.has(key))return modules.get(key).exports;
  const m={exports:{}};modules.set(key,m);
  const raw=source(key);
  if(key.endsWith('.json'))return m.exports=JSON.parse(raw);
  const req=child=>child.startsWith('.')?load(path.posix.normalize(path.posix.join(path.posix.dirname(key),child))):require(child);
  vm.runInThisContext('(function(require,module,exports){'+raw+'\n})',{filename:'v2.19/'+key})(req,m,m.exports);
  return m.exports;
 }
 return load('career-progress.js').CareerStore;
}
const {CareerStore}=require('../career-progress.js'),A=require('../adventure-progress.js'),S=require('../adventure/story-flow.js');
const disk=(initial=[])=>({data:new Map(initial),getItem(k){return this.data.get(k)||null;},setItem(k,v){this.data.set(k,v);}});
global.APP_VERSION={number:'2.20.0',channel:'live'};
const current=new CareerStore(disk());current.create('Disposable rollback test');
const complete=(s)=>{
 if(s.event){const r=current.gameAction({type:'adventure',adventure:'story',step:s.id,outcome:s.id==='first_brick'?'lost':'won'});assert.ok(r.ok,r.error);}
 else{const m=A.missions.find(x=>x.id===s.id),r=current.gameAction({type:'adventure',adventure:'mission',missionId:s.id,measured:m.thresholds[0]});assert.ok(r.ok,r.error);}
};
for(const s of S.all(1).slice(0,-1))complete(s);
assert.ok(A.level(current.game())<5);
const result=current.gameAction({type:'adventure',adventure:'boss',bossId:'brick',won:true});assert.ok(result.ok,result.error);
assert.equal(current.game().adventure.bosses.brick.free,false);
const raw=current.storage?.getItem?.(current.key);
assert.ok(raw,'source profile serialized');
const record=JSON.parse(raw), bytes=new Map([[current.key,raw]]);
assert.match(source('version.js'),/number:'2\.19\.0'/);
global.APP_VERSION={number:'2.19.0',channel:'live'};
const untouched=disk(bytes), Raw=previousStore();
const old=new Raw(untouched);
assert.ok(old.error||old.current()?.id!==current.current().id,'plain 2.19 cannot understand new story progress');
assert.equal(untouched.getItem(current.key),raw,'raw rehearsal used an isolated copy and did not replace the serialized save');
const local=disk(bytes), Bridge=previousStore(true), previous=new Bridge(local);
assert.equal(previous.error||'','');
assert.equal(previous.current().id,current.current().id);
assert.deepEqual(previous.game().adventure,current.game().adventure);
assert.deepEqual(previous.game().ledger,current.game().ledger);
assert.equal(local.getItem(current.key),raw,'rollback compatibility leaves newer save bytes intact');
global.APP_VERSION={number:'2.20.0',channel:'live'};
const restored=new CareerStore(local);
assert.equal(restored.error||'','');assert.equal(A.bossWon(restored.game(),'brick'),true);assert.equal(S.state(restored.game(),1).complete,true);
assert.deepEqual(JSON.parse(local.getItem(current.key)),record);
delete global.APP_VERSION;
console.log('2.19 rollback rehearsal: previous app boots and preserves this 2.20 profile with the save compatibility bridge.');
