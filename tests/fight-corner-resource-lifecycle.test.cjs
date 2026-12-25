'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
global.THREE=require(path.join(root,'assets/vendor/three.min.js'));global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,key)=>key==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const f of ['boxing-routines.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','boxing-footwear.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/story/street-wear.js','adventure/story/dream-pose.js','fight-corner.js'])vm.runInThisContext(fs.readFileSync(path.join(root,f),'utf8'),{filename:f});
const data=JSON.parse(fs.readFileSync(path.join(root,'assets/models/coach-surface-v2.json'))),coach=new LionCoach(data),engine={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),coach,animTime:0,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};
engine.demoModel=coach.root;engine.scene.add(coach.root);const arena=engine.arena=new TrainingArena(engine,data);
const instrument=(c)=>{
 const geometries=new Set(),materials=new Set(Object.values(c.towelMaterials)),towels=Object.values(c.towelMaterials);
 c.root.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);for(const m of [].concat(o.material))materials.add(m);}});
 const textures=new Set([...materials].map(m=>m.map).filter(Boolean));assert.equal(towels.length,2);assert.equal(textures.size,2);
 const ticks=new Map();for(const a of [...geometries,...materials,...textures]){ticks.set(a,0);a.addEventListener('dispose',()=>ticks.set(a,ticks.get(a)+1));}
 return {towels,textures,geometries,materials,read:()=>({towels:towels.map(m=>ticks.get(m)),maps:towels.map(m=>ticks.get(m.map)),geometry:[...geometries].map(g=>ticks.get(g)),materials:[...materials].map(m=>ticks.get(m))})};
};
let shared=0;for(const m of [arena.dark,arena.leather,arena.heavyLeather,arena.accent])m.addEventListener('dispose',()=>shared++);
for(const afterRest of [false,true]){
 engine.fightOptions={seed:3,preset:'six',standaloneFight:true,rounds:2,roundSeconds:20,restSeconds:10};arena.setTarget('fight');
 const view=arena.fightView,m=view.match,c=view.corner;
 assert.equal(m.phase,'intro');m.advance(3.1);assert.equal(m.phase,'round');
 if(afterRest){
  m.advance(m.roundSeconds);assert.equal(m.phase,'rest');m.phaseTime=3;view.pose();
  assert(c.active);assert(Object.values(c.props).every(p=>p.held&&p.cloth&&p.cloth.material===p.held.children[0].material));
  m.phaseTime=m.restSeconds;m.advance(1/60);view.pose();assert.equal(m.phase,'round');assert.equal(m.round,2);assert(!c.active);
 }else assert(Object.values(c.props).every(p=>!p.held&&!p.cloth));
 const probe=instrument(c);assert.equal(c.root.parent,view.cast);
 m.fighters.rabbit.condition=0;m.advance(1/60);assert.equal(m.result.winner,'lion');assert.equal(m.result.method,'KO');
 arena.setTarget('none');const seen=probe.read();assert.equal(c.root.parent,null);assert.equal(arena.fightView,null);assert.equal(shared,0);assert(seen.geometry.every(n=>n===1));
 if(baseline){assert.deepEqual(seen.towels,afterRest?[2,2]:[0,0]);assert.deepEqual(seen.maps,afterRest?[2,2]:[0,0]);assert(seen.materials.some(n=>n>1));}
 else{assert.deepEqual(seen.towels,[1,1]);assert.deepEqual(seen.maps,[1,1]);assert(seen.materials.every(n=>n===1));}
 c.dispose();assert.deepEqual(probe.read(),seen,'disposal is idempotent');
 console.log(baseline?'REPRODUCED':'PASS',afterRest?'rest and Skip':'before first rest',JSON.stringify({towels:seen.towels,maps:seen.maps,geometry:seen.geometry.length,materials:seen.materials.length,shared}));
}
