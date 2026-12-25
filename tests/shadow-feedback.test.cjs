'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base=process.env.BASE||path.resolve(__dirname,'..');
let career=fs.readFileSync(path.join(base,'career-interface.js'),'utf8'),modes=fs.readFileSync(path.join(base,'modes-menu.js'),'utf8');
if(process.env.PATCH==='1'){
 const t=require('node:fs').readFileSync(process.env.PATCH_SCRIPT,'utf8');
 ({career,modes}=new Function('career','modes',t)(career,modes));
}
class El{constructor(){this.children=[];this.listeners={};this.classList={toggle(){}};this.attrs={};this.style={};}append(...ns){this.children.push(...ns);}prepend(n){this.children.unshift(n);}after(){}setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k];}addEventListener(k,f){this.listeners[k]=f;}showModal(){}remove(){}}
const extract=(src,start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a);assert(a>=0&&b>a);return src.slice(a,b);};
const rc=extract(modes,'  const RC = {','  const fill =');
const run=extract(modes,'  let round =','  function paint()');
function setup(lang,mode){
 const els=new Map(),node=id=>{if(!els.has(id))els.set(id,new El());return els.get(id);};const created=[];const values=new Map(),storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
 const {CareerStore}=require(base+'/career-progress.js');new CareerStore(storage).create('Round Tester');
 const e={coach:{species:'lion'},targetMode:mode,isPlaying:true,compactLayout:true,player:{enabled:true,setEnabled(value){this.enabled=value;}}};
 const nodes={},line={hidden:true,dataset:{},style:{},querySelector(k){return nodes[k]??={textContent:'',hidden:false}}};
 const hudDocument={line,getElementById:()=>({getBoundingClientRect:()=>({left:0,right:393,top:0,height:852})}),querySelector:()=>null,querySelectorAll:()=>[]};
 let hud,events=[];
 const ctx={app:{lang,engine:e},localStorage:storage,document:{readyState:'complete',createElement:()=>{const n=new El();created.push(n);return n;},querySelector:node,getElementById:node,body:new El()},setInterval(){},setTimeout(){},CustomEvent:class{constructor(type,o){this.type=type;this.detail=o.detail;}},addEventListener(){},dispatchEvent:ev=>{if(ev.type==='ringfighter-round'){events.push(ev.detail);hud.onRound(ev);}},fighterPad:{paint(){}}};ctx.window=ctx;
 for(const f of ['game-world.js','game-tournament.js','game-domain.js','career-progress.js'])vm.runInNewContext(fs.readFileSync(base+'/'+f,'utf8'),ctx,{filename:f});
 vm.runInNewContext(career,ctx,{filename:'career-interface.js'});
 const api=e.career,g={activity:true,modalTab:null,store:api.store};
 hud=new Function('window','document','e','g','locale','setTimeout',rc+'\nconst lang=()=>locale,eng=()=>e,rg=()=>g,edgeOn=()=>true,fill=(t,v)=>t.replace(/\\{(\\w+)\\}/g,(_,k)=>v[k]??""),root={querySelectorAll:()=>[]};\n'+run+'\nline=document.line;\nreturn {onRound,paintRound};')({},hudDocument,e,g,lang,()=>{});
 const state=()=>({hidden:line.hidden,sub:nodes['.gm-round-sub']?.textContent});
 return {api,e,hud,events,state};
}
const results=[];
for(const lang of ['en','he','ru'])for(const mode of ['none','heavy','rope']){
 const q=setup(lang,mode);q.api.startSession({duration:60});
 const during=q.state();
 // Nine completed swing events; contact only in the bag lane. No target in shadowboxing.
 for(let i=0;i<240;i++){const burst=i%26===0&&i<234,contacts=burst&&mode==='heavy'?[{actor:'lion',kind:'head',move:'jab'}]:[];q.api.onFrame({swings:burst?[{actor:'lion',move:'jab'}]:[],contacts,jumps:burst&&mode==='rope'?1:0},.05);}
 const before={attempts:q.api.active.attempts,hits:q.api.active.hits,jumps:q.api.active.jumps};
 const award=q.api.finish('stop');q.hud.paintRound();const end=q.events.at(-1);const after=q.state();
 assert.equal(award?.xp,mode==='heavy'?20:17);assert.equal(award?.coins,7);assert.equal(before.attempts,9);assert.equal(before.hits,mode==='heavy'?9:0);
 results.push({lang,mode,during,after,before,xp:award.xp,coins:award.coins,end});
}
for(const r of results)console.log(JSON.stringify(r));
const problem=results.filter(r=>r.mode==='none');
const phrases={en:['Throw punches','9 punches thrown'],he:['הכו באוויר','9 אגרופים באוויר'],ru:['Наносите удары в воздух','ударов в воздух: 9']};
for(const r of problem){assert.equal(r.end.attempts,9,'actual thrown attempts travel in the round result');assert(r.during.sub.includes(phrases[r.lang][0]));assert(r.after.sub.includes(phrases[r.lang][1]));assert(!/contact accuracy|דיוק פגיעות|точность/.test(r.after.sub));}
const bags={en:'9 clean hits',he:'9 פגיעות נקיות',ru:'точных ударов: 9'},ropes={en:'9 jumps',he:'9 קפיצות',ru:'прыжков: 9'};
for(const r of results.filter(r=>r.mode==='heavy'))assert(r.after.sub.includes(bags[r.lang]));
for(const r of results.filter(r=>r.mode==='rope'))assert(r.after.sub.includes(ropes[r.lang]));
console.log('PASS correct Shadowboxing cue/count; existing scored contact, rope and XP feedback preserved');
