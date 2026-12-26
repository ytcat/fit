// While the city walk covers the screen, the hidden Modes button is not measured. It is repainted at once when the walk closes.
// Run from the repository root: node <this file>
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const FILE=process.env.CODEX_FILE||'modes-menu.js';

function setup(){
 let measured=0,walkOpen=false;const timers=[],listeners={},byId=new Map();
 class Node{
  constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.hidden=false;this.textContent='';this.innerHTML='';this.attributes={};this.offsetParent=null;this.parts=new Map();
   this.style={setProperty(){}};const names=new Set();this.names=names;this.classList={toggle(n,on){on?names.add(n):names.delete(n);},add:n=>names.add(n),remove:n=>names.delete(n),contains:n=>names.has(n)};}
  append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}}
  setAttribute(k,v){this.attributes[k]=v;}getAttribute(k){return this.attributes[k]??null;}
  addEventListener(){}
  querySelector(q){if(q.startsWith('.')){if(!this.parts.has(q))this.parts.set(q,new Node('span'));return this.parts.get(q);}return null;}
  querySelectorAll(){return [];}
  getBoundingClientRect(){measured++;return {left:0,right:390,top:0,bottom:700,width:390,height:700};}
 }
 const body=new Node('body'),header=new Node('header');
 for(const id of ['stageContainer','openTrainingDrawer','startTraining','compactControlMode'])byId.set(id,new Node('div'));
 const walk={open:true};
 const document={hidden:false,readyState:'complete',body,documentElement:new Node('html'),createElement:t=>new Node(t),getElementById:id=>byId.get(id)||null,addEventListener(){},
  querySelector:q=>q==='header'?header:q.includes('free-walk')?(walkOpen?walk:null):null,querySelectorAll:()=>[]};
 const engine={targetMode:'heavy',animTime:0,career:{active:null}};
 const context={document,innerWidth:390,innerHeight:844,Math,JSON,Object,String,setTimeout(){},setInterval(fn,ms){timers.push({fn,ms});},getComputedStyle:()=>({display:'block'}),
  MutationObserver:class{observe(){}},localStorage:{getItem:()=>null,setItem(){}},addEventListener(name,fn){(listeners[name]??=[]).push(fn);},
  app:{lang:'en',engine},ringfighterGame:{modalTab:null,activity:true,store:{current:()=>({id:'p1'})}}};
 context.window=context;vm.runInNewContext(fs.readFileSync(FILE,'utf8'),context,{filename:'modes-menu.js'});context.GameModes.attach();
 const count=fn=>{const before=measured;fn();return measured-before;};
 return {engine,body,timers,count,tick:()=>timers.forEach(t=>t.fn()),resize:()=>(listeners.resize||[]).forEach(fn=>fn()),
  openWalk(){walkOpen=true;},closeWalk(){walkOpen=false;}};
}

const s=setup();
assert.deepEqual(s.timers.map(t=>t.ms).sort(),[250,300],'the two existing timers and their timing stay');
// 1. Without the city walk, both timers work as before.
assert.ok(s.count(s.tick)>0,'on the training screen the button is still measured');
// 2. Under the city walk, no timer measures anything.
s.openWalk();
assert.equal(s.count(()=>{for(let i=0;i<200;i++)s.tick();}),0,'under the city walk nothing may be measured');
// 3. A fight starts as the walk closes. The walk always ends with a resize event: the button must be right immediately, before any timer.
s.engine.targetMode='fight';s.closeWalk();
assert.ok(s.count(s.resize)>0,'closing the walk measures the button again at once');
assert.equal(s.body.classList.contains('gm-fight-hud'),true,'closing the walk paints the fight state at once');
// 4. The timers then work as before.
s.engine.targetMode='heavy';assert.ok(s.count(s.tick)>0);assert.equal(s.body.classList.contains('gm-fight-hud'),false);
console.log('PASS nothing is measured under the city walk and the button is right as soon as the walk closes');
