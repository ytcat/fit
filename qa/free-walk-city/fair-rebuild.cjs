'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
const folder=process.argv[2], look=process.argv[3]||'day';
(async()=>{
 if(folder)fs.mkdirSync(folder,{recursive:true});
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[],bad=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
  p.on('response',r=>{if(r.status()>=400&&/midnight-pier|gloryland-map|free-walk/.test(r.url()))bad.push(r.url());});
  await boot(p,'http://localhost:'+s.address().port,'en','Fair Rebuild QA');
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
   const kioskCounter=down(88.64,-8.01,2.75),kioskRoof=down(88.64,-8.01,5);
   const kioskBlocked=!t.grid.allowed(88.5*scale,-8.2*scale), kAisle=t.grid.allowed(88.5*scale,-7.12*scale);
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
   return {canvasProfiles,clearBooths,kioskCounter,kioskRoof,kioskBlocked,kAisle,tentRoofs,pathClear:pathClear.filter(Boolean).length,anchorCount:anchors.length,anchorSolid:poles?.userData.fwSolid,entrance:entrance.filter(Boolean).length,markers:markers.length,up0,up1:upright(),wheelMotion:before.distanceTo(markers[0].getWorldPosition(new T.Vector3())),
     seats:seats.count,rotated:rotor.rotation.y-rot0,lift:Math.abs(P.y-M.y),aligned:match.every(Boolean),clearRing:walk.filter(Boolean).length,
     sealedInside:block.filter(Boolean).length,deckDraws:rotor.children.length,deckTris:rotor.children.reduce((v,o)=>v+total(o),0),
     viewport:[innerWidth,innerHeight],touch:navigator.maxTouchPoints};
  });
  console.log(JSON.stringify(out));
  assert.deepEqual(out.viewport,[393,852]);assert.ok(out.touch);
  assert.ok(out.kioskCounter>1.02&&out.kioskCounter<1.18,'real worktop at waist height');
  assert.ok(out.kioskRoof>2.40&&out.kioskRoof<3.10,'real kiosk roof at visitor scale');
  assert.equal(out.clearBooths,9,'all booth roofs clear the Ferris wheel foundation');
  assert.ok(out.kioskBlocked&&out.kAisle,'visible base blocks, service aisle stays open');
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
   const images=await p.evaluate(()=>{
    const T=THREE,t=FreeWalk.qa.town,R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,852);R.outputEncoding=T.sRGBEncoding;
    const c=new T.PerspectiveCamera(57,393/852,.1,500),s=t.S;
    const shots={
      entry:[[86,8.4,1.9],[86,.0,2.8]],
      promenade:[[86.9,2.0,2.6],[86.5,-8,.85]],
      plaza:[[87,-14,3.8],[82,-23,1.4]],
      festoons:[[86,3.7,2],[87,-15,2]],
      carousel:[[79,-34,3.3],[84,-20,2.1]],
      carouselOverview:[[70,-35,10.8],[84,-20,2.1]],
      canvas:[[86,-1.6,2.6],[81.1,-7,1.75]],
      booth:[[87.75,-6.35,1.02],[88.5,-8.15,.58]],
      ducks:[[95.85,-18.1,1.04],[96.9,-20.5,.70]],
      strength:[[94.1,-.78,1.24],[94.4,-3.2,.63]],
      field:[[64,-36,20],[87,-16,3]],
      wheel:[[110,8,14.5],[93,-13,8.5]]
    };
    const ret={};
    for(const [id,[eye,aim]] of Object.entries(shots)){const proj=(p)=>new T.Vector3(p[0]*s,p[2]*s,p[1]*s);c.position.copy(proj(eye));c.lookAt(proj(aim));R.render(t.scene,c);ret[id]=R.domElement.toDataURL();}
    R.dispose();R.forceContextLoss();return ret;
   });
   for(const [id,data] of Object.entries(images))fs.writeFileSync(path.join(folder,id+'-393.png'),Buffer.from(data.split(',')[1],'base64'));
   fs.writeFileSync(path.join(folder,'fair.json'),JSON.stringify(out,null,2));
  }
  console.log('PASS actual Midnight Fair: authored wheel animated upright, carousel seats moved on posts, clear walking loop and solid visible deck');
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
