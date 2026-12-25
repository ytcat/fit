'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
global.THREE=require(path.join(root,'assets/vendor/three.min.js'));global.window=global;global.dispatchEvent=()=>{};
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,key)=>key==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
global.EQUIPMENT_SURFACES=JSON.parse(fs.readFileSync(path.join(root,'assets/models/equipment-surfaces-r76.json'),'utf8'));
for(const file of ['boxing-routines.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-arena.js','career-drills.js','character-roster.js'])
 vm.runInThisContext(fs.readFileSync(path.join(root,file),'utf8'),{filename:file});
const data=JSON.parse(fs.readFileSync(path.join(root,'assets/models/coach-surface-v2.json')));data.rabbitBody=JSON.parse(fs.readFileSync(path.join(root,'assets/models/rabbit-surface-r78.json'))).body;
const coach=new LionCoach(data,{species:'lion'}),
 e={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),coach,animTime:0,technique:'guard',currentAnim:'one_two',targetMode:'dummy',isPlaying:true,fitCameraToModel(){}};
e.demoModel=coach.root;e.scene.add(coach.root);
const arena=e.arena=new TrainingArena(e,data);e.roster=new CoachRoster(e,data);
let built=0;
const makeDummy=arena.dummy;arena.dummy=function(){built++;return makeDummy.call(this);};
arena.setTarget('dummy');
let finishes=0,shown=0,closed=0,adventure=[];
e.career={finish:()=>{finishes++;}};
global.app={engine:e,updatePlayBtnText(){}};
global.gotrBoot={mode:()=> 'train',adventure:p=>adventure.push(p)};
global.ringfighterGame={activity:true,modalTab:null,store:{current:()=>({id:'fixture-player'})},close(){closed++;},home(){throw Error('must not enter Adventure from resume');}};
const menu=fs.readFileSync(path.join(root,'main-menu.js'),'utf8');
const ret=menu.slice(menu.indexOf('  async function returnToMainMenu(){'),menu.indexOf('  function options({walk='));
const resume=menu.slice(menu.indexOf('  async function resume() {'),menu.indexOf('  async function enter(mode'));
assert(ret.length>30&&resume.length>30);
const {returnHome,resumeHome}=new Function('window','onShow',`
 let dialog={open:true},view='home',entryEpoch=0;
 const store=()=>window.ringfighterGame.store,prepareEntry=async()=>true;
 const show=()=>{onShow();dialog={open:true};return true;};
 const close=()=>{dialog.open=false;};
 ${ret}
 ${resume}
 return {returnHome:returnToMainMenu,resumeHome:resume};`)(global,()=>shown++);
