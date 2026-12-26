// Fight Academy example fighters are released one minute after the example closes.
// Run from the repository root: node <this file>
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const FILE=process.env.CODEX_FILE||'fight-iq-demo.js';
const THREE=require(path.resolve('assets/vendor/three.min.js'));

function setup(){
 const timers=new Map();let nextTimer=0,built=0,disposed=0,bones=0;
 class LionCoach{
  constructor(data,{species}){
   built++;this.species=species;this.root=new THREE.Group();
   const geometry=new THREE.BufferGeometry();geometry.addEventListener('dispose',()=>disposed++);
   const skin=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());skin.skeleton={dispose:()=>bones++};
   const child=new THREE.BufferGeometry();child.addEventListener('dispose',()=>disposed++);
   skin.add(new THREE.Mesh(child,new THREE.MeshBasicMaterial()));this.root.add(skin);
  }
  update(){}
 }
 const node=()=>({style:{},classList:{add(){},remove(){}},before(){},append(){},replaceWith(){}});
 const context={THREE,LionCoach,Math,WeakMap,Object,Array,GamePresentation:{apply(){}},GameDomain:{catalog:[]},Event:class{},
  document:{hidden:false,getElementById:node,createComment:node},requestAnimationFrame(){},dispatchEvent(){},
  setTimeout(fn,ms){timers.set(++nextTimer,{fn,ms});return nextTimer;},clearTimeout(id){timers.delete(id);}};
 context.window=context;vm.runInNewContext(fs.readFileSync(FILE,'utf8'),context,{filename:'fight-iq-demo.js'});
 const engine={coach:{species:'lion'},roster:{data:{}},targetMode:'none',camera:new THREE.PerspectiveCamera(),fitCameraToModel(){},
  renderer:{getSize:v=>v.set(300,400),render(){}},career:{store:{game:()=>({equipment:{}})}}};
 return {engine,timers,open:id=>new context.FightIQDemo.Demo(engine,node(),id),counts:()=>({built,disposed,bones}),
  fire(){const due=[...timers];timers.clear();for(const [,t] of due)t.fn();}};
}

// 1. Two fighters are kept for exactly one minute, then every shape and both skeletons are released.
{
 const s=setup(),demo=s.open('IQ-C05'),scene=demo.c.scene,figures=[demo.coach.root,demo.opponent.root];
 assert.deepEqual(s.counts(),{built:2,disposed:0,bones:0});
 assert.equal(s.timers.size,0,'nothing may be scheduled while the example is open');
 demo.close();
 assert.equal(s.timers.size,1,'closing the example must schedule exactly one release');
 assert.equal([...s.timers.values()][0].ms,60000,'the release waits 60000 milliseconds');
 assert.deepEqual(s.counts(),{built:2,disposed:0,bones:0},'nothing is released at the moment of closing');
 s.fire();
 assert.deepEqual(s.counts(),{built:2,disposed:4,bones:2},'both fighters are released: 4 shapes, 2 skeletons');
 for(const root of figures)assert.equal(root.parent,null,'a released fighter must leave the scene');
 assert.equal(scene.children.some(n=>figures.includes(n)),false);
}
// 2. Opening again within the minute reuses the fighters and cancels the release.
{
 const s=setup();s.open('IQ-C05').close();const again=s.open('IQ-C05');
 assert.equal(s.timers.size,0,'opening again must cancel the pending release');
 assert.deepEqual(s.counts(),{built:2,disposed:0,bones:0},'the same two fighters are used again');
 again.close();assert.equal(s.timers.size,1);
}
// 3. Opening again after the release builds new fighters.
{
 const s=setup();s.open('IQ-C01').close();s.fire();
 assert.deepEqual(s.counts(),{built:1,disposed:2,bones:1});
 const again=s.open('IQ-C01');assert.equal(s.counts().built,2,'a released fighter must be built again');
 assert.equal(again.coach.root.parent,again.c.scene);assert.equal(again.coach.root.visible,true);
}
// 4. Closing the same example twice changes nothing.
{
 const s=setup(),demo=s.open('IQ-C01');demo.close();demo.close();assert.equal(s.timers.size,1);
}
console.log('PASS academy example fighters are released after one minute and reused before it');
