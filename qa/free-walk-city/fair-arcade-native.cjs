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
  if(process.env.GOTR_FAIR_INPUT_ONLY)await p.evaluate(()=>{app.engine.renderer.render=()=>{};const open=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=open(...a);t.ready=async()=>true;return t;};});
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  const snap=()=>p.evaluate(()=>FreeWalk.snapshot()),wallet=()=>p.evaluate(()=>ringfighterGame.store.wallet().coins);
  await p.waitForFunction(()=>FreeWalk.snapshot()?.fairSkillEntries.filter(s=>s.visible).length===4,null,{timeout:110000});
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
  // Read browser time only after installing the fake clock. Host scheduling can
  // already consume a one-second offset before a contended browser receives it.
  const pauseNext=async()=>p.clock.pauseAt(await p.evaluate(()=>Date.now()+30_000));
  await p.clock.install({time:Date.now()});await pauseNext();
  await show('Pay 5 coins and play').evaluate(e=>e.click());
  await p.locator('.fair-punch').waitFor();await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
  assert.equal(await wallet(),coins-5);assert.equal((await snap()).arcadeOpen,true);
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
  await strengthInput.detach();await p.clock.resume();
  await p.locator('.fw-arcade-receipt').getByText(/Prize: \d+ coins/).waitFor({timeout:10000});
  const won=await p.evaluate(()=>ringfighterGame.store.game().fairArcade);
  const prize=5+Math.floor(10*(won.score-1050)/450);
  assert.equal(won.state,'won');assert.equal(await wallet(),coins-5+prize);
  await p.locator('.fw-arcade-receipt button').evaluate(e=>e.click());assert.equal((await snap()).arcadeOpen,false);assert.deepEqual((await snap()).s,old.s);
  coins=await wallet();const basket=(await snap()).fairSkillEntries.find(s=>s.game==='basket-toss');
  assert.ok(await p.evaluate(({x,z})=>FreeWalk.qa.teleport(x,z),basket));
  await p.waitForFunction(()=>document.querySelector('.fw-arcade-title')?.textContent==='Three Basket Toss');
  assert.equal(await wallet(),coins);
  const outside=(await snap()).s;
  const beforeFailed=await p.evaluate(()=>JSON.stringify(ringfighterGame.store.game()));
  await p.evaluate(()=>{
   const old=THREE.WebGLRenderer;
   THREE.WebGLRenderer=new Proxy(old,{construct(Target,args){
    THREE.WebGLRenderer=old;
    const renderer=new Target(...args);
    window.basketFirstDrawAttempted=false;
    renderer.render=()=>{window.basketFirstDrawAttempted=true;throw Error('Test: failed after WebGL allocation');};
    return renderer;
   }});
  });
  await show('Play').evaluate(e=>e.click());await show('Pay 5 coins and play').evaluate(e=>e.click());
  await p.getByText('The booth could not open. No coins were charged.',{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>basketFirstDrawAttempted),true);
  assert.equal(await p.evaluate(()=>JSON.stringify(ringfighterGame.store.game())),beforeFailed);
  assert.equal(await wallet(),coins);assert.equal((await snap()).arcadeOpen,false);
  assert.equal(await p.evaluate(async id=>(await navigator.locks.query()).held.some(k=>k.name==='ringfighter-fair-maze:'+id),id),false);
  assert.deepEqual((await snap()).s,outside);
  // Retry the still-confirmable offer once the failed renderer was disposed.
  await show('Pay 5 coins and play').evaluate(e=>e.click());
  await p.locator('.fb-stage canvas').waitFor({timeout:25000});await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
  assert.equal(await wallet(),coins-5);
  if(process.env.OUT){await p.clock.runFor(200);await p.screenshot({path:process.env.OUT+'/fair-entered-basket.png'});}
  await p.getByRole('button',{name:'Leave booth',exact:true}).evaluate(e=>e.click());
  await p.waitForFunction(()=>!FreeWalk.snapshot().arcadeOpen);
  assert.deepEqual((await snap()).s,outside);assert.equal(await wallet(),coins-5);
  assert.equal(await p.evaluate(()=>ringfighterGame.store.game().fairArcade.state),'forfeit');
  // Replay the paid basket game and win on native touch.
  coins=await wallet();
  const earnedBefore=await p.evaluate(()=>ringfighterGame.store.game().ledger.filter(x=>x.gameId==='basket-toss'&&x.type==='earn').length);
  await show('Play').evaluate(e=>e.click());await show('Pay 5 coins and play').evaluate(e=>e.click());
  const stage=p.locator('.fb-stage');await stage.locator('canvas').waitFor();
  await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
  await stage.scrollIntoViewIfNeeded();
  // Allow the real WebGL canvas and its ResizeObserver to settle before
  // measuring device-pixel touch coordinates in this newly opened ticket.
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const cdp=await ctx.newCDPSession(p);
  let oldAim=0,oldPull=.48;
  async function aim(a,power,throws){
   const box=await stage.boundingBox(),dims=await stage.evaluate(e=>[e.clientWidth,e.clientHeight]);
   assert.ok(box?.width>80&&box.y>=0&&box.y+box.height*.55<852,JSON.stringify(box));
   const dx=(a-oldAim)*dims[0]*.34,dy=(power-oldPull)*Math.max(96,dims[1]*.34);
   oldAim=a;oldPull=power;
   const x=box.x+box.width*.50,y=box.y+box.height*.49;
   const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
   const top=await p.evaluate(({x,y})=>!!document.elementFromPoint(x,y)?.closest('.fb-stage'),{x,y});
   assert.ok(top,'the real canvas must receive the touch, not the ticket overlay');
   const pt=(x,y)=>[{x,y,id:1}];await send('touchStart',pt(x,y));
   for(let k=1;k<=4;k++)await send('touchMove',pt(x+k*dx/4,y+k*dy/4));
   await send('touchEnd',[]);
   try{await p.waitForFunction(n=>Number(document.querySelector('.fair-basket')?.dataset.throws)===n,throws,{timeout:30000,polling:100});}
   catch(e){console.error('basket drag',throws,await p.evaluate(()=>({basket:document.querySelector('.fair-basket')?.dataset, feedback:document.querySelector('.fb-feedback')?.textContent, power:document.querySelector('.fb-power')?.getAttribute('aria-valuenow'), bottom:document.querySelector('.fw-arcade-game')?.scrollTop, visible:document.visibilityState})));throw e;}
   assert.equal(Number(await p.locator('.fair-basket').getAttribute('data-throws')),throws);
   assert.equal(Number(await p.locator('.fair-basket').getAttribute('data-hits')),throws);
  }
  await aim(-.635,.19,1);await aim(0,.48,2);await aim(.665,.775,3);await cdp.detach();
  await p.locator('.fw-arcade-receipt').getByText('Prize: 15 coins.',{exact:true}).waitFor();
  assert.equal(await wallet(),coins+10);
  await p.locator('.fw-arcade-receipt button').evaluate(e=>e.click());
  assert.equal((await snap()).arcadeOpen,false);assert.deepEqual((await snap()).s,outside);
  assert.equal(await p.evaluate(()=>ringfighterGame.store.game().ledger.filter(x=>x.gameId==='basket-toss'&&x.type==='earn').length),earnedBefore+1);
  // At the actual marquee-side Hammer stall, play three held touchscreen swings.
  const hammerEntry=(await snap()).fairSkillEntries.find(s=>s.game==='high-striker');
  assert.ok(hammerEntry?.visible);
  assert.ok(await p.evaluate(({x,z})=>FreeWalk.qa.teleport(x,z),hammerEntry));
  await p.waitForFunction(()=>document.querySelector('.fw-arcade-title')?.textContent==='High Striker');
  const hammerStreet=(await snap()).s; coins=await wallet();
  if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/fair-street-hammer.png'});
  await show('Play').evaluate(e=>e.click());assert.equal(await wallet(),coins);
  await show('Pay 5 coins and play').evaluate(e=>e.click());
  const holdButton=p.locator('.fair-striker-hit');await holdButton.waitFor();
  await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
  assert.equal(await wallet(),coins-5);
  const hbox=await holdButton.boundingBox();assert.ok(hbox?.height>=44 && hbox.y+hbox.height<=852);
  const touch=await ctx.newCDPSession(p);
  const point={x:hbox.x+hbox.width/2,y:hbox.y+hbox.height/2,id:1};
  const strikeFeedback=p.locator('.fair-striker-feedback');
  // Playwright's installed clock also supplies Event.timeStamp. Pause it
  // before native touches, then advance that same time source, not wall-clock.
  await pauseNext();
  const {impactAt,roundBeat}=await p.evaluate(()=>({impactAt:FairStrikerGame.IMPACT_AT,roundBeat:FairStrikerGame.ROUND_BEAT}));
  const scoreFrame=impactAt+80,expectedScores=[];
  assert.ok(impactAt>80&&roundBeat>scoreFrame,'published weighted strike timing');
  for(const [n,holdMs] of [1040,700,840].entries()) {
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
   assert.equal(await holdButton.textContent(),'Release to swing');
   await p.clock.runFor(holdMs);
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   const swingLabel=new RegExp('^Swing '+(n+1)+' / 3');
   const before=await strikeFeedback.textContent();
   assert.match(before,swingLabel);
   assert.match(before,/Swinging…$/,'the stroke should not report points before striking the pad');
   assert.ok(await holdButton.isDisabled(),'no second charge while the mallet is swinging');
   // Read the actual UI after impact, but before the ready state/receipt.
   await p.clock.runFor(scoreFrame);
   const feedback=await strikeFeedback.textContent(),expectedScore=await p.evaluate(ms=>FairStrikerGame.score(ms),holdMs);
   assert.match(feedback,swingLabel);
   assert.equal(Number(feedback.split('·')[1]),expectedScore,'scored native hold should match the exact controlled duration');
   expectedScores.push(expectedScore);
   await p.clock.runFor(roundBeat-scoreFrame+100);
  }
  await p.clock.resume();
  await touch.detach();
  await p.locator('.fw-arcade-receipt').getByText(/Prize: \d+ coins/).waitFor({timeout:15000});
  const striker=await p.evaluate(()=>ringfighterGame.store.game().fairStriker);
  assert.equal(striker.state,'won');assert.equal(striker.score,Math.max(...expectedScores));assert.ok(striker.score>=1000);
  assert.equal(await wallet(),coins-5+10+Math.floor(5*(striker.score-1000)/500));
  if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/fair-earned-hammer.png'});
  await p.locator('.fw-arcade-receipt button').evaluate(e=>e.click());
  assert.equal((await snap()).arcadeOpen,false);assert.deepEqual((await snap()).s,hammerStreet);
  assert.deepEqual(errors,[]);
  console.log('PASS night touch 393×852: approaching and cancelling free, cross-tab occupied, boxing and high striker paid once with real scored prizes, basket forfeit and native three-hit prize, same street poses');
 }finally{await b.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
