// The 28-day plan buttons are written only when they change.
// Run from the repository root: node <this file>
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const FILE=process.env.CODEX_FILE||'workout-experience.js';

let writes=0,pulse;const events={},stored=new Map([['shadowbox.challenge.v1',JSON.stringify({selected:3,done:[1,2]})]]);
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.attributes={};this.value='';const names=new Set();this.classList={toggle:(n,on)=>on?names.add(n):names.delete(n),add:n=>names.add(n)};}
 get textContent(){return this.value;}set textContent(v){writes++;this.value=String(v);}
 setAttribute(k,v){writes++;this.attributes[k]=v;}append(...n){this.children.push(...n);}prepend(n){this.children.unshift(n);}addEventListener(){}
}
const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new Node(id));return nodes.get(id);};
const drills=['1','2','3','4'].map(n=>({codes:'code '+n}));
const app={lang:'en',isActive:false,isRest:false,drillIdx:0,clock:180,setLanguage(l){this.lang=l;}};
const context={app,document:{body:new Node('body'),readyState:'complete',createElement:t=>new Node(t),getElementById:get,querySelector:get},localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)},
 I18N:{en:{drills},he:{drills},ru:{drills}},setInterval(fn,ms){assert.equal(ms,500);pulse=fn;},clearInterval(){},addEventListener(n,fn){events[n]=fn;},JSON,Math,Number,Set,String};
context.window=context;vm.runInNewContext(fs.readFileSync(FILE,'utf8'),context,{filename:'workout-experience.js'});
const [plan,focus]=get('footer').children[0].children;
const steady=label=>{pulse();writes=0;for(let i=0;i<120;i++)pulse();assert.equal(writes,0,label+': the same text was written again '+writes+' times in one minute');};

steady('at rest');assert.equal(plan.textContent,'28-day plan · 2/28');assert.equal(focus.textContent,'Focus view');assert.equal(focus.attributes['aria-pressed'],'false');
// Every real change is still written at once, without waiting for the timer.
focus.onclick();assert.equal(focus.textContent,'Show controls');assert.equal(focus.attributes['aria-pressed'],'true');steady('focus view');
events['shadowbox-workout-complete']();assert.equal(plan.textContent,'28-day plan · 3/28');steady('one more day completed');
app.setLanguage('ru');assert.equal(plan.textContent,'План на 28 дней · 3/28');assert.equal(focus.textContent,'Показать управление');steady('Russian');
app.setLanguage('en');focus.onclick();assert.equal(plan.textContent,'28-day plan · 3/28');assert.equal(focus.textContent,'Focus view');assert.equal(focus.attributes['aria-pressed'],'false');steady('back to the start');
console.log('PASS the 28-day plan buttons are written only when they change');
