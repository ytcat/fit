'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),file=process.argv[3]||path.join(root,'career-interface.js'),baseline=process.argv[4]==='baseline';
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
// Fresh round, authored Auto beat 1 has started but not yet connected.
mount();
let round=api.active.id,f=advance(.55);
assert.equal(f.speedDrill.index,1);assert.equal(api.active.attempts,2);assert.equal(api.active.hits,1);assert.equal(e.player.serial,0);
e.player.setEnabled(true);assert(e.player.press('tap_lead'));assert.equal(e.player.current.id,1);
let manual=runFrames(30,'manual',1);
assert(manual.frames>10);assert.equal(manual.contacts,1,'actual geometric collision, not an injected hit');
assert.equal(manual.attempts,baseline?0:1);assert.equal(api.active.attempts,baseline?2:3);assert.equal(api.active.hits,2);assert.equal(api.active.id,round);
console.log('AUTO → PLAY same numeric id',JSON.stringify({manual,attempts:api.active.attempts,hits:api.active.hits}));
assert.equal(api.active.profileId,seeded.current().id);
// Reverse: the first fresh manual tap is already counted and lands at the
// stationary bag; authored Auto beat 1 is independently an attempt.
reset();round=api.active.id;e.player.setEnabled(true);assert(e.player.press('tap_lead'));assert.equal(e.player.current.id,1);
f=advance(.55);assert.equal(api.active.attempts,1);assert.equal(api.active.hits,1);
e.player.setEnabled(false);const first=step();
assert.equal(first.f.speedDrill.index,1);assert.equal(first.f.frame.rest,false);assert.equal(first.delta,baseline?0:1);
const steady=runFrames(5,'auto',1);assert.equal(steady.attempts,0);
assert.equal(api.active.attempts,baseline?1:2);assert.equal(api.active.id,round);
console.log('PLAY → AUTO same numeric id',JSON.stringify({firstAttempt:first.delta,steady,attempts:api.active.attempts,hits:api.active.hits}));
// Switching back to an already-counted Auto beat must not re-count it
// merely because a manual command was registered in between.
reset();round=api.active.id;f=advance(.48);
assert.equal(f.speedDrill.index,1);assert.equal(api.active.attempts,2);
e.player.setEnabled(true);assert(e.player.press('tap_lead'));assert.equal(step().delta,baseline?0:1);
e.player.setEnabled(false);const returnAuto=step();assert.equal(returnAuto.f.speedDrill.index,1);assert.equal(returnAuto.delta,0,'returning to the previously counted beat contributes no new attempt');
console.log('AUTO → PLAY → SAME AUTO BEAT',JSON.stringify({delta:returnAuto.delta,attempts:api.active.attempts,hits:api.active.hits}));
console.log(baseline?'REPRODUCED independent manual/Auto attempts lost at equal numeric index':'PASS both independent clocks counted once, same Auto beat return not double-counted');
