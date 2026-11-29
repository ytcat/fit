'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {serve,boot}=require('./serve.cjs');
const folder=process.argv[2],time=process.argv[3]||'night';
(async()=>{
 if(folder)fs.mkdirSync(folder,{recursive:true});
 const server=await serve(),b=await chromium.launch(),p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true});
 try{
  const errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
  await boot(p,'http://localhost:'+server.address().port,'en','Navigation QA');
  await p.evaluate(t=>FreeWalk.open({start:'market',look:t}),time);
  await p.waitForFunction(()=>!!FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:220000});
  const res=await p.evaluate(()=>{
   const t=FreeWalk.qa.town, g=t.grid, T=THREE;
   const dims=[g.nx,g.nz], active=g.walk.reduce((n,x)=>n+x,0), start=t.places.find(p=>p.id==='market').spawn;
   const seen=new Uint8Array(g.walk.length),queue=new Int32Array(g.walk.length);let startI=g.idx(start.x,start.z),rd=0,wr=0;
   if(g.walk[startI]){seen[startI]=1;queue[wr++]=startI;}
   while(rd<wr){
    const i=queue[rd++], x=i%g.nx,z=(i-x)/g.nx;
    for(const q of [x>0?i-1:-1,x+1<g.nx?i+1:-1,z>0?i-g.nx:-1,z+1<g.nz?i+g.nx:-1])
      if(q>=0 && g.walk[q] && !seen[q]){seen[q]=1;queue[wr++]=q;}
   }
   const probe=(id,p)=>({id,x:p.x,z:p.z,allowed:g.allowed(p.x,p.z),linked:!!seen[g.idx(p.x,p.z)],height:g.top(p.x,p.z)});
   const entries=t.places.map(p=>probe(p.id,p.spawn)),markers=Object.entries(t.targets).map(([id,p])=>probe(id,p));
   const fixed=[];
   t.scene.updateMatrixWorld(true);
   t.scene.traverseVisible(o=>{if(o.isMesh&&(o.userData.fwSolid||/^(solid|ground|lit|containers|facade )/.test(o.name)))fixed.push(o);});
   const near=[[114.65926872699686,-190.11656251177263],[121.84499962929982,-191.40506809610537],[89.69765625000001,55.64999999999999],[110.55000000000001,48.564843749999994],[-15.3,97.95],[14.7,95.2]];
   const roofs=near.map(([x,z],i)=>{
    const k=g.idx(x,z),row=Math.floor(k/g.nx),col=k%g.nx;
    const q=new T.Vector3(g.x0+(col+.5)*g.cell,250,g.z0+(row+.5)*g.cell);
    const hit=new T.Raycaster(q,new T.Vector3(0,-1,0),0,300).intersectObjects(fixed,false)[0];
    return {...probe('roof '+i,{x,z}),modelY:hit?.point.y??null,mesh:hit?.object.name??null};
   });
   return {time:t.map.time,tier:t.tier,dims,active,reachable:wr,entries,markers,roofs,bakeMs:t.snapshot().msHeight,view:[innerWidth,innerHeight],touch:navigator.maxTouchPoints};
  });
  const box=await p.getByRole('group',{name:'Movement stick (arrow keys or WASD)',exact:true}).boundingBox(),cdp=await p.context().newCDPSession(p);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:4}]});
  const from=await p.evaluate(()=>FreeWalk.snapshot().s);let moved=0;
  for(const [dx,dy] of [[31,-24],[-34,-33],[24,26]]){
   const x=box.x+box.width/2,y=box.y+box.height/2;
   await touch('touchStart',x,y);await touch('touchMove',x+dx,y+dy);
   await p.waitForTimeout(870);await touch('touchEnd');
   const q=await p.evaluate(()=>FreeWalk.snapshot().s);moved=Math.max(moved,Math.hypot(q.x-from.x,q.z-from.z));
   if(moved>.2)break;
  }
  res.touchMoved=moved;res.errors=errors;
  if(folder)fs.writeFileSync(path.join(folder,time+'.json'),JSON.stringify(res,null,2));
  console.log(JSON.stringify(res));
  assert.deepEqual(res.view,[393,852]);assert.ok(res.touch&&res.touchMoved>.15);
  assert.equal(res.entries.length,11);assert.ok(res.entries.every(p=>p.linked));
  assert.ok(res.markers.length>=15&&res.markers.every(p=>p.linked));
  assert.equal(res.active,res.reachable,'same connected component across all cells');
  if(time==='night')assert.ok(res.roofs.every(p=>!p.allowed&&p.modelY!=null&&Math.abs(p.modelY-p.height)<.11),'no phantom height at the reproduced industrial and related roof spots');
  assert.deepEqual(errors,[]);
  console.log('PASS actual mobile terrain audit: one component, all loaded district/story entrances, real touch and roof parity');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
