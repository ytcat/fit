const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), http = require('node:http');
process.chdir(path.join(__dirname, '..'));
global.THREE = require('../assets/vendor/three.min.js'); global.window = global;
global.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (_, key) => key === 'createImageData' ? ((w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })) : () => {} }) }) };
for (const f of ['boxing-routines.js', 'avatar-anatomy.js', 'avatar-detail.js', 'boxing-footwear.js', 'boxing-coach-v2.js', 'adventure/story/paws.js', 'adventure/story/story-cast.js', 'adventure/story/cast-market.js', 'adventure/story/cast-docks.js', 'adventure/story/dream-pose.js']) vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f });
for(const f of ['contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','flex-clips.js','flex-motion.js'])
 vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json'));
data.rabbitBody=JSON.parse(fs.readFileSync('assets/models/rabbit-surface-r78.json')).body;
const hero=new LionCoach(data),e={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),coach:hero,roster:{data,get:species=>actors[species]},animTime:0,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};
e.demoModel=hero.root;e.scene.add(hero.root);
const arena=e.arena=new TrainingArena(e,data);
const punches=['jab','cross','hook','rear_hook','uppercut','rear_uppercut'];
const state=c=>Object.values(c.joints).flatMap(j=>[...j.position.toArray(),...j.quaternion.toArray()]);
const actors={lion:hero,rabbit:new LionCoach(data,{species:'rabbit'})};
for(const id of [...StoryCast.ids,'pip'])actors[id]=StoryCast.rig(id,e);
for(const [id,c] of Object.entries(actors)){
 const video={match:{phase:'round',time:0,fighters:{test:{}}},reaction:()=>null,coaches:{test:c},specs:{}};
 let samples=0,drift=0;
 for(const move of punches)for(const target of ['head','body'])for(const phase of [.1,.32,.46,.66,.88]){
   const time=video.match.time+=1/30;
   c.update(phase*1.22,move,'one_two',{stance:1,simulationTime:time,guardCover:1});
   video.specs.test={move,phase,target,attack:true};
   const before=state(c),hand=c.joints[move==='cross'||move.startsWith('rear_')?'handR':'handL'],p=c.point(hand);
   let first;
   FlexMotion.draw(video,()=>{
     first=state(c);assert.ok(first.every(Number.isFinite),id+' '+move);
     assert.ok(first.some((x,i)=>Math.abs(x-before[i])>.0001));
     if(phase>=.18&&phase<=.78)drift=Math.max(drift,c.point(hand).distanceTo(p));
     samples++;
   });
   assert.deepEqual(state(c),before);
   FlexMotion.draw(video,()=>assert.ok(state(c).every((x,i)=>Math.abs(x-first[i])<1e-8),'repeated draw '+id));
 }
 assert.ok(drift<1e-6,id+' '+drift);
 console.log(id,samples,drift);
}
for(const mode of ['none','heavy','dummy','rabbit']){
 arena.setTarget(mode);
 for(const move of punches){
   arena.update(0,move,'one_two');arena.update(.46,move,'one_two');
   const before=state(e.coach);
   FlexMotion.arena(arena,()=>assert.notDeepEqual(state(e.coach),before));
   assert.deepEqual(state(e.coach),before);
 }
 console.log(mode,'OK');
}
