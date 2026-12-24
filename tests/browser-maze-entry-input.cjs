'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const {serve}=require(path.join(ROOT,'qa/free-walk-city/serve.cjs')),{CareerStore}=require(path.join(ROOT,'career-progress.js')),C=require(path.join(ROOT,'adventure/free-walk/free-walk-core.js'));
(async()=>{
 const server=await serve();let b;
 try{
 b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
 const ctx=await b.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
 const local=new Map(),storage={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,String(v)),removeItem:k=>local.delete(k)};
 const seed=new CareerStore(storage);seed.create('Disposable Fair pending entry QA',false,'lion');const id=seed.current().id;
 assert.equal(seed.gameAction({type:'adventure',adventure:'story',step:'dream_arrival'}).ok,true);
 local.set(C.walkKey(id),JSON.stringify({step:'dream_gym_talk',phase:'arrived',open:false,t:Date.now()}));
 seed.award({id:'maze-entry-pending-earned',profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
 const coins=seed.wallet().coins;assert.ok(coins>=5);
 local.set('gotr.adv.intro.'+id,'1');
 local.set(C.saveKey(id),C.serialize({x:89.48*3,z:-3.54*3,ry:Math.PI/2}));
 await ctx.addInitScript(items=>{for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...local]);
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:45000});
 await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.renderer,null,{timeout:120000});
 // Standard hosted input-only fixture: leave actual city geometry, movement
 // simulation, DOM and trusted input intact, but don't rasterize every frame.
 if(process.env.GOTR_FAIR_INPUT_ONLY)await p.evaluate(()=>{app.engine.renderer.render=()=>{};const build=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};});
 await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
 await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
 await p.waitForFunction(()=>window.FreeWalk?.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:120000});
 await p.getByRole('button',{name:'Enter maze',exact:true}).waitFor();
 const snapshot=()=>p.evaluate(()=>({s:FreeWalk.snapshot().s,frames:FreeWalk.snapshot().perf.frames,maze:document.querySelector('.fw-maze-active')!==null,coins:ringfighterGame.store.wallet().coins,map:FreeWalk.snapshot().mapOpen,quest:StoryFlow.state(ringfighterGame.store.game(),1).current.id,prompt:document.querySelector('.fw-maze button')?.textContent,padInert:document.querySelector('.fw-pad')?.inert}));
 const before=await snapshot();assert.equal(before.coins,coins);assert.equal(before.maze,false);
 // Open confirmation. Actual shared atomic career write lock prevents the
 // paid start from committing until the test releases it.
 await p.getByRole('button',{name:'Enter maze',exact:true}).tap();
 await p.waitForTimeout(400);
 await p.evaluate(()=>new Promise(ready=>navigator.locks.request('ringfighter-career-v1:atomic',()=>new Promise(release=>{window.releaseMazeWrite=release;ready();}))));
 const pad=await p.getByRole('group',{name:'Movement stick (arrow keys or WASD)',exact:true}).boundingBox();assert.ok(pad);
 await p.getByRole('button',{name:'Pay 5 coins and start',exact:true}).tap();
 // Real pending state: a live attempt's separate Fair lock acquired, paid
 // transaction queued behind write lock, button disabled and no fee yet.
 await p.waitForFunction(async id=>{const q=await navigator.locks.query();return q.held.some(k=>k.name==='ringfighter-fair-maze:'+id)&&q.pending.some(k=>k.name==='ringfighter-career-v1:atomic')&&document.querySelector('.fw-maze button')?.disabled;},id,{timeout:30000});
 const pending=await snapshot();console.log('ACTUAL PENDING CAREER LOCK',JSON.stringify(pending));
 assert.deepEqual(pending.s,before.s);assert.equal(pending.coins,coins);assert.equal(pending.maze,false);
 // Orient toward an open route from the seeded entrance; this QA helper
 // only changes the view, while actual touchscreen drag drives movement.
 const view=await p.evaluate(()=>FreeWalk.qa.view());assert.ok(view?.open>2);
 const x=pad.x+pad.width/2,y=pad.y+pad.height/2,cdp=await ctx.newCDPSession(p);
 const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 await send('touchStart',[{x,y,id:1}]);await send('touchMove',[{x,y:y-35,id:1}]);
 const moved=()=>p.evaluate(s=>Math.hypot(FreeWalk.snapshot().s.x-s.x,FreeWalk.snapshot().s.z-s.z),pending.s);
 try{
  if(baseline)await p.waitForFunction(s=>Math.hypot(FreeWalk.snapshot().s.x-s.x,FreeWalk.snapshot().s.z-s.z)>2.8,pending.s,{timeout:40000,polling:100});
  else await p.waitForFunction(n=>FreeWalk.snapshot().perf.frames>=n+45,pending.frames,{timeout:40000,polling:100});
 }finally{await send('touchEnd',[]);await cdp.detach();}
 const held=await snapshot(),distance=await moved();console.log('WHILE PAYMENT PENDING',JSON.stringify({held,distance}));
 if(baseline){assert.ok(distance>2.8);assert.equal(held.padInert,false);}
 else{assert.equal(distance,0);assert.equal(held.padInert,true);}
 assert.equal(held.coins,coins);assert.equal(held.maze,false);assert.equal(held.quest,before.quest);
 await p.evaluate(()=>releaseMazeWrite());
 await p.locator('dialog.fw-maze-active').waitFor({timeout:30000});
 const final=await snapshot();console.log('REAL PAID MAZE ENTERED',JSON.stringify(final));
 assert.equal(final.coins,coins-5);assert.equal(final.maze,true);assert.equal(final.map,false);assert.equal(final.padInert,false);assert.equal(final.quest,before.quest);
 const txn=await p.evaluate(()=>({state:ringfighterGame.store.game().fairMaze?.state,fees:ringfighterGame.store.game().ledger.filter(x=>x.rule==='fair-maze-v1'&&x.type==='spend').length}));
 assert.deepEqual(txn,{state:'active',fees:1});assert.deepEqual(errors,[]);
 console.log(baseline?'REPRODUCED street walking despite confirmed paid entry, one fee then relocation':'PASS actual confirmed paid maze pending owns touchscreen controls, one fee and entry');
 }finally{await b?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
