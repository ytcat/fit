'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const { chromium }=require('playwright'),{serve,boot}=require('../free-walk-city/serve.cjs'),fs=require('fs');
(async()=>{
 const script=process.argv[2]||path.resolve(__dirname,'../../adventure/free-walk/free-walk.js');
 const routes=process.argv[3]?JSON.parse(fs.readFileSync(process.argv[3],'utf8').split('\n')[0]).slice(0,16):[{"x":63.51808253753745,"z":-80.2642367816635,"yaw":4.71238898038469,"u":4,"v":-3,"j":6,"k":2},{"x":65.97300809902806,"z":-71.10053990280834,"yaw":3.9269908169872414,"u":5,"v":0,"j":5,"k":1},{"x":69.50728577714868,"z":-79.90445274278684,"yaw":5.497787143782138,"u":6,"v":-3,"j":7,"k":2},{"x":68.96760971883367,"z":-70.92064788337,"yaw":0.7853981633974483,"u":6,"v":0,"j":1,"k":1},{"x":68.96760971883367,"z":-70.92064788337,"yaw":5.497787143782138,"u":6,"v":0,"j":7,"k":2},{"x":74.4171369001299,"z":-61.57705898507649,"yaw":2.356194490192345,"u":8,"v":3,"j":3,"k":2},{"x":74.4171369001299,"z":-61.57705898507649,"yaw":3.9269908169872414,"u":8,"v":3,"j":5,"k":1},{"x":78.13130659768883,"z":-73.3755734448606,"yaw":3.141592653589793,"u":9,"v":-1,"j":4,"k":2},{"x":78.13130659768883,"z":-73.3755734448606,"yaw":4.71238898038469,"u":9,"v":-1,"j":6,"k":1},{"x":77.9514145782505,"z":-70.38097182505498,"yaw":0.7853981633974483,"u":9,"v":0,"j":1,"k":1},{"x":77.9514145782505,"z":-70.38097182505498,"yaw":5.497787143782138,"u":9,"v":0,"j":7,"k":2},{"x":85.01996993449174,"z":-87.988797505012,"yaw":0,"u":11,"v":-6,"j":0,"k":1},{"x":85.01996993449174,"z":-87.988797505012,"yaw":3.141592653589793,"u":11,"v":-6,"j":4,"k":2},{"x":83.40094175954673,"z":-61.03738292676149,"yaw":2.356194490192345,"u":11,"v":3,"j":3,"k":2},{"x":82.50148166235508,"z":-46.06437482773343,"yaw":0,"u":11,"v":8,"j":0,"k":1},{"x":82.50148166235508,"z":-46.06437482773343,"yaw":3.141592653589793,"u":11,"v":8,"j":4,"k":2}];
 const server=await serve(),b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
 const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true}); p.on('pageerror',e=>console.error(e));
 const src=fs.readFileSync(script,'utf8');const n=src.lastIndexOf('})();');
 const helper=`window.streetProbe={
   start(q){
     const R=run,g=R.town.grid;
     Object.assign(R.s,{x:q.x,z:q.z,ry:q.yaw,walking:false});
     Object.assign(R,{yaw:q.yaw,camYaw:q.yaw,camOffset:0,camD:11.5,camP:.6,camVX:0,camVZ:0,groundY:g.height(q.x,q.z),pitchTarget:.6,touchPace:null,camLift:0,camAssist:null,camRise:0});
     R.center.set(q.x,R.groundY+1.25,q.z);
   },
   state(){
     const R=run,e=R.camera.position,c=R.center,s=R.s,t=R.town;
     return {d:R.camD,p:R.camP,yaw:R.camYaw,x:s.x,z:s.z,cx:c.x,cz:c.z,active:R.pad.classList.contains('active'),analog:R.analog,
      eyeHit:t.grid.top(e.x,e.z)>e.y,raySafe:cameraRay(t,c.x,c.y+(R.camRise||0),c.z,R.camYaw,R.camP,11.5,false).free+1e-5>=R.camD};
   },
   move(q) {
     const frames=[this.state()];for(let i=0,ms=performance.now();i<100;i++){step(1/60,ms+=1000/60,false);frames.push(this.state());}
     const worst=frames.reduce((a,b)=>a.d < b.d ? a : b);
     return {q,worst,start:frames[0],end:frames.at(-1),min:worst.d,maxDrop:Math.max(...frames.slice(1).map((v,i)=>frames[i].d-v.d)),eyeHits:frames.filter(f=>f.eyeHit).length,unsafe:frames.filter(f=>!f.raySafe).length};
   }
 };`;
 await p.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:src.slice(0,n)+helper+src.slice(n)}));
 if(process.env.MAP_DIR) for (const f of fs.readdirSync(process.env.MAP_DIR)) await p.route('**/'+f+'?*',r=>r.fulfill({path:process.env.MAP_DIR+'/'+f,contentType:'text/javascript'}));
 await boot(p,'http://127.0.0.1:'+server.address().port,'en','Street Camera QA');
 await p.evaluate(()=>{const orig=FreeWalkTown.build;FreeWalkTown.build=(...args)=>{const w=orig(...args);w.ready=async()=>{};return w;}; app.engine.renderer.render=()=>{};});
 await p.evaluate(()=>FreeWalk.open({start:'market',look:'night'}));
 await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
 await p.evaluate(()=>app.engine.renderer.setAnimationLoop(null));
 const client=await p.context().newCDPSession(p), touch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
 const results=[];
 const pad=await p.locator('.fw-pad .fw-stick').boundingBox(),x=Math.round(pad.x+pad.width/2),y=Math.round(pad.y+pad.height/2);
 for(let i=0;i<routes.length;i++){
   const q=routes[i];await p.evaluate(q=>streetProbe.start(q),q);
   const a={id:1,x,y}, m={...a,x:x+50*(q.k===1?-1:q.k===2?1:0),y:y-(q.k===0?50:0)};
   await touch('touchStart',[a]);await touch('touchMove',[m]);
   await p.waitForFunction(()=>streetProbe.state().analog.some(v=>Math.abs(v)>.9));
   const r=await p.evaluate(q=>streetProbe.move(q),q);
   assert.ok(r.start.active && r.end.active && Math.hypot(r.end.x-r.start.x,r.end.z-r.start.z)>2.6,JSON.stringify(r));
   assert.ok(Math.abs(r.end.yaw-r.start.yaw)<.01&&!r.eyeHits&&!r.unsafe,JSON.stringify(r));
   results.push(r); console.log(JSON.stringify(r));
   await touch('touchEnd',[]);
 }
 if(!process.argv[2]) assert.ok(results.filter(r=>r.min>11.45&&r.maxDrop<.08).length>=5,'the known low-counter routes remain wide');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
