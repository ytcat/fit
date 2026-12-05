'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js');
(async()=>{
 const out=process.argv[2]||'/tmp/docks-container-proof', before=process.argv[3];
 fs.mkdirSync(out,{recursive:true});
 const server=await serve(), b=await chromium.launch({
  executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']
 });
 try{
  const data=new Map(), s=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
  await s.withWrite(()=>s.create('Disposable docks scale QA'));
  for(const id of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf('docks_fight'))]){
   const m=A.missions.find(a=>a.id===id);
   const msg=A.storyEvents.includes(id)?{type:'adventure',adventure:'story',step:id,outcome:id==='first_brick'?'lost':id==='market_robber'?'won':undefined}
      :{type:'adventure',adventure:'mission',missionId:id,measured:{[m.metric]:m.thresholds[0]}};
   const r=await s.actionAsync(msg);assert.ok(r.ok,id+': '+r.error);
  }
  let baseline;
  for(const [tag,base] of [...(before?[['live',before]]:[]),['candidate',null]]){
   const p=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'}), errors=[];
   p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/GLSL|Shader Error|WebGLProgram/i.test(m.text()))errors.push(m.text());});
   const when=(fn,arg,t=85000)=>p.waitForFunction(fn,arg,{timeout:t,polling:100});
   // This geometry/route check starts after the saved Dock offer movie.
   const player=s.current();
   await p.addInitScript(({key,val,id,scopedStory})=>{
    localStorage.setItem(key,val);
    localStorage.setItem('gotr.adv.intro.'+id,'1');
    localStorage.setItem(scopedStory?'gotr-scene-'+id+':dream_offer':'gotr-scene-dream_offer','1');
    Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
   },{key:s.key,val:data.get(s.key),id:player.id,scopedStory:player.scopedStory});
   await p.route('**/assets/vendor/three.min.js*',async q=>{
    const response=await q.fetch(),src=await response.text();
    await q.fulfill({response,body:src+`;{
      const Native=THREE.WebGLRenderer;
      THREE.WebGLRenderer=function(...args){const r=new Native(...args),draw=r.render.bind(r);r.render=(s,c)=>{if(window.__dockSample)return draw(s,c);};r.compile=()=>{};r.initTexture=()=>{};return r;};
    }`});
   });
   if(base)for(const file of ['gloryland-map.js','container-detail.js'])
    await p.route('**/'+file+'?*',q=>q.fulfill({path:path.join(base,file),contentType:'text/javascript'}));
   await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
   await when(()=>window.app?.engine?.coach?.anatomy&&window.FreeWalkTown&&window.ringfighterGame?.store?.current());
   assert.deepEqual(await p.evaluate(()=>{const q=FreeWalk.storyPlan();return [q.step,q.target];}),['docks_fight','docks_quay']);
   await p.evaluate(()=>{const build=FreeWalkTown.build;FreeWalkTown.build=(...args)=>{const T=build(...args);T.ready=async f=>{f?.(1);return true;};return T;};});
   await p.locator('.first-menu [data-entry=adventure]').tap();
   await p.locator('.first-menu [data-adventure-action=continue]').tap();
   await when(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
   const stats=await p.evaluate(()=>{
    const T=FreeWalk.qa.town,{map,grid,S}=T,{mesh,list}=map.layout.inst.containers,s=FreeWalk.snapshot(), a=map.layout.landY*S;
    const at=(X,Z)=>grid.allowed(X*S,Z*S);
    const segment=(x0,z0,x1,z1,n)=>Array.from({length:n+1},(_,i)=>at(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n));
    const channels={
      westCross:segment(6.4,39.2,6.4,48,50),eastCross:segment(14.4,39.2,14.4,48,50),
      central:segment(-3.9,43.55,20.9,43.55,100),waterfront:segment(-19.5,51.54,22,51.54,165)};
    const {docks_quay:finish}=T.targets, entry={x:6.4*S,z:43.55*S};
    const route=FreeWalkNav.planner(grid,T.roads).find(entry,finish,{snap:0});
    let hits=0,endError=null;
    if(route){
     const q={...route.points[0],ry:0,dist:0};
     for (const pt of route.points.slice(1)){
      const n=Math.max(1,Math.ceil(Math.hypot(q.x-pt.x,q.z-pt.z)/.11));
      const vx=(pt.x-q.x)*30/n,vz=(pt.z-q.z)*30/n;
      for(let j=0;j<n;j++)grid.move(q,vx,vz,1/30);
      if(Math.hypot(q.x-pt.x,q.z-pt.z)>.04)hits++;
     }
     endError=Math.hypot(q.x-finish.x,q.z-finish.z);
    }
    const v=()=>new THREE.Vector3(), m=new THREE.Matrix4();
    mesh.geometry.computeBoundingBox();const B=mesh.geometry.boundingBox;
    const stock=list.map((q,i)=>{mesh.getMatrixAt(i,m);const a=B.clone().applyMatrix4(m).getSize(v()).multiplyScalar(S);
      return {x:q.x,z:q.z,y:q.y,tag:!!q.quay,detail:!!q.quayLivery,span:a.toArray(),height:grid.top(q.x*S,q.z*S),blocked:!at(q.x,q.z)};}).filter(o=>o.z<=53);
    const group=list.filter(o=>o.quay), near=group.filter(o=>o.quayLivery);
    const size=mesh.geometry.boundingBox.getSize(v()).multiplyScalar(S);
    return {stage:[s.walk,s.ticket,s.destination],look:s.time,finish,level:a,gridFinish:grid.allowed(finish.x,finish.z),channels,
      route:route&&{points:route.points.length,distance:route.distance,hits,endError,goal:route.points.at(-1)},
      dims:stock.filter((o,i)=>i===0||(i>0&&o.span.some((n,j)=>Math.abs(n-stock[i-1].span[j])>.001))).slice(0,10),
      short:group.filter(o=>o.ry!==0).length,longUnits:group.filter(o=>o.ry===0).length,
      allSolid:stock.filter(o=>o.tag).every(o=>o.blocked),detail:near.length,legacyBox:size.toArray(),deck:list.filter(o=>o.z>53).map(o=>[o.x,o.y,o.z,o.s])};
   });
   assert.deepEqual(stats.stage,['docks_fight','docks_fight','docks_quay']);
   assert.ok(stats.gridFinish&&stats.route?.points>2&&stats.route.hits===0&&stats.route.endError<.05,JSON.stringify(stats.route));
   if(!base){
    assert.ok(stats.short>20&&stats.longUnits===4&&stats.detail>=4&&stats.allSolid);
    const open=a=>a.filter(Boolean).length;
    assert.ok(open(stats.channels.westCross)>=48&&open(stats.channels.eastCross)===51&&open(stats.channels.central)>=96&&open(stats.channels.waterfront)>=161,
      JSON.stringify(Object.fromEntries(Object.entries(stats.channels).map(([k,v])=>[k,open(v)]))));
    if(baseline) {
      for(const key of ['westCross','eastCross','waterfront'])assert.ok(stats.channels[key].every((x,i)=>x||!baseline.channels[key][i]),key+' gained an obstruction');
      assert.deepEqual(stats.finish,baseline.finish,'the actual docks objective stays at the same coordinate');
      assert.deepEqual(stats.deck,baseline.deck,'boat deck stock stays identical');
    }
    for(const a of stats.dims){assert.ok(Math.abs(a.span[1]-2.591)<.001);assert.ok(Math.abs(Math.min(a.span[0],a.span[2])-2.438)<.001);}
   }
   for(const [label,pos,eye,aim,yaw] of [
    ['human',[-4.32,117.8],[-6.10,3.28,111.3],[-4.1,2.50,122.3],Math.PI],
    ['yard',[19.2,129.5],[17.0,5.35,128.4],[12.1,2.8,140.6],-2.5],
    ['long',[-5.3,133.8],[-11.6,4.00,127.6],[-4.8,3.0,139.0],2.6]
   ]){
    const img=await p.evaluate(({pos,eye,aim,yaw})=>{
     const t=FreeWalk.qa.town,r=app.engine.renderer,g=t.grid,T=THREE, p=g.nearest(pos[0],pos[1],10);
     if(!p||!FreeWalk.qa.teleport(p.x,p.z))throw Error('could not position at '+pos);
     FreeWalk.qa.yaw=yaw;FreeWalk.qa.walk(0,0,.10);
     // The same player's street pose on both sides of the comparison.
     app.engine.coach.root.rotation.y=yaw;
     const cam=new T.PerspectiveCamera(53,393/852,.08,400);
     cam.position.set(...eye);cam.lookAt(...aim);cam.updateMatrixWorld(true);
     window.__dockSample=true;try{r.render(t.scene,cam);}finally{window.__dockSample=false;}
     const actual=FreeWalk.snapshot(),details=actual.town.containerDetail;
     return {bytes:r.domElement.toDataURL('image/jpeg',.93).split(',')[1],player:actual.s,details,draw:{calls:r.info.render.calls,triangles:r.info.render.triangles}};
    },{pos,eye,aim,yaw});
    assert.ok(img.bytes.length>10000);
    fs.writeFileSync(path.join(out,tag+'-'+label+'.jpg'),Buffer.from(img.bytes,'base64'));delete img.bytes;stats[label]=img;
   }
   // Teleport only to an open pre-arrival point. Cross the last 4 m radius
   // via actual movement, then require the normal quest path out of the walk.
   const entered=await p.evaluate(()=>{
    const t=FreeWalk.qa.town,F=t.targets.docks_quay,r=FreeWalkCore.ARRIVE,g=t.grid;
    for(let j=0;j<32;j++){
     const a=j*Math.PI/16,x=F.x+Math.sin(a)*(r+1.5),z=F.z+Math.cos(a)*(r+1.5);
     const valid=Array.from({length:7},(_,i)=>g.allowed(x+Math.sin(a)*i*(-.4),z+Math.cos(a)*i*(-.4))).every(Boolean);
     if(!valid||!FreeWalk.qa.teleport(x,z))continue;
     FreeWalk.qa.yaw=a;FreeWalk.qa.walk(0,0,.22);const snapshot=FreeWalk.qa.walk(0,1,2.7);
     return {start:{x,z},target:F,snapshot};
    }
    return null;
   });
   assert.ok(entered, 'real approach remains clear');
   try{await when(()=>!FreeWalk.playing&&(!!document.querySelector('.sf-action,.sf-step .sf-step-b')||!!StoryScenes.playing||AdventureOldTown.run?.id==='docks_fight'),null,30000);}
   catch(e){console.error('arrival pending',tag,JSON.stringify(entered),await p.evaluate(()=>({walk:FreeWalk.snapshot(),quest:StoryScenes.playing})));throw e;}
   stats.arrival=await p.evaluate(()=>{
    const id=ringfighterGame.store.current().id, key=FreeWalkCore.walkKey(id), saved=JSON.parse(localStorage.getItem(key)||'null');
    return {closed:!FreeWalk.playing,saved,cutscene:StoryScenes.playing,bout:AdventureOldTown.run?.id||null};
   });
   assert.equal(stats.arrival.saved?.step,'docks_fight');assert.equal(stats.arrival.saved?.phase,'arrived');assert.equal(stats.arrival.closed,true);
   assert.deepEqual(errors,[]);
   fs.writeFileSync(path.join(out,tag+'.json'),JSON.stringify(stats,null,2));
   console.log(tag,'PASS',JSON.stringify({stage:stats.stage,counts:[stats.short,stats.longUnits],route:stats.route,arrival:stats.arrival,channels:Object.fromEntries(Object.entries(stats.channels).map(([k,v])=>[k,v.filter(Boolean).length+'/'+v.length])),detail:stats.human.details.filter(x=>x.near).length}));
   if(base)baseline=stats;
   await p.close();
  }
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
