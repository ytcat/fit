'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
(async()=>{
 const baseline=process.argv[2]==='baseline', turnBase=process.argv[2]==='turn-baseline', sideOnly=process.argv[2]==='side-only';
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const data=new Map(),profile=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await profile.withWrite(()=>profile.create('Disposable Camera Follow QA'));
  assert.ok((await profile.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await page.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:profile.key,value:data.get(profile.key)});
  const source='adventure/free-walk/free-walk.js';
  const src=(sideOnly&&process.env.GOTR_WALK_INPUT_BASE)?fs.readFileSync(process.env.GOTR_WALK_INPUT_BASE,'utf8'):(baseline||turnBase)?require('node:child_process').execFileSync('git',['show',(turnBase?'113bd4ab':'4710b59f')+':'+source],{encoding:'utf8'}):fs.readFileSync(path.resolve(__dirname,'../../'+source),'utf8');
  const body=src.replace('function frame(delta) {','function frame(delta) { if(window.stickManualFrame) return;');
  const tail=body.lastIndexOf('})();');
  assert.ok(tail>0);
  // Only the measuring lane controls frame time. Inputs and layout are native.
  const measure=`window.followHudProbe={
    reset(x,z){const R=run; window.stickManualFrame=true;Object.assign(R.s,{x,z,walking:false});Object.assign(R,{yaw:0,camYaw:0,camOffset:0,camVX:0,camVZ:0,touchPace:null,touchAim:null,moveBasis:null});R.center.set(x,R.town.grid.height(x,z)+1.25,z);place(true);},
    tick(n){const R=run;let ms=Math.max(performance.now(),this.ms||0);for(let k=0;k<n;k++)step(1/60,ms+=1000/60,false);this.ms=ms;return {v:Math.hypot(R.camVX,R.camVZ),x:R.s.x,z:R.s.z,yaw:R.camYaw,basis:R.moveBasis?.yaw,vx:R.camVX,vz:R.camVZ,analog:[...R.analog],heading:R.yaw,pitch:R.pitchTarget??.6,sprint:!!R.autoRun,held:R.sprintHeld,throw:R.moveThrow,radius:R.moveRadius,contact:R.moveContact};},
    frame(){run.e.renderer.render(run.town.scene,run.camera);}
  };`;
  await page.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:body.slice(0,tail)+measure+body.slice(tail)}));
  await page.route('**/free-walk-town.js?*',async route=>{
   const source=await fs.promises.readFile(path.resolve(__dirname,'../../adventure/free-walk/free-walk-town.js'),'utf8'), i=source.lastIndexOf('})();');
   const qa=`const buildForTest=window.FreeWalkTown.build;window.FreeWalkTown.build=opts=>{const t=buildForTest(opts);t.ready=async()=>true;const render=opts.renderer.render.bind(opts.renderer);opts.renderer.render=(scene,camera)=>{if(scene!==t.scene)return render(scene,camera);};return t;};`;
   await route.fulfill({contentType:'text/javascript',body:source.slice(0,i)+qa+source.slice(i)});
  });
  await page.goto('http://localhost:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:80000});
  for(const target of ['.first-menu [data-entry=adventure]','.first-menu [data-adventure-action=continue]']){
   const entry=page.locator(target);
   await entry.waitFor({state:'visible',timeout:160000});
   if(turnBase || process.argv[2]==='turn-candidate')await entry.evaluate(e=>e.click());
   else await entry.tap({timeout:80000});
  }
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
  const touch=async(type,points)=>{await input.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([id,p,dx=0,dy=0])=>({id,x:p.x+dx,y:p.y+dy}))});if(type==='touchMove')await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));};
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
  if(turnBase || process.argv[2]==='turn-candidate'){
   async function transition(point,dx,dy,centerPause=false){
    await reset();
    await touch('touchStart',[[1,point]]);await touch('touchMove',[[1,point,-45,0]]);
    const before=await stepMany(66);
    if(centerPause){await touch('touchMove',[[1,point]]);await stepMany(12);}
    await touch('touchMove',[[1,point,dx,dy]]);
    const first=await stepMany(1), rows=[first];
    for(let i=0;i<42;i++)rows.push(await stepMany(1));
    await touch('touchEnd',[]);await stepMany(24);
    const hd=r=>Math.atan2(r.vx,r.vz), from=hd(before);
    const moving=rows.filter(r=>r.v>.01), bearings=moving.map(hd);
    assert.ok(bearings.length>35);
    const history=centerPause?bearings:[from,...bearings];
    return {final:angle(hd(rows.at(-1)),from),camera:angle(before.yaw,rows.at(-1).yaw),
     basis:angle(before.basis,rows.at(-1).basis),max:Math.max(...history.slice(1).map((h,i)=>angle(h,history[i])))};
   }
   const small=await transition(L,-9,-8),float=await transition(floating,-9,-8),
    centered=await transition(L,-9,-8,true), deliberate=await transition(L,48,0);
   const report={small,float,centered,deliberate};console.log('Native street turn report',JSON.stringify(report));
   if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
   for(const g of [small,float]){
    if(turnBase)assert.ok(g.basis>1 && g.max>.65,'baseline relatches and changes bearing abruptly');
    else assert.ok(g.max<.08&&g.basis<.003&&g.final>.50&&g.final<1.0,'light turn bends to intended angle without relatch');
   }
   if(!turnBase){
    assert.ok(centered.basis<.003&&centered.final>.50&&centered.final<1,'neutral within same contact keeps axes');
    assert.ok(deliberate.max<.16&&deliberate.basis>1&&deliberate.final>1.4,'full deliberate turn still responds and re-aims');
   }
   assert.deepEqual(errors,[]);return;
  }
  if(sideOnly){
   // Pair against an exact reference build using GOTR_WALK_INPUT_BASE.
   const side=await hold(L,16,0), otherSide=await hold(L,-16,0),float=await hold(floating,16,0),
    forward=await hold(L,0,-17),diag=await hold(L,30,-30),full=await hold(L,44,0);
   assert.ok(side.dx>.08&&otherSide.dx<-.08&&Math.abs(side.dx+otherSide.dx)<.012);
   assert.ok(Math.abs(side.dz)<.015&&Math.abs(otherSide.dz)<.015);
   assert.ok(forward.dz<-.33&&Math.abs(forward.dx)<.015);
   assert.ok(diag.dx>1&&diag.dz< -1&&Math.abs(diag.dx+diag.dz)<.08);
   assert.ok(full.v>3.35&&Math.abs(full.dz)<.015);
   const report={side,otherSide,float,forward,diag,full};
   if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
   if(process.env.GOTR_SIDE_COMPARE){
    const old=JSON.parse(fs.readFileSync(process.env.GOTR_SIDE_COMPARE,'utf8'));
    for(const name of ['side','otherSide']){
     const r=Math.abs(report[name].dx/old[name].dx);
     assert.ok(r>.56&&r<.75,`partial lateral delta at ${name}: ${r}`);
    }
    for(const name of ['float','forward','diag','full']){
     for(const prop of ['dx','dz','v']) assert.ok(Math.abs(report[name][prop]-old[name][prop])<.035,`${name}.${prop} changed`);
    }
   }
   assert.deepEqual(errors,[]);
   console.log('PASS city left movement pad: lateral precision, unchanged floating/forward/diagonal/full and no stuck pointer');
   return;
  }
  const dead=await hold(L,3,2),small=await hold(L,9,0),float=await hold(floating,-9,0),
    back=await hold(L,0,17),forward=await hold(L,0,-17),drift=await hold(L,13,-43,48),
    diag=await hold(floating,37,-37,44),hard=await hold(L,-44,0,49);
  assert.deepEqual(dead.analog,[0,0]);assert.ok(Math.hypot(dead.dx,dead.dz)<.01);
  assert.ok(small.dx>(baseline ? .025 : .009)&&Math.abs(small.dz)<.025&&float.dx<-.020&&Math.abs(float.dz)<.025);
  if(baseline) assert.ok(Math.abs(small.v-float.v)<.11,'reference fixed and floating have same side attenuation');
  else assert.ok(small.v<float.v&&small.v>float.v*.45,'fixed movement pad makes a smaller sideways nudge than floating drag');
  assert.ok(forward.dz<-.33&&back.dz>.33&&Math.abs(forward.v-back.v)<.02,'ordinary forward and back remain fast enough');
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
  if(!baseline){
   // A normal full-width fixed-pad stroke is deliberately still a precision walk.
   // The already-tested -44 px outer throw remains a deliberate full-speed walk.
   const rim=await hold(L,34,0,49);
   assert.ok(rim.throw>.97&&rim.throw<1.03&&rim.v/cap>.70&&rim.v/cap<.78&&rim.dx>1.50&&Math.abs(rim.dz)<.04);
  }
  if(baseline){const report={baseline,clear,dead,small,float,back,forward,drift,diag,hard};if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));assert.deepEqual(errors,[]);return;}
  await reset();
  assert.ok(await page.locator('.fw-view-tools .fw-run').isHidden(),'Run button is removed from the touch interface');
  const pad=page.locator('.fw-pad');
  const runState=()=>pad.evaluate(e=>e.classList.contains('running'));
  await touch('touchStart',[[1,L]]);
  await touch('touchMove',[[1,L,-39,0]]);
  const walk=await stepMany(32);
  assert.ok(!walk.sprint);
  await touch('touchMove',[[1,L,-54,0]]);
  const peek=await stepMany(8);
  assert.ok(!peek.sprint&&!await runState(),'brief outer excursion does not sprint');
  await touch('touchMove',[[1,L,-39,0]]);await stepMany(3);
  await touch('touchMove',[[1,L,-54,0]]);
  const sprint=await stepMany(30);
  assert.ok(await runState()&&sprint.sprint,JSON.stringify({walk,peek,sprint}));
  await touch('touchMove',[[1,L,-43,0]]);
  assert.ok((await stepMany(3)).sprint,'hysteresis avoids flicker around the outer band');
  await touch('touchMove',[[1,L,-36,0]]);
  const slowed=await stepMany(16);
  assert.ok(!slowed.sprint&&!await runState()&&slowed.v/cap>.73&&slowed.v/cap<.79,
    'release out of sprint restores the more precise near-rim walk');
  assert.ok(Math.abs(sprint.v-2.22*3.2)<.075&&walk.v/cap>.84&&walk.v/cap<.90,
    'deliberate sprint is unchanged; the 39 px pre-sprint stroke remains eased');
  await touch('touchEnd',[]);const stopped=await stepMany(12);
  assert.ok(stopped.v<.0001&&!stopped.sprint);
  async function lookSweep(dx,dy,frames){
   await reset();
   await touch('touchStart',[[2,R]]);await touch('touchMove',[[2,R,dx,dy]]);
   const looked=await stepMany(frames);
   await touch('touchEnd',[]);
   const released=await stepMany(20);
   assert.ok(angle(looked.heading,released.heading)<.000001&&Math.abs(looked.pitch-released.pitch)<.000001,'release has no camera rate tail');
   assert.ok(Math.hypot(looked.x-clear.x,looked.z-clear.z)<.01&&!looked.sprint);
   return looked;
  }
  const tinyLook=await lookSweep(4,3,45),fineLook=await lookSweep(13,8,45),look=await lookSweep(48,0,38);
  assert.ok(angle(tinyLook.heading,0)<.001);
  assert.ok(angle(fineLook.heading,0)>.045&&angle(fineLook.heading,0)<.26&&Math.abs(fineLook.pitch-.6)<.12);
  assert.ok(angle(look.yaw,0)>.65&&angle(look.heading,0)>.90,'full right-stick orbit remains responsive');
  const report={baseline,clear,dead,small,float,back,forward,drift,diag,hard,walk,peek,sprint,slowed,stopped,look,tinyLook,fineLook};
  if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
  console.log('PASS native fixed/floating precision, exact walk+run, diagonal and camera',JSON.stringify(report));
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
