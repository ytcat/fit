'use strict';
// Compare exact reviewed 2.03 sources with the real Market Walk, on the phone's low graphics tier.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
const BASE='43c4180caa305fc21467782583eb16a9a6245382', args=process.argv.slice(2), out=args[0];
const cases=args[1]?args[1].split(','):['before-day','after-day','after-night','fallback-day'];
(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true});
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const base='http://127.0.0.1:'+server.address().port, stats={};
 try{
  for(const mode of cases){
   const before=mode.startsWith('before'),offline=mode.startsWith('fallback'), night=mode.endsWith('night'), look=night?'night':'day';
   const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
   const errors=[],bad=[];
   p.on('pageerror',e=>errors.push(e.stack||e.message));
   p.on('response',r=>{if(r.status()>=400&&/market-stalls-v1/.test(r.url()))bad.push(r.url());});
   if(before)for(const name of ['adventure/gloryland-map.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/market-stall-detail.js']){
    const body=execFileSync('git',['show',BASE+':'+name],{encoding:'utf8'});
    await p.route('**/'+name+'?*',r=>r.fulfill({body,contentType:'text/javascript; charset=utf-8'}));
   }
   if(offline)await p.route('**/market-stalls-v1/**',r=>r.abort());
   await p.addInitScript(()=>Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true}));
   await boot(p,base,night?'ru':offline?'he':'en','Market Row QA');
   if(process.env.MARKET_GEOMETRY_ONLY==='1')await p.evaluate(()=>{app.engine.renderer.render=()=>{};const orig=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=orig(...a);t.ready=async()=>true;return t;};});
   await p.evaluate(look=>FreeWalk.open({start:'market',look}),look);
   await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:240000});
   if(!before&&!offline)await p.waitForFunction(()=>FreeWalk.qa.town.scene.getObjectByName('walk set market')?.children.filter(r=>r.children.some(m=>m.name.startsWith('Authored mid stall'))).length>=26,null,{timeout:40000});
   const r=await p.evaluate(()=>{
    const t=FreeWalk.qa.town,{map,scene,S,grid}=t,{o,U,Wv}=map.layout.marketFrame;
    const at=(u,w)=>[(o[0]+U[0]*u+Wv[0]*w)*S,(o[1]+U[1]*u+Wv[1]*w)*S];
    const fromLocal=(x,z)=>at(22+x/S,z/S), can=(u,w)=>grid.allowed(...at(u,w));
    const street=scene.getObjectByName('walk set market'), stalls=street?.children.filter(r=>r.name.startsWith('Market stall '))||[];
    const market={authored:[],fallback:[]};
    const us=Array.from({length:180},(_,i)=>2.4+i*.25), offsets=[-.99,-.66,-.33,0,.33,.66,.99];
    const failed=us.flatMap(u=>offsets.filter(w=>!can(u,w)).map(w=>[u,w]));
    const span=us.map(u=>{
     let left=0,right=0;
     while(left<3.75&&can(u,-(left+.15)/S))left+=.15;
     while(right<3.75&&can(u,(right+.15)/S))right+=.15;
     return Math.round((left+right)*100)/100;
    }).sort((a,b)=>a-b);
    const paver=scene.getObjectByName('Market limestone and terracotta paving');
    scene.updateMatrixWorld(true);
    const service=street.userData.marketService;
    const attendance=street.getObjectByName('Venue attendants'), player=fromLocal(0,-2.1);
    // Drive actual walk update with two positions to exercise LOD, including a pool replacement.
    const proofCamera=new THREE.PerspectiveCamera(57,393/852,.05,350);
    proofCamera.position.set(player[0],street.position.y+1.65,player[1]);
    attendance?.userData.update({x:player[0],z:player[1]},proofCamera,0);
    const vendors=service ? {closed:service.closed,notices:street.children.find(n=>n.name==='Market closed notices')?.count??0,
      shutters:street.children.filter(n=>n.name==='Market night shutters').length, stats:service.stats(),
      solid:attendance?.children.filter(n=>n.isMesh&&n.userData.fwSolid!==false).length ?? 0,
      marketSide:attendance?.userData.anchors.every(a=>Math.abs(a.z)>5.77&&Math.abs(a.z)<6.2) ?? true} : null;
    const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
    const hit=(u,w)=>{const [x,z]=at(u,w);ray.set(new THREE.Vector3(x,25,z),down);return paver&&ray.intersectObject(paver)[0]?.point.y;};
    const floor=[-.95,3.5,13.2,23.9,35.4,49.9].flatMap(u=>[-3.34,-2.08,-.95,0,.95,2.08,3.34].map(w=>hit(u,w)));
    let drawPer=0, maxStallHeight=0, solids=0;
    for(const root of stalls){
     const group=root.children.find(o=>o.name.startsWith('Authored mid'));const stock=root.name.slice('Market stall '.length);
     if(group){market.authored.push(stock);
      let n=0;group.traverse(x=>{if(x.isMesh)n++;});drawPer=Math.max(drawPer,n);
      const bounds=new THREE.Box3().setFromObject(group);maxStallHeight=Math.max(maxStallHeight,bounds.max.y-street.position.y);
     }else if (root.children.some(o=>o.name.startsWith('Market loading fallback')))market.fallback.push(stock);
     if(!grid.allowed(...fromLocal(root.position.x,root.position.z)))solids++;
    }
    let marketUmbrellas=0;
    for(const p of map.layout.inst.umbrellas?.list||[]){
     const dx=p.x-o[0],dz=p.z-o[1],u=dx*U[0]+dz*U[1],w=dx*Wv[0]+dz*Wv[1];
     if(u>=-1.5&&u<=50.5&&Math.abs(w)<3.5)marketUmbrellas++;
    }
    const plan=street?.userData.marketPlan||null;
    const actualAnchors=street?.userData.marketAnchors||[];
    const grounded=actualAnchors.filter(([x,z])=>!grid.allowed(...fromLocal(x,z))).length;
    // Exercise the actual collider + movement integrator across the south entrance gap,
    // then along the paved spine, even when none of the authored model requests succeed.
    const traverse=(u,w,du,dw,meters)=>{
     const [x,z]=at(u,w), q={x,z,ry:0,dist:0,walking:false};
     if(!grid.allowed(x,z))return 0;
     const vx=(du*U[0]+dw*Wv[0])*1.78,vz=(du*U[1]+dw*Wv[1])*1.78;
     for(let i=0;i<Math.ceil(meters*30/1.78);i++)grid.move(q,vx,vz,1/30,t.blocked);
     return Math.round(Math.hypot(q.x-x,q.z-z)*100)/100;
    };
    const southCross=traverse(19.5,2.7,0,-1,15), along=traverse(2.4,0,1,0,130);
    const streetWorld=(x,z)=>fromLocal(x,z);
    // Every service face, each space between adjacent counters (not just the
    // central crossing), and the cul-de-sac/rear connection behind each row.
    // The existing solid footprint must remain impassable.
    const fronts=stalls.map(root=>{
     const {x,z}=root.position,side=Math.sign(z),u=22+x/S;
     return traverse(u,side*.2,0,side,2.65)>=2.6;
    });
    const rowGaps=[], rear=[];
    if(plan?.canopyMesh)for(const side of [-1,1]){
      const row=stalls.filter(r=>Math.sign(r.position.z)===side).map(root=>root.position.x);
      if(side<0)row.push(0);
      row.sort((a,b)=>a-b);
      for(let i=1;i<row.length;i++){
        const a=row[i-1],b=row[i],x=(a+b)*.5,u=22+x/S;
        const rays=[-.30,0,.30].map(dx=>traverse(u+dx/S,side*.23,0,side,6.34));
        rowGaps.push({side,a,b,rays});
        rear.push({x,z:side*7.03});
      }
    }
    // Follow the real walk grid around props to ensure that a reachable rear
    // sample is connected, not just an isolated walkable island.
    const cx=.50, x0=-59.75,z0=-9.75,NX=276,NZ=40, seen=new Uint8Array(NX*NZ),q=[];
    const test=(i,j)=>grid.allowed(...streetWorld(x0+i*cx,z0+j*cx));
    const add=(i,j)=>{
     if(i<0||j<0||i>=NX||j>=NZ)return;
     const k=j*NX+i;if(seen[k]||!test(i,j))return;seen[k]=1;q.push(k);
    };
    add(110,20);
    for(let h=0;h<q.length;h++){const k=q[h],i=k%NX,j=(k/NX)|0;add(i-1,j);add(i+1,j);add(i,j-1);add(i,j+1);}
    const rearConnected=rear.map(({x,z})=>{
     const ix=Math.round((x-x0)/cx),iz=Math.round((z-z0)/cx);
     return [-1,0,1].some(a=>[-1,0,1].some(b=>seen[(iz+b)*NX+ix+a]));
    });
    const anchorBypass=actualAnchors.map(([x,z])=>{
     const side=Math.sign(z), u=22+(x-1.6)/S;
     const paths=[-1.1,-1.48,1.1,1.48].map(d=>traverse(u,(z+side*d)/S,1,0,3.20));
     return {x,z,paths};
    });
    const canopy=street?.children.find(o=>o.userData.marketCanopy);
    const roofHeights=stalls.map(root=>{
      const [x,z]=streetWorld(root.position.x,root.position.z);ray.set(new THREE.Vector3(x,street.position.y+6,z),down);
      const h=canopy&&ray.intersectObject(canopy)[0]?.point.y;
      return h===undefined?null:h-street.position.y;
    });
    return {viewport:[innerWidth,innerHeight],tier:map.quality,day:map.time,lang:app.lang,
     market,vendors,drawPer,maxStallHeight,solids,failed:failed.length,failedSamples:failed.slice(0,15),
     medianWidth:span[Math.floor(span.length/2)],narrowest:span[0],southCross,along,floor:floor.filter(Number.isFinite).length,
     floorRange:Math.max(...floor)-Math.min(...floor),marketUmbrellas,grounded,plan,fronts,rowGaps,rearConnected,anchorBypass,roofHeights};
   });
   console.log(mode,JSON.stringify(r));stats[mode]=r;
   assert.deepEqual(r.viewport,[393,852]);assert.equal(r.tier,'low');assert.equal(r.day,look);
   if(!before){
    assert.equal(r.vendors.closed,night);
    assert.equal(r.vendors.solid,0);
    assert.ok(r.vendors.marketSide);
    if(night){
     assert.equal(r.vendors.notices,27);assert.equal(r.vendors.shutters,1);assert.equal(r.vendors.stats,null);
    }else{
     const v=r.vendors.stats;
     assert.equal(v.placed,27);assert.equal(new Set(v.ids).size,27);
     assert.equal(v.ids.filter(id=>id==='market:hazel').length,1);
     assert.equal(v.species.length,6);assert.ok(v.rendered>0&&v.rendered<v.placed);
     assert.equal(v.animated,3);assert.equal(v.rigPool,3);assert.equal(v.staticBatches,6);
    }
    assert.equal(r.floor,42);assert.ok(r.floorRange<.035);
    assert.equal(r.marketUmbrellas,0);assert.ok(r.failed<20,'continuous foot corridor: '+JSON.stringify(r));
    assert.ok(r.medianWidth>=6,'walkway should be 6 metres clear');
    assert.ok(r.southCross>=14.8&&r.along>=129,'unbroken real-player traversal, cross-lane and through-lane: '+JSON.stringify([r.southCross,r.along]));
    assert.equal(r.plan.spans*2,r.plan.spanSupport);
    assert.equal(r.grounded,r.plan.spanSupport,'each support pole is physically grounded and blocks its exact rim point');
    assert.ok(r.plan.minLampHeight>3.1);assert.ok(r.solids>=25);
    assert.ok(r.plan.stallScale.x>=1.04&&r.plan.stallScale.y>=.90&&r.plan.stallScale.z>=1);
    assert.equal(r.fronts.length,26);assert.ok(r.fronts.every(Boolean),'each counter has a reachable service face');
    assert.equal(r.rowGaps.length,25);
    assert.ok(r.rowGaps.every(g=>g.rays.every(v=>v>=6.25)),'walk around neighbouring stalls from public spine: '+JSON.stringify(r.rowGaps.filter(g=>!g.rays.every(v=>v>=6.25))));
    assert.ok(r.rearConnected.every(Boolean),'rear aisle gaps connect to the street');
    assert.ok(r.anchorBypass.every(a=>a.paths.some(v=>v>=3.14)),'go around each solid support: '+JSON.stringify(r.anchorBypass.filter(a=>!a.paths.some(v=>v>=3.14))));
    assert.ok(r.roofHeights.every(y=>y>2.42&&y<2.70),'no low shade on any stall');
    if(offline){assert.equal(r.market.fallback.length,26);assert.equal(r.lang,'he');}
    else {
     assert.equal(r.market.authored.length,26);assert.equal(r.market.fallback.length,0);assert.ok(r.drawPer<=3);
     assert.ok(r.maxStallHeight>=2.0&&r.maxStallHeight<2.71);
     assert.equal(r.lang,night?'ru':'en');
    }
   }
   assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
   if(out){
    // Use the exact built scene with a fixed low phone lens, at the same positions on each build.
    await p.evaluate(()=>{const {map,S}=FreeWalk.qa.town,{o,U}=map.layout.marketFrame;
     FreeWalk.qa.teleport((o[0]+20.6*U[0])*S,(o[1]+20.6*U[1])*S);});
    await p.waitForTimeout(210);
    const images=await p.evaluate(async vendorOnly=>{
      const T=THREE,t=FreeWalk.qa.town,{map,scene,S}=t,{o,U,Wv}=map.layout.marketFrame,live=app.engine.renderer;
      const v=([u,w,h])=>new T.Vector3((o[0]+U[0]*u+Wv[0]*w)*S,h+map.layout.blockY*S,(o[1]+U[1]*u+Wv[1]*w)*S);
      const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,852);R.outputEncoding=T.sRGBEncoding;
      R.toneMapping=live.toneMapping;R.toneMappingExposure=live.toneMappingExposure;
      const c=new T.PerspectiveCamera(57,393/852,.05,350), frames={};
      try{
       for(const [id,eye,aim] of [
        ['entry',[1.2,.15,2.45],[6.7,-.12,1.6]],
        ['vendor',[20.34,-.54,1.67],[20.34,-1.90,1.24]],
        ['hazel',[22,-.60,1.69],[22,-2.04,1.33]],
        ['shop',[17.8,.79,1.85],[18.95,-1.4,1.15]],
        ['spine',[19.15,.17,2.30],[26.1,-.04,1.8]],
        ['anchor',[23.28,2.94,1.85],[22.57,-.80,2.7]],
        ['south',[19.52,3.48,2.09],[19.50,-.80,1.27]],
        ['post',[25.20,2.32,1.96],[22.82,2.27,3.35]]]){
         if(vendorOnly&&id!=='vendor'&&id!=='hazel')continue;
         c.position.copy(v(eye));c.lookAt(v(aim));R.render(scene,c);
         frames[id]={webp:R.domElement.toDataURL('image/webp',.9).split(',')[1],calls:R.info.render.calls,tris:R.info.render.triangles};
       }
       const player=v([18.80,-.87,0]);
       if(!vendorOnly&&FreeWalk.qa.teleport(player.x,player.z)){
        await new Promise(resolve=>setTimeout(resolve,140));
        c.position.copy(v([17.76,.72,1.93]));c.lookAt(v([18.70,-1.30,1.30]));R.render(scene,c);
        frames.scale={webp:R.domElement.toDataURL('image/webp',.90).split(',')[1],calls:R.info.render.calls,tris:R.info.render.triangles};
       }
      }finally{R.dispose();R.forceContextLoss();}
      return frames;
    },process.env.MARKET_VENDORS_ONLY==='1');
    for(const [k,v] of Object.entries(images)){
     fs.writeFileSync(path.join(out,mode+'-'+k+'.webp'),Buffer.from(v.webp,'base64'));
     delete v.webp;
    }
    r.render=images;console.log('Render counters',mode,JSON.stringify(images));
   }
   await p.close();
  }
  if(out)fs.writeFileSync(path.join(out,'market-row-report.json'),JSON.stringify(stats,null,2));
  console.log('PASS real Market Row: scale/solid counters, continuous paving and walkway, grounded spans, low-tier authored and fallback checks');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
