const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const THREE=require('../assets/vendor/three.min.js');
const calls=[],pending=new Map();let seq=0;
const context=vm.createContext({THREE,console,window:{
 StoryCast:{rig(id){calls.push(id);return {root:new THREE.Group()};}},DreamPose:{}
},document:{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})},
 setTimeout(callback){const id=++seq;pending.set(id,callback);return id;},
 clearTimeout(id){pending.delete(id);}
});
vm.runInContext(readFileSync('fight-corner.js','utf8'),context);
const create=rounds=>context.window.FightCorner.create({match:{rounds},cast:new THREE.Group(),coaches:{},engine:{}});
const drain=()=>{for(const [id,cb] of [...pending]){pending.delete(id);cb();}};
const disposed=create(2);
assert.equal(pending.size,1);
disposed.dispose();
drain();
assert.deepEqual(calls,[],'exiting a bout before corner prewarm must not build any unused rigs');
assert.equal(disposed.root.parent,null);
const one=create(1);
assert.equal(pending.size,0,'one round does not prewarm the corners');
one.dispose();
const continuing=create(2);
drain();
assert.deepEqual(calls,['bruno','brick'],'an active multi-round bout still prewarms both cornermen');
assert.equal(continuing.cornermen().lion.id,'bruno');
assert.equal(continuing.cornermen().rabbit.id,'brick');
continuing.dispose();
