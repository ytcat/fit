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
    return {viewport:[innerWidth,innerHeight],tier:map.quality,day:map.time,lang:app.lang,
     market,drawPer,maxStallHeight,solids,failed:failed.length,failedSamples:failed.slice(0,15),
     medianWidth:span[Math.floor(span.length/2)],narrowest:span[0],southCross,along,floor:floor.filter(Number.isFinite).length,
     floorRange:Math.max(...floor)-Math.min(...floor),marketUmbrellas,grounded,plan};
   });
   console.log(mode,JSON.stringify(r));stats[mode]=r;
   assert.deepEqual(r.viewport,[393,852]);assert.equal(r.tier,'low');assert.equal(r.day,look);
   if(!before){
    assert.equal(r.floor,42);assert.ok(r.floorRange<.035);
    assert.equal(r.marketUmbrellas,0);assert.ok(r.failed<20,'continuous foot corridor: '+JSON.stringify(r));
    assert.ok(r.medianWidth>=6,'walkway should be 6 metres clear');
    assert.ok(r.southCross>=14.8&&r.along>=129,'unbroken real-player traversal, cross-lane and through-lane: '+JSON.stringify([r.southCross,r.along]));
    assert.equal(r.plan.spans*2,r.plan.spanSupport);
    assert.equal(r.grounded,r.plan.spanSupport,'each support pole is physically grounded and blocks its exact rim point');
    assert.ok(r.plan.minLampHeight>3.1);assert.ok(r.solids>=25);
    if(offline){assert.equal(r.market.fallback.length,26);assert.equal(r.lang,'he');}
    else {
     assert.equal(r.market.authored.length,26);assert.equal(r.market.fallback.length,0);assert.ok(r.drawPer<=3);
     assert.ok(r.maxStallHeight>=2.1&&r.maxStallHeight<2.5);
     assert.equal(r.lang,night?'ru':'en');
    }
   }
   assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
   if(out){
    // Use the exact built scene with a fixed low phone lens, at the same positions on each build.
    await p.evaluate(()=>{const {map,S}=FreeWalk.qa.town,{o,U}=map.layout.marketFrame;
     FreeWalk.qa.teleport((o[0]+20.6*U[0])*S,(o[1]+20.6*U[1])*S);});
    await p.waitForTimeout(210);
    const images=await p.evaluate(async()=>{
      const T=THREE,t=FreeWalk.qa.town,{map,scene,S}=t,{o,U,Wv}=map.layout.marketFrame,live=app.engine.renderer;
      const v=([u,w,h])=>new T.Vector3((o[0]+U[0]*u+Wv[0]*w)*S,h+map.layout.blockY*S,(o[1]+U[1]*u+Wv[1]*w)*S);
      const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,852);R.outputEncoding=T.sRGBEncoding;
      R.toneMapping=live.toneMapping;R.toneMappingExposure=live.toneMappingExposure;
      const c=new T.PerspectiveCamera(57,393/852,.05,350), frames={};
      try{
       for(const [id,eye,aim] of [
        ['entry',[1.2,.15,2.45],[6.7,-.12,1.6]],
        ['shop',[17.8,.79,1.85],[18.95,-1.4,1.15]],
        ['spine',[19.15,.17,2.30],[26.1,-.04,1.8]],
        ['anchor',[23.28,2.94,1.85],[22.57,-.80,2.7]],
        ['south',[19.52,3.48,2.09],[19.50,-.80,1.27]],
        ['post',[25.20,2.32,1.96],[22.82,2.27,3.35]]]){
         c.position.copy(v(eye));c.lookAt(v(aim));R.render(scene,c);
         frames[id]={webp:R.domElement.toDataURL('image/webp',.9).split(',')[1],calls:R.info.render.calls,tris:R.info.render.triangles};
       }
       const player=v([18.80,-.87,0]);
       if(FreeWalk.qa.teleport(player.x,player.z)){
        await new Promise(resolve=>setTimeout(resolve,140));
        c.position.copy(v([17.76,.72,1.93]));c.lookAt(v([18.70,-1.30,1.30]));R.render(scene,c);
        frames.scale={webp:R.domElement.toDataURL('image/webp',.90).split(',')[1],calls:R.info.render.calls,tris:R.info.render.triangles};
       }
      }finally{R.dispose();R.forceContextLoss();}
      return frames;
    });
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
