'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const root=process.env.GOTRFIX||require('node:path').resolve(__dirname,'../..'),{serve}=require(root+'/qa/free-walk-city/serve.cjs'),{CareerStore}=require(root+'/career-progress.js');
const A=require(root+'/adventure-progress.js'),C=require(root+'/adventure/free-walk/free-walk-core.js');
(async()=>{
 const server=await serve();let b;
 try{
 b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 for(const hour of (process.env.FAIR_TEST_HOUR?[process.env.FAIR_TEST_HOUR]:["morning","night"])){
  const ctx=await b.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
  const local=new Map(),storage={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,String(v)),removeItem:k=>local.delete(k)};
  const seed=new CareerStore(storage);seed.create('Disposable Fair '+hour,false,'lion');
  const id=seed.current().id;
  if(hour==='night'){
   seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
   local.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  } else {
   assert.equal(seed.gameAction({type:'adventure',adventure:'story',step:'dream_arrival'}).ok,true);
   local.set(C.walkKey(id),JSON.stringify({step:'dream_gym_talk',phase:'arrived',open:false,t:Date.now()}));
  }
  seed.award({id:'fair-fixture-'+hour,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  const coins=seed.wallet().coins;assert.ok(coins>=5);
  local.set(C.saveKey(id),C.serialize({x:89.48*3,z:-3.54*3,ry:Math.PI/2}));
  await ctx.addInitScript(items=>{for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...local]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:45000});
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:30000});
  await p.waitForFunction(()=>window.FreeWalk?.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:100000});
  const view=await p.evaluate(()=>{const t=FreeWalk.qa.town,f=FreeWalk.snapshot();return {time:f.time,position:f.s,walk:f.walk,active:t.hasFairAttendant('fair-maze'),attendants:t.snapshot().fairAttendants.ids};});
  assert.equal(view.time,hour);assert.equal(view.walk,null);assert.equal(view.active,true);
  assert.equal(view.attendants.length,hour==='night'?24:1);
  await p.getByRole('button',{name:'Enter maze',exact:true}).tap({timeout:30000});
  assert.equal(await p.evaluate(()=>ringfighterGame.store.wallet().coins),coins);
  await p.screenshot({path:(process.env.OUT||require('node:os').tmpdir())+'/'+hour+'-staffed-entrance.jpg',timeout:35000});
  await p.waitForTimeout(400);await p.getByRole('button',{name:'Pay 5 coins and start',exact:true}).tap();
  await p.locator('dialog.fw-maze-active').waitFor({timeout:30000});
  const paid=await p.evaluate(()=>({balance:ringfighterGame.store.wallet().coins,distance:FreeWalk.snapshot().camDist,maze:FreeWalk.snapshot().maze}));
  assert.equal(paid.balance,coins-5);assert.ok(paid.distance<=3.651);
  await p.screenshot({path:(process.env.OUT||require('node:os').tmpdir())+'/'+hour+'-inside.jpg',timeout:35000});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({hour,view,paid,pass:true}));
  await ctx.close();
 }
 }finally{if(b)await b.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
