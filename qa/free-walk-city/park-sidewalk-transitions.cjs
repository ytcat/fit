'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const { chromium }=require('playwright'), { serve, boot }=require('./serve.cjs');
(async()=>{
 const server=await serve(), browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await boot(page,'http://127.0.0.1:'+server.address().port,'en','Park Threshold QA');
  await page.evaluate(()=>FreeWalk.open({start:'oldtown',look:'day'}));
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:120000});
  const result=await page.evaluate(()=>{
   const t=FreeWalk.qa.town,{grid:g,S,map}=t,v=(x,z)=>[x*S,z*S],parks=map.layout.blocks.filter(b=>b.kind==='park');
   const img=map.meshes.ground.material.map.image,c=img.getContext('2d');
   const rgb=(x,z)=>Array.from(c.getImageData(Math.floor((x+116)/232*img.width),Math.floor((z+90)/160*img.height),1,1).data.slice(0,3));
   const checks=parks.flatMap(b=>b.parkWalks.map((p,i)=>{
    const a=p[0],end=p[1],walk=[];
    for(let j=1;j<=9;j++)for(const n of [-.27,0,.27]){
     const x=a[0]+(end[0]-a[0])*j/10+n,z=a[1]+(end[1]-a[1])*j/10;
     walk.push({ok:g.allowed(...v(x,z)),y:g.height(...v(x,z)),x,z});
    }
    const route=p.flatMap(([ax,az],j)=>j+1<p.length?Array.from({length:11},(_,k)=>{
     const [bx,bz]=p[j+1],x=ax+(bx-ax)*k/10,z=az+(bz-az)*k/10;
     return {ok:g.allowed(...v(x,z)),x,z};
    }):[]);
    return {park:b.x,gate:i,walk,route,threshold:rgb(...a),inner:rgb(...p[2]),lawn:rgb(b.x+Math.sign(a[0]-b.x)*.65,b.z+Math.sign(a[1]-b.z)*3.92)};
   }));
   const treeCount=['trees','pines','palms'].map(k=>[k,map.layout.inst[k]?.list?.length||0]);
   const mesh=map.layout.inst.trees.mesh,treeGeometry=mesh.geometry.attributes.position.count/3;
   return {checks,treeCount,treeGeometry};
  });
  if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(result,null,2));
  console.log(JSON.stringify({gates:result.checks.map(r=>[r.park,r.gate,r.walk.filter(a=>a.ok).length,Math.max(...r.walk.map(a=>a.y))-Math.min(...r.walk.map(a=>a.y)),r.threshold,r.inner,r.lawn]),trees:result.treeCount,triangles:result.treeGeometry}));
  assert.equal(result.checks.length,12);
  for(const g of result.checks){
   for(const p of g.route)assert.ok(p.ok,`park ${g.park}/${g.gate} internal path blocked at ${p.x},${p.z}`);
   for(const p of g.walk)assert.ok(p.ok&&Number.isFinite(p.y),`gate ${g.park}/${g.gate} blocked at ${p.x},${p.z}`);
   assert.ok(Math.max(...g.walk.map(p=>p.y))-Math.min(...g.walk.map(p=>p.y))<.07,'park and sidewalk heights match');
   const hue=x=>x[1]-x[0];
   assert.ok(hue(g.lawn)>hue(g.inner)+20,'paved path clearly separates from lawn');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS 12 park-to-sidewalk entrances: real native city, 324 walk samples, flush approaches and distinct paving/grass');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
