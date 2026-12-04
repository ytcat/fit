'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const data=new Map(),profile=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await profile.withWrite(()=>profile.create('Disposable low camera QA'));
  assert.ok((await profile.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:profile.key,value:data.get(profile.key)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:90000});
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:120000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:180000});
  // Reposition only the disposable setup onto a clear piece of the actual city.
  const start=await p.evaluate(()=>{
    const T=FreeWalk.qa.town,G=T.grid,dirs=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);
    for(const b of [T.targets.fair,...T.places.map(x=>x.spawn)].filter(Boolean))for(let dz=-24;dz<=24;dz+=3)for(let dx=-24;dx<=24;dx+=3){
      const x=b.x+dx,z=b.z+dz;
      if(!dirs.every(([a,b])=>Array.from({length:14},(_,i)=>[x+i*.6*a,z+i*.6*b]).every(([u,v])=>G.allowed(u,v)&&G.top(u,v)<G.height(u,v)+.35&&!T.blocked(u,v))))continue;
      if(FreeWalk.qa.teleport(x,z)){FreeWalk.qa.yaw=0;return {x,z};}
    }
  });
  assert.ok(start);
  const state=()=>p.evaluate(()=>{const s=FreeWalk.snapshot();return {x:s.s.x,z:s.s.z,pitch:s.camPitch,target:s.cameraPitchTarget};});
  const center=async sel=>{const b=await p.locator(sel).boundingBox();assert.ok(b);return {x:b.x+b.width/2,y:b.y+b.height/2,id:1};};
  const L=await center('.fw-pad .fw-stick'),R=await center('.fw-look-pad .fw-stick');
  const wire=await p.context().newCDPSession(p),send=(type,touchPoints)=>wire.send('Input.dispatchTouchEvent',{type,touchPoints});
  const initial=await state();assert.ok(initial.target>.4);console.log('Initial state',initial);
  await send('touchStart',[R]);await send('touchMove',[{...R,y:R.y-30}]);
  try{await p.waitForFunction(()=>FreeWalk.snapshot().cameraPitchTarget<.14,null,{timeout:30000,polling:100});}
  finally{await send('touchEnd',[]);}
  const low=await state();assert.ok(low.target<.15);
  await send('touchStart',[L]);await send('touchMove',[{...L,y:L.y-30}]);
  try{await p.waitForFunction(at=>{const s=FreeWalk.snapshot();return Math.hypot(s.s.x-at.x,s.s.z-at.z)>1.5;},low,{timeout:45000,polling:100});}
  finally{await send('touchEnd',[]);}
  const walked=await state();
  assert.ok(Math.abs(walked.target-low.target)<1e-6,JSON.stringify({low,walked}));
  assert.ok(Math.abs(walked.pitch-Math.max(.018,walked.target))<.085,JSON.stringify({low,walked}));
  assert.deepEqual(errors,[]);
  console.log('PASS native right-stick look plus actual left-stick walk',JSON.stringify({start,initial,low,walked}));
 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
