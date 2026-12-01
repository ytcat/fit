'use strict';
// Actual town, staff, ticket UIs, mobile controls and persisted wallet; standalone
// stage avoids an unrelated whole-app first Home controller warmup.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const F='adventure/free-walk/', scripts=['assets/vendor/three.min.js','arena-sets.js','game-tournament.js','game-world.js','fight-iq.js','adventure-progress.js','adventure/fair-maze-domain.js','adventure/fair-arcade-domain.js','game-domain.js','career-progress.js','adventure/gloryland-map.js','adventure/story/dog-walker.js',...['free-walk-core','venue-attendants','free-walk-town','fair-arcade-entry','fair-maze','fair-duck-game','fair-basket-game','fair-boxing-game','fair-striker-game'].map(n=>F+n+'.js')];
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try {
 for(const hour of process.env.GOTR_FAIR_HOUR?[process.env.GOTR_FAIR_HOUR]:['morning','day','evening','night']){
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',error=>errors.push(error.stack||error.message));
  await p.route('**/fair-hours-qa.html',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="fair-app" style="position:fixed;inset:0"></div>'+['free-walk','fair-duck-game','fair-basket-game','fair-boxing-game','fair-striker-game'].map(n=>'<link rel="stylesheet" href="'+F+n+'.css">').join('')+scripts.map(s=>'<script src="'+s+'"></script>').join('')}));
  await p.goto('http://127.0.0.1:'+server.address().port+'/fair-hours-qa.html');
  const proof=await p.evaluate(async look=>{
   const renderer={domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}};
   const t=FreeWalkTown.build({renderer,time:look,quality:'low',defer:true}),host=document.querySelector('#fair-app'),layout=t.map.layout;
   const store=new CareerProgress.CareerStore(localStorage);
   await store.withWrite(()=>store.create('Disposable Fair hour QA',false,'lion'));
   for(let i=0;i<5;i++)await store.awardAsync({id:'qa-hour-earned'+i,profileId:store.current().id,species:'lion',mode:'rope',seconds:60,jumps:98});
   let pos={x:0,z:0};
   const inputs={host,store,lang:()=> 'en',position:()=>pos};
   const arcade=FairArcadeEntry.mount({...inputs,town:t,available:()=>true,freeze(){}});
   const maze=FairMaze.mount({...inputs,layout:layout.fairMaze,S:t.S,relocate:a=>{pos=a;},accessible:a=>t.hasFairAttendant('fair-maze')&&t.grid.allowed(a.x,a.z)});
   window.fair={store,place(game){pos=game==='maze'?{x:layout.fairMaze.entrance.x*t.S,z:layout.fairMaze.entrance.z*t.S}:arcade.snapshot().find(s=>s.game===game);arcade.tick();maze.paint();},maze};
   arcade.tick();
   return {hour:t.map.time,operators:t.snapshot().fairAttendants.placed,count:arcade.snapshot().filter(n=>n.visible).length,touch:navigator.maxTouchPoints};
  },hour);
  assert.deepEqual(proof,{hour,operators:15,count:4,touch:1});
  const wallet=()=>p.evaluate(()=>fair.store.wallet().coins);
  for(const [game,ready,exit] of [['duck-targets','.fd-tag','.fd-exit'],['basket-toss','.fb-stage canvas','.fb-exit'],['boxing-machine','.fair-punch-hit','.fair-punch-exit'],['high-striker','.fair-striker-hit','.fair-striker button']]){
   const before=await wallet();
   await p.evaluate(g=>fair.place(g),game);
   const ticket=p.locator('.fw-arcade');
   await ticket.getByRole('button',{name:'Play',exact:true}).tap();
   assert.equal(await wallet(),before);
   await ticket.getByRole('button',{name:'Pay 5 coins and play',exact:true}).tap();
   await p.locator(ready).waitFor();
   await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
   assert.equal(await wallet(),before-5);
   const quit=game==='high-striker'?p.getByRole('button',{name:'Back to fair',exact:true}):p.locator(exit);
   await quit.tap();await p.locator('.fw-arcade-layer').waitFor({state:'hidden'});
   assert.equal(await wallet(),before-5);
  }
  const beforeMaze=await wallet();
  await p.evaluate(()=>fair.place('maze'));
  await p.getByRole('button',{name:'Enter maze',exact:true}).tap();
  assert.equal(await wallet(),beforeMaze);
  await p.waitForTimeout(380);
  await p.getByRole('button',{name:'Pay 5 coins and start',exact:true}).tap();
  await p.locator('button').filter({hasText:'Leave maze'}).waitFor();
  assert.equal(await wallet(),beforeMaze-5);
  assert.deepEqual(errors,[]);
  console.log('PASS',hour,'15 staff, all five native touch tickets, no debit before confirmation and exact earned-coin fees');
  await p.close();
 }
 }finally{await browser.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
