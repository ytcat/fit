// Source A/B for the actual Burst HUD and fight clock; use node ... baseline-root candidate-root.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const [base,candidate]=process.argv.slice(2);
assert(base&&candidate,'pass baseline and candidate roots');
const file=(root,name)=>fs.readFileSync(path.join(root,name),'utf8');
class Element{
 constructor(){this.children=[];this.hidden=false;this.disabled=false;this.dataset={};this.attrs={};this.handlers={};this.classList={toggle(){},contains(){return false;}};this.style={setProperty(){}};}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this.handlers[k]=fn;}
 getBoundingClientRect(){return {left:0,top:0,right:393,bottom:852,width:393,height:852};}
 click(){if(!this.hidden&&!this.disabled)this.handlers.click?.();}
}
function setup(root,lang='en'){
 const stage=new Element(),document={body:new Element(),readyState:'complete',createElement:()=>new Element(),getElementById:id=>id==='stageContainer'?stage:null,addEventListener(){}};
 const context=vm.createContext({console,document,setInterval(){},localStorage:{getItem(){return '1';},setItem(){}}});context.window=context;
 for(const f of ['boxing-input.js','boxing-fight.js'])vm.runInContext(file(base,f),context,{filename:f});
 vm.runInContext(`
 const m=new BoxingFight({seed:41,preset:'quick'});
 const e={coach:{species:'lion'},arena:{mode:'fight',fightView:{match:m}},targetMode:'fight',isPlaying:true,animTime:0};
 let updates=0;window.app={lang:${JSON.stringify(lang)},engine:e,setLanguage(s){this.lang=s;},updatePlayBtnText(){updates++;}};
 e.player=new BoxingInput(e);e.player.setEnabled(true);
 for(let i=0;i<400&&m.phase!=='round';i++)m.advance(1/60);
 if(m.phase!=='round')throw new Error('fixture round did not start');
 m.fighters.lion.action=null;m.fighters.lion.burst.charge=1;
 if(!m.requestBurst('lion'))throw new Error('fixture Burst not accepted');m.burstStep('lion');
 if(m.burstState('lion').status!=='active')throw new Error('fixture Burst not active');
 let orders=0;const realRequest=m.requestBurst.bind(m);m.requestBurst=(a)=>{orders++;return realRequest(a);};
 const snapshot=()=>JSON.stringify({time:m.time,state:m.burstState('lion'),action:m.fighters.lion.action?.id,condition:m.fighters.lion.condition,events:m.events.length,orders});
 `,context);
 vm.runInContext(file(root,'burst-ui.js'),context,{filename:'burst-ui.js'});
 const button=stage.children.find(x=>x.id==='burstControl');
 assert(button&&!button.hidden&&button.disabled,'live committed Burst disabled');
 return {context,button,run:s=>vm.runInContext(s,context)};
}
for(const lang of ['en','he','ru']){
 for(const [root,expected] of [[base,false],[candidate,true]]){
  const {button,run}=setup(root,lang);
  const before=run('snapshot()');
  run('e.isPlaying=false;burstControl.paint()');
  assert.equal(button.dataset.state,'active');
  assert.equal(button.disabled,!expected,lang+' active pause button enabled only in candidate');
  if(expected)assert.equal(button.children[1].textContent,run('BurstUI.WORDS[app.lang].paused'));
  button.click();
  assert.equal(run('e.isPlaying'),expected,lang+' touch semantics: resumes only in candidate');
  assert.equal(run('snapshot()'),before,'no extra order, clock, charge, action or health mutation');
  assert.equal(run('updates'),expected?1:0);
  assert.equal(button.disabled,true,'immediately disabled while resumed active Burst continues');
  button.click();assert.equal(run('snapshot()'),before,'second activation blocked while active');
 }
}
{
 const {button,run}=setup(candidate);
 run('e.isPlaying=false; e.player.enabled=false;burstControl.paint()');
 assert(button.disabled,'Watch mode remains unable to resume via Burst');
 button.click();assert.equal(run('e.isPlaying'),false);
 run('e.player.enabled=true;burstControl.paint()');assert(!button.disabled,'return to manual while paused');
 run('window.ringfighterGame={isModalOpen:true}');button.click();assert.equal(run('e.isPlaying'),false,'modal blocks resume');
 run('window.ringfighterGame.isModalOpen=false;buttonCaught=0');button.click();assert(run('e.isPlaying'));assert(button.disabled);
}
{
 const {button,run}=setup(candidate);
 // Real match, clear the sequence naturally before replenishing the meter.
 run('for(let i=0;i<500&&m.burstState("lion").status==="active";i++)m.advance(1/120); for(let i=0;i<500&&m.burstState("lion").status==="recover";i++)m.advance(1/120);m.fighters.lion.burst.charge=1; e.isPlaying=false;burstControl.paint()');
 assert.equal(button.dataset.state,'paused');assert(!button.disabled);
 const before=run('snapshot()');button.click();assert.equal(run('snapshot()'),before);assert(run('e.isPlaying'));assert.equal(button.dataset.state,'ready');assert(!button.disabled);
 button.click();assert.equal(run('orders'),1,'a fresh deliberate press orders a ready Burst');
}
console.log('PASS source A/B: active paused Burst native-button gating was blocked; candidate resume only, preserves real clock/charge/action/health, immediately disables, Watch/modal unchanged, ready requires deliberate second press; EN/HE/RU.');
