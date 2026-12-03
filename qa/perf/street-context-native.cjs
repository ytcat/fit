// Run from the copied location qa/perf/street-context-native.cjs.
// Playwright Chromium only. Real event path, no high-cost street render/texture uploads.
'use strict';
const A=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const store=new Map(), career=new CareerStore({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)});
  await career.withWrite(()=>career.create('Disposable street context QA'));
  A.ok((await career.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  const id=career.current().id;
  // Known walkable Bruno frontage: real forward touch has space before the trigger.
  const x=158.927,z=-113.87;
  await p.addInitScript(({key,record,id,x,z})=>{
   if(localStorage.getItem(key))return;
   localStorage.setItem(key,record);localStorage.setItem('gotr.adv.intro.'+id,'1');
   localStorage.setItem('gotr.freewalk.v1.'+id,JSON.stringify({x,z,ry:Math.PI,t:Date.now()}));
  },{key:career.key,record:store.get(career.key),id,x,z});
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(predicate,arg=null)=>p.waitForFunction(predicate,arg,{timeout:120000,polling:150});
  await wait(()=>window.app?.engine?.coach?.anatomy&&window.FreeWalkTown);
  await p.evaluate(()=>{
   const build=FreeWalkTown.build, renderer=app.engine.renderer;
   FreeWalkTown.build=(...args)=>{const town=build(...args);town.ready=async()=>true;return town;};
   renderer.render=()=>{};
  });
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
  const start=await p.evaluate(()=>{
   const {s,ticket}=FreeWalk.snapshot(), town=FreeWalk.qa.town,b=town.targets.bruno;
   FreeWalk.qa.yaw=Math.atan2(s.x-b.x,s.z-b.z);
   const r=app.engine.renderer, context=r.getContext(), ext=context.getExtension('WEBGL_lose_context');
   if(!ext)throw new Error('Context loss test extension missing');
   const qa=window.streetContextNative={lost:0,restored:0,lose:()=>ext.loseContext(),restore:()=>ext.restoreContext()};
   r.domElement.addEventListener('webglcontextlost',()=>qa.lost++);
   r.domElement.addEventListener('webglcontextrestored',()=>qa.restored++);
   return {s,ticket};
  });
  A.equal(start.ticket,'dream_gym_talk');
  const notice=p.locator('.fw-notice');
  for(const n of [1,2]){
   await p.evaluate(()=>streetContextNative.lose());
   await wait(n=>streetContextNative.lost===n&&app.engine.renderer.getContext().isContextLost(),n);
   A.equal(await notice.getAttribute('data-phase'),'lost');
   A.equal(await notice.isVisible(),true,`loss notice must be visible on repeated cycle ${n}`);
   await p.waitForTimeout(1300);
   await p.evaluate(()=>streetContextNative.restore());
   await wait(n=>streetContextNative.restored===n&&!app.engine.renderer.getContext().isContextLost(),n);
   A.equal(await notice.isVisible(),false);
  }
  A.deepEqual(await p.evaluate(()=>FreeWalk.snapshot().s),start.s,'same saved place after restoration');
  const rect=await p.locator('.fw-pad .fw-stick').boundingBox(), wire=await p.context().newCDPSession(p);
  const pos={id:1,x:Math.round(rect.x+rect.width/2),y:Math.round(rect.y+rect.height/2)};
  const touch=(type,touchPoints)=>wire.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[pos]);
  try{
   await touch('touchMove',[{...pos,y:pos.y-30}]);
   await wait(start=>{const s=FreeWalk.snapshot()?.s;return s&&Math.hypot(s.x-start.x,s.z-start.z)>.3;},start.s);
  }finally{await touch('touchEnd',[]);}
  A.deepEqual(errors,[]);
  console.log('PASS twice native street WebGL loss → visible notice → actual restore → same location / trusted move');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
