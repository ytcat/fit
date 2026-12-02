'use strict';
// Seeded city art diagnostic: fixed camera angles at the exact same coordinates,
// then actual touchscreen movement from the reviewed sidewalk into the approach.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'), {serve,boot}=require('./serve.cjs');
const source=fs.readFileSync(path.join(__dirname,'../../adventure/free-walk/free-walk.js'),'utf8');
const end=source.lastIndexOf('})();');

(async()=>{
 const [baseline,out]=process.argv.slice(2).map(x=>path.resolve(x));
 fs.mkdirSync(out,{recursive:true});
 const server=await serve(), older=await require(path.join(baseline,'qa/free-walk-city/serve.cjs')).serve();
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const run=async(s,label,shots)=>{
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&m.text().includes('WebGLProgram'))errors.push(m.text());});
  try{
   if(label==='after'){
    const probe=`window.WestPathTouchProbe={
      reset(start,heading){const q=run;if(!FreeWalk.qa.teleport(start.x,start.z))throw Error('invalid touch start');
        window.westPathFixedStep=true;Object.assign(q,{yaw:heading,camYaw:heading,camOffset:0,camVX:0,camVZ:0,touchPace:null,touchAim:null,moveBasis:null});
        q.center.set(start.x,q.town.grid.height(start.x,start.z)+1.25,start.z);place(true);},
      tick(n){let ms=Math.max(this.ms||0,performance.now());for(let k=0;k<n;k++)step(1/60,ms+=1000/60,false);
        this.ms=ms;return FreeWalk.snapshot().s;}
    };`;
    const full=(source.slice(0,end)+probe+source.slice(end)).replace('function frame(delta) {','function frame(delta) { if(window.westPathFixedStep)return;');
    await p.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:full}));
   }
   await boot(p,'http://127.0.0.1:'+s.address().port,'en','West Park QA');
   await p.evaluate(()=>FreeWalk.open({start:'oldtown',look:'morning',quality:'low'}));
   await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:180000});
   const proof=await p.evaluate(shots=>{
    const t=FreeWalk.qa.town,c=FreeWalk.qa.camera,r=app.engine.renderer, S=t.S;
    const known=t.map.layout.blocks.filter(b=>b.x<0).flatMap(b=>b.frontPaths||[]).filter(p=>p.western);
    if(!shots){
     const len=p=>Math.hypot(p.b[0]-p.a[0],p.b[1]-p.a[1]);
     const eligible=known.filter(p=>len(p)>.76).sort((a,b)=>len(b)-len(a));
     shots=eligible.filter((p,i)=>i===0||eligible.slice(0,i).every(q=>Math.hypot(q.a[0]-p.a[0],q.a[1]-p.a[1])>2.7)).slice(0,4);
    }
    const images=shots.map(({a,b},i)=>{
     const d=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/d,dz=(b[1]-a[1])/d,Y=t.map.layout.blockY*S;
     const start={x:a[0]*S,z:a[1]*S},heading=Math.atan2(-dx,-dz);
     if(!FreeWalk.qa.teleport(start.x,start.z))throw Error('invalid shot start');
     FreeWalk.qa.yaw=heading;FreeWalk.qa.walk(0,0,.15);
     // Step back in the street, looking across the public curb and pointing
     // toward the door, with a small angle so the stone details read clearly.
     const eye=[start.x-dx*3.25+dz*.82,Y+2.7,start.z-dz*3.25-dx*.82];
     const goal=[a[0]*S+dx*1.7,Y+1.13,a[1]*S+dz*1.7];
     c.position.set(...eye);c.lookAt(...goal);c.updateMatrixWorld(true);
     t.map.update(0,c,r);r.render(t.scene,c);
     return {i,start,heading,dx,dz,d,triangle:r.info.render.triangles,calls:r.info.render.calls,
       image:r.domElement.toDataURL('image/png').split(',')[1]};
    });
    return {shots,images,paths:known.length,tier:t.tier};
   },shots);
   for(const img of proof.images){fs.writeFileSync(path.join(out,`${label}-${img.i}.png`),Buffer.from(img.image,'base64'));delete img.image;}
   if(label==='after'){
    const {start,heading,dx,dz}=proof.images[0];
    await p.evaluate(({start,heading})=>WestPathTouchProbe.reset(start,heading),{start,heading});
    const box=await p.locator('dialog.free-walk .fw-pad .fw-stick').boundingBox();
    assert.ok(box,'movement stick is visible in the real app');
    const x=box.x+box.width/2,y=box.y+box.height/2,cdp=await p.context().newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:21,x,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:21,x,y:y-28}]});
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const walked=await p.evaluate(()=>WestPathTouchProbe.tick(30));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const forward=(walked.x-start.x)*dx+(walked.z-start.z)*dz,side=(walked.x-start.x)*dz-(walked.z-start.z)*dx;
    assert.ok(forward>.42&&Math.abs(side)<.23,'touch traversed the first part of the visible path: '+JSON.stringify({forward,side,walked,start,heading}));
    proof.touch={forward,side};
    fs.writeFileSync(path.join(out,'touch-report.json'),JSON.stringify(proof.touch,null,2));
   }
   assert.deepEqual(errors,[]);
   return proof;
  }finally{await p.close();}
 };
 try{
  const after=await run(server,'after',null);
  const before=await run(older,'before',after.shots);
  assert.ok(after.paths>=24&&after.images.length>=2&&before.paths===0);
  for(let i=0;i<after.images.length;i++){
   assert.notDeepEqual(fs.readFileSync(path.join(out,`before-${i}.png`)),fs.readFileSync(path.join(out,`after-${i}.png`)));
   assert.ok(after.images[i].calls-before.images[i].calls<=6,'bounded scene calls despite added trim extents');
   assert.ok(after.images[i].triangle-before.images[i].triangle<5400,'cost bounded in the city scene');
  }
  const report={before,after,viewport:[393,852],note:'Chromium, disposable profile; QA-seeded position only; next motion is actual touchscreen.'};
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({paths:after.paths,images:after.images.length,touch:after.touch,tiers:[before.tier,after.tier],
   delta:after.images.map((a,i)=>[a.calls-before.images[i].calls,a.triangle-before.images[i].triangle])}));
 }finally{await browser.close();server.close();older.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
