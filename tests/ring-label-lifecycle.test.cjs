'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
global.THREE=require(path.join(root,'assets/vendor/three.min.js'));global.window=global;global.app={lang:'en'};
const paints=new WeakMap();
global.document={createElement:()=>{
 const canvas={};paints.set(canvas,0);
 const ctx=new Proxy({
   clearRect(){paints.set(canvas,paints.get(canvas)+1);},
   createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};}
 },{get:(target,key)=>key in target?target[key]:()=>{}});
 canvas.getContext=()=>ctx;return canvas;
}};
for(const file of ['boxing-routines.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','gym-details.js','fight-arena.js'])
 vm.runInThisContext(fs.readFileSync(path.join(root,file),'utf8'),{filename:file});
const model=JSON.parse(fs.readFileSync(path.join(root,'assets/models/coach-surface-v2.json'))),coach=new LionCoach(model),
 engine={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),coach,animTime:0,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};
engine.demoModel=coach.root;engine.scene.add(coach.root);
const arena=engine.arena=new TrainingArena(engine,model),labels=[];
function ring(seed){
 engine.fightOptions={seed,preset:'quick'};arena.setTarget('fight');
 const r=arena.fightView.ring,mark=r.getObjectByName('Printed canvas mark');
 assert(mark&&mark.material.map);
 const tex=mark.material.map,canvas=tex.image;
 assert.equal(canvas.width,1024);assert.equal(canvas.height,512);
 assert.equal(paints.get(canvas),1,'new ring renders its label exactly once');
 const item={r,tex,canvas,disposed:0};
 tex.addEventListener('dispose',()=>{item.disposed++});
 labels.push(item);return item;
}
function snap(item){return {paint:paints.get(item.canvas),version:item.tex.version,disposed:item.disposed,attached:!!item.r.parent};}
function language(lang){app.lang=lang;GymDetails.relabel(lang);}
const first=ring(1),firstInitial=snap(first);
language('he');
const firstLive=snap(first);assert.equal(firstLive.paint,firstInitial.paint+1);assert.equal(firstLive.version,firstInitial.version+1);
arena.setTarget('none');assert.equal(arena.fightView,null);assert.equal(first.disposed,1);assert.equal(first.r.parent,null);
const firstRetired=snap(first);language('ru');const firstAfter=snap(first);
console.log('RETIRED FIRST RING',JSON.stringify({before:firstRetired,after:firstAfter}));
if(baseline){assert.equal(firstAfter.paint,firstRetired.paint+1);assert.equal(firstAfter.version,firstRetired.version+1);}
else assert.deepEqual(firstAfter,firstRetired,'closing Fight releases retired ring label subscription');
const second=ring(2),secondInitial=snap(second);
language('en');const secondActive=snap(second);
assert.equal(secondActive.paint,secondInitial.paint+1);assert.equal(secondActive.version,secondInitial.version+1);
if(!baseline)assert.deepEqual(snap(first),firstRetired);
const firstBeforeReplacement=snap(first);
const third=ring(3);assert.equal(second.disposed,1);assert.equal(second.r.parent,null);
const secondRetired=snap(second),thirdInitial=snap(third);
language('he');const thirdActive=snap(third);
assert.equal(thirdActive.paint,thirdInitial.paint+1);assert.equal(thirdActive.version,thirdInitial.version+1);
const secondAfter=snap(second);
console.log('REPLACED SECOND RING',JSON.stringify({before:secondRetired,after:secondAfter,active:thirdActive,first:snap(first)}));
if(baseline){assert.equal(secondAfter.paint,secondRetired.paint+1);assert.equal(secondAfter.version,secondRetired.version+1);assert.equal(snap(first).paint,firstBeforeReplacement.paint+1);}
else {assert.deepEqual(secondAfter,secondRetired);assert.deepEqual(snap(first),firstRetired);}
arena.setTarget('none');assert.equal(third.disposed,1);const retired=labels.map(snap);
language('ru');language('en');
const allAfter=labels.map(snap);console.log('NO ACTIVE FIGHTS',JSON.stringify({before:retired,after:allAfter}));
if(baseline){for(let i=0;i<labels.length;i++)assert.equal(allAfter[i].paint,retired[i].paint+2);console.log('REPRODUCED all retired ring canvas textures continue receiving language repaint after disposal');}
else {assert.deepEqual(allAfter,retired,'no old rings may repaint when Settings changes language');console.log('PASS retired label subscriptions end on Fight teardown/replacement, active label still repaints, textures dispose once');}
