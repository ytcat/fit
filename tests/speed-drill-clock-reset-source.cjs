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
const {CareerStore}=require(path.join(root,'career-progress.js'));const seeded=new CareerStore(storage);seeded.create('Speed recovery fixture');
const events=[];
const ctx={app:{lang:'en',engine:e},localStorage:storage,document:doc,setInterval(){},setTimeout(){},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},addEventListener(){},dispatchEvent:event=>events.push(event)};ctx.window=ctx;
for(const f of ['game-world.js','game-tournament.js','game-domain.js','career-progress.js'])vm.runInNewContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});vm.runInNewContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
const api=e.career;
function mount(){e.targetMode='speed';e.animTime=0;e.player.setEnabled(false);e.practiceTiming='random';e.practiceSeed=1;e.technique='speedbag';e.speedDrill='alternating';e.arena.setTarget('speed');doc.getElementById('startTraining').onclick();assert.equal(e.player.enabled,true);assert(api.active);e.player.setEnabled(false);assert.equal(api.active.control,'coach');}
function step(dt=1/60){e.animTime+=dt;const f=e.arena.update(e.animTime,e.technique,e.currentAnim);const before=api.active.attempts;api.onFrame(f,dt);return {f,delta:api.active.attempts-before};}
function reset(){if(api.active)api.finish();e.targetMode='none';e.arena.setTarget('none');e.player=new BoxingInput(e);mount();}
function advance(t){let f;while(e.animTime<t-1e-9){f=step().f;}return f;}
function runFrames(n,kind,index){
 let contacts=0,attempts=0,frames=0;
 for(let i=0;i<n;i++){const {f,delta}=step();attempts+=delta;contacts+=f.contacts.length;
  if(!f.frame.rest&&f.speedDrill.index===index&&!!f.frame.manual===(kind==='manual'))frames++;
 }
 return {contacts,attempts,frames};
}

// Select a new speed-bag drill in the same timed round. The station
// reset cancels the old stroke and starts a new authored beat zero.
mount();
const session=api.active.id,wallet=api.store.wallet().coins,first=step();
assert.equal(first.f.speedDrill.index,0);assert.equal(first.delta,1);
assert.equal(api.active.hits,0);
const before={seconds:api.active.seconds,attempts:api.active.attempts,pending:api.active.pendingSwings.speedbag};
assert.equal(before.pending,1);
e.speedDrill='lead';e.animTime=0;e.arena.setTarget('speed');
const retired=api.active.pendingSwings.speedbag||0;assert.equal(retired,baseline?1:0);
assert.equal(api.active.seconds,before.seconds);assert.equal(api.active.attempts,1);
const after=step();
assert.equal(after.f.speedDrill.index,0);assert.equal(after.delta,baseline?0:1);
assert.equal(api.active.attempts,baseline?1:2);assert.equal(api.active.id,session);
assert.equal(api.active.profileId,seeded.current().id);assert.equal(api.store.wallet().coins,wallet);
const steady=runFrames(8,'auto',0);assert.equal(steady.attempts,0);
assert.equal(api.active.attempts,baseline?1:2);
console.log('DRILL CLOCK RESET',JSON.stringify({before,retired,newBeatAttempts:after.delta,steady,attempts:api.active.attempts,session:api.active.id}));
console.log(baseline?'REPRODUCED new speed-bag clock suppressed at repeated authored beat zero':'PASS independent reset clock counted once; original timed round, elapsed time and totals preserved');
// Stronger case: the original beat zero already landed; its pending
// count is exhausted. The new drill's actual bag contact must count.
reset();
const landedFrame=advance(.333);
assert.equal(landedFrame.speedDrill.index,0);assert.equal(api.active.attempts,1);
assert.equal(api.active.hits,1);assert.equal(api.active.pendingSwings.speedbag,0);
const landedSession=api.active.id,landedBefore=api.active.seconds;
e.speedDrill='lead';e.animTime=0;e.arena.setTarget('speed');
const landed=runFrames(20,'auto',0);
assert.equal(landed.contacts,1,'new drill must actually land against bag');
assert.equal(landed.attempts,baseline?0:1);
assert.equal(api.active.hits,baseline?1:2);
assert.equal(api.active.attempts,baseline?1:2);
assert.equal(api.active.id,landedSession);assert.equal(api.active.profileId,seeded.current().id);
assert(Math.abs(api.active.seconds-landedBefore-20/60)<1e-8);
console.log('LANDED DRILL RESET',JSON.stringify({realContact:landed.contacts,newAttempt:landed.attempts,attempts:api.active.attempts,hits:api.active.hits,session:api.active.id}));
