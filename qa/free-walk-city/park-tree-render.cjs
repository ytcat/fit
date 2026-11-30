'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await boot(p,'http://127.0.0.1:'+s.address().port);
  await p.evaluate(()=>FreeWalk.open({start:'oldtown',quality:'high'}));
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:200000});
  const location=await p.evaluate(()=>{
   const town=FreeWalk.qa.town;
   const picks=town.map.layout.blocks.filter(b=>b.kind==='park');
   for(const b of picks)for(const dz of [0,1,-1,2,-2]){
    const at=town.grid.nearest(b.x*town.S,(b.z+dz)*town.S);
    if(at&&FreeWalk.qa.teleport(at.x,at.z)){
     FreeWalk.qa.view();return {at:[at.x,at.z],cell:town.grid.idx(at.x,at.z)};
    }
   }
  });
  assert.ok(location);
  await p.waitForFunction(()=>FreeWalk.qa.town.snapshot().dressing?.some(k=>k.form==='willow'&&k.shown>0),null,{timeout:30000});
  const stats=await p.evaluate(()=>FreeWalk.qa.town.snapshot().dressing);
  assert.ok(stats.filter(x=>['broad','upright','willow'].includes(x.form)).reduce((p,x)=>p+x.shown,0)<=36);
  assert.deepEqual(errors,[]);
  if(process.argv[2])await p.screenshot({path:process.argv[2]});
  console.log('PASS real 393x852 park maintains scoped LODs',JSON.stringify({location,stats}));
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
