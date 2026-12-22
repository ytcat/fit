'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {CallDrill}=require('../adventure/story/call-core.js');
const source=fs.readFileSync(process.env.POWER_METER_SOURCE||path.join(__dirname,'../power-meter.js'),'utf8');
const world={window:{app:{lang:'en'}}};
vm.runInNewContext(source,world);
const {PowerMeter,power}=world.window.PowerMeter;
const local={en:['Last','Best','Power'],he:['אחרון','שיא','עוצמה'],ru:['Удар','Рекорд','Сила']};
for(const [lang,[last,best,heading]] of Object.entries(local)){
 world.window.app.lang=lang;
 const g=Object.create(PowerMeter.prototype);
 const aria={};
 Object.assign(g,{engine:{arena:{mode:'heavy'}},mode:'heavy',lang,corners:{},fightKey:null,gauge:{setAttribute:(k,v)=>{aria[k]=v;}},text:{},label:{}});
 for(const [move,impactBelow,impactAt,mark] of [['uppercut',49.47,49.50,45],['jab',52.79,52.80,48]]){
  const drill=new CallDrill('bag');
  drill.deck=[[move],[move]];
  drill.step(.1);for(let i=0;i<12;i++)drill.step(.1);
  assert.deepEqual(drill.call.seq,[move]);
  assert.equal(drill.input(move),'hit');
  const hit={actor:'lion',receiver:'heavy',kind:'bag',move,impulse:impactBelow};
  const weak=power(hit,'heavy');
  assert.ok(Math.round(weak*100)===mark&&weak<mark/100);
  assert.equal(drill.bagContact(hit,weak),true);
  assert.equal(drill.value,0);
  assert.equal(drill.flash.why,'soft');
  world.window.AdventureOldTown={run:{id:'night_bag',caller:drill,ended:false}};
  g.last=g.best=weak;
  g.writeText();
  assert.equal(g.text.textContent,`${last} ${mark-1} · ${best} ${mark-1}`);
  assert.equal(aria['aria-label'],heading+': '+g.text.textContent);
  world.window.AdventureOldTown.run.ended=true;
  g.paint();
  assert.equal(g.text.textContent,`${last} ${mark} · ${best} ${mark}`);
  world.window.AdventureOldTown.run.ended=false;
  g.paint();
  assert.equal(g.text.textContent,`${last} ${mark-1} · ${best} ${mark-1}`);
  for(let i=0;i<7;i++)drill.step(.1);
  assert.equal(drill.input(move),'hit');
  hit.impulse=impactAt;
  const clean=power(hit,'heavy');
  assert.equal(drill.bagContact(hit,clean),true);
  assert.equal(drill.value,1);
  g.last=g.best=clean;g.writeText();
  assert.equal(g.text.textContent,`${last} ${mark} · ${best} ${mark}`);
  world.window.AdventureOldTown.run={id:'other',caller:drill};g.last=g.best=weak;g.paint();
  assert.equal(g.text.textContent,`${last} ${mark} · ${best} ${mark}`);
 }
}
console.log('Night Bag exact Uppercut/Jab thresholds, text/ARIA and mode changes in EN/HE/RU; scoring and other modes unchanged.');
