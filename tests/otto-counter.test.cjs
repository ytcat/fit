'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(process.argv[2]||path.join(__dirname,'..')),runtime=path.resolve(process.argv[3]||base),baseline=process.argv[4]==='baseline';
const {CareerStore}=require(path.join(base,'career-progress.js')),A=require(path.join(base,'adventure-progress.js')),SF=require(path.join(base,'adventure/story-flow.js'));
const s=fs.readFileSync(path.join(runtime,'adventure/oldtown.js'),'utf8');
const shopSource=s.slice(s.indexOf('  function shop(ctx, id, o = {})'),s.indexOf('  // Starts the step itself'));
// Exercise exact beat button click wrapper; only layout and irrelevant visual helpers are stubbed.
const rowSource=s.slice(s.indexOf('    for (const [label, fn, main, keep]'),s.indexOf('    const dev=o.mission'));
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve}};
async function scenario(fail=false){
 const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});store.create('Disposable Otto QA');
 for(const id of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf('buy_heavy_bag'))]){
  const m=A.missions.find(a=>a.id===id);const action=A.storyEvents.includes(id)?{type:'adventure',adventure:'story',step:id,outcome:id==='first_brick'?'lost':id==='market_robber'?'won':undefined}:{type:'adventure',adventure:'mission',missionId:id,measured:{[m.metric]:id==='clean_gym'?m.thresholds[2]:m.thresholds[0]}};
  const r=await store.actionAsync(action);assert.ok(r.ok,id+': '+r.error);if(id==='clean_gym'){const wage=await store.actionAsync({type:'job',jobId:'clean_gym',stars:3});assert.ok(wage.ok,wage.error)}
 }
 const initial=store.wallet().coins,lock=deferred();assert.ok(initial>=90);
 let calls=0,walks=0,panels=0,after=0,panel, writes=0, failFirst=fail;
 const closeBeat=()=>{if(panel){panel.isConnected=false;panel.dialog.open=false;panel=null;}};
 const build=(o)=>{closeBeat();panels++;const row={buttons:[],append(x){this.buttons.push(x)}};const btn=(text,onclick)=>({text,onclick,disabled:false,focus(){}});
  new Function('o','row','btn','closeBeat',rowSource)(o,row,btn,closeBeat);
  const dialog={open:true,querySelectorAll:()=>row.buttons,setAttribute(){},removeAttribute(){}};
  panel={setAttribute(){},removeAttribute(){},isConnected:true,closest:()=>dialog,querySelectorAll:()=>row.buttons,dialog,buttons:row.buttons};return panel;};
 const recordStory=async(ctx,id)=>{calls++;await lock.promise;if(failFirst){failFirst=false;return {ok:false,error:'Browser storage is unavailable'};}writes++;return ctx.store.actionAsync({type:'adventure',adventure:'story',step:id});};
 const lang=()=> 'en',context={SF:()=>SF,FW:()=>({have:'Have {c}',short:'Short {k}',buy:'Buy for {p}',back:'Back'}),FWalk:()=>({storyArrived:()=>true}),rg:()=>({store}),window:{GameDomain:{freeMode:()=>false},gotrBoot:{checkpoint(){}}},snaps:{},DEFS:{buy_heavy_bag:{item:'heavy_bag',film:'dream_otto_shop'}},A:()=>A,T:x=>typeof x==='object'?x.en:x,L:x=>x,gearPrice:()=>90,coins:()=>store.wallet().coins,fill:(x,o)=>x.replace(/\{(.*?)\}/g,(_,k)=>o[k]),goalLine:()=>'',standLine:()=>'',said:()=>[],kickerOf:()=>'',recordStory,walkOn:()=>{walks++;return false},afterBeat:()=>{after++;closeBeat()},beat:build,closeBeat,openMap(){},CH:{1:{pin:'oldtown'}},lang};
 const shop=vm.runInNewContext(shopSource+';shop',context);shop({store},'buy_heavy_bag',{counter:true});
 const visible=panel,click=visible.buttons[0];assert.equal(click.text,'Buy for 90');click.onclick();
 assert.equal(calls,1);assert.equal(store.wallet().coins,initial);
 const pending={open:visible.dialog.open,connected:visible.isConnected,disabled:visible.buttons.map(x=>x.disabled),coins:store.wallet().coins};
 console.log('PENDING',JSON.stringify(pending));assert.equal(pending.open,!baseline);
 if(!baseline)assert.ok(pending.disabled.every(Boolean));
 lock.resolve();await new Promise(r=>setImmediate(r));
 if(fail){assert.equal(store.wallet().coins,initial);assert.equal(panel.dialog.open,true);assert.ok(panel.buttons.every(x=>!x.disabled));assert.equal(walks,0);panel.buttons[0].onclick();await new Promise(r=>setImmediate(r));}
 assert.equal(store.wallet().coins,initial-90);assert.equal(writes,1);assert.equal(walks,1);assert.equal(after,1);assert.equal(SF.doneOf(store.game(),SF.find('buy_heavy_bag')),true);console.log('SETTLED',JSON.stringify({fail,initial,coins:store.wallet().coins,writes,panels,walks,after}));
}
(async()=>{await scenario();await scenario(true);console.log(baseline?'REPRODUCED counter vanishes before payment commits':'PASS counter owns pending purchase and recovers failed save; one charge')})().catch(e=>{console.error(e);process.exitCode=1});

