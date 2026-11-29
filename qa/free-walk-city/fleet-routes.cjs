const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
(async()=>{
 const server=await serve(),b=await chromium.launch({args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await boot(p,'http://localhost:'+server.address().port,'en','Fleet Routes QA');
  await p.evaluate(()=>FreeWalk.open({start:'market',look:'day'}));
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:220000});
  const result=await p.evaluate(()=>{
    const t=FreeWalk.qa.town,C=FreeWalkCore,snapshot=t.snapshot(),kinds=Object.keys(C.FLEET);
    const counts=Object.fromEntries(kinds.map(kind=>[kind,t.trafficRoads.edges.filter(e=>e.fleet?.includes(kind)).length]));
    const frame=t.map.layout.marketFrame,S=t.S;
    const seen=[];
    for(const e of t.trafficRoads.edges)for(const kind of e.fleet)for(const dir of [1,-1])for(let i=0;i<=16;i++){
      const pose=C.lanePose(t.trafficRoads,e.id,dir,i/16*e.len);
      for(const q of C.footprint(pose,{kind},.1)){
        const dx=q.x/S-frame.o[0],dz=q.z/S-frame.o[1],
          a=dx*frame.U[0]+dz*frame.U[1],b=dx*frame.Wv[0]+dz*frame.Wv[1];
        if(a>-1.5&&a<50.5&&Math.abs(b)<3.5)seen.push({kind,id:e.id});
      }
    }
    return {counts,seen,roads:snapshot.roads};
  });
  assert.deepEqual(result.seen,[],'real loaded map: no corner of permitted traffic footprint on pedestrian plaza');
  assert.ok(Object.values(result.counts).every(x=>x>5));
  assert.ok(result.roads.edges>result.roads.trafficEdges);
  assert.deepEqual(errors,[]);
  if(process.argv[2]) {
    fs.writeFileSync(path.join(process.argv[2],'fleet-routes.json'),JSON.stringify(result,null,2));
    await p.screenshot({path:path.join(process.argv[2],'market-393.png')});
  }
  console.log('PASS browser: stock town loaded at 393×852; all allowed fleet footprints clear the real Market Row',JSON.stringify(result.counts));
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
