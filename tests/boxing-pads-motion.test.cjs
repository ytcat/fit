const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');global.THREE=require('../assets/vendor/three.min.js');global.window=global;global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};global.localStorage={getItem:()=>null,setItem(){}};global.CustomEvent=class{};global.dispatchEvent=()=>{};
for(const f of ['boxing-routines.js','boxing-pose.js','boxing-input.js','boxing-footwear.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','character-roster.js','training-gear.js','career-drills.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json'));data.rabbitBody=JSON.parse(fs.readFileSync('assets/models/rabbit-surface-r78.json')).body;
const c=new LionCoach(data),e={coach:c,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),targetMode:'none',animTime:0,isPlaying:true,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};e.demoModel=e.activeModel=c.root;e.scene.add(c.root);e.player=new BoxingInput(e);e.roster=new CoachRoster(e,data);e.arena=new TrainingArena(e,data);
for(const f of ['flex-clips.js','flex-motion.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'));
for(const species of ['lion','rabbit']){
 e.targetMode='none';e.roster.select(species);e.animTime=0;e.arena.setTarget('pads');
 const hero=e.coach,holder=e.arena.careerDrill.trainer;
 const hands=c=>['handL','handR'].map(k=>c.point(c.joints[k]));
 let contacts=0,changed=0;
 for(let i=1;i<=150;i++){
  const frame=e.arena.update(i/30);
  const before=hands(hero),mitts=hands(holder),{move,phase}=hero.metrics;
  contacts+=frame.contacts.length;
  FlexMotion.arena(e.arena,()=>{
   assert.deepEqual(hands(holder),mitts);
   const posed=hands(hero);
   if(posed.some((p,k)=>p.distanceTo(before[k])>.001))changed++;
   if(phase>=.18&&phase<=.78&&/jab|cross|uppercut|hook/.test(move)){
    const k=move==='cross'||move.startsWith('rear_')?1:0;
    assert.ok(posed[k].distanceTo(before[k])<1e-6);
   }
  });
  assert.deepEqual(hands(hero),before);
 }
 assert.ok(contacts&&changed);
 console.log(species,{contacts,changed});
}
