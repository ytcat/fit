'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
global.THREE=require(process.cwd()+'/assets/vendor/three.min.js');global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
global.localStorage={getItem:()=>null,setItem(){}};global.CustomEvent=class{};global.dispatchEvent=()=>{};
global.EQUIPMENT_SURFACES=JSON.parse(fs.readFileSync('assets/models/equipment-surfaces-r76.json'));
for(const f of ['boxing-routines.js','boxing-input.js','avatar-detail.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','character-roster.js','super-punch-film.js','sunday-punch.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json'));data.rabbitBody=JSON.parse(fs.readFileSync('assets/models/rabbit-surface-r78.json')).body;
const c=new LionCoach(data),e={coach:c,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),targetMode:'none',animTime:0,isPlaying:false,technique:'combo',currentAnim:'one_two',fitCameraToModel(){}};
e.demoModel=e.activeModel=c.root;e.scene.add(c.root);e.player=new BoxingInput(e);e.roster=new CoachRoster(e,data);e.arena=new TrainingArena(e,data);
const ids=['sunday_punch','thunder_cross','cyclone_hook'];

// Starting-health fixture is 16 (still disabled). Real swept punch must open it.
for(let seed=0;seed<3;seed++){
 global.location={search:'?ringlab=6&finish=cyclone_hook'};
 e.player.setEnabled(true);e.fightOptions={preset:'quick',standaloneFight:true,seed};e.career={onFight(){},fightOptions:()=>({careerActor:'lion',finishers:['sunday_punch'],careerEntry:{id:'fixture'}})};
 e.arena.setTarget('fight');const v=e.arena.fightView,m=v.match,y=m.playerActor,o=y==='lion'?'rabbit':'lion';
 e.camera.position.set(0,2.1,7);e.camera.lookAt(0,1.3,0);
 v.update(3.14);assert.equal(m.fighters[o].condition,100);
 m.fighters[o].condition=16;m.fighters[o].next=100;m.fighters[o].action=null;
 v.controlTravel.positions[y].set(-.825,0,0);v.controlTravel.positions[o].set(.825,0,0);v.controlTravel.steps={};v.footPlants={};v.pose();v.distanceGuide();
 assert.equal(m.finisherState(y).status,'healthy');assert.ok(m.requestPlayerMove({move:'cross',target:'body',input:'cross'}));
 let t=3.15;
 for(; t<4.65;t+=1/60)v.update(t);
 console.log('legal-opening',seed,m.fighters[o].condition,m.manualGap,m.finisherState(y).status);assert.ok(m.fighters[o].condition<=15&&m.fighters[o].condition>0);
 assert.ok(m.requestFinisher(y));const seq=m.finisherChallenge.sequence.slice(),before=m.totals[y].thrown;
 assert.ok(e.player.press(seq[0]==='jab'?'cross':'jab'));assert.equal(m.finisherChallengeFeedback.status,'wrong');assert.equal(m.totals[y].thrown,before);assert.equal(m.fighters[y].burst.used,0);
 for(;t<5.75;t+=1/60)v.update(t);
 assert.ok(m.requestFinisher(y));for(const k of m.finisherChallenge.sequence.slice())assert.ok(e.player.press(k));
 for(;t<11&&!m.result;t+=1/60)v.update(t);
 assert.equal(m.result?.finisher,ids[seed]);assert.equal(m.fighters[y].burst.used,0);
 assert.ok(m.events.some(x=>x.type==='contact'&&x.actor===y&&x.finisher===ids[seed]&&x.part==='head'&&x.legal));
 const film=SundayPunch.filmFor(v,y);console.log('success',seed,m.result.finisher,film.camera,film.celebrate);
}

// Negative controls: query parameters cannot enable standalone rules in stories,
// change health at the bell, or turn an unowned move into an unlocked move.
for(const opts of [{preset:'quick',place:'gym'},{preset:'quick',scriptFirstBrick:true},{preset:'quick',cupEntry:{}},{preset:'quick'}]){
 e.fightOptions={seed:17,...opts};e.player.setEnabled(true);e.career=null;e.arena.setTarget('fight');
 const v=e.arena.fightView,m=v.match;
 assert.equal(v.distanceLab,null);assert.equal(v.ring.scale.x,1);assert.ok(!m.finisherLab);
 assert.equal(m.snapshot().health.rabbit,100);assert.equal(m.finisherState('lion').status,'none');
}
