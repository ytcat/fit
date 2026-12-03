'use strict';
// Real street entrance, touch controls, Web Lock and wallet. Coordinates only seed reproducible disposable saves.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const D=require('../../adventure/free-walk/fair-duck-game.js');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const deployed=process.env.GOTR_FAIR_QA_URL,expected=process.env.GOTR_FAIR_QA_EXPECT;
 const server=deployed?null:await serve();
 const gameUrl=deployed||'http://127.0.0.1:'+server.address().port+'/?gfx=low';
 const b=await chromium.launch({...(deployed&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  seed.create('Disposable Duck QA',false,'lion');const id=seed.current().id;
  seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  for(let i=0;i<4;i++)seed.award({id:'fair-arcade-native-earned-'+i,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  let coins=seed.wallet().coins;assert.ok(coins>=10);
  data.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),C.serialize({x:259.77,z:3.45,ry:Math.PI/2}));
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

  await p.locator('.fw-arcade').getByText('Duck Targets',{exact:true}).waitFor();
  const original=(await snap()).s;
  const host=()=>p.locator('.fd-shell');
  if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/duck-street.png'});
  await show('Play').tap(); assert.equal(await wallet(),coins);
  await show('Cancel').tap(); assert.equal(await wallet(),coins);
  const other=await ctx.newPage();await other.goto(new URL('favicon.ico',gameUrl).href);
  await other.evaluate(id=>new Promise(ok=>navigator.locks.request('ringfighter-fair-maze:'+id,()=>new Promise(release=>{window.releaseFair=release;ok();}))),id);
  await p.bringToFront();
  await show('Play').tap();await show('Pay 5 coins and play').tap();
  await p.getByText('A game is occupied in another tab.',{exact:true}).waitFor();assert.equal(await wallet(),coins);
  await other.evaluate(()=>window.releaseFair());await other.close();await show('Cancel').tap();
  // Freeze before paying: the first paid overlay frame must not run on a
  // real-time clock, even if actionability or the runner stalls after payment.
  const clockStart=Date.now();
  await p.clock.install({time:clockStart});
  await p.clock.pauseAt(clockStart+10000);
  const ticket=async()=>{
    await show('Play').tap();await show('Pay 5 coins and play').tap();
    await host().waitFor();
    await p.locator('.fw-arcade-game:not([inert])').waitFor();
    const fakeDelay=Number(process.env.GOTR_DUCK_QA_AFTER_PAY_LATENCY_MS||0);
    if(fakeDelay>0)await new Promise(done=>setTimeout(done,fakeDelay)); // Node wall time, deliberately not the page clock.
    assert.equal(await host().getAttribute('data-pass'),'0','unplayed round is frozen at pass zero after payment');
    assert.equal(await host().getAttribute('data-score'),'0');
  };
  await ticket(); assert.equal(await wallet(),coins-5);
  const cdp=await ctx.newCDPSession(p);
  const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{...point,id:1}]:[]});
  for(let pass=0;pass<D.TOTAL;pass++){
    const before=Math.floor(D.duration(pass)/2);
    await p.clock.runFor(before);
    assert.equal(Number(await host().getAttribute('data-pass')),pass);
    const ducks=p.locator('.fd-duck:visible');assert.equal(await ducks.count(),D.COURSE[pass].length-1);
    const duck=ducks.first(),box=await duck.boundingBox();
    assert.ok(box?.width>=44&&box.height>=44,'touch-friendly size');
    assert.equal(await p.evaluate(({x,y})=>!!document.elementFromPoint(x,y)?.closest('.fd-duck'),{x:box.x+box.width/2,y:box.y+box.height/2}),true);
    if(pass===2&&process.env.OUT)await p.screenshot({path:process.env.OUT+'/duck-midflight.png'});
    if(pass<7){
      // Tap the live control using Playwright actionability, not a raw CDP gesture:
      // on CI the compositor can still be catching up to the virtual clock step.
      if(pass===1){
        const board=await host().locator('.fd-board').boundingBox();
        await touch('touchStart',{x:board.x+board.width*.47,y:board.y+board.height*.91});
        await touch('touchMove',{x:box.x+box.width/2,y:box.y+box.height/2});
        await touch('touchEnd');
      }else await duck.tap({timeout:10000});
      await p.waitForFunction(score=>Number(document.querySelector('.fd-shell')?.dataset.score)===score,pass+1,{polling:100,timeout:10000});
    }
    await p.clock.runFor(D.duration(pass)+D.GAP-before);
  }
  await cdp.detach();
  // The first RAF establishes the game's time origin (zero delta); advance
  // past the final frame boundary before waiting for the settlement receipt.
  await p.clock.runFor(120);
  assert.equal(await host().getAttribute('data-pass'),'10');
  assert.equal(await host().getAttribute('data-cutouts'),'14');
  await p.locator('.fw-arcade-receipt').getByText('Prize: 15 coins.',{exact:true}).waitFor();
  const first=await p.evaluate(()=>ringfighterGame.store.game().fairDuck);
  assert.equal(first.score,7);assert.equal(first.state,'won');assert.equal(await wallet(),coins+10);
  await p.locator('.fw-arcade-receipt button').tap();
  assert.deepEqual((await snap()).s,original);
  await ticket(); await p.clock.runFor(D.COURSE.reduce((n,p)=>n+p[0]+D.GAP,0)+250);
  await p.locator('.fw-arcade-receipt').getByText('Round complete. No prize this time.',{exact:true}).waitFor();
  assert.equal(await wallet(),coins+5);assert.equal(await p.evaluate(()=>ringfighterGame.store.game().fairDuck.state),'lost');
  await p.locator('.fw-arcade-receipt button').tap();assert.deepEqual((await snap()).s,original);
  await ticket();await host().getByRole('button',{name:'Back to fair',exact:true}).tap();
  await p.waitForFunction(()=>!FreeWalk.snapshot().arcadeOpen);
  assert.equal(await wallet(),coins);assert.equal(await p.evaluate(()=>ringfighterGame.store.game().fairDuck.state),'forfeit');
  assert.deepEqual((await snap()).s,original);
  const ledger=await p.evaluate(()=>ringfighterGame.store.game().ledger.filter(x=>x.gameId==='duck-targets'));
  assert.deepEqual(ledger.map(x=>[x.type,x.coins]),[['spend',-5],['earn',15],['spend',-5],['spend',-5]]);
  assert.equal(new Set(ledger.map(x=>x.id)).size,4);
  assert.deepEqual(errors,[]);
  console.log('PASS native 393×852 Duck Targets: existing street booth, explicit consent, cross-tab occupancy, touch win, loss, quit, exact wallet and unchanged street pose.');
 }finally{await b.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
