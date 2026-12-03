'use strict';
// Real street entrance, touch controls, Web Lock and wallet. Coordinates only seed reproducible disposable saves.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const deployed=process.env.GOTR_FAIR_QA_URL,expected=process.env.GOTR_FAIR_QA_EXPECT;
 const server=deployed?null:await serve();
 const gameUrl=deployed||'http://127.0.0.1:'+server.address().port+'/?gfx=low';
 const b=await chromium.launch({...(deployed&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  seed.create('Disposable Booth QA',false,'lion');const id=seed.current().id;
  seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  for(let i=0;i<4;i++)seed.award({id:'fair-arcade-native-earned-'+i,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  let coins=seed.wallet().coins;assert.ok(coins>=10);
  data.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),C.serialize({x:279.92,z:-62.47,ry:Math.PI/2}));
  data.set('shadowbox-language','en');
  await ctx.addInitScript(kv=>{for(const [k,v] of kv)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(gameUrl,{waitUntil:'domcontentloaded',timeout:50000});
  await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:95000});
  if(expected) assert.equal(await p.evaluate(()=>window.APP_VERSION?.number),expected);
  await p.evaluate(()=>{const renderer=app.engine.renderer,paint=renderer.render;
    window.boxingRealDraws=0;
    renderer.render=function(scene,camera){if(scene.name==='Midnight Bell • training rig'){boxingRealDraws++;return paint.call(this,scene,camera);}};
    const open=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=open(...a);t.ready=async()=>true;return t;};
  });console.log('Exact app and coach ready');
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  const snap=()=>p.evaluate(()=>FreeWalk.snapshot()),wallet=()=>p.evaluate(()=>ringfighterGame.store.wallet().coins);
  await p.waitForFunction(()=>FreeWalk.snapshot()?.fairSkillEntries.filter(s=>s.visible).length===4,null,{timeout:110000});
  console.log('Street Fair booth ready');
  const show=n=>p.locator('.fw-arcade').getByRole('button',{name:n,exact:true});
  assert.equal(await p.locator('.fw-arcade-title').textContent(),'The Midnight Bell');
  const old=await snap();assert.equal(old.time,'night');assert.equal(await wallet(),coins);
  if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/fair-street-boxing.png'});
  await show('Play').evaluate(e=>e.click());assert.equal(await wallet(),coins);await show('Cancel').evaluate(e=>e.click());assert.equal(await wallet(),coins);
  // Simulate a second tab holding the shared Fair ticket without changing the save.
  const hold=await ctx.newPage();await hold.goto(new URL('favicon.ico',gameUrl).href);
  await hold.evaluate(async id=>{window.hold=new Promise(resolve=>{navigator.locks.request('ringfighter-fair-maze:'+id,()=>new Promise(done=>{window.unlock=done;resolve(true);}));});await hold;},id);
  // The game itself must receive native touch; the ticket button need
  // not wait for a new compositing frame while the controlled clock is paused.
  await show('Play').evaluate(e=>e.click());await show('Pay 5 coins and play').evaluate(e=>e.click());
  await p.getByText('A game is occupied in another tab.').waitFor();assert.equal(await wallet(),coins);
  await hold.evaluate(()=>window.unlock());await hold.close();
  const startClock=Date.now();await p.clock.install({time:startClock});await p.clock.pauseAt(startClock+1000);
  await show('Pay 5 coins and play').evaluate(e=>e.click());
  await p.locator('.fair-punch').waitFor();await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
  assert.equal(await wallet(),coins-5);assert.equal((await snap()).arcadeOpen,true);assert.ok(await p.evaluate(()=>boxingRealDraws>0));console.log('Paid actual stock-rig 3D booth ready');
  if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/fair-entered-boxing.png'});
  const phase=()=>p.locator('.fair-punch').evaluate(e=>Number(e.style.getPropertyValue('--punch-phase')));
  const hit=p.locator('.fair-punch-hit');
  const strengthInput=await ctx.newCDPSession(p),bounds=await hit.boundingBox();
  assert.ok(bounds?.height>=44&&bounds.y+bounds.height<=852);
  const origin={x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2,id:1};
  const touchStrength=(type,down=false)=>strengthInput.send('Input.dispatchTouchEvent',{type,touchPoints:down?[origin]:[]});
  assert.equal(await phase(),0);
  await touchStrength('touchStart',true);await p.clock.runFor(130);assert.ok(await phase()>.10);
  await touchStrength('touchCancel');assert.equal(await phase(),0);
  for(let i=0;i<3;i++){
   await touchStrength('touchStart',true);await p.clock.runFor(635);
   const shown=await phase();assert.ok(shown>.69&&shown<.79,'visible gold marker on hold '+i+': '+shown);
   await touchStrength('touchEnd');assert.ok(await hit.isDisabled());await p.clock.runFor(895);
  }
  await strengthInput.detach();
  await p.locator('.fw-arcade-receipt').getByText(/Prize: \d+ coins/).waitFor({timeout:10000});
  assert.ok(await p.evaluate(()=>boxingRealDraws>=5));
  const won=await p.evaluate(()=>ringfighterGame.store.game().fairArcade);
  const prize=5+Math.floor(10*(won.score-1050)/450);
  assert.equal(won.state,'won');assert.equal(await wallet(),coins-5+prize);
  await p.locator('.fw-arcade-receipt button').evaluate(e=>e.click());assert.equal((await snap()).arcadeOpen,false);assert.deepEqual((await snap()).s,old.s);
  assert.deepEqual(errors,[]);
  const rows=await p.evaluate(()=>ringfighterGame.store.game().ledger.filter(row=>row.gameId==='boxing-machine').map(row=>[row.type,row.coins]));
  assert.deepEqual(rows,[['spend',-5],['earn',prize]]);
  console.log(JSON.stringify({score:won.score,delta:(await wallet())-coins,actualBoothDraws:await p.evaluate(()=>boxingRealDraws),rows}));
 }finally{await b.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