function countDummy(dummy){
 const soft=dummy.userData.soft,counts={g:0,m:0,t:0};
 soft.geometry.addEventListener('dispose',()=>counts.g++);
 soft.material.addEventListener('dispose',()=>counts.m++);
 soft.material.bumpMap.addEventListener('dispose',()=>counts.t++);
 return counts;
}
const first=arena.models.dummy,disposed=countDummy(first);
let sharedDisposed=0,templateDisposed=0;arena.dark.addEventListener('dispose',()=>sharedDisposed++);TrainingArena.dummySculpt.addEventListener('dispose',()=>templateDisposed++);
const snap=()=>({target:e.targetMode,arenaMode:arena.mode,cached:!!arena.models.dummy,attached:!!first.parent,built,disposed:{...disposed},species:e.coach.species,sharedDisposed,templateDisposed,activity:ringfighterGame.activity});
(async()=>{
 await returnHome();const home=snap();
 console.log('ACTUAL HOME CALLBACK + REAL DUMMY',JSON.stringify(home));
 assert.equal(home.target,'dummy','last training station selection remains dummy');assert.equal(home.species,'lion');assert.equal(home.activity,false);assert.equal(shown,1);assert.equal(finishes,1);assert.equal(closed,1);assert.deepEqual(adventure,[null]);
 if(baseline){assert.equal(home.arenaMode,'dummy');assert.equal(home.cached,true);assert.equal(home.attached,true);assert.deepEqual(home.disposed,{g:0,m:0,t:0});console.log('REPRODUCED active dummy remains allocated and mounted behind Home');return;}
 assert.equal(home.arenaMode,'none');assert.equal(home.cached,false);assert.equal(home.attached,false);assert.deepEqual(home.disposed,{g:1,m:1,t:1});assert.equal(home.sharedDisposed,0);assert.equal(home.templateDisposed,0);
 assert.equal(e.coach.root.parent,e.scene);assert.equal(e.coach,coach);
 // Engine's Home draw gate must precede arena updates; logical target alone cannot create geometry.
 const index=fs.readFileSync(path.join(root,'index.html'),'utf8'),animate=index.slice(index.indexOf('      animate() {'),index.indexOf('    /* TRILINGUAL AUDIO ENGINE */'));
 assert(animate.indexOf('dialog.first-menu[open]')>0&&animate.indexOf('dialog.first-menu[open]')<animate.indexOf('this.arena.update'));
 // Even if a non-rendering consumer calls the underlying arena update with the last logical dummy target,
 // the parked arena uses its own mode and must remain safe and not reconstruct an inactive dummy.
 arena.update(0,'guard','one_two');assert.equal(built,1);assert.equal(arena.models.dummy,undefined);
 await resumeHome();assert.equal(e.targetMode,'dummy');assert.equal(arena.mode,'dummy');assert.equal(built,2);assert(arena.models.dummy!==first);assert.equal(arena.models.dummy.parent,arena.group);assert.equal(ringfighterGame.activity,true);assert.equal(e.coach,coach);
 const newDummy=arena.models.dummy,newD=countDummy(newDummy);
 await returnHome();assert.equal(built,2);assert.equal(arena.models.dummy,undefined);assert.deepEqual(newD,{g:1,m:1,t:1});
 // Switching to a different profile invokes this actual shared roster selection
 // while Home is still open. It must not remount the inactive logical target.
 assert.equal(e.roster.select('rabbit'),true);const switched=e.coach;
 assert.equal(switched.species,'rabbit');assert.equal(e.targetMode,'dummy');
 console.log('ROSTER SWITCH DURING HOME',JSON.stringify({target:e.targetMode,mode:arena.mode,built,cached:!!arena.models.dummy,species:e.coach.species}));
 assert.equal(arena.mode,'none');assert.equal(built,2);assert.equal(arena.models.dummy,undefined);
 await resumeHome();assert.equal(e.coach,switched);assert.equal(arena.mode,'dummy');assert.equal(built,3);assert(arena.models.dummy!==newDummy);
 await returnHome();assert.equal(arena.models.dummy,undefined);assert.equal(built,3);
 // Explicit reselection (the ordinary Training entry's returnToGym action) restores the chosen target again.
 arena.setTarget(e.targetMode);assert.equal(arena.mode,'dummy');assert.equal(built,4);assert.equal(e.coach,switched);
 // An already inactive dummy is released as before; the roster-owned sparring partner is not demounted.
 const third=arena.models.dummy,thirdD=countDummy(third);
 e.targetMode='rabbit';arena.setTarget('rabbit');const partner=arena.models.rabbit;ringfighterGame.activity=true;
 await returnHome();assert.equal(e.targetMode,'rabbit');assert.equal(arena.mode,'rabbit');assert.equal(arena.models.rabbit,partner);assert.equal(partner.parent,arena.group);assert.equal(arena.models.dummy,undefined);assert.deepEqual(thirdD,{g:1,m:1,t:1});assert.equal(sharedDisposed,0);assert.equal(templateDisposed,0);
 console.log('PASS active dummy resources dispose on Home, no hidden reconstruction, resume creates fresh same station/species, profile switch stays parked, shared assets preserved, other active stations unaffected');
})().catch(e=>{console.error(e);process.exitCode=1});

