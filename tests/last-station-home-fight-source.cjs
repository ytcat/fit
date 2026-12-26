'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
async function exercise({club,menu,baseline,assert}){
 const track=club.split('\n').find(line=>line.includes('lastPractice=mode;')&&line.includes('if(!fight'));
 const initial=club.split('\n').find(line=>line.trim()==="let lastPractice='none';");
 const restore=club.split('\n').find(line=>line.includes('const returnToGym='));
 const retire=menu.slice(menu.indexOf('  async function returnToMainMenu(){'),menu.indexOf('  function options({walk=false,'));
 assert(track&&initial&&restore&&retire.includes("game.activity=false")&&retire.includes("chooseTarget?.('none')"));
 const e={targetMode:'none',isPlaying:false,career:{finish:async()=>{}},arena:{mode:'none',setTarget(mode){this.mode=mode;}},lastRenderStamp:null};
 const game={activity:true,close(){},store:{current:()=>({id:'owner'})}},visits=[];
 const win={ringfighterGame:game,app:{engine:e,updatePlayBtnText(){}},trainingControls:{chooseTarget(mode){visits.push(mode);e.targetMode=mode;e.arena.setTarget(mode);}},GameModes:{clearRound(){}},gotrBoot:{adventure(){}},AdventureOldTown:{leave(){}}};
 const api=new Function('window','e','show',initial+'\nfunction paint(){const mode=e.targetMode||"none",fight=mode==="fight";'+track+'}\n'+restore+'\n'+retire+'\nreturn {paint,returnToGym,returnToMainMenu,remember:()=>lastPractice};')(win,e,()=>{});
 // Mimic actual interval repaint after user selected Heavy and then started a standalone Fight.
 win.trainingControls.chooseTarget('heavy');api.paint();assert(api.remember()==='heavy','heavy remembered');
 win.trainingControls.chooseTarget('fight');api.paint();assert(api.remember()==='heavy','fight did not change practice');
 await api.returnToMainMenu();assert(e.targetMode==='none'&&e.arena.mode==='none'&&game.activity===false,'Home parked fight');
 for(let i=0;i<5;i++)api.paint();
 const remembered=api.remember();game.activity=true;api.returnToGym();
 const mode=e.targetMode;assert(mode===(baseline?'none':'heavy'),'remembered mode '+mode);
 // An explicit Shadowboxing choice during an actual training entry stays chosen.
 win.trainingControls.chooseTarget('none');api.paint();assert(api.remember()==='none','intentional none retained');
 win.trainingControls.chooseTarget('fight');api.paint();await api.returnToMainMenu();api.paint();game.activity=true;api.returnToGym();assert(e.targetMode==='none','subsequent deliberate none works');
 return {parked:'none',remembered,resumed:mode,explicitShadow:e.targetMode,visits};
}
exercise({club:read('club-interface.js'),menu:read('main-menu.js'),baseline,assert}).then(x=>console.log(baseline?'REPRODUCED actual Home cleanup resets remembered Heavy station':'PASS actual Home cleanup preserves remembered Heavy and deliberate Shadowboxing',JSON.stringify(x))).catch(e=>{console.error(e);process.exitCode=1;});
