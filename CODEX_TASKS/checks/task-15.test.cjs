// The Super Punch caption is written only when it changes.
// Run from the repository root: node <this file>
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const FILE=process.env.CODEX_FILE||'sunday-punch.js';

let writes=0;const timers=[],made=[],stored=new Map();
function element(tag){
 const text={value:''},dir={value:''};
 const node={tag,hidden:false,children:[],append(...n){this.children.push(...n);},setAttribute(){},addEventListener(){},
  get textContent(){return text.value;},set textContent(v){writes++;text.value=String(v);},
  get dir(){return dir.value;},set dir(v){writes++;dir.value=String(v);}};
 made.push(node);return node;
}
const stage=element('div'),engine={targetMode:'none',arena:{fightView:null}},app={lang:'en',engine};
const document={readyState:'complete',documentElement:{dir:'ltr'},body:{classList:{toggle(){}}},createElement:element,getElementById:id=>id==='stageContainer'?stage:null,addEventListener(){}};
const context={document,app,localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},setTimeout(){},setInterval(fn,ms){timers.push({fn,ms});},Math,Object,String};
context.window=context;
for(const file of ['super-punch-film.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),context,{filename:file});
vm.runInNewContext(fs.readFileSync(FILE,'utf8'),context,{filename:'sunday-punch.js'});
assert.deepEqual(timers.map(t=>t.ms),[120],'the file keeps its one 120 ms timer');
const tick=timers[0].fn,title=made.find(n=>n.tag==='strong'),scene=made.find(n=>n.tag==='em'),skip=made.find(n=>n.tag==='button'),cap=made.find(n=>n.className==='sp-caption');
const steady=label=>{tick();writes=0;for(let i=0;i<500;i++)tick();assert.equal(writes,0,label+': the same text was written again '+writes+' times in one minute');};

// 1. No fight at all: the ordinary state of the game.
steady('no fight');assert.equal(title.textContent,'Super Punch');assert.equal(title.dir,'auto');assert.equal(scene.textContent,'');assert.equal(scene.dir,'ltr');assert.equal(skip.textContent,'Skip');assert.equal(skip.hidden,true);assert.equal(cap.hidden,true);
// 2. A change of language is still written.
app.lang='he';document.documentElement.dir='rtl';steady('Hebrew');assert.equal(skip.textContent,'דילוג');assert.equal(scene.dir,'rtl');
app.lang='ru';document.documentElement.dir='ltr';steady('Russian');assert.equal(skip.textContent,'Пропустить');assert.equal(scene.dir,'ltr');
// 3. A named Super Punch is still shown under its own name, in the chosen language, with the closing line.
app.lang='en';engine.targetMode='fight';
engine.arena.fightView={match:{time:100,finisherLab:true,fighters:{lion:{},rabbit:{}},result:{finisher:'thunder_cross',finisherTime:0},finisherHold:()=>true},sundayPunch:{film:{ending:{line:{en:'The crowd stops it',ru:'Толпа'}}}}};
steady('Thunder Cross');assert.equal(title.textContent,'Thunder Cross');assert.equal(scene.textContent,'The crowd stops it');assert.equal(cap.hidden,false);
app.lang='ru';steady('Thunder Cross in Russian');assert.equal(title.textContent,'Громовой кросс');assert.equal(scene.textContent,'Толпа');
// 4. After the fight everything goes back.
app.lang='en';engine.targetMode='none';engine.arena.fightView=null;steady('after the fight');assert.equal(title.textContent,'Super Punch');assert.equal(scene.textContent,'');assert.equal(cap.hidden,true);
console.log('PASS the Super Punch caption is written only when it changes');
