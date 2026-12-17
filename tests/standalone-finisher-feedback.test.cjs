'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const env={window:{}};
for(const f of ['boxing-fight.js','finisher-ui.js'])vm.runInNewContext(fs.readFileSync(new URL('../'+f,require('node:url').pathToFileURL(__filename)),'utf8'),env);
const {BoxingFight,SuperPunchChallengeUI:UI}=env.window;
const actor='lion',foe='rabbit';
function fixture(){
 const m=new BoxingFight({seed:21,preset:'six',standaloneFight:true});m.setPlayer(actor);m.decide=()=>{};
 while(m.phase==='intro')m.advance(.05);
 return m;
}
function select(m,health=20){
 m.fighters[foe].condition=health;
 assert.equal(m.requestFinisher(actor),true);
 const row=[...m.finisherChallenge.sequence];
 assert.deepEqual(row,['jab','cross','cross','uppercut']);
 for(const move of row)assert.equal(m.requestPlayerMove({move}),true);
 while(!m.fighters[actor].action?.finisher)m.advance(.016);
 return m.fighters[actor].action;
}
const boundary=fixture();
for(const health of [20.001,0]){boundary.fighters[foe].condition=health;assert.equal(boundary.requestFinisher(actor),false);}
assert.equal(BoxingFight.standaloneFinisherHealth,20);
{
 const m=fixture();m.fighters[foe].condition=20;assert.equal(m.requestFinisher(actor),true);
 assert.equal(m.requestPlayerMove({move:'hook'}),true);
 assert.equal(UI.view(m,actor).status,'wrong');assert.equal(m.result,null);
}
{
 const m=fixture();m.fighters[foe].condition=20;assert.equal(m.requestFinisher(actor),true);
 for(let i=0;i<92;i++)m.advance(.05);
 assert.equal(UI.view(m,actor).status,'expired');assert.equal(m.result,null);
}
for(const blocked of [false,true]){
 const m=fixture(),a=select(m);
 if(blocked)m.contact({actor,action:a.id,part:'glove',speed:4,side:1});
 else while(m.fighters[actor].action===a)m.advance(.016);
 const status=blocked?'blocked':'missed';
 const feedback=UI.view(m,actor);assert.equal(feedback?.status,status);
 assert.equal(feedback.sequence.length,0);
 assert.equal(m.result,null);assert.equal(m.phase,'round');assert.equal(m.fighters[foe].condition,20);
 assert.equal(UI.view(m,foe),null);assert.equal(m.events.filter(e=>e.type==='finisher-miss').length,1);
 for(let i=0;i<100;i++)m.advance(.016);
 assert.equal(UI.view(m,actor),null,'feedback expires without any input');
 assert.equal(m.requestPlayerMove({move:'jab'}),true,'ordinary controls remain available');
}
{
 const m=fixture(),a=select(m);
 m.contact({actor,action:a.id,part:'head',speed:4,side:1});
 m.advance(.016);
 assert.equal(m.phase,'count');assert.equal(m.downActor,foe);assert.equal(m.result,null);
 assert.equal(UI.view(m,actor),null,'no miss message after a clean knockdown');
}
console.log('PASS exact 20% boundary, wrong combo, timeout, standalone block/miss notices, normal play, clean knockdown');
