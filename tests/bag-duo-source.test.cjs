'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict');
const base=path.resolve(process.argv[2]||path.join(__dirname,'..')),runtime=path.resolve(process.argv[3]||base),baseline=process.argv[4]==='baseline';
const {CareerStore}=require(base+'/career-progress.js'),A=require(base+'/adventure-progress.js'),SF=require(base+'/adventure/story-flow.js');
const s=fs.readFileSync(runtime+'/adventure/oldtown.js','utf8'),code=s.slice(s.indexOf('  async function launch('),s.indexOf('  // Older entry point'));
async function scenario(kind){
 const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});store.create('Disposable bag retry QA');
 for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf('bag_drill'))]){
 const m=A.missions.find(v=>v.id===step),a=A.storyEvents.includes(step)?{type:'adventure',adventure:'story',step,outcome:step==='first_brick'?'lost':step==='market_robber'?'won':undefined}:{type:'adventure',adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[2]}};
 const r=await store.actionAsync(a);assert.ok(r.ok,step+': '+r.error);if(step==='clean_gym'){const wage=await store.actionAsync({type:'job',jobId:'clean_gym',stars:3});assert.ok(wage.ok,wage.error);}
 }
 const start=store.wallet().coins,id=store.current().id;assert.equal(start,15);
 let opts,panel=false;const calls={before:[],done:[],plays:[]};
 const S={playing:null,play:(name,o)=>{calls.plays.push(name);opts=o;return true;}};
 const scope={window:{StoryScenes:S},document:{querySelector:()=>panel?{}:null},SF:()=>SF,A:()=>A,chapterEntry:()=>null,snaps:{},starsOf:()=>0,BOSS:{},DEFS:{bag_drill:{kind:'scene',scene:'bag_duo'}},coverWhile:fn=>fn(),sceneDone:(...a)=>calls.done.push(a),before:(...a)=>{calls.before.push(a.slice(1));panel=true;return true;}};
 const launch=vm.runInNewContext(code+';launch',scope);assert.equal(await launch({store},'bag_drill',{walked:true,chapterShown:true}),true);
 if(kind==='sync-prior-retry')panel=true;
 if(kind==='new-scene')S.playing='another_scene';
 if(kind==='switched')store.create('Other profile');
 opts.onDone(kind==='normal'?{mission:{stars:1}}:kind==='replaced'?{error:'interrupted',replaced:true}:{skipped:true,error:'temporary renderer fault'});
 console.log(baseline?'BASE':'CAND',kind,{before:calls.before.length,done:calls.done.length,coins:store.wallet(store.data.profiles.find(p=>p.id===id)).coins,panel});
 const p=store.data.profiles.find(p=>p.id===id),g=store.game(p);assert.equal(store.wallet(p).coins,start);assert.equal(SF.doneOf(g,SF.find('bag_drill')),false);
 assert.equal(calls.done.length,kind==='normal'?1:0);
 assert.equal(calls.before.length,kind==='fault'&&!baseline?1:0);
 if(kind==='fault'&&!baseline){const o=calls.before[0][1];assert.equal(o.walked,true);assert.equal(o.missingFilm,true); assert.equal(panel,true);}
}
(async()=>{for(const k of ['fault','normal','replaced','sync-prior-retry','new-scene','switched'])await scenario(k)})().catch(e=>{console.error(e);process.exitCode=1});

