'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),file=path.join(root,'career-interface.js'),baseline=process.argv[3]==='baseline';
global.THREE=require(path.join(root,'assets/vendor/three.min.js'));global.window=global;
const canvas=()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})});
global.document={createElement:canvas};
global.localStorage={getItem:()=>null,setItem(){}};global.CustomEvent=class{};global.dispatchEvent=()=>{};
for(const f of ['boxing-routines.js','boxing-pose.js','boxing-input.js','boxing-footwear.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','character-roster.js','training-gear.js','career-drills.js'])vm.runInThisContext(fs.readFileSync(path.join(root,f),'utf8'),{filename:f});
const data=JSON.parse(fs.readFileSync(path.join(root,'assets/models/coach-surface-v2.json')));
data.rabbitBody=JSON.parse(fs.readFileSync(path.join(root,'assets/models/rabbit-surface-r78.json'))).body;
const c=new LionCoach(data),e={coach:c,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),targetMode:'none',animTime:0,isPlaying:true,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};
e.demoModel=e.activeModel=c.root;e.scene.add(c.root);e.player=new BoxingInput(e);e.roster=new CoachRoster(e,data);e.arena=new TrainingArena(e,data);
class El {constructor(){this.children=[];this.listeners={};this.classList={toggle(){}};this.dataset={};this.style={};}append(...ns){this.children.push(...ns);}prepend(n){this.children.unshift(n);}after(n){this.children.push(n)}setAttribute(){}addEventListener(k,f){this.listeners[k]=f;}showModal(){}remove(){}}
const els=new Map(),node=id=>{if(!els.has(id))els.set(id,new El());return els.get(id);};
const doc={readyState:'complete',createElement:()=>new El(),querySelector:node,getElementById:id=>{for(const n of els.values()){const walk=v=>v.id===id?v:v.children.map(walk).find(Boolean);const x=walk(n);if(x)return x;}return node(id);},body:new El()};
const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
const {CareerStore}=require(path.join(root,'career-progress.js'));const seeded=new CareerStore(storage);seeded.create('Shadowboxing clock fixture');
const events=[];
const ctx={app:{lang:'en',engine:e},localStorage:storage,document:doc,setInterval(){},setTimeout(){},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},addEventListener(){},dispatchEvent:event=>events.push(event)};ctx.window=ctx;
for(const f of ['game-world.js','game-tournament.js','game-domain.js','career-progress.js'])vm.runInNewContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});vm.runInNewContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
const api=e.career;
function mount(){
 e.targetMode='none';e.animTime=0;e.practiceTiming='random';e.practiceSeed=1;e.technique='jab';e.arena.setTarget('none');
 doc.getElementById('startTraining').onclick();assert.equal(e.player.enabled,true);assert(api.active);
}
function reset(){api.finish();e.animTime=0;e.player=new BoxingInput(e);mount();}
function step(n){const rows=[];for(let i=0;i<n;i++){
 e.animTime+=1/60;const f=e.arena.update(e.animTime,e.technique,e.currentAnim);
 const before=api.active.attempts;api.onFrame(f,1/60);
 rows.push({index:f.frame.index,manual:!!f.frame.manual,phase:f.frame.phase,move:f.frame.move,swings:f.swings.length,attempts:api.active.attempts-before});
 }return rows;}
const sum=(rows,k)=>rows.reduce((n,x)=>n+x[k],0);
function sameRound(id,wallet,seconds){
 assert.equal(api.active.id,id);assert.equal(api.active.profileId,seeded.current().id);
 assert.equal(api.store.wallet().coins,wallet);assert(Math.abs(api.active.seconds-seconds)<1e-8);
 assert.equal(api.active.hits,0);assert.equal(api.active.control,'coach');
}
mount();const firstId=api.active.id,firstWallet=api.store.wallet().coins;
e.player.setEnabled(false);const auto=step(59);assert.equal(auto.at(-1).index,1);assert.equal(sum(auto,'swings'),2);assert.equal(api.active.attempts,2);
e.player.setEnabled(true);assert.equal(e.player.press('jab'),true);
const manual=step(12);assert(manual.every(x=>x.manual&&x.index===1&&x.move==='jab'));assert(manual.some(x=>x.phase>=.22&&x.phase<.60));
assert.equal(sum(manual,'swings'),baseline?0:1);assert.equal(sum(manual,'attempts'),baseline?0:1);
e.player.setEnabled(false);const repeat=step(4);assert(repeat.every(x=>!x.manual&&x.index===1));assert.equal(sum(repeat,'attempts'),0);
assert.equal(api.active.attempts,baseline?2:3);sameRound(firstId,firstWallet,75/60);
console.log('AUTO-PLAY-RETURN',JSON.stringify({auto:sum(auto,'attempts'),manual:sum(manual,'attempts'),oldBeatRepeat:sum(repeat,'attempts'),total:api.active.attempts}));
reset();const secondId=api.active.id,secondWallet=api.store.wallet().coins;
assert.equal(e.player.press('jab'),true);const lead=step(12);assert.equal(sum(lead,'attempts'),1);assert(lead.every(x=>x.manual&&x.index===1));
e.player.setEnabled(false);const coach=step(47);assert.equal(coach.at(-1).index,1);
assert.equal(sum(coach.filter(x=>x.index===0),'attempts'),1);assert.equal(sum(coach.filter(x=>x.index===1),'attempts'),baseline?0:1);
assert.equal(api.active.attempts,baseline?2:3);sameRound(secondId,secondWallet,59/60);
console.log('PLAY-AUTO',JSON.stringify({manual:sum(lead,'attempts'),auto:sum(coach,'attempts'),total:api.active.attempts}));
console.log(baseline?'REPRODUCED equal numeric solo beat suppresses a real independent swing':'PASS independent solo clocks count real authored and manual swings once, with old beat and timer preserved');
