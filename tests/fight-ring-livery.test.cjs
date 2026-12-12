'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
global.THREE=require('../assets/vendor/three.min.js');global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,key)=>key==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const file of ['boxing-routines.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js'])
 vm.runInThisContext(fs.readFileSync(file,'utf8'));
const model=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json'));
const coach=new LionCoach(model),e={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),coach,animTime:0,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};
e.demoModel=coach.root;e.scene.add(coach.root);
const arena=e.arena=new TrainingArena(e,model),name='Fight ring canvas and apron livery';
for(const seed of [12,47]){
 e.fightOptions={seed,preset:'quick'};
 arena.setTarget('fight');
 const ring=arena.fightView.ring,found=ring.children.filter(n=>n.name===name);
 assert.equal(found.length,1,'exactly one extra static mesh per ring');
 const [mark]=found,{geometry,material}=mark,vertices=geometry.getAttribute('position'),colors=geometry.getAttribute('color');
 assert.equal(vertices.count,144,'48 triangles in one non-indexed mesh');assert.equal(colors.count,vertices.count);
 assert.equal(geometry.groups.length,0,'all marks share one material/draw group');assert.ok(material.vertexColors);
 assert.ok(!material.map&&!material.normalMap&&!material.roughnessMap,'no texture downloads');
 assert.ok(vertices.array.every(Number.isFinite)&&geometry.getAttribute('normal').array.every(Number.isFinite));
 geometry.computeBoundingBox();
 assert.ok(geometry.boundingBox.min.y>=-.275&&geometry.boundingBox.max.y<=.003);
 const corner=(x,z)=>{for(let i=0;i<vertices.count;i++){if(vertices.getX(i)*x>1&&vertices.getZ(i)*z>1&&vertices.getY(i)>.001&&Math.abs(vertices.getX(i))<1.46&&Math.abs(vertices.getZ(i))<1.46)return [colors.getX(i),colors.getY(i),colors.getZ(i)];}};
 const red=corner(1,-1),blue=corner(-1,1);
 assert.ok(red[0]>red[2]&&blue[2]>blue[0],'red and blue marks occupy the corresponding opposite corners');
 let geometries=0,materials=0;geometry.addEventListener('dispose',()=>geometries++);material.addEventListener('dispose',()=>materials++);
 arena.setTarget('none');
 assert.equal(arena.fightView,null);
 assert.equal(geometries,1);assert.equal(materials,1);
 assert.equal(e.scene.getObjectByName(name),undefined,'no former ring art remains in the scene');
}
console.log('PASS ring color coding, one mesh of 48 triangles, exact bounds, repeated arena teardown disposes both resources');
