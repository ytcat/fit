const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');global.THREE=require('../assets/vendor/three.min.js');global.window=global;global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,key)=>key==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};for(const f of ['boxing-footwear.js','boxing-routines.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'));
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')),coach=new LionCoach(data),e={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),coach,animTime:0,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};e.demoModel=coach.root;e.scene.add(coach.root);const arena=e.arena=new TrainingArena(e,data);
global.location={search:''};
for(const f of ['flex-clips.js','flex-motion.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'));
e.fightOptions={seed:123,rounds:1,roundSeconds:30,standaloneFight:true,preset:'quick'};arena.setTarget('fight');e.player={enabled:true,actor:()=> 'lion'};
const view=arena.fightView,m=view.match;m.phase='round';
const state=c=>Object.values(c.joints).flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray()]);
const gap=(a,b)=>Math.max(...a.map((n,i)=>Math.abs(n-b[i])));
let changes=0;
for(const move of ['jab','cross','hook','uppercut','guard','slip','roll','step']){
 for(const phase of [.2,.4,.55,.7]){
  for(const actor of ['lion','rabbit']){view.coaches[actor].update(phase*1.22,move,'one_two',{stance:1,keepFaceClear:true,cheekGuard:true,simulationTime:1});}
  view.specs={lion:{move,phase,attack:['jab','cross','hook','uppercut'].includes(move),defenceSide:1},rabbit:{move:'guard',phase:.2,attack:false}};
  const l=state(view.coaches.lion),r=state(view.coaches.rabbit);
  let n=0;FlexMotion.arena(arena,()=>{n++;const d=gap(l,state(view.coaches.lion));if(d>1e-6)changes++;assert.equal(gap(r,state(view.coaches.rabbit)),0);});
  assert.equal(n,1);assert(gap(l,state(view.coaches.lion))<1e-9);assert.equal(gap(r,state(view.coaches.rabbit)),0);
  for(const excluded of ['story','watch','rabbit','non-standalone','training']){
   m.standaloneFinishers=excluded!=='non-standalone';view.storyFight=excluded==='story';e.player.enabled=excluded!=='watch';e.player.actor=()=>excluded==='rabbit'?'rabbit':'lion';
   const stage=excluded==='training'?{mode:'heavy',engine:e}:arena;
   let n=0;FlexMotion.arena(stage,()=>{n++;assert.equal(gap(l,state(view.coaches.lion)),0);assert.equal(gap(r,state(view.coaches.rabbit)),0);});assert.equal(n,1);
  }
  m.standaloneFinishers=true;view.storyFight=false;e.player.enabled=true;e.player.actor=()=> 'lion';
 }
}
assert(changes>=24,changes);console.log('PASS normal player Lion only; changed '+changes+'/32 poses; exact restoration, untouched excluded modes and opponent');

// A simultaneous opponent wind-up is not an actual hit; the learned player
// strike must render. An actual hit reaction retains the authoritative pose.
const realReaction=view.reaction.bind(view);
let reaction=0;view.reaction=actor=>actor==='lion'?{amount:reaction}:realReaction(actor);
for(const move of ['jab','cross','hook','uppercut']){
  for(const actor of ['lion','rabbit'])view.coaches[actor].update(.45,move,'one_two',{stance:1,keepFaceClear:true,cheekGuard:true,simulationTime:1});
  const l=state(view.coaches.lion),r=state(view.coaches.rabbit);
  view.specs={lion:{move,phase:.45,attack:true},rabbit:{move:'cross',phase:.45,attack:true}};
  reaction=0;
  FlexMotion.arena(arena,()=>{assert(gap(l,state(view.coaches.lion))>1e-5,move+' hidden by enemy wind-up');assert.equal(gap(r,state(view.coaches.rabbit)),0)});
  assert(gap(l,state(view.coaches.lion))<1e-9);
  reaction=.3;
  FlexMotion.arena(arena,()=>{assert.equal(gap(l,state(view.coaches.lion)),0);assert.equal(gap(r,state(view.coaches.rabbit)),0)});
}
reaction=0;view.specs={lion:{move:'guard',phase:.35,attack:false},rabbit:{move:'cross',phase:.45,attack:true}};
const l=state(view.coaches.lion),r=state(view.coaches.rabbit);
FlexMotion.arena(arena,()=>{assert.equal(gap(l,state(view.coaches.lion)),0);assert.equal(gap(r,state(view.coaches.rabbit)),0)});
view.reaction=realReaction;console.log('PASS 4 concurrent strikes visible, 4 actual reactions preserved, defensive avoidance and opponent unchanged');
