'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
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
  const body=fs.readFileSync(path.resolve(__dirname,'../../adventure/free-walk/free-walk.js'),'utf8').replace('function frame(delta) {','function frame(delta) { if(window.followManualFrame)return;'), tail=body.lastIndexOf('})();');
  assert.ok(tail>0);
  // Only the measuring lane controls frame time. Inputs and layout are native.
  const measure=`window.followHudProbe={
    reset(x,z){const R=run; window.followManualFrame=true; R.e.renderer.setAnimationLoop(null);Object.assign(R.s,{x,z,walking:false});Object.assign(R,{yaw:0,camYaw:0,camVX:0,camVZ:0,sprintHeld:0,autoRun:false,moveThrow:0,touchPace:null,touchAim:null,moveBasis:null});R.center.set(x,R.town.grid.height(x,z)+1.25,z);place(true);},
    tick(n){const R=run;let ms=Math.max(performance.now(),this.ms||0);for(let k=0;k<n;k++)step(1/60,ms+=1000/60,false);this.ms=ms;return {v:Math.hypot(R.camVX,R.camVZ),x:R.s.x,z:R.s.z};},
    frame(){run.e.renderer.render(run.town.scene,run.camera);}
  };`;
  await page.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:body.slice(0,tail)+measure+body.slice(tail)}));
  await page.goto('http://localhost:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:80000});
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:80000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:80000});
  try { await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:95000}); }
  catch(error){
   console.log('Boot state',await page.evaluate(()=>({open:[...document.querySelectorAll('dialog[open]')].map(x=>[x.className,x.innerText.slice(0,90)]),city:window.FreeWalk?.snapshot(),film:window.DreamScenes?.playing,profile:window.ringfighterGame?.store?.current()?.id})).catch(e=>e.message),errors);
   throw error;
  }
  const clear=await page.evaluate(()=>{
   const T=FreeWalk.qa.town,G=T.grid,dirs=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
   for(const base of [T.targets.fair,...T.places.map(p=>p.spawn)].filter(Boolean)){
    for(let dz=-26;dz<=26;dz+=2)for(let dx=-26;dx<=26;dx+=2){
     const x=base.x+dx,z=base.z+dz;
     if(!G.allowed(x,z)||!dirs.every(([vx,vz])=>Array.from({length:21},(_,i)=>[x+vx*i*.5,z+vz*i*.5]).every(([x,z])=>G.allowed(x,z)&&G.top(x,z)<G.height(x,z)+.4&&!T.blocked(x,z))))continue;
     if(FreeWalk.qa.teleport(x,z)){FreeWalk.qa.yaw=0;return {x,z};}
    }
   }
  });
  assert.ok(clear,'found an open square on the actual city raster');
  console.log('Open street found',clear);
  await page.waitForTimeout(550);
  const center=async sel=>{const r=await page.locator(sel).boundingBox();assert.ok(r?.width);return {x:r.x+r.width/2,y:r.y+r.height/2};};
  const L=await center('dialog.free-walk .fw-pad .fw-stick'),R=await center('dialog.free-walk .fw-look-pad .fw-stick');
  const input=await page.context().newCDPSession(page),snap=()=>page.evaluate(()=>FreeWalk.snapshot());
  const touch=async(type,points)=>{await input.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([id,p,dx=0,dy=0])=>({id,x:p.x+dx,y:p.y+dy}))});if(type==='touchMove')await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));};
  const stepMany=n=>page.evaluate(n=>followHudProbe.tick(n),n);
  if(process.env.GOTR_HUD_ONLY!=='1'){
   // Native touch input and production collision/camera updates, with a fixed
   // frame budget so software renderer delays do not move us into another lane.
   await page.evaluate(({x,z})=>followHudProbe.reset(x,z),clear);
   const left=[[1,L,-34]], before=await snap();
   await touch('touchStart',[[1,L]]);await touch('touchMove',left);
   await stepMany(64);
   const afterLeft=await snap(),dx=afterLeft.s.x-before.s.x,dz=afterLeft.s.z-before.s.z;
   const forwardDist=-dx*Math.cos(before.yaw)+dz*Math.sin(before.yaw);
   const cross=dx*Math.sin(before.yaw)+dz*Math.cos(before.yaw);
   assert.ok(forwardDist>2&&Math.abs(cross)<.18,JSON.stringify({start:before.yaw,after:afterLeft.yaw,dx,dz,forwardDist,cross}));
   assert.ok(angle(afterLeft.yaw,before.yaw+Math.PI/2)<.14,'camera follows the actual leftward walk');
   await touch('touchEnd',[]);await stepMany(16);
   const rest=await snap(),forward=[[1,L,0,-29]];
   await touch('touchStart',[[1,L]]);await touch('touchMove',forward);
   await touch('touchStart',[...forward,[2,R]]);
   await touch('touchMove',[...forward,[2,R,43,0]]);
   await stepMany(28);
   const afterManual=await snap();
   assert.ok(angle(afterManual.yaw,rest.yaw)>.42,'right stick overrides follow while walking');
   await touch('touchEnd',[[2,R,43,0]]);
   const follow=await snap();
   await stepMany(58);
   const end=await snap(),mx=end.s.x-follow.s.x,mz=end.s.z-follow.s.z,heading=Math.atan2(-mx,-mz);
   assert.ok(Math.hypot(mx,mz)>1.1&&angle(end.yaw,heading)<.18,JSON.stringify({follow:follow.s,end:end.s,yaw:end.yaw,heading}));
   await touch('touchEnd',[]);
   console.log('PASS native 393x852: one-stick left straight, manual override during move, release resumes walking view');
  }
  await page.evaluate(({x,z})=>followHudProbe.reset(x,z),clear);
  assert.ok(await page.locator('.fw-view-tools .fw-run').isHidden());
  const pad=page.locator('.fw-pad'), running=()=>pad.evaluate(e=>e.classList.contains('running'));
  const steps=n=>page.evaluate(n=>followHudProbe.tick(n),n);
  await touch('touchStart',[[1,L]]);
  await touch('touchMove',[[1,L,0,-40]]);
  const walk=await steps(28);assert.equal(await running(),false);
  await touch('touchMove',[[1,L,0,-54]]);
  await steps(8);assert.equal(await running(),false);
  const faster=await steps(27);
  assert.equal(await running(),true);
  assert.ok(walk.v>3.25&&faster.v>6.9&&faster.v/walk.v>2,JSON.stringify({walk,faster}));
  await page.evaluate(()=>followHudProbe.frame());
  if(process.env.GOTR_HUD_FRAME)await page.screenshot({path:process.env.GOTR_HUD_FRAME});
  await touch('touchMove',[[1,L,0,-37]]);const slow=await steps(16);
  assert.equal(await running(),false);
  assert.ok(slow.v<3.5);
  await touch('touchEnd',[]);
  for(const [lang,width,height,text] of [['he',320,568,'מפה'],['ru',852,393,'Карта'],['en',393,852,'Map']]){
   await page.setViewportSize({width,height});await page.evaluate(l=>app.setLanguage(l),lang);
   assert.match(await page.locator('.fw-exit').textContent(),new RegExp(text));
   for(const b of await page.locator('.fw-view-tools button:visible').all()){
    const rect=await b.boundingBox();
    assert.ok(rect.width>=44&&rect.height>=44&&rect.x>=0&&rect.x+rect.width<=width+.5);
   }
   assert.ok(await page.locator('.fw-view-tools .fw-options').getAttribute('aria-label'));
  }
  console.log('PASS native outer-throw sprint and 44px localized HUD',JSON.stringify({walk:walk.v,run:faster.v,after:slow.v}));
  if(process.env.GOTR_FOLLOW_FRAME)await page.screenshot({path:process.env.GOTR_FOLLOW_FRAME});
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
