'use strict';
// Core QA uses actual collider graph and real walking integrator, never the authored answer key.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
const dir=process.argv[2],mode=process.argv[3]||'day';
(async()=>{
 if(dir)fs.mkdirSync(dir,{recursive:true});
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--js-flags=--max-old-space-size=1120']});
 try{
  const errors=[];
  const fresh=async()=>{
    const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
    await p.addInitScript(()=>Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true}));
    p.on('pageerror',e=>errors.push(e.stack||e.message));return p;
  };
  let p=await fresh();
  const base='http://127.0.0.1:'+server.address().port,lang=mode==='night'?'ru':'en';
  await boot(p,base,lang,'Fair Attractions QA');
  await p.evaluate(()=>{app.engine.renderer.render=()=>{};const orig=FreeWalkTown.build;FreeWalkTown.build=(...args)=>{const t=orig(...args);t.ready=async()=>true;return t;};});
  await p.evaluate(look=>FreeWalk.open({start:'fair',look}),mode);
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:210000});
  await p.waitForFunction(()=>FreeWalk.qa.town.scene.getObjectByName('Midnight Pier (authored)'),null,{timeout:35000});
  const stats=await p.evaluate(()=>{
    const t=FreeWalk.qa.town,m=t.map.layout.fairMaze,{start,entrance,checkpoint,exit,bounds:v}=m,S=t.S;
    const go=(a,b)=>{
      let am=t.grid.allowed(a.x*S,a.z*S),ob=t.grid.allowed(b.x*S,b.z*S);
      if(!am||!ob)return false;
      const vc={x:a.x*S,z:a.z*S,ry:0,dist:0,walking:false};
      const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*S/.07);
      const vx=(b.x-a.x)*S*30/n,vz=(b.z-a.z)*S*30/n;
      for(let i=0;i<n;i++)t.grid.move(vc,vx,vz,1/30,t.blocked);
      return Math.hypot(vc.x-b.x*S,vc.z-b.z*S)<.13;
    };
    const n=11,k=6,pts=Array.from({length:n*k},(_,i)=>({x:v.x0+1.04*(i%n+.5),z:v.z0+1.04*(Math.floor(i/n)+.5)})),links=pts.map(()=>[]),edges=[];
    pts.forEach((a,i)=>{
     for(const j of [i%n+1<n?i+1:null,i+n<n*k?i+n:null])if(j!==null){
      const open=go(a,pts[j])&&go(pts[j],a);
      if(open){links[i].push(j);links[j].push(i);} edges.push([i,j,open]);
     }
    });
    function search(forbid=-1){
     const pending=[11],seen=new Map([[11,-1]]);
     while(pending.length){const i=pending.shift();for(const j of links[i])if(!seen.has(j)&&j!==forbid){pending.push(j);seen.set(j,i);}}
     const path=[];if(seen.has(44))for(let i=44;i>=0;i=seen.get(i))path.push(i);
     return {reached:seen.size,path:path.reverse()};
    }
    const result=search(),curved=result.path.length>0&&result.path.slice(1).every((p,i)=>go(pts[result.path[i]],pts[p]));
    const sideDoors=Array.from({length:6},(_,r)=>go({x:v.x0-.50,z:pts[r*n].z},pts[r*n]));
    const outerEntrances=['n','e','s'].flatMap(side=>Array.from({length:side==='e'?6:11},(_,i)=>{
      const q=side==='s'?pts[55+i]:side==='e'?pts[i*11+10]:pts[i];
      const outside=side==='e'?{x:v.x1+.55,z:q.z}:{x:q.x,z:side==='s'?v.z1+.53:v.z0-.53};return go(outside,q);
    }));
    const gates={outsideIn:go(entrance,start),insideOut:go(pts[44],exit)};
    const wall=t.scene.getObjectByName('Fair maze hedge collision: physical walls');
    wall.geometry.computeBoundingBox();
    const width=[];
    for(const center of [entrance,exit]){
      const samples=Array.from({length:21},(_,i)=>(i-10)*.04).filter(z=>go({x:v.x0-.50,z:center.z+z},{x:v.x0+.36,z:center.z+z}));width.push(Number((samples.length*.04*S).toFixed(2)));
    }
    const routeAudit=a=>{
      const allowed=([x,z])=>t.grid.allowed(x*S,z*S), q=([x,z])=>({x,z});
      const legs=a.path.slice(1).map((p,i)=>go(q(a.path[i]),q(p)));
      const debug=[],step=.20;
      function find(u,v){
        const snap=([x,z])=>[Math.round(x/step),Math.round(z/step)];
        const bot=snap(u),end=snap(v),key=([x,z])=>x*10000+z;
        const reach=([x,z])=>[Number((x*step).toFixed(3)),Number((z*step).toFixed(3))];
        const Q=[bot],discovered=new Map([[key(bot),null]]);
        const g=([x,z])=>t.grid.allowed(x*step*S,z*step*S);
        if(!allowed(u)||!allowed(v)||!g(bot)||!g(end))return {ends:[u,v],land:[allowed(u),allowed(v)],snapped:[reach(bot),reach(end)],stand:[g(bot),g(end)]};
        for(let t=0;t<Q.length;t++){
          const m=Q[t];
          if(key(end)===key(m)){
            const way=[];for(let v=m;v;v=discovered.get(key(v)))way.push(reach(v));
            way.reverse();
            for(let i=0;i<way.length-2;i++)while(way.length>i+2&&go(q(way[i]),q(way[i+2])))way.splice(i+1,1);
            return [u,...way,v];
          }
          for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1],[-1,1],[-1,-1],[1,-1],[1,1]]){
            const n=[m[0]+dx,m[1]+dz];
            if(!discovered.has(key(n))&&Math.abs(n[0]-bot[0])<=80&&Math.abs(n[1]-bot[1])<=80&&g(n)&&go(q(reach(m)),q(reach(n)))){
              discovered.set(key(n),m);Q.push(n);
            }
          }
        }
        return {noPath:true,u,v};
      }
      legs.forEach((ok,i)=>{if(!ok)debug.push(find(a.path[i],a.path[i+1]));});
      return {id:a.id,steps:a.path.length,clear:legs.every(Boolean),debug};
    };
    const routes=(t.map.layout.fairAttractions||[]).map(routeAudit);
    const attendantSpots=(t.map.layout.fairAttendants||[]).map(a=>{
      const valid=t.grid.allowed(a.x*S,a.z*S);
      if(valid)return [a.id,true];
      const near=[];for(let dx=-.9;dx<=.91;dx+=.15)for(let dz=-.9;dz<=.91;dz+=.15){
        const x=a.x+dx,z=a.z+dz;if(t.grid.allowed(x*S,z*S))near.push([+x.toFixed(2),+z.toFixed(2),Math.hypot(dx,dz)]);
      }
      return [a.id,false,near.sort((u,v)=>u[2]-v[2]).slice(0,10)];
    });
    const signs=['FERRIS WHEEL','CAROUSEL','DROP TOWER','BUMPER CARS','VIOLET BIG TOP','CRIMSON BIG TOP','TEAL BIG TOP','SPICED CIDER','FAIR SWEETS',
      'PRIZE EXCHANGE','FAIR PHOTOS','RIDE TICKETS','HEDGE MAZE','MAZE EXIT','CHECKPOINT','HAUNTED HOUSE'];
    const localized=['he','ru'].every(lang=>signs.every(id=>typeof GlorylandMap.SIGN_TEXT[lang][id]==='string'&&GlorylandMap.SIGN_TEXT[lang][id]!==id));
    return {viewport:[innerWidth,innerHeight],quality:t.map.quality,lang:app.lang,mode:t.map.time,markers:m,localized,
      operating:t.map.layout.fairOperatingHours,attendantPlacements:t.map.layout.fairAttendants,approaches:t.map.layout.fairAttractions,
      cells:result.reached,links:edges.filter(q=>q[2]).length,length:result.path.length,checkpoint:result.path.includes(31),bypass:search(31).path.length,
      dead:links.filter((l,i)=>i!==11&&i!==44&&l.length===1).length,curved,sideDoors,outerEntrances,gates,width,
      wallY:Number(((wall.geometry.boundingBox.max.y-t.map.layout.landY)*S).toFixed(3)),routes,attendantSpots};
  });
  console.log(mode,JSON.stringify(stats));
  assert.deepEqual(stats.viewport,[393,852]);assert.equal(stats.quality,'low');assert.equal(stats.lang,lang);
  assert.equal(stats.cells,66);assert.equal(stats.links,65);assert.equal(stats.length,42);assert.equal(stats.dead,8);
  assert.ok(stats.checkpoint&&stats.curved);assert.equal(stats.bypass,0);
  assert.deepEqual(stats.sideDoors,[false,true,false,false,true,false]);assert.ok(stats.outerEntrances.every(x=>!x));
  assert.ok(stats.gates.outsideIn&&stats.gates.insideOut);assert.ok(stats.width.every(x=>x>=1.32&&x<=2.82));assert.ok(stats.wallY>3.2);
  assert.equal(stats.routes.length,10);assert.equal(stats.attendantSpots.length,15);
  assert.equal(stats.attendantPlacements.filter(a=>a.kind==='stall').length,5);
  assert.ok(stats.localized&&stats.operating.activities==='always'&&stats.operating.attendants==='always');
  assert.ok(stats.routes.every(a=>a.steps>1&&a.clear),'physical routes must reach each entrance');
  assert.ok(stats.attendantSpots.every(a=>a[1]),'all attendant positions stand on real ground outside the wall collision');
  if(dir){
   await p.evaluate(()=>{
    const s=FreeWalk.qa.town.S;FreeWalk.qa.teleport(89.4*s,-3.42*s);
   });
   const selected=process.env.GOTR_FAIR_ATTRACTION_SHOTS?.split(',');
   const capture=await p.evaluate(selected=>{
    const t=FreeWalk.qa.town,S=t.S,T=THREE,R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    R.setSize(393,852);R.outputEncoding=T.sRGBEncoding;R.toneMapping=app.engine.renderer.toneMapping;R.toneMappingExposure=app.engine.renderer.toneMappingExposure;
    const c=new T.PerspectiveCamera(57,393/852,.08,1100),proj=([x,z,h])=>new T.Vector3(x*S,h+.4*S,z*S),ret={};
    const scene=t.scene;
    for(const [id,eye,focus] of [
      ['entrance',[86,6.9,2.25],[86,-1.49,1.35]],
      ['midway',[86.6,-.9,2.2],[85.9,-9.3,1.7]],
      ['maze-entry',[87.95,-3.30,2.1],[90.13,-3.53,1.52]],
      ['maze-interior',[90.52,-3.78,1.76],[90.72,-1.98,1.31]],
      ['maze-exit',[88.82,-1.35,1.93],[90.20,-.42,1.82]],
      ['maze-checkpoint',[100.57,-2.49,1.88],[99.51,-2.48,1.55]],
      ['manor',[97.88,-19.85,2.22],[98.48,-25.34,4.85]],
      ['manor-wide',[102.3,-13.72,2.78],[98.53,-26.3,7.30]],
      ['carousel-court',[80.43,-15.35,2.4],[84.14,-19.85,2.57]],
      ['wheel-court',[93.1,-5.5,1.86],[94.32,-10.91,3.3]],
      ['walk-overview',[101.16,4.5,30],[88.1,-14.31,3.14]],
    ]){
      if(selected&&!selected.includes(id))continue;
      if(id==='maze-checkpoint'||id==='maze-interior'){
        const a=id==='maze-checkpoint'?[99.88,-2.50]:[90.52,-3.54];
        FreeWalk.qa.teleport(a[0]*S,a[1]*S);
      }else FreeWalk.qa.teleport(89.48*S,-3.54*S);
      c.position.copy(proj(eye));c.lookAt(proj(focus));R.render(scene,c);
      ret[id]={webp:R.domElement.toDataURL('image/webp',.91),calls:R.info.render.calls,triangles:R.info.render.triangles};
    }
    R.dispose();R.forceContextLoss();return ret;
   },selected);
   for(const [id,{webp,...r}] of Object.entries(capture)){
    fs.writeFileSync(path.join(dir,mode+'-walk-'+id+'.webp'),Buffer.from(webp.split(',')[1],'base64'));stats['render-'+id]=r;
   }
   // Keep only one sizeable renderer in the phone process. Reopen the same
   // native Adventure entry in a clean QA profile with its in-memory night preference.
   await p.close();p=await fresh();await boot(p,base,lang,'Fair Map QA');
   assert.ok(await p.evaluate(mode=>new Promise(resolve=>{
    setTimeout(()=>resolve(false),35000);
    app.engine.renderer.render=()=>{};
    ringfighterGame.store.game().adventureTime=mode;
    ringfighterGame.open('adventure',{onReady:h=>{
      window.__fairAuditMap=h.map;h.select('fair');
      document.querySelector('.adv-card-close')?.click();
      document.querySelector('.adv-stage').dispatchEvent(new WheelEvent('wheel',{deltaY:610,cancelable:true,bubbles:true}));
      window.__fairAuditUi=h;resolve(true);
    }});
   }),mode));
   await p.waitForFunction(()=>document.querySelector('.adv-canvas')?.width>=360&&window.__fairAuditMap?.group?.getObjectByName('Midnight Pier (authored)'),null,{timeout:35000});
   await p.waitForTimeout(250);
   const aerial=await p.evaluate(()=>{
    const m=window.__fairAuditMap,solid=m.group.getObjectByName('Fair maze hedge collision: physical walls'),vis=m.group.getObjectByName('Midnight Fair living hedges');
    const mapCamera=window.__fairAuditUi.cam;
    return {time:m.time,quality:m.quality,markers:m.layout.fairMaze,attendants:m.layout.fairAttendants,routeTracking:m.layout.fairAttractions,
      noInteriorWallsInMap:!solid,noPurchaseRing:!m.group.getObjectByName('Fair maze ticket ground ring'),hasTallHedgeGarden:!!vis,drawMode:'Actual Adventure view',zoom:mapCamera.dist};
   });
   assert.deepEqual(aerial.markers,stats.markers);assert.ok(aerial.hasTallHedgeGarden&&aerial.noInteriorWallsInMap);assert.equal(aerial.quality,'low');
   const nonGame=new Set(['cider-cart','sweet-cart','prize-counter','photo-cart','ride-tickets']);
   assert.ok(aerial.noPurchaseRing);
   assert.equal(aerial.attendants.filter(a=>nonGame.has(a.id)).length,5);
   assert.equal(aerial.routeTracking.filter(a=>nonGame.has(a.id)).length,5);
   const mapStations=aerial.attendants.filter(a=>!nonGame.has(a.id));
   const retired=new Set(['fair-booth-6','fair-booth-7','fair-booth-8','fair-booth-9']);
   // The original map preserves its authored art. The street swaps the two
   // stall sites while keeping identities, and exposes separate walk-only service shoulders.
   const sites=new Map(mapStations.map(a=>[a.id,{x:a.x,z:a.z,yaw:a.yaw}]));
   const swapped={'fair-booth-2':'fair-booth-4','fair-booth-4':'fair-booth-2'};
   assert.deepEqual(stats.attendantPlacements.map(({present,...a})=>a),
     mapStations.filter(a=>!retired.has(a.id)).map(a=>({...a,...sites.get(swapped[a.id]||a.id)})));
   assert.deepEqual(aerial.routeTracking.filter(a=>!nonGame.has(a.id)),stats.approaches);
   assert.equal(aerial.time,mode==='night'?'night':'morning');
   await p.locator('.adv-stage').screenshot({path:path.join(dir,mode+'-actual-Adventure-map.png')});
   stats.aerial=aerial;
  }
  assert.deepEqual(errors,[]);
  if(dir)fs.writeFileSync(path.join(dir,mode+'-audit.json'),JSON.stringify(stats,null,2)+'\n');
  console.log('PASS physical hedge paths, both portals, mandatory checkpoint, and attraction approaches');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
