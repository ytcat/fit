'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
const source=process.env.GOTR_FIGHT_UI_FILE||path.join(root,'fight-ui.js');
const children=[];
const node=()=>({append(...items){children.push(...items);},prepend(...items){children.push(...items);},setAttribute(){},dataset:{},classList:{toggle(){}}});
const stage=node(),footer=node(),document={readyState:'complete',createElement:node,getElementById:id=>id==='stageContainer'?stage:null,querySelector:()=>footer,head:node(),body:node(),addEventListener(){}};
const engine={targetMode:'fight',arena:{fightView:null},isPlaying:true,lastRenderStamp:'old',inputs:0,paintUpdates:0,player:{enabled:true}};
engine.onInputState=()=>engine.inputs++;
const window={app:{lang:'en',engine,audio:{},updatePlayBtnText(){engine.paintUpdates++;}},ringfighterGame:{isModalOpen:false},addEventListener(){}};
const ctx=vm.createContext({window,document,Math});
vm.runInContext(fs.readFileSync(path.join(root,'boxing-fight.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(source,'utf8'),ctx);
const skip=children.find(n=>n.className==='fight-skip-break gr-skip');assert(skip);
function rest({paused=true,watch=false,story=false,modal=false}={}){
 const m=new window.BoxingFight({seed:42,preset:'six',standaloneFight:!story});m.endRound();m.phaseTime=2.25;
 Object.assign(engine,{fightOptions:{standaloneFight:!story},isPlaying:!paused,lastRenderStamp:'old',inputs:0,paintUpdates:0});
 engine.player.enabled=!watch;window.ringfighterGame.isModalOpen=modal;engine.arena.fightView={match:m,storyFight:story};return m;
}
for(const watch of [false,true]){
 const m=rest({watch});skip.onclick();assert.equal(m.round,1);assert.equal(m.time,0);
 if(baseline){assert.equal(m.phaseTime,10);assert.equal(engine.isPlaying,false);assert.equal(engine.inputs,0);engine.isPlaying=true;m.advance(.02);assert.equal(m.round,2);console.log('REPRODUCED paused break charged without resume in '+(watch?'Watch':'Manual'));}
 else{assert.equal(m.phaseTime,2.25);assert.equal(m.snapshot().restRemaining,7.75);assert.equal(engine.isPlaying,true);assert.equal(engine.inputs,1);assert.equal(engine.paintUpdates,1);m.advance(.02);assert.equal(m.phase,'rest');assert.equal(m.round,1);skip.onclick();assert.equal(m.phaseTime,10);m.advance(.02);assert.equal(m.round,2);assert.equal(m.phase,'round');console.log('PASS resume-only then deliberate fresh skip in '+(watch?'Watch':'Manual'));}
}
let m=rest({paused:false});skip.onclick();assert.equal(m.phaseTime,10);m.advance(.02);assert.equal(m.round,2);
m=rest({story:true});skip.onclick();assert.equal(m.phaseTime,10);assert.equal(engine.isPlaying,false);
if(!baseline){m=rest({modal:true});skip.onclick();assert.equal(m.phaseTime,2.25);assert.equal(engine.isPlaying,false);m=rest();m.result={winner:'lion'};skip.onclick();assert.equal(m.phaseTime,2.25);assert.equal(engine.isPlaying,false);}
console.log('PASS existing running/other match behavior and ownership guards');
