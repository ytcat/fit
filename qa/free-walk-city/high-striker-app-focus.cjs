'use strict';
// Seeded disposable actual Fair street, native strength control and real booth WebGL. Only unrelated street drawing/warm-up bypassed.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const server=await serve();
 const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  seed.create('Disposable Striker QA',false,'lion');const id=seed.current().id;
  seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  for(let i=0;i<4;i++)seed.award({id:'striker-native-earned-'+i,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  const coins=seed.wallet().coins;assert.ok(coins>=10);
  data.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  data.set('gotr.adv.intro.'+id,'1');data.set(C.saveKey(id),C.serialize({x:279.92,z:-62.47,ry:Math.PI/2}));data.set('shadowbox-language','en');
  await ctx.addInitScript(kv=>{for(const [k,v] of kv)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:50000});
  await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:95000});
  await p.evaluate(()=>{
   const r=app.engine.renderer,draw=r.render;
   window.highStrikerDraws=0;
   r.render=function(scene,camera){if(scene.name==='High Striker • training rig'){highStrikerDraws++;return draw.call(this,scene,camera);}};
   const raw=FreeWalkTown.build;FreeWalkTown.build=(...args)=>{const town=raw(...args);town.ready=async()=>true;return town;};
  });
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  const snap=()=>p.evaluate(()=>FreeWalk.snapshot()),wallet=()=>p.evaluate(()=>ringfighterGame.store.wallet().coins);
  await p.waitForFunction(()=>FreeWalk.snapshot()?.fairSkillEntries?.some(q=>q.game==='high-striker'&&q.visible),null,{timeout:110000});
  const entry=(await snap()).fairSkillEntries.find(q=>q.game==='high-striker');
  assert.ok(await p.evaluate(({x,z})=>FreeWalk.qa.teleport(x,z),entry));
  await p.waitForFunction(()=>document.querySelector('.fw-arcade-title')?.textContent==='High Striker');
  const old=(await snap()).s,show=n=>p.locator('.fw-arcade').getByRole('button',{name:n,exact:true});
  assert.equal(await wallet(),coins);
  await show('Play').evaluate(e=>e.click());assert.equal(await wallet(),coins);
  const time=Date.now();await p.clock.install({time});await p.clock.pauseAt(time+1000);
  await show('Pay 5 coins and play').evaluate(e=>e.click());
  const hit=p.locator('.fair-striker-hit');await hit.waitFor();
  await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
  assert.equal(await wallet(),coins-5);
  assert.equal(await p.locator('.fair-striker-stage').getAttribute('data-rig'),'on');
  const input=await ctx.newCDPSession(p),box=await hit.boundingBox();
  assert.ok(box?.height>=44&&box.y+box.height<=852);
  const pt={x:box.x+box.width/2,y:box.y+box.height/2,id:1};
  const down=()=>input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
  const up=(type='touchEnd')=>input.send('Input.dispatchTouchEvent',{type,touchPoints:[]});
  await down();await p.clock.runFor(180);await up('touchCancel');
  assert.match(await p.locator('.fair-striker-feedback').textContent(),/Swing 1 \/ 3/);
  for(const [idx,hold] of [1040,700,840].entries()){
   await down();assert.equal(await hit.textContent(),'Release to swing');await p.clock.runFor(hold);await up();
   const expected=await p.evaluate(hold=>FairStrikerGame.score(hold),hold);
   const actual=await p.locator('.fair-striker-feedback').textContent();assert.match(actual,new RegExp('Swing '+(idx+1)+' / 3'));
   assert.equal(Number(actual.split('·')[1]),expected);
   if(idx===0){
    await p.clock.runFor(470);assert.notEqual(await p.locator('[data-strike-puck]').getAttribute('transform'),'translate(0 0)');
    if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/real-paid-striker.png'});
    await p.clock.runFor(475);
   }else await p.clock.runFor(945);
  }
  await p.locator('.fw-arcade-receipt').getByText(/Prize: \d+ coins/).waitFor({timeout:12000});
  const result=await p.evaluate(()=>ringfighterGame.store.game().fairStriker),winner=10+Math.floor(5*(result.score-1000)/500);
  assert.equal(result.state,'won');assert.equal(await wallet(),coins-5+winner);
  await p.locator('.fw-arcade-receipt button').evaluate(e=>e.click());
  assert.deepEqual((await snap()).s,old);assert.equal((await snap()).arcadeOpen,false);
  const dataOut=await p.evaluate(()=>({draws:highStrikerDraws,rows:ringfighterGame.store.game().ledger.filter(x=>x.gameId==='high-striker').map(x=>[x.type,x.coins])}));
  assert.ok(dataOut.draws>=5);assert.deepEqual(dataOut.rows,[['spend',-5],['earn',winner]]);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({score:result.score,initialCoins:coins,finalCoins:await wallet(),...dataOut}));
 }finally{await b.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
