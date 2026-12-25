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
mount();
const round=api.active.id,rows=[];let contacts=0,activeStarts=0,restStarts=0,lastRest=false;
for(let i=1;i<=180;i++){
 const {f,delta}=step();const rest=!!f.frame.rest,speed=f.speedDrill;
 contacts+=f.contacts.length;
 if(rest&&!lastRest){restStarts++;rows.push({tick:i,t:e.animTime,index:speed.index,delta,contacts:f.contacts.length,attempts:api.active.attempts});}
 if(!rest&&delta)activeStarts+=delta;
 if(rest)assert.equal(f.contacts.length,0,'authored recovery pose is actually non-contact');
 if(rest&&!lastRest)assert.equal(delta,baseline?1:0,'recovery onset must never register a stroke');
 if(rest&&lastRest)assert.equal(delta,0);
 lastRest=rest;
}
assert.equal(restStarts,2);assert.equal(activeStarts,6);assert.equal(contacts,5);assert.equal(api.active.attempts,baseline?8:6);
assert.equal(api.active.hits,5);assert.equal(api.active.id,round);assert.equal(api.active.profileId,seeded.current().id);
console.log(JSON.stringify({rows,contacts,activeStarts,restStarts,attempts:api.active.attempts,hits:api.active.hits,control:api.active.control}));
console.log(baseline?'REPRODUCED two invisible phantom speed-bag attempts during real Auto recovery':'PASS two genuine Auto recovery intervals contribute zero attempts, five real contacts retained');


// Continue through a real 12-second round (minimum reward duration is 10s).
// Count actual rest attempts separately from genuine stroke starts.
let phantomAttempts=rows.reduce((sum,row)=>sum+row.delta,0);
for(let i=181;i<=720;i++){
 const {f,delta}=step(),rest=!!f.frame.rest;
 contacts+=f.contacts.length;
 if(rest){assert.equal(f.contacts.length,0,'recovery is not a physical strike');phantomAttempts+=delta;}
 else activeStarts+=delta;
}
const seconds=api.active.seconds,attempts=api.active.attempts,hits=api.active.hits;
assert.ok(Math.abs(seconds-12)<1e-6);
assert.equal(activeStarts,19);
assert.equal(phantomAttempts,baseline?6:0);
assert.equal(contacts,16);assert.equal(hits,16);
assert.equal(attempts,baseline?25:19);
assert.equal(attempts,activeStarts+phantomAttempts);
const walletBefore=api.store.wallet(),historyBefore=api.store.game().history.length,eventsBefore=events.filter(x=>x.type==='ringfighter-award').length;
const earned=api.finish('stop');assert(earned&&earned.record);
assert.equal(earned.record.id,round);assert.equal(earned.record.attempts,attempts);assert.equal(earned.record.hits,hits);
assert.equal(earned.record.control,'coach');assert.equal(earned.accuracy,baseline?64:84);assert.equal(earned.xp,baseline?19:20);assert.equal(earned.coins,7);
assert.equal(api.store.current().id,seeded.current().id);
assert.equal(api.store.game().history.length,historyBefore+1);
const persisted=api.store.game().history.at(-1);assert.equal(persisted.id,round);assert.equal(persisted.attempts,attempts);assert.equal(persisted.hits,hits);
assert.equal(api.store.wallet().xp-walletBefore.xp,earned.xp);assert.equal(api.store.wallet().coins-walletBefore.coins,earned.coins);
assert.equal(events.filter(x=>x.type==='ringfighter-award').length,eventsBefore+1);
const committedWallet={...api.store.wallet()};
assert.equal(api.finish('stop'),undefined,'a completed round cannot be awarded again');
assert.equal(api.retryAwards().awarded.length,0);
assert.equal(api.store.game().history.length,historyBefore+1);
assert.equal(JSON.stringify(api.store.wallet()),JSON.stringify(committedWallet));
assert.equal(events.filter(x=>x.type==='ringfighter-award').length,eventsBefore+1);
console.log('ACTUAL PERSISTED ROUND',JSON.stringify({seconds,attempts,hits,activeStarts,phantomAttempts,accuracy:earned.accuracy,xp:earned.xp,coins:earned.coins,history:persisted,awardEvents:eventsBefore+1}));
console.log(baseline?'REPRODUCED six phantom attempts incorrectly reduce the earned accuracy from 84% to 64%':'PASS all 19 genuine starts and 16 contacts produce 84% accuracy, six phantom starts removed, single exact award retained');
