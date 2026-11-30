'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const data=new Map(),profile=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await profile.withWrite(()=>profile.create('Disposable Camera Follow QA'));
  assert.ok((await profile.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await page.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:profile.key,value:data.get(profile.key)});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:80000});
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:80000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:80000});
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:120000});
  const clear=await page.evaluate(()=>{
   const T=FreeWalk.qa.town,G=T.grid,base=T.targets.fair,dirs=[[-1,0],[1,0],[0,-1],[0,1]];
   for(let dz=-26;dz<=26;dz+=2)for(let dx=-26;dx<=26;dx+=2){
    const x=base.x+dx,z=base.z+dz;
    if(!G.allowed(x,z)||!dirs.every(([vx,vz])=>Array.from({length:19},(_,i)=>[x+vx*i*.5,z+vz*i*.5]).every(([x,z])=>G.allowed(x,z)&&G.top(x,z)<G.height(x,z)+.4&&!T.blocked(x,z))))continue;
    if(FreeWalk.qa.teleport(x,z)){FreeWalk.qa.yaw=0;return {x,z};}
   }
  });
  assert.ok(clear,'found an open square on the actual city raster');
  console.log('Open street found',clear);
  await page.waitForTimeout(550);
  const center=async sel=>{const r=await page.locator(sel).boundingBox();assert.ok(r?.width);return {x:r.x+r.width/2,y:r.y+r.height/2};};
  const L=await center('dialog.free-walk .fw-pad .fw-stick'),R=await center('dialog.free-walk .fw-look-pad .fw-stick');
  const input=await page.context().newCDPSession(page),snap=()=>page.evaluate(()=>FreeWalk.snapshot());
  const touch=(type,points)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([id,p,dx=0,dy=0])=>({id,x:p.x+dx,y:p.y+dy}))});
  const left=[[1,L,-34]], before=await snap();
  await touch('touchStart',[[1,L]]);await touch('touchMove',left);
  await page.waitForFunction(s=>{const a=FreeWalk.snapshot();return s.x-a.s.x>2&&Math.abs(a.yaw-Math.PI/2)<.14},before.s,{timeout:21000,polling:100});
  const afterLeft=await snap();
  assert.ok(Math.abs(afterLeft.s.z-before.s.z)<.18,'held left does not spiral as the camera turns');
  await touch('touchEnd',[]);await page.waitForTimeout(300);
  const rest=await snap();
  // Cover a held manual rotation while the walking stick is still engaged.
  const forward=[[1,L,0,-29]];
  await touch('touchStart',[[1,L]]);await touch('touchMove',forward);
  await touch('touchStart',[...forward,[2,R]]);
  await touch('touchMove',[...forward,[2,R,28,0]]);
  await page.waitForFunction(a=>Math.abs(FreeWalk.snapshot().yaw-a)>.42,rest.yaw,{timeout:10000});
  const afterManual=await snap();
  assert.ok(angle(afterManual.yaw,rest.yaw)>.42,'right stick overrides follow while walking');
  await touch('touchEnd',[[2,R,28,0]]);
  const follow=await snap();
  await page.waitForFunction(s=>{
   const a=FreeWalk.snapshot(),dx=a.s.x-s.x,dz=a.s.z-s.z,target=Math.atan2(-dx,-dz);
   return Math.hypot(dx,dz)>1.1&&Math.abs(Math.atan2(Math.sin(a.yaw-target),Math.cos(a.yaw-target)))<.18;
  },follow.s,{timeout:21000,polling:125});
  await touch('touchEnd',[]);
  if(process.env.GOTR_FOLLOW_FRAME)await page.screenshot({path:process.env.GOTR_FOLLOW_FRAME});
  assert.deepEqual(errors,[]);
  console.log('PASS native 393x852: one-stick left straight, manual override during move, release resumes walking view');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
