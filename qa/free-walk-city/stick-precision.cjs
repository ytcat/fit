'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
(async()=>{
 const baseline=process.argv[2]==='baseline';
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const data=new Map(),profile=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await profile.withWrite(()=>profile.create('Disposable Camera Follow QA'));
  assert.ok((await profile.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await page.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:profile.key,value:data.get(profile.key)});
  const source='adventure/free-walk/free-walk.js';
  const src=baseline?require('node:child_process').execFileSync('git',['show','4710b59f:'+source],{encoding:'utf8'}):fs.readFileSync(path.resolve(__dirname,'../../'+source),'utf8');
  const body=src.replace('function frame(delta) {','function frame(delta) { if(window.stickManualFrame) return;');
  const tail=body.lastIndexOf('})();');
  assert.ok(tail>0);
  // Only the measuring lane controls frame time. Inputs and layout are native.
  const measure=`window.followHudProbe={
    reset(x,z){const R=run; window.stickManualFrame=true;Object.assign(R.s,{x,z,walking:false});Object.assign(R,{yaw:0,camYaw:0,camOffset:0,camVX:0,camVZ:0,touchPace:null,touchAim:null,moveBasis:null});R.center.set(x,R.town.grid.height(x,z)+1.25,z);place(true);},
    tick(n){const R=run;let ms=Math.max(performance.now(),this.ms||0);for(let k=0;k<n;k++)step(1/60,ms+=1000/60,false);this.ms=ms;return {v:Math.hypot(R.camVX,R.camVZ),x:R.s.x,z:R.s.z,yaw:R.camYaw,analog:[...R.analog]};},
    frame(){run.e.renderer.render(run.town.scene,run.camera);}
  };`;
  await page.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:body.slice(0,tail)+measure+body.slice(tail)}));
  await page.route('**/free-walk-town.js?*',async route=>{
   const source=await fs.promises.readFile(path.resolve(__dirname,'../../adventure/free-walk/free-walk-town.js'),'utf8'), i=source.lastIndexOf('})();');
   const qa=`const buildForTest=window.FreeWalkTown.build;window.FreeWalkTown.build=opts=>{const t=buildForTest(opts);t.ready=async()=>true;const render=opts.renderer.render.bind(opts.renderer);opts.renderer.render=(scene,camera)=>{if(scene!==t.scene)return render(scene,camera);};return t;};`;
   await route.fulfill({contentType:'text/javascript',body:source.slice(0,i)+qa+source.slice(i)});
  });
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
     if(FreeWalk.qa.teleport(x,z)){followHudProbe.reset(x,z);return {x,z};}
    }
   }
  });
  assert.ok(clear,'found an open square on the actual city raster');
  console.log('Open street found',clear);
  const center=async sel=>{const r=await page.evaluate(sel=>document.querySelector(sel)?.getBoundingClientRect().toJSON(),sel);assert.ok(r?.width);return {x:r.x+r.width/2,y:r.y+r.height/2};};
  const L=await center('dialog.free-walk .fw-pad .fw-stick'),R=await center('dialog.free-walk .fw-look-pad .fw-stick');
  const input=await page.context().newCDPSession(page),snap=()=>page.evaluate(()=>FreeWalk.snapshot());
  const touch=(type,points)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([id,p,dx=0,dy=0])=>({id,x:p.x+dx,y:p.y+dy}))});
  const stepMany=n=>page.evaluate(n=>followHudProbe.tick(n),n);
  const reset=()=>page.evaluate(p=>followHudProbe.reset(p.x,p.z),clear);
  const floating=await page.evaluate(()=>{
   const el=document.querySelector('dialog.free-walk .story-host');
   const b=el.getBoundingClientRect();
   for(const f of [.45,.52,.34])for(const h of [.53,.58,.45]){
    const x=b.left+b.width*f,y=b.top+b.height*h;
    if(el.contains(document.elementFromPoint(x,y)))return {x,y};
   }
  });
  assert.ok(floating,'floating gesture is on actual scene, not the fixed pad');
  console.log('Native fixed/floating coordinates',L,floating,R);
  async function hold(point,dx,dy,count=32){
   await reset();
   await touch('touchStart',[[1,point]]);await touch('touchMove',[[1,point,dx,dy]]);
   const result=await stepMany(count);
   await touch('touchEnd',[]);
   const settled=await stepMany(24);
   assert.ok(settled.v<.0001&&settled.analog.every(x=>x===0),'release catches no stuck pointer state');
   console.log('Native gesture',dx,dy,JSON.stringify(result));
   return {...result,dx:result.x-clear.x,dz:result.z-clear.z};
  }
  const dead=await hold(L,3,2),small=await hold(L,9,0),float=await hold(floating,-9,0),
    back=await hold(L,0,17),forward=await hold(L,0,-17),drift=await hold(L,13,-43,48),
    diag=await hold(floating,37,-37,44),hard=await hold(L,-44,0,49);
  assert.deepEqual(dead.analog,[0,0]);assert.ok(Math.hypot(dead.dx,dead.dz)<.01);
  assert.ok(small.dx>.025&&Math.abs(small.dz)<.025&&float.dx<-.025&&Math.abs(float.dz)<.025);
  assert.ok(Math.abs(small.v-float.v)<.11,'fixed and floating have same side attenuation');
  assert.ok(forward.dz<-.5&&back.dz>.5&&Math.abs(forward.v-back.v)<.02,'ordinary forward and back remain fast enough');
  if(!baseline){
   assert.ok(small.v<.29&&float.v<.29,'short deliberate side strokes become precision nudges');
   assert.equal(drift.analog[0],0);
   assert.ok(Math.abs(drift.dx)<.04&&angle(drift.yaw,0)<.05,'minor lateral drift neither slides nor steers the follow camera');
  }else{
   assert.ok(small.v>.38&&float.v>.38,'linear baseline has faster short lateral strokes');
   assert.ok(drift.analog[0]>.045&&drift.dx>.13,'baseline leaks horizontal input into forward travel');
  }
  const cap=2.22*1.53;
  assert.ok(Math.abs(hard.v-cap)<.065&&hard.dx<-2.25&&Math.abs(hard.dz)<.1&&angle(hard.yaw,Math.PI/2)<.13);
  assert.ok(Math.abs(diag.v-cap)<.065&&diag.dx>1&&diag.dz< -1&&Math.abs(diag.dx+diag.dz)<.10);
  await reset();
  const runPos=await center('.fw-view-tools .fw-run'), run=page.locator('.fw-view-tools .fw-run');
  const held=[[1,L,-44,0]];
  await touch('touchStart',[[1,L]]);await touch('touchMove',held);
  const walk=await stepMany(27);
  await touch('touchStart',[...held,[3,runPos]]);await touch('touchEnd',[[3,runPos]]);
  assert.equal(await run.getAttribute('aria-pressed'),'true');
  const sprint=await stepMany(30);
  assert.ok(Math.abs(sprint.v-2.22*3.2)<.075&&Math.abs(walk.v-2.22*1.53)<.075,'full walk and run speed remain exact with second finger toggle');
  await touch('touchEnd',[]);await stepMany(12);
  await reset();
  // Second pad uses the same standalone look gain as live.
  await touch('touchStart',[[2,R]]);await touch('touchMove',[[2,R,29,0]]);
  const look=await stepMany(38);await touch('touchEnd',[]);
  assert.ok(angle(look.yaw,0)>.60,'right look still orbits at its existing gain');
  assert.ok(Math.hypot(look.x-clear.x,look.z-clear.z)<.01);
  const report={baseline,clear,dead,small,float,back,forward,drift,diag,hard,walk,sprint,look};
  if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
  console.log('PASS native fixed/floating precision, exact walk+run, diagonal and camera',JSON.stringify(report));
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
