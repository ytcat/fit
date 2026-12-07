'use strict';
const assert=require('node:assert/strict'),{CareerStore}=require('../career-progress.js'),Flow=require('../adventure/story-flow.js'),Adventure=require('../adventure-progress.js');
global.APP_VERSION={channel:'dev'};
const saved=new Map(),db=new CareerStore({getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)});
const profile=db.create('Disposable Chapter One Skip Matrix',false,'lion',true);
const ids=Flow.chapters[1].steps.filter(s=>!s.side).map(s=>s.id);
assert.deepEqual(ids.filter(id=>id!=='clean_gym'),Adventure.dreamSteps,'test visits every main Chapter 1 story step');
const submit=()=>{const id=Flow.state(db.game(),1).current?.id;return id;};
for(const [i,id] of ids.entries()){
 assert.equal(submit(),id,'expected current before '+id);
 const before=JSON.stringify(db.game()),cash=db.wallet().coins;
 const action={type:'adventure-dev-complete',profile:profile.id,id,confirmed:true};
 assert.ok(!db.gameAction({...action,confirmed:false}).ok,id+' needs explicit confirmation');
 assert.ok(!db.gameAction({...action,profile:'not-the-active-profile'}).ok,id+' belongs to the current save');
 assert.equal(JSON.stringify(db.game()),before,'non-confirmation must not change progress');
 const first=db.gameAction(action);assert.ok(first.ok,JSON.stringify({id,first}));
 assert.equal(db.wallet().coins,cash,id+' does not award currency');
 assert.equal(db.current().id,profile.id,id+' keeps the same profile');
 assert.equal(submit(),ids[i+1],id+' leads to its authored successor');
 const after=JSON.stringify(db.game());db.gameAction(action);
 assert.equal(JSON.stringify(db.game()),after,id+' repeat cannot duplicate progress');
}
assert.ok(Adventure.chapterOpen(db.game(),2,false),'the finale makes Chapter 2 available');
console.log('PASS confirmed DEV skips for all '+ids.length+' Chapter 1 progressions without profile drift or a payout');
