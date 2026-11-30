const assert=require('node:assert/strict'), {CareerStore}=require('../career-progress.js');
const writes=new Map();let fail=false;
const st={getItem:k=>writes.get(k),setItem:(k,v)=>{if(fail&&k==='ringfighter-career-v1')throw Error('write failure');writes.set(k,v);}};
(async()=>{
const store=new CareerStore(st), first=store.create('שחקן',false,'rabbit'), other=store.create('Other',false,'lion');
assert.ok(store.select(first.id));store.gameAction({type:'school',name:'First School',crest:'sun',philosophy:'balance'});
st.setItem('player-walk-saved:'+first.id,'{"x":20,"z":33}');
st.setItem('shadowbox-language','he');
const orig=JSON.stringify(store.current()), unrelated=JSON.stringify(store.data.profiles[1]);
const fresh=await store.withWrite(()=>store.forkAdventure());
assert.notEqual(fresh.id,first.id);assert.equal(fresh.name,first.name);assert.equal(fresh.species,'rabbit');assert.equal(fresh.scopedStory,true);
assert.notEqual(fresh.game.school.name,'First School');assert.deepEqual(fresh.game.history,[]);
assert.equal(JSON.stringify(store.data.profiles[0]),orig);assert.equal(JSON.stringify(store.data.profiles[1]),unrelated);
assert.equal(st.getItem('shadowbox-language'),'he');
assert.equal(st.getItem('player-walk-saved:'+first.id),'{"x":20,"z":33}');
assert.equal(store.rename(fresh.name).id,fresh.id);
assert.throws(()=>store.create(first.name));
const reload=new CareerStore(st);assert.equal(reload.current().id,fresh.id);assert.ok(reload.select(first.id));assert.equal(reload.game().school.name,'First School');
const snapshot=JSON.stringify(reload.data);fail=true;
assert.throws(()=>reload.forkAdventure());
assert.equal(JSON.stringify(reload.data),snapshot);assert.equal(reload.current().id,first.id);
const fs=require('node:fs'),vm=require('node:vm'), Core=require('../adventure/free-walk/free-walk-core.js');
const win={FreeWalkCore:Core,ringfighterGame:{store:{current:()=>({id:first.id})}}};
const body=fs.readFileSync('adventure/free-walk/free-walk.js','utf8'),i=body.lastIndexOf('})();');
const stored=new Map([[Core.saveKey(first.id),JSON.stringify({x:20,z:33,ry:.42})]]);
vm.runInNewContext(body.slice(0,i)+'window.positionTest=(r,t)=>{run=r;return startState(t);};'+body.slice(i),{
 window:win,document:{readyState:'loading',addEventListener(){}},localStorage:{getItem:k=>stored.get(k)||null}
});
const town={targets:{bus_stop:{x:1,z:4},bruno:{x:8,z:14}},grid:{allowed:(x,z)=>x!==99, nearest:(x,z)=>({x,z})}};
const due={from:'bus_stop',to:'bruno'};
assert.equal(win.positionTest({opts:{resumePosition:true},walk:due},town).x,20,'explicit Continue resumes last valid position');
assert.equal(win.positionTest({opts:{},walk:due},town).x,1,'ordinary due film walk keeps its departure');
stored.set(Core.saveKey(first.id),JSON.stringify({x:99,z:1}));
assert.equal(win.positionTest({opts:{resumePosition:true},walk:due},town).x,1,'invalid stored point falls back to normal story departure');
console.log('PASS new save uses separate profile ID, exact name, original/unrelated saves, and rollback on storage failure');
})().catch(e=>{console.error(e);process.exitCode=1;});
