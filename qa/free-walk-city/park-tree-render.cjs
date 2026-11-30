'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const tier=process.argv[3]==='low'?'low':'normal';
  const seed=new Map(),store=new CareerStore({getItem:k=>seed.get(k)??null,setItem:(k,v)=>seed.set(k,String(v)),removeItem:k=>seed.delete(k)});
  await store.withWrite(()=>store.create('Disposable Park QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({key,value,tier})=>{
    Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>tier==='low'?2:8,configurable:true});
    if(!localStorage.getItem(key))localStorage.setItem(key,value);
    localStorage.setItem('shadowbox-language','en');
  },{key:store.key,value:seed.get(store.key),tier});
  await p.goto('http://127.0.0.1:'+s.address().port+'/?parkQA='+tier,{waitUntil:'domcontentloaded',timeout:80000});
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:80000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:80000});
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:200000});
  const location=await p.evaluate(()=>{
   const town=FreeWalk.qa.town;
   const picks=town.map.layout.blocks.filter(b=>b.kind==='park');
   for(const b of picks)for(const dz of [0,1,-1,2,-2]){
    const at=town.grid.nearest(b.x*town.S,(b.z+dz)*town.S);
    if(at&&FreeWalk.qa.teleport(at.x,at.z)){
     FreeWalk.qa.view();return {at:[at.x,at.z],cell:town.grid.idx(at.x,at.z)};
    }
   }
  });
  assert.ok(location);
  if(tier==='normal')await p.waitForFunction(()=>FreeWalk.qa.town.snapshot().dressing?.some(k=>k.form==='willow'&&k.shown>0),null,{timeout:35000});
  const stats=await p.evaluate(()=>FreeWalk.qa.town.snapshot().dressing);
  if(tier==='low')assert.equal(stats,null,'low tier does not allocate extra trees');
  else assert.ok(stats.filter(x=>['broad','upright','willow'].includes(x.form)).reduce((p,x)=>p+x.shown,0)<=36);
  assert.deepEqual(errors,[]);
  if(process.argv[2])await p.screenshot({path:process.argv[2]});
  console.log('PASS real 393x852 park maintains scoped LODs',JSON.stringify({tier,location,stats}));
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
