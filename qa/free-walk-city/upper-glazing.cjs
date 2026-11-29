'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
const folder=process.argv[2],time=process.argv[3]||'day';
(async()=>{
 if(folder)fs.mkdirSync(folder,{recursive:true});
 const s=await serve(),b=await chromium.launch();
 try{
  const p=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
  await boot(p,'http://127.0.0.1:'+s.address().port,'en','Glazing QA');
  await p.evaluate(t=>FreeWalk.open({start:'market',look:t}),time);
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:220000});
  const result=await p.evaluate(()=>{
   const T=THREE,t=FreeWalk.qa.town,g=t.map.upperGlazing,S=t.S,scene=t.scene;
   if(!g)throw Error('no managed glazing loaded');
   const all=[];scene.traverse(o=>{if(o.isMesh)all.push(o);});
   const V=(...p)=>new T.Vector3(...p);
   const visible=o=>{for(let i=o;i;i=i.parent)if(!i.visible)return false;return true;};
   const ray=(o,d,far)=>new T.Raycaster(o,d,0,far).intersectObjects(all.filter(visible),false);
   const at=(a,h=.32,u=.21,f=0)=>V((a.x+a.dx*a.w*u+a.nx*f)*S,(a.y+a.h*h)*S,(a.z+a.dz*a.w*u+a.nz*f)*S);
   const cas=(a,f)=>{
    const q=at(a,.32,.21,f),d=V(-a.nx,0,-a.nz);
    return ray(q,d,(f+1)*S).filter(v=>!v.object.name.includes('shadow'));
   };
   const C=new T.PerspectiveCamera(45,393/852,.065,420), chosen={},counts={};
   for(const a of g.windows)counts[a.style]=(counts[a.style]||0)+1;
   const list=g.windows.filter(a=>a.floor>=1&&t.grid.allowed((a.x+a.nx*1.5)*S,(a.z+a.nz*1.5)*S));
   for(const a of list){
    if(a.side===2)continue;
    const kind=a.style+'-'+(a.side%2?'side':'front');if(chosen[kind])continue;
    C.position.copy(at(a,.32,.21,2));g.update(C);scene.updateMatrixWorld(true);
    const hits=cas(a,1.45),i=hits.findIndex(h=>h.object.name==='Actual upper glass panes');
    if(i!==0||hits[1]?.object.name!=='Upper room interiors')continue;
    const near=hits.slice(0,2).map(h=>({name:h.object.name,dist:h.distance}));
    const wall=at(a,.32,.21,0);
    const base=at(a,.32,.21,1.45);
    base.y=(t.map.layout.landY+.37)*S;
    const baseWall=ray(base,V(-a.nx,0,-a.nz),base.distanceTo(wall)+.07)
      .some(x=>x.object.name.startsWith('facade ')&&Math.abs(x.distance-1.45*S)<.08);
    if(!baseWall)continue;
    const behind=t.grid.allowed((a.x-a.nx*.35)*S,(a.z-a.nz*.35)*S);
    C.position.copy(at(a,.32,.21,38));g.update(C);scene.updateMatrixWorld(true);
    const far=cas(a,1.45)[0];
    if(far?.object.name!=='Painted '+a.style+' upper windows far only')continue;
    const keep={near,far:{name:far.object.name,dist:far.distance},pane:a.paneDepth*S,wallY:wall.y,
      closedGround:!behind,baseWall,a};
    chosen[kind]=keep;
   }
   const bounds=g.tiles.length;
   let cap=0,maxTris=0;
   for(const q of Object.values(chosen)){
    C.position.copy(at(q.a,.32,.21,2));g.update(C);
    const n=g.tiles.filter(o=>o.close.visible);cap=Math.max(cap,n.length);
    maxTris=Math.max(maxTris,n.reduce((s,n)=>s+n.detailTris,0));
   }
   const opa=g.tiles[0].close.getObjectByName('Actual upper glass panes').material;
   const lamps=g.tiles.reduce((n,p)=>n+Number(!!p.close.getObjectByName('Upper room warm lamps')),0);
   window.glazeShots={chosen,at};
   return {chosen,counts,tiles:bounds,windows:g.windows.length,cap,maxTris,night:t.night,lamps,alpha:opa.opacity,transparent:opa.transparent,
    depthWrite:opa.depthWrite,viewport:[innerWidth,innerHeight],touch:navigator.maxTouchPoints};
  });
  console.log(JSON.stringify(result));
  assert.deepEqual(result.viewport,[393,852]);assert.ok(result.touch);
  assert.ok(result.windows>=800&&result.cap>=1&&result.cap<=4&&result.maxTris<=32000);
  assert.ok(result.transparent&&!result.depthWrite&&result.alpha>0&&result.alpha<.35);
  assert.equal(result.night,time==='night');
  assert.equal(result.lamps>0,time==='night');
  for(const name of ['brick','plaster','apartment','deco','office','industrial']){
   assert.ok(result.counts[name]>0,name+' has managed openings');
   for(const side of ['front','side']){
    const k=name+'-'+side,q=result.chosen[k];assert.ok(q,k+' actual unobstructed ray sample');
    assert.ok(q.baseWall&&q.near[0].dist>q.far.dist+.26&&q.near[1].dist>q.near[0].dist+.03&&q.wallY>2.7,k+' depth and building base');
   }
  }
  assert.deepEqual(errors,[]);
  if(folder){
   const shots=await p.evaluate(()=>{
    const T=THREE,t=FreeWalk.qa.town,g=t.map.upperGlazing,{chosen,at}=glazeShots,R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    R.setSize(393,852);R.outputEncoding=T.sRGBEncoding;
    const c=new T.PerspectiveCamera(37,393/852,.07,420),files={};
    for(const [id,q] of Object.entries(chosen).filter(([n])=>/^(apartment|plaster|office)-(front|side)$/.test(n))){
     const a=q.a,focus=at(a,.42,-.033,0);
     c.position.copy(at(a,-.01,.51,1.88));c.lookAt(focus);g.update(c);R.render(t.scene,c);files[id]=R.domElement.toDataURL();
    }
    R.dispose();R.forceContextLoss();return files;
   });
   for(const [id,v] of Object.entries(shots))fs.writeFileSync(path.join(folder,time+'-'+id+'.png'),Buffer.from(v.split(',')[1],'base64'));
   fs.writeFileSync(path.join(folder,time+'.json'),JSON.stringify(result,null,2));
  }
  console.log('PASS actual mobile Free Walk '+time+': front and side sight lines reach recessed panes and physical rooms, opaque atlas only at distance, rendered base walls retained');
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
