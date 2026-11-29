'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {serve,boot}=require('./serve.cjs');
const dir=process.argv[2],phase=process.argv[3]||'after';
(async()=>{
 if(dir)fs.mkdirSync(dir,{recursive:true});
 const server=await serve(),b=await chromium.launch(),p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true});
 try{
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await boot(p,'http://localhost:'+server.address().port,'en','Hangar exit QA');
  await p.evaluate(()=>FreeWalk.open({start:'docks',look:'evening'}));
  await p.waitForFunction(()=>!!FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:220000});
  const r=await p.evaluate(()=>{
   const t=FreeWalk.qa.town,g=t.grid,o=t.scene.getObjectByName('walk set docks'),V=THREE.Vector3;
   o.updateMatrixWorld(true);
   const at=(x,z)=>o.localToWorld(new V(x,0,z));
   const pts=[];
   for(const x of [-3.7,0,3.7])
    for(let z=-6;z<=3;z+=.5){const p=at(x,z);pts.push({local:[x,z],x:p.x,z:p.z,ok:g.allowed(p.x,p.z),h:g.top(p.x,p.z)});}
   const start=at(0,-5.6),outside=at(0,2.5);
   const across=[[-7.8,-3],[7.8,-3],[0,-9.2]].map(([x,z])=>{const p=at(x,z);return g.allowed(p.x,p.z);});
   const wall=t.targets.docks_quay;
   return {pts,across,start:{x:start.x,z:start.z},out:{x:outside.x,z:outside.z},okStart:g.allowed(start.x,start.z),okOut:g.allowed(outside.x,outside.z),
     hasArrival:g.allowed(wall.x,wall.z),tier:t.tier,touch:navigator.maxTouchPoints,view:[innerWidth,innerHeight]};
  });
  console.log('initial',JSON.stringify(r));
  if(dir)fs.writeFileSync(path.join(dir,phase+'.json'),JSON.stringify(r,null,2));
  if(phase==='before'){assert.ok(!r.okStart&&r.okOut);return;}
  assert.deepEqual(r.view,[393,852]);assert.ok(r.touch&&r.okStart&&r.okOut&&r.hasArrival);
  assert.ok(r.pts.every(p=>p.ok),'three continuous straight lanes at the open mouth');
  assert.deepEqual(r.across,[false,false,false],'actual walls are still physical');
  await p.evaluate(({x,z})=>{if(!FreeWalk.qa.teleport(x,z))throw Error('unsafe start');FreeWalk.qa.yaw=Math.PI;},r.start);
  const box=await p.getByRole('group',{name:'Movement stick (arrow keys or WASD)',exact:true}).boundingBox();
  const cdp=await p.context().newCDPSession(p),x=box.x+box.width/2,y=box.y+box.height/2;
  const t=(type,dx,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+dx,y:y+dy,id:4}]});
  await t('touchStart',0,0);await t('touchMove',0,-49);
  try{await p.waitForFunction(threshold=>FreeWalk.snapshot()?.s?.z>threshold,r.out.z-.75,{timeout:35000});}
  finally{await t('touchEnd',0,0);}
  r.landed=await p.evaluate(()=>FreeWalk.snapshot().s);
  assert.ok(Math.abs(r.landed.x-r.start.x)<.48,'straight touch does not slide sideways');
  assert.deepEqual(errors,[]);
  if(dir){fs.writeFileSync(path.join(dir,phase+'.json'),JSON.stringify(r,null,2));await p.screenshot({path:path.join(dir,phase+'.png')});}
  console.log('PASS: real touch crosses the open Docks hangar mouth from the fight floor without removing solid sides');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
