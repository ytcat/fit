'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const base=process.env.BASE||path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
const pad=read('fighter-pad.js');
const rules=require(path.join(base,'fighter-pad.js'));
const cut=(a,b)=>{const i=pad.indexOf(a),j=pad.indexOf(b,i);assert(i>=0&&j>i);return pad.slice(i,j);};
const actCode=cut('  const player=()=>e.player, fight=', '  function chip(id)');
const isSide=pad.split('\n').find(l=>l.includes('const isSide='));
function fixture(){
 const app={updatePlayBtnText(){}},window={ringfighterGame:{isModalOpen:false},app},env={window};
 for(const f of ['boxing-fight.js','boxing-input.js'])vm.runInNewContext(read(f),env,{filename:f});
 const m=new window.BoxingFight({seed:21,preset:'six',standaloneFight:true});m.setPlayer('lion');m.decide=()=>{};while(m.phase==='intro')m.advance(.05);
 const e={targetMode:'fight',arena:{mode:'fight',fightView:{match:m}},coach:{species:'lion'},isPlaying:true,onInputState(){}};
 const p=e.player=new window.BoxingInput(e);p.setEnabled(true);
 const hands=rules.createHands(),slips=rules.createSlips(),log=[];let now=1000,shown=true,lastFlash=null;
 const perf={now:()=>now};
 const get=new Function('e','window','app','PUNCHES','hands','slips','direction','facing','performance','shown','log','paint','lastFlash',isSide+'\n'+actCode+'\nreturn {act,flash:()=>lastFlash};');
 const ui=get(e,window,app,rules.PUNCHES,hands,slips,rules.direction,1,perf,shown,log,()=>{},lastFlash);
 const snap=()=>({playing:e.isPlaying,hand:hands.last,action:m.fighters.lion.action?.input??null,thrown:m.totals.lion.thrown,queue:Array.from(m.playerQueue,c=>c.input),flash:ui.flash(),log:log.map(r=>r.id)});
 return {m,e,p,hands,ui,snap,advance:ms=>{now+=ms;}};
}
const bad=[];
for(const control of ['hook','uppercut']){
 const q=fixture();q.e.isPlaying=false;
 const firstAccepted=q.ui.act(control);const first=q.snap();
 q.advance(50);const secondAccepted=q.ui.act(control);const second=q.snap();
 console.log(JSON.stringify({control,firstAccepted,first,secondAccepted,second}));
 if(!firstAccepted||!first.playing||first.action!==null||first.thrown!==0||first.hand!==null||first.flash!==null)bad.push(control+' first resume must not consume hand or feedback');
 if(!secondAccepted||second.action!==control||second.thrown!==1||second.hand!=='lead')bad.push(control+' first actual punch should be lead');
}
assert.deepEqual(bad,[]);
const q=fixture();assert(q.ui.act('hook'));assert.equal(q.snap().action,'hook');q.advance(50);assert(q.ui.act('hook'));const normal=q.snap();assert.deepEqual(normal.queue,['rear_hook']);assert.equal(normal.hand,'rear');
console.log('NORMAL ACCEPTED ALTERNATION',JSON.stringify(normal));
console.log('PASS paused ordinary pad touch only resumes; first genuine hook/uppercut lead, normal real alternation unchanged');

