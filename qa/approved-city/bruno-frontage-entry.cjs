'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js');
(async()=>{
 const server=await serve();let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const err=[];p.on('pageerror',e=>err.push(e.message));
  const tier=process.argv.includes('--high')?'high':'low';
  const data=new Map(), store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Disposable Bruno frontage QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  const id=store.current().id;
  // Same Old Town frame as the runtime fixture. Five metres from the
  // unchanged objective ring centre, on street rather than inside the wall.
  const ry=-.02,x0=159.60505933281556,z0=-130.26141645366727,x=x0-.35*Math.cos(ry)+16.4*Math.sin(ry),z=z0+.35*Math.sin(ry)+16.4*Math.cos(ry);
  await p.addInitScript(({key,record,id,x,z,memory})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>memory,configurable:true});
   if(localStorage.getItem(key))return;
   localStorage.setItem(key,record);localStorage.setItem('gotr.adv.intro.'+id,'1');
   localStorage.setItem('gotr.freewalk.v1.'+id,JSON.stringify({x,z,ry:Math.PI,t:Date.now()}));
  },{key:store.key,record:data.get(store.key),id,x,z,memory:tier==='high'?8:2});
  await p.goto('http://127.0.0.1:'+server.address().port+'/' +(tier==='low'?'?gfx=low':''),{timeout:90000});
  await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:120000});
  console.log('APP READY',tier);
  if(process.env.GOTR_SNAPSHOT_ONLY==='1')await p.evaluate(()=>{
   // Keep authentic simulation, progression, and controls. A CPU QA host
   // need not draw the whole city while this test exercises ticket entry.
   const build=FreeWalkTown.build;
   FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};
   app.engine.renderer.render=()=>{};
  });
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  console.log('CONTINUE TAPPED',tier);
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:120000});
  const at=await p.evaluate(()=>{
   const {s,ticket}=FreeWalk.snapshot(), t=FreeWalk.qa.town,b=t.targets.bruno;
   const dx=b.x-s.x,dz=b.z-s.z,d=Math.hypot(dx,dz);
   // Face the actual doorway before the joystick gesture. An oblique
   // synthetic drag inside the forward deadband is intentionally snapped
   // straight ahead; it is not a reproducible way to enter this doorway.
   FreeWalk.qa.yaw=Math.atan2(-dx,-dz);
   return {s,d,ticket,tier:t.tier,target:b,contact:!!t.gymWallContact?.(b.x,b.z),walkable:t.grid.allowed(b.x,b.z)};
  });
  console.log('CITY READY',JSON.stringify(at));
  assert.equal(at.tier,tier);assert.equal(at.ticket,'dream_gym_talk');
  assert.ok(at.d>4.7&&at.d<5.1&&at.walkable&&!at.contact,JSON.stringify(at));
  const box=await p.locator('.fw-pad .fw-stick').boundingBox();
  const cdp=await p.context().newCDPSession(p),touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const f={id:1,x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)};
  // Start the actual touch event from the stick, with the saved player
  // position still five metres away. No teleport or scripted arrival.
  const started=performance.now();
  await touch('touchStart',[f]);await touch('touchMove',[{...f,y:f.y-40}]);
  try {
   // The high tier is fully rendered in CI's software Chromium. A loaded
   // worker can take over 25s of wall time for five metres of simulation.
   // Keep the exact same native action and require the live scene: a genuine
   // stuck walk fails rather than being accepted from a loose fallback state.
   await p.waitForFunction(()=>!FreeWalk.playing&&DreamScenes.playing==='dream_gym_talk',null,{timeout:tier==='high'?75000:25000,polling:100});
  } catch(error) {
   console.error('Bruno entry state',Math.round(performance.now()-started)+'ms',await p.evaluate(()=>({walk:FreeWalk.snapshot()?.s,yaw:FreeWalk.snapshot()?.yaw,scene:DreamScenes.playing})));
   throw error;
  } finally {await touch('touchEnd',[]);}
  assert.deepEqual(err,[]);
  console.log('PASS Home → Adventure → Continue → real touch into Bruno’s existing ring → gym story film',Math.round(performance.now()-started)+'ms',JSON.stringify(at));
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
