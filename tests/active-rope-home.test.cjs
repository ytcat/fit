'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
global.THREE=require(path.join(root,'assets/vendor/three.min.js'));global.window=global;global.dispatchEvent=()=>{};global.CustomEvent=class{};global.localStorage={getItem:()=>null,setItem(){}};
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,key)=>key==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
global.EQUIPMENT_SURFACES=JSON.parse(fs.readFileSync(path.join(root,'assets/models/equipment-surfaces-r76.json'),'utf8'));
for(const file of ['boxing-routines.js','boxing-pose.js','boxing-input.js','boxing-footwear.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','character-roster.js','training-gear.js','career-drills.js'])vm.runInThisContext(fs.readFileSync(path.join(root,file),'utf8'),{filename:file});
const data=JSON.parse(fs.readFileSync(path.join(root,'assets/models/coach-surface-v2.json')));data.rabbitBody=JSON.parse(fs.readFileSync(path.join(root,'assets/models/rabbit-surface-r78.json'))).body;
const coach=new LionCoach(data,{species:'lion'}),e={coach,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),targetMode:'rope',animTime:0,isPlaying:true,technique:'guard',currentAnim:'one_two',ropeDrill:'alternating',fitCameraToModel(){}};
e.demoModel=e.activeModel=coach.root;e.scene.add(coach.root);e.player=new BoxingInput(e);e.roster=new CoachRoster(e,data);const arena=e.arena=new TrainingArena(e,data);
let finishes=0,shown=0,closed=0,adventure=[],built=0;
e.career={finish:()=>{finishes++;}};
global.app={engine:e,updatePlayBtnText(){}};
global.gotrBoot={mode:()=> 'train',adventure:p=>adventure.push(p)};
global.ringfighterGame={activity:true,modalTab:null,store:{current:()=>({id:'fixture-player'})},close(){closed++;},home(){throw Error('must not enter Adventure from resume');}};
const prior=new WeakMap(),make=TrainingGear.ropeGrip;
TrainingGear.ropeGrip=(c,side)=>{const hand=c.joints['hand'+side],vis=hand.children.filter(n=>!n.isBone).map(n=>[n,n.visible]);const prop=make(c,side);prior.set(prop,vis);if(side==='L')built++;return prop;};
const menu=fs.readFileSync(path.join(root,'main-menu.js'),'utf8'),ret=menu.slice(menu.indexOf('  async function returnToMainMenu(){'),menu.indexOf('  function options({walk=')),resume=menu.slice(menu.indexOf('  async function resume() {'),menu.indexOf('  async function enter(mode'));
assert(ret.length>30&&resume.length>30);
const {returnHome,resumeHome}=new Function('window','onShow',`
 let dialog={open:true},view='home',entryEpoch=0;
 const store=()=>window.ringfighterGame.store,prepareEntry=async()=>true;
 const show=()=>{onShow();dialog={open:true};return true;};
 const close=()=>{dialog.open=false;};
 ${ret}
 ${resume}
 return {returnHome:returnToMainMenu,resumeHome:resume};`)(global,()=>shown++);
let sharedDisposals=0;const sharedTextures=new Set(),track=drill=>{
 const gs=new Set(),ms=new Set(),ts=new Set(),counts={g:0,m:0};
 for(const root of [drill.root,...drill.grips])root.traverse(n=>{if(n.isMesh){gs.add(n.geometry);for(const m of Array.isArray(n.material)?n.material:[n.material]){ms.add(m);if(m.bumpMap)ts.add(m.bumpMap);}}});
 for(const g of gs)g.addEventListener('dispose',()=>counts.g++);
 for(const m of ms)m.addEventListener('dispose',()=>counts.m++);
 for(const t of ts)if(!sharedTextures.has(t)){sharedTextures.add(t);t.addEventListener('dispose',()=>sharedDisposals++);}
 assert.equal(ts.size,2,'real shared cord and leather grain textures');assert(gs.size>2&&ms.size>2);
 for(const grip of drill.grips){assert(grip.parent===grip.userData.hand);assert(prior.get(grip).some(([n,was])=>was),'real visible boxing hand meshes');assert(prior.get(grip).every(([n])=>!n.visible),'rope owns visibility while rig grips attached');}
 return {drill,counts,expected:{g:gs.size,m:ms.size},textures:ts};
};
const retired=q=>({attached:!!q.drill.root.parent,props:q.drill.grips.filter(g=>g.parent).length,restored:q.drill.grips.every(g=>prior.get(g).every(([n,was])=>n.visible===was)),disposed:{...q.counts}});
const checkRetired=q=>{assert.deepEqual(retired(q),{attached:false,props:0,restored:true,disposed:q.expected});assert.equal(sharedDisposals,0);};
(async()=>{
 arena.setTarget('rope');const first=track(arena.careerDrill);assert.equal(first.drill.exercise,'alternating');assert.equal(built,1);
 e.ropeTrick={kind:'double',start:10};e.pendingRopeTrick={kind:'double',start:11};
 await returnHome();const state={target:e.targetMode,mode:arena.mode,hasDrill:!!arena.careerDrill,...retired(first),built,sharedDisposals,boost:e.ropeTrick};
 console.log('REAL ROPE SOURCE HOME',JSON.stringify(state));assert.equal(e.targetMode,'rope');assert.equal(ringfighterGame.activity,false);
 if(baseline){assert.equal(arena.mode,'rope');assert.equal(arena.careerDrill,first.drill);assert.equal(state.props,2);assert(state.attached);assert.deepEqual(state.disposed,{g:0,m:0});assert.equal(state.restored,false);console.log('REPRODUCED actual rope station and hand grips retained on Home');return;}
 assert.equal(arena.mode,'none');assert.equal(arena.careerDrill,null);checkRetired(first);assert.equal(e.ropeTrick,null);assert.equal(e.pendingRopeTrick,null);assert.equal(e.ropeDrill,'alternating');
 assert.equal(e.coach,coach);assert.equal(e.coach.root.parent,e.scene);
 arena.update(0,'guard','one_two');assert.equal(arena.careerDrill,null);assert.equal(built,1);
 await resumeHome();assert.equal(arena.mode,'rope');assert.equal(built,2);assert(arena.careerDrill!==first.drill);assert.equal(arena.careerDrill.exercise,'alternating');
 const second=track(arena.careerDrill);assert.deepEqual(second.textures,first.textures,'shared gear textures survive and are reused');
 await returnHome();checkRetired(second);assert.equal(arena.careerDrill,null);
 assert.equal(e.roster.select('rabbit'),true);assert.equal(e.coach.species,'rabbit');assert.equal(e.targetMode,'rope');assert.equal(arena.mode,'none');assert.equal(arena.careerDrill,null);assert.equal(built,2);
 await resumeHome();assert.equal(arena.mode,'rope');assert.equal(built,3);const third=track(arena.careerDrill);assert.equal(third.drill.exercise,'alternating');await returnHome();checkRetired(third);
 assert.equal(sharedDisposals,0);console.log('PASS rope Home disposal, glove restoration, shared textures preserved, fresh chosen exercise, profile switch stays parked and Escape restores it');
})().catch(e=>{console.error(e);process.exitCode=1});
