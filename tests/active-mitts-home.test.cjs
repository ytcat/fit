'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
global.THREE=require(path.join(root,'assets/vendor/three.min.js'));global.window=global;global.dispatchEvent=()=>{};global.CustomEvent=class{};global.localStorage={getItem:()=>null,setItem(){}};
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,key)=>key==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
global.EQUIPMENT_SURFACES=JSON.parse(fs.readFileSync(path.join(root,'assets/models/equipment-surfaces-r76.json'),'utf8'));
for(const file of ['boxing-routines.js','boxing-pose.js','boxing-input.js','boxing-footwear.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','character-roster.js','training-gear.js','career-drills.js'])vm.runInThisContext(fs.readFileSync(path.join(root,file),'utf8'),{filename:file});
const data=JSON.parse(fs.readFileSync(path.join(root,'assets/models/coach-surface-v2.json')));data.rabbitBody=JSON.parse(fs.readFileSync(path.join(root,'assets/models/rabbit-surface-r78.json'))).body;
const coach=new LionCoach(data,{species:'lion'}),e={coach,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),targetMode:'pads',animTime:0,isPlaying:true,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};
e.demoModel=e.activeModel=coach.root;e.scene.add(coach.root);e.player=new BoxingInput(e);e.roster=new CoachRoster(e,data);const arena=e.arena=new TrainingArena(e,data);
let finishes=0,shown=0,closed=0,adventure=[],built=0;
e.career={finish:()=>{finishes++;}};
global.app={engine:e,updatePlayBtnText(){}};
global.gotrBoot={mode:()=> 'train',adventure:p=>adventure.push(p)};
global.ringfighterGame={activity:true,modalTab:null,store:{current:()=>({id:'fixture-player'})},close(){closed++;},home(){throw Error('must not enter Adventure from resume');}};
const prior=new WeakMap(),make=TrainingGear.mitt;
TrainingGear.mitt=(c,side)=>{const hand=c.joints['hand'+side],vis=hand.children.filter(n=>!n.isBone).map(n=>[n,n.visible]);const prop=make(c,side);prior.set(prop,vis);if(side==='L')built++;return prop;};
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
 // The trainer rig and leather grain are deliberately cached; only the focus mitts own these resources.
 for(const root of drill.mitts)root.traverse(n=>{if(n.isMesh){gs.add(n.geometry);for(const m of Array.isArray(n.material)?n.material:[n.material]){ms.add(m);if(m.bumpMap)ts.add(m.bumpMap);}}});
 for(const g of gs)g.addEventListener('dispose',()=>counts.g++);
 for(const m of ms)m.addEventListener('dispose',()=>counts.m++);
 for(const t of ts)if(!sharedTextures.has(t)){sharedTextures.add(t);t.addEventListener('dispose',()=>sharedDisposals++);}
 assert.equal(ts.size,1,'real shared leather grain texture');assert(gs.size>2&&ms.size>2);
 for(const mitt of drill.mitts){assert(mitt.parent===mitt.userData.hand);assert(prior.get(mitt).some(([n,was])=>was),'real visible trainer hand meshes');assert(prior.get(mitt).every(([n])=>!n.visible),'mitt owns visibility while attached');}
 assert.equal(drill.trainer.root.parent,drill.root);
 let trainerDisposals=0;
 const trainerResources=new Set();drill.trainer.root.traverse(n=>{if(n.isMesh&&!drill.mitts.some(p=>{for(let q=n;q;q=q.parent)if(q===p)return true;return false;})){trainerResources.add(n.geometry);for(const m of Array.isArray(n.material)?n.material:[n.material])trainerResources.add(m);}});
 for(const r of trainerResources)r.addEventListener('dispose',()=>trainerDisposals++);
 return {drill,counts,expected:{g:gs.size,m:ms.size},textures:ts,trainerDisposals:()=>trainerDisposals};
};
const retired=q=>({attached:!!q.drill.root.parent,trainerAttached:!!q.drill.trainer.root.parent,props:q.drill.mitts.filter(g=>g.parent).length,restored:q.drill.mitts.every(g=>prior.get(g).every(([n,was])=>n.visible===was)),disposed:{...q.counts},trainerDisposals:q.trainerDisposals()});
const checkRetired=q=>{assert.deepEqual(retired(q),{attached:false,trainerAttached:false,props:0,restored:true,disposed:q.expected,trainerDisposals:0});assert.equal(sharedDisposals,0);};
(async()=>{
 arena.setTarget('pads');const first=track(arena.careerDrill);const trainer=first.drill.trainer;assert.equal(trainer.species,'rabbit');assert.equal(built,1);
 await returnHome();const state={target:e.targetMode,mode:arena.mode,hasDrill:!!arena.careerDrill,...retired(first),built,sharedDisposals};
 console.log('REAL MITTS SOURCE HOME',JSON.stringify(state));assert.equal(e.targetMode,'pads');assert.equal(ringfighterGame.activity,false);
 if(baseline){assert.equal(arena.mode,'pads');assert.equal(arena.careerDrill,first.drill);assert.equal(state.props,2);assert(state.attached&&state.trainerAttached);assert.deepEqual(state.disposed,{g:0,m:0});assert.equal(state.restored,false);console.log('REPRODUCED actual mitt station and props retained on Home');return;}
 assert.equal(arena.mode,'none');assert.equal(arena.careerDrill,null);checkRetired(first);
 assert.equal(arena.padTrainers.rabbit,trainer,'cached trainer is deliberately retained');assert.equal(e.coach,coach);assert.equal(e.coach.root.parent,e.scene);
 arena.update(0,'guard','one_two');assert.equal(arena.careerDrill,null);assert.equal(built,1);
 await resumeHome();assert.equal(arena.mode,'pads');assert.equal(built,2);assert(arena.careerDrill!==first.drill);assert.equal(arena.careerDrill.trainer,trainer);
 const second=track(arena.careerDrill);assert.deepEqual(second.textures,first.textures,'shared gear texture survives and is reused');
 await returnHome();checkRetired(second);assert.equal(arena.careerDrill,null);
 assert.equal(e.roster.select('rabbit'),true);assert.equal(e.coach.species,'rabbit');assert.equal(e.targetMode,'pads');assert.equal(arena.mode,'none');assert.equal(arena.careerDrill,null);assert.equal(built,2);
 await resumeHome();assert.equal(arena.mode,'pads');assert.equal(built,3);const third=track(arena.careerDrill);assert.equal(third.drill.trainer.species,'lion');await returnHome();checkRetired(third);
 assert.equal(sharedDisposals,0);console.log('PASS mitts Home disposal, hand visibility restoration, shared textures and cached trainer preserved, profile switch stays parked and Escape restores selected station');
})().catch(e=>{console.error(e);process.exitCode=1});
