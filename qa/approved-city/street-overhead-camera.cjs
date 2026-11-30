'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'), path=require('node:path'), {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const {serve,boot}=require(root+'/qa/free-walk-city/serve.cjs');
const out=path.resolve(process.argv[2]||'qa/approved-city/overhead-camera-out');fs.mkdirSync(out,{recursive:true});
const scenarios=[
 {label:'baker-stall',x:66.15290011846639,z:-74.09514152261394,yaw:4.71238898038469,lateral:-1},
 {label:'tall-wall',x:85.01996993449174,z:-87.988797505012,yaw:0,lateral:-1},
];
(async()=>{
 const server=await serve();
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader','--renderer-process-limit=1']});
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const src=fs.readFileSync(root+'/adventure/free-walk/free-walk.js','utf8'), at=src.lastIndexOf('})();');
  const diag=`
   window.cameraSightlineQA={
    seed(q){
     const R=run,g=R.town.grid;
     if(!g.allowed(q.x,q.z))throw Error('fixture off walk grid');
     Object.assign(R.s,{x:q.x,z:q.z,ry:q.yaw,walking:false});
     Object.assign(R,{yaw:q.yaw,camYaw:q.yaw,camOffset:0,camD:11.5,camP:.6,camVX:0,camVZ:0,groundY:g.height(q.x,q.z),pitchTarget:.6,touchPace:null,touchAim:null,turn:q.yaw,camCandidate:undefined,camCandidateTime:0,walkAmt:0,blockedTouch:0,skyTilt:0,highCamera:0});
     R.center.set(q.x,R.groundY+1.25,q.z);place(true);
    },
    sample(){
     const R=run,g=R.town.grid, eye=R.camera.position.clone();
     const points=Object.fromEntries(['head','chest'].map(k=>{const j=R.rig.joints[k];if(!j)throw Error('missing posed '+k);return [k,j.getWorldPosition(new THREE.Vector3())];}));
     const solid=(start,end)=>{
      const length=start.distanceTo(end);
      for(let d=.20;d<length-.35;d+=.08){
       const v=start.clone().lerp(end,d/length), top=g.top(v.x,v.z), ground=g.height(v.x,v.z);
       if(top>v.y && top>ground+.35)return {x:v.x,y:v.y,z:v.z,top,ground};
      }
      return null;
     };
     return {eye:eye.toArray(),eyeClearance:eye.y-g.top(eye.x,eye.z),head:points.head.toArray(),chest:points.chest.toArray(),
      headHit:solid(eye,points.head),chestHit:solid(eye,points.chest),x:R.s.x,z:R.s.z,dist:R.camD,pitch:R.camP,camYaw:R.camYaw,active:!!R.touchAim,analog:[...R.analog]};
    },
    poseTick(ms){step(1/60,ms,true);run.rig.root.updateMatrixWorld(true);return this.sample();},
    render(){const R=run;R.e.renderer.render(R.town.scene,R.camera);return R.e.renderer.domElement.toDataURL('image/jpeg',.90).split(',')[1];}
   };
  `;
  await p.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:src.slice(0,at)+diag+src.slice(at)}));
  const url='http://127.0.0.1:'+server.address().port;
  await boot(p,url+'?gfx=low&qa=1', 'en','Camera Sightline QA');
  await p.evaluate(()=>FreeWalk.open({start:'market',look:'night'}));
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:120000});
  await p.evaluate(()=>app.engine.renderer.setAnimationLoop(null));
  console.log('GAME READY');
  const cdp=await p.context().newCDPSession(p), touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const pad=await p.locator('.fw-pad .fw-stick').boundingBox(), x=Math.round(pad.x+pad.width/2), y=Math.round(pad.y+pad.height/2);
  for(const q of scenarios){
   await p.evaluate(q=>cameraSightlineQA.seed(q),q);
   const start={id:1,x,y};await touch('touchStart',[start]);await touch('touchMove',[{...start,x:x+50*q.lateral}]);
   await p.waitForFunction(()=>cameraSightlineQA.sample().analog.some(v=>Math.abs(v)>.9));
   const {frames,pics}=await p.evaluate(()=>{
    const frames=[],pics={};const now=performance.now();
    for(let k=0;k<105;k++){
     const f=cameraSightlineQA.poseTick(now+k*1000/60);frames.push(f);
     if([0,20,35,55,75,104].includes(k))pics[k]=cameraSightlineQA.render();
    }
    return {frames,pics};
   });
   await touch('touchEnd',[]);
   for(const [k,img] of Object.entries(pics))fs.writeFileSync(path.join(out,q.label+'-'+k+'.jpg'),Buffer.from(img,'base64'));
   const crash=frames.reduce((a,b,k)=>k&&frames[k-1].dist-b.dist>a.drop?{frame:k,drop:frames[k-1].dist-b.dist}:a,{frame:0,drop:0});
   const worst=frames.reduce((a,b)=>b.dist<a.dist?b:a);
   const [a,b]=[frames[0],frames.at(-1)], dx=b.x-a.x,dz=b.z-a.z;
   const stat={q,crash,worst,start:a,end:b,held:frames.filter(f=>f.active).length,headHits:frames.filter(f=>f.headHit).length,chestHits:frames.filter(f=>f.chestHit).length,eyeHits:frames.filter(f=>f.eyeClearance<0).length,firstHead:frames.findIndex(f=>f.headHit),firstChest:frames.findIndex(f=>f.chestHit), lateral:dx*Math.cos(q.yaw)-dz*Math.sin(q.yaw),forward:-dx*Math.sin(q.yaw)-dz*Math.cos(q.yaw)};
   fs.writeFileSync(path.join(out,q.label+'.json'),JSON.stringify({stat,frames}));
   console.log(JSON.stringify(stat));
   assert.equal(stat.eyeHits,0);assert.ok(stat.worst.dist>=4.8,JSON.stringify(stat));
   assert.ok(stat.crash.drop<=.60,JSON.stringify(stat));
   assert.ok(stat.held===105 && stat.lateral<-2 && Math.abs(stat.forward)<.08,JSON.stringify(stat));
   assert.ok(Math.max(...frames.map(f=>Math.abs(Math.sin((f.camYaw-q.yaw)/2))))<.01, 'held yaw remains fixed');
  }
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
