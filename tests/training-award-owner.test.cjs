'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const base=process.env.BASE||require('node:path').resolve(__dirname,'..');
class El{
 constructor(){this.children=[];this.listeners={};this.classList={toggle(){},remove(){}};this.style={};this.dataset={};this.isConnected=true;}
 append(...ns){for(const n of ns){n.parentElement=this;this.children.push(n);}}
 prepend(n){n.parentElement=this;this.children.unshift(n);}
 after(n){if(n&&this.parentElement)this.parentElement.append(n);}
 replaceChildren(...ns){this.children=[];this.append(...ns);}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);this.isConnected=false;}
 setAttribute(){} addEventListener(k,f){this.listeners[k]=f;}showModal(){}
 getBoundingClientRect(){return {left:0,right:393,width:393,height:852,top:0,bottom:852};}
}
function setup(lang){
 const nodes=new Map(),body=new El(),find=(n,id)=>n.id===id?n:n.children.map(x=>find(x,id)).find(Boolean);
 const doc={readyState:'complete',body,documentElement:{dir:lang==='he'?'rtl':'ltr'},createElement:()=>new El(),querySelector:s=>{if(['.club-equipment-section','.club-head-tools'].includes(s)){if(!nodes.has(s)){const a=new El();body.append(a);nodes.set(s,a);}return nodes.get(s);}return null;},querySelectorAll:()=>[],getElementById:id=>{if(id==='stageContainer'){if(!nodes.has(id)){const a=new El();a.id=id;body.append(a);nodes.set(id,a);}return nodes.get(id);}return find(body,id);}};
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
 const {CareerStore}=require(base+'/career-progress.js');const seeded=new CareerStore(storage);seeded.create('Original player');
 const e={coach:{species:'lion'},targetMode:'heavy',isPlaying:true,player:{enabled:true,setEnabled(value){this.enabled=value;}}};
 const events=[];
 const ctx={app:{lang,engine:e},localStorage:storage,document:doc,performance,setInterval(){},clearInterval(){},setTimeout(){return 1;},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},addEventListener(){},dispatchEvent:event=>{if(event.type==='ringfighter-award'){events.push(event.detail);ctx.AdventureOldTown.reward(event.detail);}}};ctx.window=ctx;
 for(const file of ['game-world.js','game-tournament.js','game-domain.js','career-progress.js','adventure-progress.js','adventure/story-flow.js','career-interface.js'])vm.runInNewContext(fs.readFileSync(base+'/'+file,'utf8'),ctx,{filename:file});
 const api=e.career;ctx.ringfighterGame={store:api.store,activity:true,open:()=>{}};
 vm.runInNewContext(fs.readFileSync(process.env.OLDTOWN_PATH||base+'/adventure/oldtown.js','utf8'),ctx,{filename:'adventure/oldtown.js'});
 const createAward=()=>{api.startSession({duration:60});for(let i=0;i<240;i++)api.onFrame({swings:i%10?[]:[{actor:'lion'}],contacts:i%10?[]:[{actor:'lion',kind:'head'}]},.05);};
 return {ctx,e,api,events,doc,createAward};
}
(async()=>{
 const failures=[];
 for(const lang of ['en','he','ru'])for(const target of ['same','station','home','active','profile']){
  const {ctx,e,api,events,doc,createAward}=setup(lang);createAward();const id=api.active.id;
  const pending=api.store.withWrite.bind(api.store);
  let release;api.store.withWrite=fn=>new Promise((yes,no)=>release=()=>{try{yes(pending(fn));}catch(err){no(err);}});
  const oldOwner=api.store.current().id;
  const completion=api.finish();assert.equal(events.length,0);
  if(target==='station')e.targetMode='none';
  if(target==='home')ctx.ringfighterGame.activity=false;
  if(target==='active')api.startSession();
  if(target==='profile'){api.store.create('Another player');assert.notEqual(api.store.current().id,oldOwner);}
  release();const award=await completion;
  assert.ok(award,'original activity earns actual award');
  const owner=api.store.data.profiles.find(p=>p.id===oldOwner);
  assert.ok(owner.game.history.some(r=>r.id===id),'original career retains actual record');
  assert.equal(events.length,1);
  const hasNext=!!doc.getElementById('advNext'),toastCount=ctx.AdventureOldTown.toastLog.length;
  const expectedNext=target==='same';
  console.log(JSON.stringify({lang,target,award:award.xp,hasNext,expectedNext,toastCount}));
  if(hasNext!==expectedNext)failures.push(lang+'/'+target+' stale Next ownership');
  if(target!=='profile'&&toastCount<1)failures.push(lang+'/'+target+' lost award feedback');
  if(target==='profile'&&toastCount!==0)failures.push(lang+'/'+target+' reward feedback for wrong profile');
 }
 assert.deepEqual(failures,[]);
})().catch(e=>{console.error(e);process.exitCode=1});
