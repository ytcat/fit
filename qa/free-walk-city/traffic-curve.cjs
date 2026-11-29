'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
(async()=>{
 const server=await serve(),b=await chromium.launch({args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await boot(p,'http://127.0.0.1:'+server.address().port,'en','Continuous Traffic QA');
  await p.waitForFunction(()=>!!window.FreeWalkTown);
  await p.evaluate(()=>{
   const build=FreeWalkTown.build;
   FreeWalkTown.build=opts=>build({...opts,trafficProbe:api=>{window.turnQA=api;}});
   FreeWalk.open({start:'docks',look:'day'});
  });
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:220000});
  console.log('Loaded actual docks Free Walk');
  await p.waitForFunction(()=>turnQA.cars().length>4);
  const outcome=await p.evaluate(()=>{
   const Q=turnQA,t=FreeWalk.qa.town,C=FreeWalkCore,g=t.trafficRoads;
   const kinds=Object.keys(C.FLEET);
   const totals=Object.fromEntries(kinds.map(k=>[k,0])), failures=[], pairs=[];
   const frame=t.map.layout.marketFrame,S=t.S;
   const safe=p=>{
    const dx=p.x/S-frame.o[0],dz=p.z/S-frame.o[1],a=dx*frame.U[0]+dz*frame.U[1],b=dx*frame.Wv[0]+dz*frame.Wv[1];
    return a<=-1.5 || a>=50.5 || Math.abs(b)>=3.5;
   };
   const sampledAuto=Q.cars().length;
   const spawn=t.places.find(p=>p.id==='docks').spawn;
   for(const E of g.edges)for(const dir of [-1,1]){
    const node=g.nodes[dir>0?E.b:E.a];
    for(const nx of node.edges.filter(i=>i!==E.id)){
     const F=g.edges[nx],next={e:nx,dir:F.a===node.id||g.nodes[F.a]===node?1:-1};
     for(const kind of kinds){
      if(!E.fleet.includes(kind)||!F.fleet.includes(kind))continue;
      const car={kind,e:E.id,dir},A=Q.curve(car,next);
      if(!A)continue;
      totals[kind]++;
      for(let j=0;j<=100;j++){
       const q=C.junctionPose(A,A.len*j/100);
       const p=C.footprint(q,car,.11);
       if(p.some(x=>!safe(x))||!C.junctionInsideRoad(g,q,E.id,next,car))
        failures.push({kind,e:E.id,nx,j});
      }
      const middle=C.junctionPose(A,A.len*.5);
      const ang=Math.abs(Math.atan2(Math.sin(A.table.at(-1).pose.ry-A.table[0].pose.ry),Math.cos(A.table.at(-1).pose.ry-A.table[0].pose.ry)));
      if(kind==='compact'&&Math.abs(ang-Math.PI/2)<.22&&A.start>7 && F.len-A.end>11)
       pairs.push({A,car,next,dist:Math.hypot(middle.x-spawn.x,middle.z-spawn.z)});
     }
    }
   }
   const {A,car,next}=pairs.sort((a,b)=>a.dist-b.dist)[0];
   const far={x:spawn.x+600,z:spawn.z+600};
   const put=(s=A.start-5,speed=4)=>Q.seed([{...car,next,turn:next,s,speed,cruise:6}]);
   const state=()=>Q.cars()[0];
   const step=p=>{Q.step(.04,p);return state();};
   const body=C.trafficSize(car);
   const middle=C.junctionPose(A,A.len*.67),target={x:middle.x,z:middle.z};
   put();let cur,peak=0;
   for(let i=0;i<170;i++){cur=step(target);if(cur.arc)peak++;}
   const approach={arc:cur.arc,wait:cur.waiting,speed:cur.speed,s:cur.s,peak,blocked:t.blocked(target.x,target.z)};
   const trace=[], max={translation:0,heading:0,delta:0};
   for(let i=0;i<120;i++){
    const q=step(far),a=trace.at(-1);
    if(a){
     max.translation=Math.max(max.translation,Math.hypot(q.pose.x-a.pose.x,q.pose.z-a.pose.z));
     max.heading=Math.max(max.heading,Math.abs(Math.atan2(Math.sin(q.pose.ry-a.pose.ry),Math.cos(q.pose.ry-a.pose.ry))));
    }
    max.delta=Math.max(max.delta,Math.hypot(q.x-q.pose.x,q.z-q.pose.z));
    trace.push(q);if(q.e===next.e)break;
   }
   const entered=trace.some(p=>p.arc), exited=trace.at(-1).e===next.e;
   put();
   for(let i=0;i<70;i++){cur=step(far);if(cur.arc&&cur.travel>A.len*.10)break;}
   const insertedAt=cur.travel;
   const inner=C.junctionPose(A,Math.min(A.len,insertedAt+body.halfLen+body.safety+2.1));
   const innerPerson={x:inner.x,z:inner.z};
   let collided=false;
   for(let i=0;i<110;i++){cur=step(innerPerson);collided||=t.blocked(innerPerson.x,innerPerson.z);}
   const innerStop={arc:cur.arc,wait:cur.waiting,speed:cur.speed,travel:cur.travel,insertedAt,collided};
   for(let i=0;i<110;i++){cur=step(far);if(cur.e===next.e)break;}
   const innerResume=cur.e===next.e;
   return {totals, failures, sampledAuto,selected:{e:car.e,next:next.e,length:A.len,entry:A.start,exit:A.end},
     width:innerWidth,height:innerHeight,touch:navigator.maxTouchPoints,approach,innerStop,innerResume,entered,exited,max,
     sampled:trace.filter((p,i)=>i%6===0||i===trace.length-1).map(x=>({x:x.pose.x,z:x.pose.z,ry:x.pose.ry,arc:x.arc,speed:x.speed}))};
  });
  console.log(JSON.stringify(outcome));
  assert.equal(outcome.width,393);assert.equal(outcome.height,852);assert.ok(outcome.touch);
  assert.ok(outcome.sampledAuto>4);
  assert.ok(Object.values(outcome.totals).every(n=>n>30));assert.deepEqual(outcome.failures,[]);
  assert.ok(outcome.approach.wait&&!outcome.approach.blocked&&outcome.approach.peak===0&&outcome.approach.speed<.1);
  assert.ok(outcome.entered&&outcome.exited&&outcome.max.translation<.28&&outcome.max.heading<.20&&outcome.max.delta<1e-6);
  assert.ok(outcome.innerStop.arc&&outcome.innerStop.wait&&!outcome.innerStop.collided&&outcome.innerStop.speed<.1&&outcome.innerResume);
  assert.deepEqual(errors,[]);
  if(process.argv[2]){fs.mkdirSync(process.argv[2],{recursive:true});fs.writeFileSync(path.join(process.argv[2],'traffic-curve.json'),JSON.stringify(outcome,null,2));}
  console.log('PASS actual mobile docks: continuous turning, swept crossing yield before entry and inside turn, all six types clear Market Row');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
