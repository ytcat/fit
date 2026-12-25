'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const override=process.env.GOTR_SPEED_DRAWER_OVERRIDE;
class El{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attrs={};this.listeners={};this.className='';this.classList={toggle(){},add(){},remove(){}};}
 append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parentElement=this;}}
 replaceChildren(...nodes){for(const n of [...this.children])n.remove();this.append(...nodes);}
 prepend(n){n.remove();this.children.unshift(n);n.parentElement=this;}
 before(n){assert(this.parentElement);n.remove();const a=this.parentElement.children;a.splice(a.indexOf(this),0,n);n.parentElement=this.parentElement;}
 remove(){if(this.parentElement){const a=this.parentElement.children;a.splice(a.indexOf(this),1);this.parentElement=null;}}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,f){(this.listeners[k]||=[]).push(f);}
 fire(k,event){for(const f of this.listeners[k]||[])f(event);}
 showModal(){this.open=true;}close(){if(!this.open)return;this.open=false;this.fire('close',{target:this});}
 click(){if(this.disabled)return;this.onclick?.({target:this});const event={target:this};for(let n=this;n;n=n.parentElement)n.fire('click',event);}
 matches(s){const attr=s.match(/\[data-([\w-]+)(?:="([^"]+)")?\]$/);if(attr){const key=attr[1].replace(/-([a-z])/g,(_,x)=>x.toUpperCase());if(!(key in this.dataset)||attr[2]!==undefined&&this.dataset[key]!==attr[2])return false;s=s.slice(0,attr.index);}if(!s)return true;if(s[0]==='#')return this.id===s.slice(1);if(s[0]==='.')return this.className.split(' ').includes(s.slice(1));return this.tagName===s.toUpperCase();}
 closest(s){const [ancestor,leaf]=s.includes(' ')?s.split(' '):[null,s];for(let n=this;n;n=n.parentElement){if(!n.matches(leaf))continue;if(!ancestor)return n;for(let p=n.parentElement;p;p=p.parentElement)if(p.matches(ancestor))return n;}return null;}
 querySelectorAll(s){const all=[];const visit=n=>{for(const child of n.children){if(child.matches(s))all.push(child);visit(child);}};visit(this);return all;}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
}
const body=new El('body'),els=new Map();const get=id=>{const found=body.querySelector('#'+id);if(found)return found;if(!els.has(id)){const n=new El('div');n.id=id;els.set(id,n);body.append(n);}return els.get(id);};
const mk=(cls,parent=body,tag='div')=>{const n=new El(tag);n.className=cls;parent.append(n);return n;};
const sidebar=mk('club-sidebar'),equipment=mk('club-equipment-section',sidebar),footer=mk('',body,'footer'),current=mk('club-current'),careerPanel=mk('career-panel'),camera=mk('club-view-tools'),stage=get('stageContainer');
const speed=mk('',equipment,'button');speed.dataset.equipment='speed';
const heavy=mk('',equipment,'button');heavy.dataset.equipment='heavy';
const rail=get('techniqueBar'),regular=mk('',rail,'button');regular.dataset.technique='jab';
const e={technique:'combo',currentAnim:'one_two',targetMode:'none',animTime:0,speed:1,isPlaying:true,coach:{species:'lion'},player:{enabled:false},career:{finish(){}},arena:{setTarget(m){this.mode=m;}}};
const app={lang:'en',engine:e,drillIdx:0,setLanguage(l){this.lang=l;},updatePlayBtnText(){get('playBtn').textContent=e.isPlaying?'Pause':'Resume';},renderDrill(){e.technique='combo';e.currentAnim=ctx.BOXING_ROUTINES.list[this.drillIdx].id;e.animTime=0;}};
get('motionPause').onclick=()=>e.isPlaying=!e.isPlaying;
regular.onclick=()=>{e.technique='jab';e.isPlaying=true;};
let forcedPages=0;
const ctx={THREE:require(path.join(root,'assets/vendor/three.min.js')),app,clubInterface:{paint(){}},manualControls:{setPage(v){assert.equal(v,'moves');forcedPages++;},paint(){}},document:{body,readyState:'complete',createElement:t=>new El(t),getElementById:get,querySelector:s=>body.querySelector(s),querySelectorAll:s=>body.querySelectorAll(s)},setInterval(){},addEventListener(){},dispatchEvent(){},Event:class{}};
ctx.window=ctx;
for(const f of ['boxing-routines.js','boxing-coach-v2.js','training-controls.js'])vm.runInNewContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);
speed.onclick=()=>ctx.trainingControls.chooseTarget('speed');heavy.onclick=()=>ctx.trainingControls.chooseTarget('heavy');
vm.runInNewContext(fs.readFileSync(override||path.join(root,'ringside-layout.js'),'utf8'),ctx);
const drawer=ctx.ringsideLayout.drawer,open=()=>get('openTrainingDrawer').click(),close=()=>drawer.close();
const drill=id=>rail.children.find(b=>b.dataset.speedDrill===id);
const row=()=>({mode:e.targetMode,drill:e.speedDrill,playing:e.isPlaying,open:drawer.open});
open();speed.click();assert.equal(drawer.open,false);assert.equal(e.targetMode,'speed');assert(e.isPlaying);
open();assert(!e.isPlaying);ctx.ringsideLayout.setPanel('moves');drill('lead').click();
assert.equal(e.speedDrill,'lead');const first=row();
if(baseline){assert.equal(drawer.open,true);assert.equal(e.isPlaying,true);close();}
else{assert.equal(drawer.open,false);assert.equal(e.isPlaying,true);}
open();ctx.ringsideLayout.setPanel('practice');heavy.click();assert.equal(drawer.open,false);assert.equal(e.targetMode,'heavy');open();ctx.ringsideLayout.setPanel('moves');regular.click();assert.equal(drawer.open,false);assert.equal(e.technique,'jab');
open();ctx.ringsideLayout.setPanel('practice');speed.click();assert.equal(drawer.open,false);assert.equal(e.targetMode,'speed');
e.isPlaying=false;open();ctx.ringsideLayout.setPanel('moves');drill('rear').click();const second=row();
assert.equal(e.speedDrill,'rear');
if(baseline){assert.equal(drawer.open,true);assert.equal(e.isPlaying,true);}
else{assert.equal(drawer.open,false);assert.equal(e.isPlaying,false);}
console.log(JSON.stringify({first,second}));console.log(baseline?'REPRODUCED dynamic speed drill starts playback underneath drawer':'PASS exact source dynamic drill click bubbles to drawer, closes, preserves previous play/pause; fixed station and regular technique unaffected');
