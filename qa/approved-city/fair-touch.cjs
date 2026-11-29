const {chromium}=require('playwright');
const {serve,boot}=require('../free-walk-city/serve.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE || '/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const source=fs.readFileSync(require('node:path').join(__dirname,'../../adventure/free-walk/free-walk.js'),'utf8');
  const tail=source.lastIndexOf('})();');
  const probe=`window.fairProbe={state:()=>({s:snapshot().s,analog:run.analog,look:run.lookStick,requestedYaw:run.yaw,offset:run.touchAim?.offset,active:run.pad.classList.contains('active'),yaw:run.camYaw,d:run.camD}),hold(yaw){run.yaw=run.camYaw=yaw;run.groundY=run.town.grid.height(run.s.x,run.s.z);place(true);return run.camYaw;},tick(n){const frames=[];let ms=performance.now();for(let i=0;i<n;i++){step(1/30,ms+=1000/30,false);frames.push(this.state());}return frames;}};`;
  await page.route('**/free-walk.js?*',route=>route.fulfill({contentType:'text/javascript',body:source.slice(0,tail)+probe+source.slice(tail)}));
  await boot(page,'http://localhost:'+server.address().port,'en','Fairground touch QA');
  await page.evaluate(()=>FreeWalk.open({start:'fair',look:'day'}));
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:240000});
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id}))});
  const pad=page.locator('.fw-pad'),look=page.locator('.fw-look-pad');
  const box=await pad.boundingBox(), x=Math.round(box.x+34), y=Math.round(box.y+box.height*.60);
  const start=await page.evaluate(()=>{
   const t=FreeWalk.qa.town,g=t.grid,{s}=FreeWalk.snapshot();
   const open=(x,z,yaw)=> {
    let d=0;
    while(d<12&&g.allowed(x-Math.sin(yaw)*(d+.15),z-Math.cos(yaw)*(d+.15))
         &&!t.blocked(x-Math.sin(yaw)*(d+.15),z-Math.cos(yaw)*(d+.15)))d+=.15;
    return d;
   };
   // Choose a walkable section of the Fairground path with room in the actual rendered direction.
   for(const radius of [0,5,10,15,20])for(let side=0;side<(radius?8:1);side++){
    const p=g.nearest(s.x+radius*Math.sin(side*Math.PI/4),s.z+radius*Math.cos(side*Math.PI/4),2);
    if(!p||!FreeWalk.qa.teleport(p.x,p.z))continue;
    for(let i=0;i<24;i++){
     const requested=i*Math.PI/12;
     if(open(p.x,p.z,requested)<5)continue;
     const yaw=window.fairProbe.hold(requested),clear=open(p.x,p.z,yaw);
     if(clear>=5)return {position:[p.x,p.z],yaw,clear};
    }
   }
   throw Error('No clear Fairground path');
  });
  assert.ok(start.clear>=5,'fairground path available');
  console.log('selected path',start);
  const activeTarget=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.className,[x,y]);
  assert.equal(activeTarget,'fw-pad');
  await touch('touchStart',[x,y,1]);
  await touch('touchMove',[x+4,y-49,1]);
  const route=await page.evaluate(()=>{
   const probe=window.fairProbe,begin=probe.state();
   return {begin,frames:probe.tick(45),end:probe.state()};
  });
  console.log('forward input',route.begin);
  assert.ok(route.begin.active&&route.begin.analog[0]===0&&route.begin.analog[1]>.9);
  const straight=route.end.s, moved=Math.hypot(straight.x-route.begin.s.x,straight.z-route.begin.s.z);
  const drift=(straight.x-route.begin.s.x)*Math.cos(route.begin.yaw)-(straight.z-route.begin.s.z)*Math.sin(route.begin.yaw);
  assert.ok(moved>1.5&&Math.abs(drift)<.08,'held forward stays on its initial movement line: '+JSON.stringify({moved,drift}));
  const right=await look.boundingBox();
  const xx=Math.round(right.x+right.width/2),yy=Math.round(right.y+right.height/2);
  const beforeLook = await page.evaluate(() => window.fairProbe.state());
  assert.equal(await page.evaluate(([x,y]) => document.elementFromPoint(x,y)?.closest('.fw-look-pad')?.classList.contains('fw-look-pad'), [xx,yy]), true);
  await touch('touchStart',[x+4,y-49,1],[xx,yy,2]);
  await page.evaluate(() => {
   window.fairPointerTrace = [];
   for (const event of ['pointerdown', 'pointermove', 'pointercancel']) window.addEventListener(event, ev => {
    window.fairPointerTrace.push({event, id:ev.pointerId, x:ev.clientX, y:ev.clientY, target:ev.target.className});
   }, true);
  });
  await touch('touchMove',[x+4,y-49,1],[xx+36,yy,2]);
  // Chromium can acknowledge the protocol call before dispatching the coalesced move. Do not sample the camera before the input.
  try {
   await page.waitForFunction(() => window.fairProbe.state().look?.[0] > .3, null, { timeout: 20000 });
  } catch (error) {
   const trace = await page.evaluate(() => ({ state:window.fairProbe.state(), trace:window.fairPointerTrace }));
   throw new Error('Right touch did not engage the look stick: ' + JSON.stringify(trace), { cause:error });
  }
  const turning=await page.evaluate(()=>{
   const probe=window.fairProbe,begin=probe.state();
   return {begin,frames:probe.tick(22),end:probe.state()};
  });
  const screenProjection=(a,b)=>({side:(b.s.x-a.s.x)*Math.cos(a.yaw)-(b.s.z-a.s.z)*Math.sin(a.yaw),move:Math.hypot(b.s.x-a.s.x,b.s.z-a.s.z)});
  const axes=[turning.begin,...turning.frames].slice(1).map((b,i)=>screenProjection([turning.begin,...turning.frames][i],b)).filter(d=>d.move>.03);
  const simultaneous=Math.abs(Math.sin((turning.end.yaw-beforeLook.yaw)/2))>.13&&turning.end.offset===route.begin.offset&&axes.length>8&&axes.every(d=>Math.abs(d.side)<.025);
  assert.ok(simultaneous, 'right stick turns the camera while the held movement remains screen-forward: '+JSON.stringify({beforeLook,begin:turning.begin,end:turning.end}));
  await touch('touchCancel');
  const stopped=await page.evaluate(()=>{window.fairProbe.tick(3);return window.fairProbe.state();});
  assert.ok(!stopped.active&&!stopped.s.walking);
  await touch('touchStart',[x,y,3]);
  await touch('touchMove',[x-48,y,3]);
  const recovery=await page.evaluate(()=>{
   const probe=window.fairProbe,begin=probe.state();
   return {begin,frames:probe.tick(18),end:probe.state()};
  });
  const recovered=recovery.end.s;
  const left=screenProjection(recovery.begin,recovery.end);
  assert.ok(left.side<-.32&&left.move>.35, 'left after rotating the camera is still left on screen: '+JSON.stringify(left));
  await touch('touchEnd');
  const measure=frames=>{
   const gaps=frames.slice(1).map((f,i)=>({yaw:Math.abs(Math.atan2(Math.sin(f.yaw-frames[i].yaw),Math.cos(f.yaw-frames[i].yaw))),boom:Math.abs(f.d-frames[i].d)}));
   return {frames:frames.length,maxYaw:Math.max(...gaps.map(f=>f.yaw)),maxBoom:Math.max(...gaps.map(f=>f.boom))};
  };
  const stats={straight:measure(route.frames),turn:measure(turning.frames),restart:measure(recovery.frames)};
  assert.ok(Object.values(stats).every(s=>s.maxYaw<.115),'orbit turn stays within its rate cap');
  assert.deepEqual(errors,[]);
  fs.writeFileSync(process.argv[2],JSON.stringify({viewport:[393,852],start,straight,drift,simultaneous,stopped,recovered,stats,errors},null,2));
  await page.screenshot({path:process.argv[2].replace(/\.json$/,'.jpg'),type:'jpeg',quality:85});
  console.log('PASS Fairground touch walk, stable direction, cancellation and restart',JSON.stringify(stats));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
