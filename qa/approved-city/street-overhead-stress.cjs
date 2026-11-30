'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const { chromium }=require('playwright'),{serve,boot}=require('../free-walk-city/serve.cjs'),fs=require('fs');
(async()=>{
 const script=path.resolve(__dirname,"../../adventure/free-walk/free-walk.js");
 const routes=[{"x": 66.15290011846639, "z": -74.09514152261394, "yaw": 0, "u": 5, "v": -1, "j": 0, "k": 0}, {"x": 66.15290011846639, "z": -74.09514152261394, "yaw": 4.71238898038469, "u": 5, "v": -1, "j": 6, "k": 1}, {"x": 85.01996993449174, "z": -87.988797505012, "yaw": 0, "u": 11, "v": -6, "j": 0, "k": 1}, {"x": 85.01996993449174, "z": -87.988797505012, "yaw": 3.141592653589793, "u": 11, "v": -6, "j": 4, "k": 2}, {"x": 82.50148166235508, "z": -46.06437482773343, "yaw": 0, "u": 11, "v": 8, "j": 0, "k": 1}, {"x": 82.50148166235508, "z": -46.06437482773343, "yaw": 3.141592653589793, "u": 11, "v": 8, "j": 4, "k": 2}, {"x": 85.49608328216068, "z": -45.88448280829509, "yaw": 0, "u": 12, "v": 8, "j": 0, "k": 2}, {"x": 85.49608328216068, "z": -45.88448280829509, "yaw": 3.141592653589793, "u": 12, "v": 8, "j": 4, "k": 1}, {"x": 92.38474661896358, "z": -60.497706868446485, "yaw": 2.356194490192345, "u": 14, "v": 3, "j": 3, "k": 0}, {"x": 101.54844349781877, "z": -62.9526324299371, "yaw": 4.71238898038469, "u": 17, "v": 2, "j": 6, "k": 2}, {"x": 130.47867028989094, "z": -94.27422207285383, "yaw": 3.141592653589793, "u": 26, "v": -9, "j": 4, "k": 0}, {"x": 127.96018201775426, "z": -52.34979939557526, "yaw": 3.141592653589793, "u": 26, "v": 5, "j": 4, "k": 0}, {"x": 159.5252263907554, "z": -77.50229377944244, "yaw": 0, "u": 36, "v": -4, "j": 0, "k": 0}, {"x": 160.00133973842435, "z": -35.39797908272552, "yaw": 0, "u": 37, "v": 10, "j": 0, "k": 1}, {"x": 160.00133973842435, "z": -35.39797908272552, "yaw": 3.141592653589793, "u": 37, "v": 10, "j": 4, "k": 2}, {"x": 164.07529347485993, "z": -53.18569678212087, "yaw": 0, "u": 38, "v": 4, "j": 0, "k": 2}];
 const server=await serve(),b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
 const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true}); const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const src=fs.readFileSync(script,'utf8');const n=src.lastIndexOf('})();');
 const helper=`window.streetProbe={
   start(q){
     const R=run,g=R.town.grid;
     Object.assign(R.s,{x:q.x,z:q.z,ry:q.yaw,walking:false});
     Object.assign(R,{yaw:q.yaw,camYaw:q.yaw,camOffset:0,camD:11.5,camP:.6,camVX:0,camVZ:0,groundY:g.height(q.x,q.z),pitchTarget:.6,touchPace:null,camLift:0,camAssist:null,camRise:0,highCamera:0,highTarget:0});
     R.center.set(q.x,R.groundY+1.25,q.z);
   },
   state(){
     const R=run,e=R.camera.position,c=R.center,s=R.s,t=R.town;
     return {d:R.camD,p:R.camP,yaw:R.camYaw,x:s.x,z:s.z,cx:c.x,cz:c.z,active:R.pad.classList.contains('active'),analog:R.analog,
      eyeHit:t.grid.top(e.x,e.z)>e.y,raySafe:cameraRay(t,c.x,c.y+(R.camRise||0),c.z,R.camYaw,R.camP,11.5,false,R.camP>=1.18).free+1e-5>=R.camD};
   },
   move(q) {
     const frames=[this.state()];for(let i=0,ms=performance.now();i<100;i++){step(1/60,ms+=1000/60,false);frames.push(this.state());}
     const worst=frames.reduce((a,b)=>a.d < b.d ? a : b);
     return {q,worst,start:frames[0],end:frames.at(-1),min:worst.d,maxDrop:Math.max(...frames.slice(1).map((v,i)=>frames[i].d-v.d)),eyeHits:frames.filter(f=>f.eyeHit).length,unsafe:frames.filter(f=>!f.raySafe).length};
   },
   runMode(){run.runOn=true;}
 };`;
 await p.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:src.slice(0,n)+helper+src.slice(n)}));
 await boot(p,'http://127.0.0.1:'+server.address().port,'en','Street Camera QA');
 await p.evaluate(()=>{const orig=FreeWalkTown.build;FreeWalkTown.build=(...args)=>{const w=orig(...args);w.ready=async()=>{};return w;}; app.engine.renderer.render=()=>{};});
 await p.evaluate(()=>FreeWalk.open({start:'market',look:'night'}));
 await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
 await p.evaluate(()=>app.engine.renderer.setAnimationLoop(null));
 const client=await p.context().newCDPSession(p), touch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
 const pad=await p.locator('.fw-pad .fw-stick').boundingBox(),x=Math.round(pad.x+pad.width/2),y=Math.round(pad.y+pad.height/2);
 for(let i=0;i<routes.length;i++){
   const q=routes[i];await p.evaluate(q=>streetProbe.start(q),q);
   const a={id:1,x,y}, m={...a,x:x+50*(q.k===1?-1:q.k===2?1:0),y:y-(q.k===0?50:0)};
   await touch('touchStart',[a]);await touch('touchMove',[m]);
   await p.waitForFunction(()=>streetProbe.state().analog.some(v=>Math.abs(v)>.9));
   const r=await p.evaluate(q=>streetProbe.move(q),q);
   console.log(JSON.stringify(r));
   assert.ok(r.min>9.5 && r.maxDrop<.65 && !r.eyeHits && !r.unsafe,JSON.stringify(r));
   assert.ok(r.start.active&&r.end.active&&Math.abs(r.end.yaw-r.start.yaw)<.01, 'held bearing unchanged');
   await touch('touchEnd',[]);
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
