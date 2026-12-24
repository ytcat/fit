'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base=process.env.BASE||path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
let meter=read('power-meter.js');
if(process.env.FIX==='1')meter=meter.replace("if(mode!==this.mode&&mode!=='fight')","if(mode!==this.mode)");
const control=read('training-controls.js'),club=read('club-interface.js');
const extract=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const choose=extract(control,'  function chooseTarget(mode){','  function activateRandom()');
const nav=club.split('\n').filter(l=>l.includes('const ownsStoryBout=')||l.includes('const returnToGym=')||l.includes('const legacyGym=')||l.includes('fightNav.onclick=')).join('\n');
const key=extract(club,"  document.addEventListener('keydown',event=>{","  // Persist only preferences.");
class El{constructor(){this.dataset={};this.style={values:{},setProperty(k,v){this.values[k]=v;}};this.classList={remove(){},add(){},toggle(){}};this.children=[];this.hidden=false;this.attrs={};}append(...ns){this.children.push(...ns);for(const n of ns)n.parentNode=this;}setAttribute(k,v){this.attrs[k]=v;}}
for(const lang of ['en','he','ru']){
 const stage=new El(),corners={red:new El(),blue:new El()},handlers=[];
 const doc={createElement:()=>new El(),getElementById:()=>stage,querySelector:s=>s.includes('data-corner=red')?corners.red:s.includes('data-corner=blue')?corners.blue:null,addEventListener:(type,fn)=>{if(type==='keydown')handlers.push(fn);}};
 const e={targetMode:'heavy',technique:'combo',currentAnim:'one_two',arena:{mode:'heavy',setTarget(mode){this.mode=mode;this.fightView=mode==='fight'?{match:{result:null},storyFight:false}:null;}}};
 const app={engine:e,lang,renderDrill(){e.technique='combo';}};
 const ctx={window:{app},document:doc,setInterval(){},clearInterval(){},console};vm.runInNewContext(meter,ctx,{filename:'power-meter.js'});
 const meterInstance=new ctx.window.PowerMeter.PowerMeter(e);
 const window=ctx.window;window.fightUI={configure(){e.technique='fight';e.targetMode='fight';window.trainingControls.chooseTarget('fight');}};
 const fightNav={click(){this.onclick();}},gymNav={},returnButton={};
 window.trainingControls={chooseTarget:new Function('e','app','window','BOXING_ROUTINES','paint','Event',choose+'\nreturn chooseTarget;')(e,app,window,{sequences:{one_two:['jab','cross']}},()=>meterInstance.paint(),class{})};
 new Function('e','window','document','app','fightNav','gymNav','returnButton','lastPractice','paint','rail',nav+'\n'+key)(e,window,doc,app,fightNav,gymNav,returnButton,'heavy',()=>meterInstance.paint(),{});
 // Controlled valid contact impulse, not a claim of a real native strike.
 e.onImpact({actor:'lion',receiver:'heavy',kind:'bag',impulse:99});
 const initial=meterInstance.text.textContent;
 const press=k=>handlers[0]({key:k,code:'Key'+k.toUpperCase(),target:{tagName:'BODY'},defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}});
 e.onImpact({actor:'lion',receiver:'heavy',kind:'bag',impulse:44}); assert.equal(meterInstance.last,.4); assert.equal(meterInstance.best,.9,'same station retains previous best on lower hit'); e.onImpact({actor:'lion',receiver:'heavy',kind:'bag',impulse:99});
 press('f');meterInstance.paint();assert.equal(e.arena.mode,'fight');assert(meterInstance.gauge.hidden);
 // A real landed fight impulse must only feed the relevant health corner.
 e.onImpact({actor:'lion',receiver:'rabbit',kind:'head',legal:true,blocked:false,impulse:.8});
 assert.equal(meterInstance.corners.lion.fill.style.values['--p'],'50.0%');
 press('g');meterInstance.paint();assert.equal(e.arena.mode,'heavy');assert(!meterInstance.gauge.hidden);
 const returned=meterInstance.text.textContent,state={lang,initial,returned,last:meterInstance.last,best:meterInstance.best,fill:meterInstance.gaugeBar.fill.style.values['--p'],markHidden:meterInstance.gaugeBar.best.hidden};console.log(JSON.stringify(state));
 // New valid lower training impulse is not compared to previous station visit.
 e.onImpact({actor:'lion',receiver:'heavy',kind:'bag',impulse:44});const newReading=meterInstance.text.textContent;
 assert.equal(meterInstance.last,.4);assert.equal(meterInstance.best,.4);assert.equal(state.last,null);assert.equal(state.best,0);assert(state.markHidden);assert(!returned.includes('90'));assert(!newReading.includes('90'));
}
console.log('PASS actual F entry/G return source routing resets station power gauge without changing contact scaling');

