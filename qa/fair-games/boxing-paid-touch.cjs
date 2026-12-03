'use strict';
// Real browser wallet, paid Fair entry and phone input; mock booth coordinates, no City renderer.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const s=await serve(),url='http://127.0.0.1:'+s.address().port+'/boxing-paid';
 const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--disable-gpu']});
 try{
  const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const F='adventure/free-walk/',files=['assets/vendor/three.min.js','adventure-progress.js','adventure/fair-maze-domain.js','adventure/fair-arcade-domain.js','game-domain.js','career-progress.js',F+'fair-boxing-game.js',F+'fair-arcade-entry.js'];
  await p.route(url,r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#223234}main{position:relative;height:100dvh}</style><link rel=stylesheet href="/'+F+'free-walk.css"><link rel=stylesheet href="/'+F+'fair-boxing-game.css"><main class=free-walk></main>'+files.map(f=>'<script src="/'+f+'"></script>').join('')}));
  await p.goto(url);
  await p.evaluate(async()=>{
    const d=window.db=new CareerProgress.CareerStore(localStorage),player=await d.withWrite(()=>d.create('Disposable Midnight Bell'));
    await d.awardAsync({id:'midnight-bell-fixture-rope',profileId:player.id,species:'lion',mode:'rope',seconds:60,jumps:98});
    const host=document.querySelector('main'),town={S:3,grid:{allowed:()=>true,top:()=>0,height:()=>0},map:{layout:{fairOperatingHours:{activities:'always'},fairAttendants:[{id:'fair-booth-4',theme:'boxing',yaw:0,x:.41,z:-.59}]}},blocked:()=>false,hasFairAttendant:()=>true,night:true,scene:new THREE.Scene()};
    const point=FairArcadeEntry.points(town)[0];window.arcade=FairArcadeEntry.mount({host,town,store:d,lang:()=>'en',position:()=>point,available:()=>true,freeze:on=>{host.dataset.freeze=on;}});
    arcade.tick();setInterval(arcade.tick,50);
  });
  const wallet=()=>p.evaluate(()=>({coins:db.wallet().coins,ledger:db.game().ledger.filter(x=>x.gameId==='boxing-machine'),frozen:document.querySelector('main').dataset.freeze??'false',state:db.game().fairArcade}));
  const before=(await wallet()).coins, show=n=>p.locator('.fw-arcade').getByRole('button',{name:n,exact:true});
  await show('Play').tap();assert.equal((await wallet()).coins,before);await show('Cancel').tap();assert.equal((await wallet()).coins,before);
  await show('Play').tap();await show('Pay 5 coins and play').tap();
  await p.locator('.fw-arcade-game:not([inert]) .fair-punch-hit').waitFor();
  assert.equal((await wallet()).coins,before-5);assert.equal((await wallet()).frozen,'true');
  const now=Date.now();await p.clock.install({time:now});await p.clock.pauseAt(now+1000);
  const hit=p.locator('.fair-punch-hit'),q=await hit.boundingBox(),touch=await ctx.newCDPSession(p);
  assert.ok(q.height>=44&&q.y+q.height<=852);
  const at={x:q.x+q.width/2,y:q.y+q.height/2,id:1};
  const send=(type,down=false)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:down?[at]:[]});
  const phase=()=>p.locator('.fair-punch').evaluate(e=>Number(e.style.getPropertyValue('--punch-phase')));
  await send('touchStart',true);await p.clock.runFor(120);await send('touchCancel');
  assert.equal(await phase(),0);assert.equal((await wallet()).coins,before-5);
  for(let i=0;i<3;i++){
    await send('touchStart',true);await p.clock.runFor(635);
    const shown=await phase();assert.ok(shown>.69&&shown<.79,String(shown));
    await send('touchEnd');await p.clock.runFor(900);
  }
  await p.locator('.fw-arcade-receipt:not([hidden])').getByText(/Prize: \d+ coins/).waitFor();const state=await wallet();
  assert.equal(state.state.state,'won');assert.equal(state.ledger.length,2);assert.equal(new Set(state.ledger.map(r=>r.id)).size,2);
  const prize=5+Math.floor(10*(state.state.score-1050)/450);
  assert.deepEqual(state.ledger.map(r=>[r.type,r.coins]),[['spend',-5],['earn',prize]]);assert.equal(state.coins,before-5+prize);
  await p.locator('.fw-arcade-receipt button').tap();assert.equal((await wallet()).frozen,'false');
  await p.reload();
  const persisted=await p.evaluate(()=>{const d=new CareerProgress.CareerStore(localStorage);return {coins:d.wallet().coins,ledger:d.game().ledger.filter(x=>x.gameId==='boxing-machine'),state:d.game().fairArcade};});
  assert.deepEqual(persisted,{coins:state.coins,ledger:state.ledger,state:state.state});assert.deepEqual(errors,[]);
  console.log(JSON.stringify({before,final:persisted.coins,score:state.state.score,prize,ledger:persisted.ledger.map(x=>[x.type,x.coins]),reload:'exact',viewport:[393,852]}));
 }finally{await b.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
