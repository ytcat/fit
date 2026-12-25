'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const base=process.env.BASE||path.resolve(__dirname,'..');const source=fs.readFileSync(path.join(base,'boxing-input.js'),'utf8');
const window={},env={window};vm.runInNewContext(source,env,{filename:'boxing-input.js'});
const {BoxingInput}=window;
const fixture=()=>{
 const e={animTime:0,isPlaying:true,targetMode:'speed',coach:{species:'lion'},arena:{mode:'speed',previousTime:0}},p=e.player=new BoxingInput(e);
 p.setEnabled(true);const frame=t=>{e.arena.previousTime=t;return p.frame(t)};
 const snap=()=>({current:p.current?{input:p.current.input,combo:p.current.combo?.id??null}:null,queue:Array.from(p.queue,x=>x.input),sequence:p.sequence()?{id:p.sequence().id,step:p.sequence().step,total:p.sequence().total}:null});
 return {p,frame,snap};
};
{
 const q=fixture();assert(q.p.press('combo_speed_alternate'));const before=q.snap();
 assert.equal(before.current.input,'tap_lead');assert.equal(before.queue.length,3);assert.equal(before.sequence.id,'combo_speed_alternate');
 const rejected=q.p.press('triple_lead');const after=q.snap();console.log(JSON.stringify({before,rejected,after}));
 assert.equal(rejected,false);assert.deepEqual(after,before,'refused manual Triple tap must not tear down an active combo');
 const commands=[];let last=null;
 for(let i=0;i<200;i++){const f=q.frame(i*.01);if(q.p.current&&q.p.current.id!==last){commands.push(q.p.current.input);last=q.p.current.id;}}
 assert.deepEqual(commands,['tap_lead','tap_rear','tap_lead','tap_rear'],'original complete combo still executes');
}
{
 const q=fixture();assert(q.p.press('combo_speed_alternate'));
 assert(q.p.press('tap_rear'),'accepted manual command can still deliberately interrupt');
 const after=q.snap();console.log('ACCEPTED OVERRIDE',JSON.stringify(after));assert.equal(after.sequence,null);assert.equal(after.current.combo,null);assert.deepEqual(after.queue,['tap_rear']);
}
{
 const q=fixture();assert(q.p.press('triple_lead'),'idle Triple input remains accepted');assert.equal(q.p.queue.length,2);
 assert.equal(q.p.press('tap_rear'),false,'bounded non-combo queue remains unchanged');assert.equal(q.p.queue.length,2);
}
console.log('PASS rejected Triple keeps running Speed combo, accepted manual override and idle Triple still work');

