'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(process.argv[2]||path.join(__dirname,'..')),runtime=path.resolve(process.argv[3]||base),baseline=process.argv[4]==='baseline';
const {CareerStore}=require(base+'/career-progress.js'),A=require(base+'/adventure-progress.js');
const src=fs.readFileSync(runtime+'/adventure/oldtown.js','utf8');
const abort=src.slice(src.indexOf('  function abort()'),src.indexOf('  async function finishRun()'));
const fd=src.slice(src.indexOf('  function fightDone(view)'),src.indexOf('  // Starts (or restarts'));
const bd=src.slice(src.indexOf('  async function bossDone(view)'),src.indexOf('  // ---- development build only'));
// The bout is settled and saved at the bell (byHealth, bank, saveBoss): the real functions, not stand-ins.
const bh=src.slice(src.indexOf('  function byHealth(r, view)'),src.indexOf('  function fightDone(view)')),sb=src.slice(src.indexOf('  async function saveBoss(r, won)'),src.indexOf('  // Wins in a row survive a restart'));
const code=abort+(baseline?'':bh+(fd.includes('async function saveBoss')?'':sb))+fd+bd;
async function scenario(completed){
 const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});store.create('Disposable Hyena QA');
 const action=a=>{const r=store.gameAction(a);assert.ok(r.ok,JSON.stringify(a)+':'+r.error);};
 for(const m of A.missions.filter(m=>m.chapter===1))action({type:'adventure',adventure:'mission',missionId:m.id,measured:{[m.metric]:m.thresholds[2]}});
 action({type:'adventure',adventure:'boss',bossId:'brick',won:true});
 for(const m of A.missions.filter(m=>m.chapter===2))action({type:'adventure',adventure:'mission',missionId:m.id,measured:{[m.metric]:m.thresholds[2]}});
 assert.ok(A.canChallenge(store.game(),'king_hyena'));assert.equal(A.bossWon(store.game(),'king_hyena'),false);
 const sched=[],events=[];let xVisible=true,run;
 const view={careerEntry:{species:'lion'},match:{result:completed?{winner:'lion'}:null}};
 const root={querySelector:()=>({remove(){xVisible=false;events.push('hide-x');}}),remove(){xVisible=false;events.push('hide-goal');}};
 run={id:'king_hyena',profileId:store.current().id,def:{kind:'boss'},ctx:{store},view,rematch:false,ui:{root},ended:false};
 const scope={run,A:()=>A,window:{app:{engine:{career:{finish(){events.push('finish-career');}},arena:{fightView:view}}},StoryScenes:{play(id){events.push(id);}},gotrBoot:{checkpoint(){}}},
 restoreCast(){},backToTown(){events.push('map');scope.run=null;},currentBout:r=>scope.run===r,careerAction:async(st,a)=>{events.push('save');return st.actionAsync(a);},toast(){},stamp(){},pendingAfter:false,
 bossVerdict:()=>'',chapterOfId:()=>2,kingEndingKey:()=>'k',kingLastKey:()=>'l',BOSS:{king_hyena:{chapter:2}},BOSS_SCENE:{king_hyena:[null,'hyena_outro']},pinOf:()=> 'market',W:()=>({}),lsSet(){},setTimeout(fn,ms){sched.push({fn,ms});}};
 vm.createContext(scope);vm.runInContext(code,scope);
 if(completed)scope.fightDone(view);
 const visibleAtResult=xVisible;scope.abort(); // exact X handler (guard also covers pre-removal pointer)
 if(completed){const t=sched.find(x=>x.ms===(baseline?1500:500));assert.ok(t);await t.fn();}
 const won=A.bossWon(store.game(),'king_hyena');
 console.log(baseline?'BASE':'CAND',completed?'RESULT':'ACTIVE',{visibleAtResult,won,events});
 if(completed){assert.equal(won,!baseline);assert.equal(visibleAtResult,baseline);assert.equal(events.includes('map'),baseline);if(!baseline)assert.ok(events.includes('save'));}
 else{assert.equal(won,false);assert.equal(events.includes('map'),true);assert.equal(visibleAtResult,true);}
}
(async()=>{for(const c of [true,false])await scenario(c)})().catch(e=>{console.error(e);process.exitCode=1});

