'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
global.THREE=require(path.join(root,'assets/vendor/three.min.js'));global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
global.localStorage={getItem:()=>null,setItem(){}};global.CustomEvent=class{};global.dispatchEvent=()=>{};
for(const f of ['boxing-routines.js','boxing-pose.js','boxing-input.js','boxing-footwear.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','character-roster.js','training-gear.js','career-drills.js']){
 const name=f==='career-drills.js'&&process.env.GOTR_MITT_MODE_OVERRIDE?process.env.GOTR_MITT_MODE_OVERRIDE:path.join(root,f);vm.runInThisContext(fs.readFileSync(name,'utf8'),{filename:name});
}
const data=JSON.parse(fs.readFileSync(path.join(root,'assets/models/coach-surface-v2.json')));data.rabbitBody=JSON.parse(fs.readFileSync(path.join(root,'assets/models/rabbit-surface-r78.json'))).body;
const c=new LionCoach(data),e={coach:c,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),targetMode:'none',animTime:0,isPlaying:true,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};e.demoModel=e.activeModel=c.root;e.scene.add(c.root);e.player=new BoxingInput(e);e.roster=new CoachRoster(e,data);e.arena=new TrainingArena(e,data);
function mount(species){
 e.targetMode='none';e.arena.setTarget('none');assert(e.roster.select(species));assert.equal(e.coach.species,species);
 e.animTime=0;e.player=new BoxingInput(e);e.targetMode='pads';e.arena.setTarget('pads');
}
function advance(seconds){
 const from=e.animTime,swings=[],hits=[],defences=[];let geometric=0;
 const d=e.arena.careerDrill,original=d.contactWithMitt;
 d.contactWithMitt=function(...args){const r=original.apply(this,args);if(r)geometric++;return r;};
 for(let i=1;i<=Math.round(seconds*60);i++){
  e.animTime=from+i/60;const f=e.arena.update(e.animTime);swings.push(...f.swings);hits.push(...f.contacts);if(f.defences)defences.push(f.defences);
 }
 d.contactWithMitt=original;
 return {swings:swings.map(x=>x.move),hits:hits.map(x=>({move:x.move,id:x.actionId,time:x.time,velocity:x.closingSpeed})),defences:sum(defences),geometric};
}
function sum(a){return a.reduce((x,y)=>x+y,0);}
for(const species of ['lion','rabbit']){
mount(species);
const auto=advance(2.15);
console.log('initial Auto events',JSON.stringify(auto),'seen',JSON.stringify([...e.arena.careerDrill.seen]));
assert.equal(auto.swings.length,2);assert.equal(auto.hits.length,2);assert.equal(e.player.serial,0);
const d=e.arena.careerDrill;
e.player.setEnabled(true);
assert.ok(e.player.press('jab'));assert.equal(e.player.current.id,1);
const manual=advance(1.0);
console.log('manual first punch id=1',JSON.stringify(manual),'seen',JSON.stringify([...d.seen]));
assert(manual.geometric>0,'real mitt collision must occur; never fake it');
if(baseline){assert.equal(manual.swings.length,0);assert.equal(manual.hits.length,0);console.log('REPRODUCED first real manual mitt jab disappears after Auto scored beat 1');}
else{assert.deepEqual(manual.swings,['jab']);assert.equal(manual.hits.length,1);assert.equal(manual.hits[0].move,'jab');assert.notEqual(manual.hits[0].id,auto.hits[1].id);assert.equal(e.arena.update(e.animTime).contacts.length,0);console.log('PASS same mounted mitt station, real first manual jab recorded once');}
assert.equal(d,e.arena.careerDrill);
// Reverse: a Play jab #1 must not consume the future Auto cross beat #1.
mount(species);e.player.setEnabled(true);assert.ok(e.player.press('jab'));assert.equal(e.player.current.id,1);
const first=advance(1.1);assert.equal(first.swings.length,1);assert.equal(first.hits.length,1);
e.player.setEnabled(false);
const reverse=advance(1.0);
console.log('manual to Auto beat=1 '+species,JSON.stringify(reverse));
assert(reverse.geometric>0,'actual Auto cross crosses the mitt');
if(baseline){assert.equal(reverse.swings.length,0);assert.equal(reverse.hits.length,0);}
else{assert.deepEqual(reverse.swings,['cross']);assert.equal(reverse.hits.length,1);assert.notEqual(reverse.hits[0].id,first.hits[0].id);assert.equal(e.arena.update(e.animTime).contacts.length,0);}
}
