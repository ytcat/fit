'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
const ctx=vm.createContext({console,window:{},Math});
for(const file of ['boxing-fight.js','burst-ui.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const {BoxingFight,BurstUI}=ctx.window;
function make(){
 const m=new BoxingFight({standaloneFight:true,preset:'six'});m.setPlayer('lion');m.decide=()=>{};
 while(m.phase==='intro')m.advance(.05);
 m.fighters.lion.burst.charge=1;m.fighters.rabbit.condition=15;return m;
}
function check(m,locked){
 const state=m.burstState('lion'),view=BurstUI.view(state);
 assert.equal(state.charge,1);assert.equal(view.fill,1);
 assert.equal(state.status,locked&&!baseline?'recover':'ready');assert.equal(view.enabled,!locked||baseline);
 return {state:state.status,charge:state.charge,enabled:view.enabled};
}
const a=make();check(a,false);assert.equal(a.requestFinisher('lion'),true);
const challenge=check(a,true);assert.equal(a.requestBurst('lion'),false);
a.cancelFinisherChallenge('lion');check(a,false);assert.equal(a.requestBurst('lion'),true);
const b=make();assert.equal(b.requestFinisher('lion'),true);
for(const move of ['jab','cross','cross','uppercut'])b.acceptFinisherInput('lion',move);
assert.ok(b.fighters.lion.finisher.order);
const committed=check(b,true);assert.equal(b.requestBurst('lion'),false);
b.advance(.5);assert.ok(b.fighters.lion.action?.finisher);
const active=check(b,true);assert.equal(b.requestBurst('lion'),false);
for(let i=0;i<160&&b.fighters.lion.action?.finisher;i++)b.advance(1/60);
assert.ok(!b.fighters.lion.action?.finisher);
const after=check(b,false);assert.equal(b.requestBurst('lion'),true);
console.log(baseline?'REPRODUCED':'PASS',JSON.stringify({challenge,committed,active,after}));
