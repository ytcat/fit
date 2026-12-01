'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
const folder=process.argv[2], look=process.argv[3]||'day', selected=process.env.GOTR_FAIR_SHOTS?.split(',');
(async()=>{
 if(folder)fs.mkdirSync(folder,{recursive:true});
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[],bad=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
  p.on('response',r=>{if(r.status()>=400&&/midnight-pier|gloryland-map|free-walk/.test(r.url()))bad.push(r.url());});
  await boot(p,'http://localhost:'+s.address().port,'en','Fair Rebuild QA');
  await p.evaluate(()=>{app.engine.renderer.render=()=>{};const original=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const town=original(...a);town.ready=async()=>true;return town;};});
  await p.evaluate(look=>FreeWalk.open({start:'fair',look}),look);
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:220000});
  await p.waitForFunction(()=>FreeWalk.qa.town.scene.getObjectByName('Midnight Pier (authored)'),null,{timeout:16000});
  const out=await p.evaluate(()=>{
   const t=FreeWalk.qa.town,T=THREE,W=t.map;
   const wheel=t.scene.getObjectByName('Midnight Pier (authored)'),rotor=t.scene.getObjectByName('Midnight carousel rotor');
   const seats=t.scene.getObjectByName('Carousel ten fitted pods'),rods=t.scene.getObjectByName('Carousel ride posts');
   const markers=[];wheel.traverse(o=>{if(/^Gondola[_ ]/.test(o.name))markers.push(o);});
   const before=markers[0].getWorldPosition(new T.Vector3());
   const rot0=rotor.rotation.y;
   const matrix=(o,i)=>{const m=new T.Matrix4();o.getMatrixAt(i,m);return new T.Vector3().setFromMatrixPosition(m);};
   const P=matrix(seats,0);
   const upright=()=>markers.map(m=>new T.Vector3(0,1,0).applyQuaternion(m.getWorldQuaternion(new T.Quaternion())).y).every(y=>Math.abs(y-1)<1e-4);
   const up0=upright();
   W.update(1.4,FreeWalk.qa.camera,app.engine.renderer);
   const M=matrix(seats,0),match=Array.from({length:seats.count},(_,i)=>{
    const w=matrix(seats,i),r=matrix(rods,i);return Math.hypot(w.x-r.x,w.z-r.z)<1e-6&&w.y>=.60&&w.y<.85;
   });
   const scale=t.S,walk=[],block=[];
   for(let i=0;i<24;i++){const a=i*Math.PI/12,so=(r)=>t.grid.allowed((84+Math.cos(a)*r)*scale,(-20+Math.sin(a)*r)*scale);walk.push(so(3.15));block.push(!so(2));}
   const total=o=>(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
   const poles=t.scene.getObjectByName('Midnight Fair festoon poles');
   const anchors=poles?.userData.anchors||[];
   const entrance=[-1,0,1].map(dx=>t.grid.allowed((86+dx*.4)*scale,1.5*scale));
   const pathClear=[3.12,2,1,0,-1,-2.2,-3.4,-4.5,-6,-8].flatMap(z=>[-.52,0,.52].map(dx=>t.grid.allowed((86+dx)*scale,z*scale)));
   const overhead=t.scene.getObjectByName('overhead'), from=(x,z,h)=>new T.Vector3(x*scale,h,z*scale);
   t.scene.updateMatrixWorld(true);
   const down=(x,z,h)=>new T.Raycaster(from(x,z,h),new T.Vector3(0,-1,0)).intersectObject(overhead,false)[0]?.point.y-1.2;
   const proxy=t.scene.getObjectByName('Fair kiosks collision'), rows=proxy.userData.rows;
   const nudge=([x,z,yaw],d)=>[x+d*Math.sin(yaw),z+d*Math.cos(yaw)];
   const [kx,kz]=nudge(rows[1],.23);
   const kioskCounter=down(kx,kz,2.75),kioskRoof=down(kx,kz,5);
   const allowed=(x,z)=>t.grid.allowed(x*scale,z*scale);
   const service=rows.map(row=>({base:!allowed(...row),front:allowed(...nudge(row,1.24)),path:allowed(...nudge(row,1.83))}));
   const carouselRoof=Array.from({length:20},(_,i)=>{
    const a=(i+.37)*Math.PI/10, x=84+2.1*Math.cos(a),z=-20+2.1*Math.sin(a);
    const hit=new T.Raycaster(from(x,z,5),new T.Vector3(0,1,0),0,6).intersectObject(overhead,false)[0];
    return hit?.point.y;
   });
   const spur=[[86,-8],[88,-15.5],[91,-19.3],[98,-22]];
   const spurClear=spur.slice(1).flatMap((b,i)=>Array.from({length:21},(_,k)=>{
    const a=spur[i],f=k/20;return allowed(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f);
   }));
   const platform=t.scene.getObjectByName('Ferris wheel platform footprint'), f=new T.Matrix4().makeRotationY(.36);
   const atWheel=(x,z)=>{const v=new T.Vector3(x,0,z).applyMatrix4(f);return allowed(94+v.x,-13+v.z);};
   const sealedWheel=[-4.12,-2.15,0,2.15,4.12].flatMap(x=>[-3.02,-1.5,0,1.5,3.02].map(z=>!atWheel(x,z)));
   const openWheel=[[-4.95,-2.7],[-4.95,2.7],[0,-3.95],[0,3.95]].map(a=>atWheel(...a));
   const tents=[[81.1,-7,2.55],[76.5,-22.5,1.85],[89.5,-26,1.65]];
   const tentRoofs=tents.map(([x,z])=>down(x+.14,z,8));
   const canvasProfiles=tents.map(([x,z,r])=>[.2,.5,.82].map(f=>down(x+r*f,z,8)));
   const concrete=wheel.getObjectByName('01 Fixed support and boarding platform • Concrete');
   let foundation;
   wheel.traverse(m=>{if(m.isMesh&&m.material.name==='Concrete')foundation??=m;});
   const mesh=concrete||foundation;
   mesh.geometry.computeBoundingBox();
   const base=mesh.geometry.boundingBox, slots=t.scene.getObjectByName('Fair kiosks collision').userData.booths;
   const clearBooths=slots.filter(([x,z])=>{
    const pts=[-.52,.52].flatMap(dx=>[-.39,.39].map(dz=>mesh.worldToLocal(from(x+dx,z+dz,1.2))));
    return ['x','z'].some(axis=>Math.min(...pts.map(p=>p[axis]))>base.max[axis]+.25||Math.max(...pts.map(p=>p[axis]))<base.min[axis]-.25);
   }).length;
   return {canvasProfiles,clearBooths,kioskCounter,kioskRoof,service,carouselRoof,spurClear:spurClear.filter(Boolean).length,platformSolid:platform?.userData.fwSolid,sealedWheel:sealedWheel.filter(Boolean).length,openWheel:openWheel.filter(Boolean).length,tentRoofs,pathClear:pathClear.filter(Boolean).length,anchorCount:anchors.length,anchorSolid:poles?.userData.fwSolid,entrance:entrance.filter(Boolean).length,markers:markers.length,up0,up1:upright(),wheelMotion:before.distanceTo(markers[0].getWorldPosition(new T.Vector3())),
     seats:seats.count,rotated:rotor.rotation.y-rot0,lift:Math.abs(P.y-M.y),aligned:match.every(Boolean),clearRing:walk.filter(Boolean).length,
     sealedInside:block.filter(Boolean).length,deckDraws:rotor.children.length,deckTris:rotor.children.reduce((v,o)=>v+total(o),0),
     viewport:[innerWidth,innerHeight],touch:navigator.maxTouchPoints};
  });
  console.log(JSON.stringify(out));
  assert.deepEqual(out.viewport,[393,852]);assert.ok(out.touch);
  assert.ok(out.kioskCounter>1.02&&out.kioskCounter<1.18,'real worktop at waist height');
  assert.ok(out.kioskRoof>2.40&&out.kioskRoof<3.10,'real kiosk roof at visitor scale');
  assert.equal(out.clearBooths,5,'all booth roofs clear the Ferris wheel foundation');
  assert.ok(out.service.every(s=>s.base&&s.front&&s.path),'all five canonical stands have a solid base and open service side');
  assert.ok(out.carouselRoof.every(y=>y>8&&y<11),'carousel canvas visible from below all the way around');
  assert.equal(out.spurClear,63,'paving leads continuously around the visible platform');
  assert.ok(out.platformSolid&&out.sealedWheel===25&&out.openWheel>=3,'actual wheel foundation is solid but usable edges remain');
  assert.ok(out.tentRoofs.every(h=>h>4.45&&h<5.65),'all three canvas roofs at pavilion scale');
  assert.ok(out.canvasProfiles.every(p=>p.every(Number.isFinite)&&p[0]>p[1]&&p[1]>p[2]&&p[2]>2.65),'canvas never dips below the eaves');
  assert.equal(out.pathClear,30);assert.equal(out.anchorCount,8);assert.ok(out.anchorSolid&&out.entrance>=2);
  assert.equal(out.markers,16);assert.ok(out.up0&&out.up1&&out.wheelMotion>1);
  assert.equal(out.seats,10);assert.ok(out.rotated>.2&&out.lift>.02&&out.aligned&&out.deckDraws===3&&out.deckTris<14000);
  assert.ok(out.clearRing>=17&&out.sealedInside>=22);
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  if(folder){
   await p.evaluate(()=>{const s=FreeWalk.qa.town.S;if(!FreeWalk.qa.teleport(87.55*s,-7.4*s))throw Error('kiosk comparison pose is blocked');});
   await p.waitForFunction(()=>Math.abs(app.engine.coach.root.position.x-87.55*FreeWalk.qa.town.S)<.05);
   const images=await p.evaluate(selected=>{
    const T=THREE,t=FreeWalk.qa.town,R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,852);R.outputEncoding=T.sRGBEncoding;
    const c=new T.PerspectiveCamera(57,393/852,.1,500),s=t.S;
    const shots={
      entry:[[86,8.4,1.9],[86,.0,2.8]],
      promenade:[[86.9,2.0,2.6],[86.5,-8,.85]],
      plaza:[[87,-14,3.8],[82,-23,1.4]],
      restBay:[[79.65,-26.3,1.7],[81.61,-24.1,.35]],
      festoons:[[86,3.7,2],[87,-15,2]],
      carousel:[[83,-26,1.06],[84,-20,1.82]],
      carouselOverview:[[70,-35,10.8],[84,-20,2.1]],
      canvas:[[86,-1.6,2.6],[81.1,-7,1.75]],
      booth:[[86,2.1,1.04],[87.83,-.37,.65]],
      ducks:[[92,-18.75,1.04],[92.85,-21.96,.70]],
      strength:[[94.1,-.78,1.24],[94.4,-3.2,.63]],
      field:[[64,-36,20],[87,-16,3]],
      wheel:[[110,8,14.5],[93,-13,8.5]]
    };
    const ret={};
    for(const [id,[eye,aim]] of Object.entries(shots)){if(selected&&!selected.includes(id))continue;const proj=(p)=>new T.Vector3(p[0]*s,p[2]*s,p[1]*s);c.position.copy(proj(eye));c.lookAt(proj(aim));R.render(t.scene,c);ret[id]=R.domElement.toDataURL();}
    R.dispose();R.forceContextLoss();return ret;
   },selected);
   for(const [id,data] of Object.entries(images))fs.writeFileSync(path.join(folder,id+'-393.png'),Buffer.from(data.split(',')[1],'base64'));
   fs.writeFileSync(path.join(folder,'fair.json'),JSON.stringify(out,null,2));
  }
  console.log('PASS actual Midnight Fair: authored wheel animated upright, carousel seats moved on posts, clear walking loop and solid visible deck');
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
