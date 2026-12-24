'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const base=path.resolve(process.argv[2]||path.join(__dirname,'..')),runtime=path.resolve(process.argv[3]||base),baseline=process.argv[4]==='baseline';
const {CareerStore}=require(base+'/career-progress.js'),A=require(base+'/adventure-progress.js'),SF=require(base+'/adventure/story-flow.js'),ST=require(base+'/adventure/story.js');
const src=fs.readFileSync(runtime+'/adventure/oldtown.js','utf8');
const old=src.slice(src.indexOf('  function conversation('),src.indexOf('  // The cut ends at the bus stop'));
async function test(error){
 const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});store.create('Apology QA');
 for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf('dream_apology'))]){
  const m=A.missions.find(v=>v.id===step),a=A.storyEvents.includes(step)?{type:'adventure',adventure:'story',step,outcome:step==='first_brick'?'lost':undefined}:{type:'adventure',adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}};
  const r=await store.actionAsync(a);assert.ok(r.ok,step+':'+r.error);
 }
 const start=store.wallet().coins,panels=[],routes=[],records=[],pending=[];
 let opts;
 const S={sceneIds:['dream_apology'],play:(id,o)=>{opts=o;}};
 const window={StoryScenes:S,gotrBoot:{checkpoint(){}}};
 const context={window,SF:()=>SF,A:()=>A,FW:()=>SF.copy.en,FWalk:()=>null,DEFS:{dream_apology:{scene:'dream_apology'}},lang:()=> 'en',T:x=>typeof x==='object'?x.en:x,L:x=>x,
 kickerOf:()=>'',standLine:()=>'',said:(id,kind)=>ST.pick(id,kind).map(x=>({who:x.who,text:x.text.en})),
 beat:o=>panels.push(o),rg:()=>({close:()=>{}}),mark(){},chapterTitle(){},OPENING_CUT:15.6,
 coverWhile:fn=>{const p=fn();pending.push(p);return p;},recordStory:async(ctx,id)=>{records.push(id);return ctx.store.actionAsync({type:'adventure',adventure:'story',step:id});},
 filmDone:(ctx,id,res,fresh)=>routes.push({id,res,fresh,current:SF.state(store.game(),1).current.id})
 };
 const play=vm.runInNewContext(old+';playFilm',context);
 play({store},'dream_apology');assert.ok(opts);
 opts.onDone(error?{skipped:true,error:'controlled set load failure'}:{skipped:true});
 await Promise.all(pending);
 const after={current:SF.state(store.game(),1).current.id,done:SF.doneOf(store.game(),SF.find('dream_apology')),coins:store.wallet().coins,panels:panels.length,records:records.length,routes:routes.length};
 console.log(baseline?'BASE':'CAND',error?'FAIL':'SKIP',after);
 if(!baseline&&error){assert.deepEqual(after,{current:'dream_apology',done:false,coins:start,panels:1,records:0,routes:0});assert.equal(panels[0].inGym,true);assert.match(panels[0].lines[0].text,/bag fell/);panels[0].buttons[0][1]();assert.equal(panels.length,2);assert.match(panels[1].lines[0].text,/Go to Otto/);assert.equal(records.length,0);assert.equal(routes.length,0);panels[1].buttons[0][1]();await Promise.all(pending);}
 else assert.equal(after.current,'market_robber');
 assert.equal(SF.state(store.game(),1).current.id,'market_robber');assert.equal(records.length,1);assert.equal(routes.length,1);assert.equal(store.wallet().coins,start);
}
(async()=>{for(const e of [true,false])await test(e)})().catch(e=>{console.error(e);process.exitCode=1});

