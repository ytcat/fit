'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),runtime=path.resolve(process.argv[3]||root),baseline=process.argv[4]==='baseline';
const {CareerStore}=require(root+'/career-progress.js'),A=require(root+'/adventure-progress.js'),T=require(root+'/adventure/story/trials-core.js');
const s=fs.readFileSync(runtime+'/adventure/story/story-scenes.js','utf8');
const code=s.slice(s.indexOf(s.includes('    function clearMemo(')?'    function clearMemo(':'    function restart('),s.indexOf('    function gameFrame('))+s.slice(s.indexOf('    async function endGame()'),s.indexOf('    return true;\n  }\n\n  window.StoryScenes'));
function node(){return {children:[],dataset:{},attrs:{},disabled:false,remove(){this.removed=true},append(...a){this.children.push(...a)},focus(){},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}}}
function played(){const t=new T.BarrageTrial();let n=0;while(!t.done&&n++<10000){const b=t.b;if(b.state==='fly'&&t.t>=b.land-.20&&t.t<b.land&&(!t.dodge||t.dodge.t0<b.t0))t.key(t.r.keys[b.kind],true);t.step(1/120)}assert.equal(t.done,true);assert.equal(t.result(A.starsFor).stars,3);return t;}
async function scenario(fail,leave=false){
 const data=new Map(),st=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});st.create('Rooftop QA');
 for(const m of A.missions.filter(m=>m.chapter===1)){const r=st.gameAction({type:'adventure',adventure:'mission',missionId:m.id,measured:{[m.metric]:m.thresholds[2]}});assert.ok(r.ok);}
 assert.ok(st.gameAction({type:'adventure',adventure:'boss',bossId:'brick',won:true}).ok);
 let release,record=0,first=played(),result=first.result(A.starsFor);const delay=new Promise(r=>release=r),original=st.actionAsync.bind(st);
 st.actionAsync=async a=>{record++;await delay;return fail?{ok:false,error:'controlled save failed'}:original(a)};
 const ui={retry:node(),d:node(),keys:{left:node()},dpad:{dataset:{}}},run={t:40,id:'rooftop_barrage',closed:false};
 const left=[],context={run,ui,window:{AdventureProgress:A,ringfighterGame:{store:st,apply(){}},dispatchEvent(){}},game:{make:()=>new T.BarrageTrial(),detail:()=>''},sim:first,hard:false,easy:0,nextTry:()=>0,marksText:()=>['',''],tries:{},finish:r=>left.push(r),memo:{},acts:0,directInput:null,direct:false,Trial:T,Trials:()=>T,opts:{},id:'rooftop_barrage',gw:{},w:()=>({medal:['','Bronze','Silver','Gold'],none:'None',streak:'Streak',newBest:'Best',best:'Best',saveErr:'Error: ',again:'Again',next:'Next'}),el:node,stars:()=>'',saveBest:()=>({best:result.score}),CustomEvent:function(){}};
 vm.createContext(context);vm.runInContext(code,context);
 const pending=context.endGame();assert.equal(record,1);assert.equal(context.run.result.stars,3);assert.equal(st.game().adventure.missions.rooftop_balloons,undefined);
 const oldSim=context.sim,disabled=ui.retry.disabled;context.restart();const reset=context.sim!==oldSim;
 assert.equal(reset,baseline);assert.equal(disabled,!baseline);
 console.log(baseline?'BASE':'CAND','PENDING', {fail,disabled,reset,oldResult:!!context.run.result});
 if(context.askLeave&&leave){context.askLeave();assert.equal(left.length,0,'leaving waits for the save');}
 release();await pending;
 const after={live:!context.sim.done,result:!!run.result,card:!!ui.result,stars:st.game().adventure.missions.rooftop_balloons?.stars??0,disabled:ui.retry.disabled};
 console.log('AFTER',after);assert.equal(after.live,baseline);assert.equal(after.result,!baseline);assert.equal(after.card,true);assert.equal(after.stars,fail?0:3);assert.equal(after.disabled,false);
 if(context.askLeave&&leave){assert.equal(left.length,1);assert.equal(left[0].mission.stars,3);assert.equal(!!left[0].saved.ok,!fail);return;}
 context.restart();assert.notEqual(context.sim,oldSim);assert.equal(context.sim.done,false);assert.equal(run.result,null);assert.equal(ui.result,null);
}
(async()=>{for(const f of [true,false])for(const leave of [false,true])await scenario(f,leave)})().catch(e=>{console.error(e);process.exitCode=1});

