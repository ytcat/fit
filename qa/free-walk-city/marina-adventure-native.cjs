'use strict';
// Enter the actual phone Adventure > Continue at the Docks story leg,
// move with native touch and capture the same quay views in live WebGL.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js');
const out=path.resolve(process.argv[2]||'qa/free-walk-city/out-marina');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const mem=new Map(),store=new CareerStore({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)});
 await store.withWrite(()=>store.create('Marina Phone QA'));
 await store.withWrite(()=>store.transaction(()=>{
  const s=store.game().adventure.story;
  s.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('docks_fight'));
  s.firstBrick='lost';
 }));
 const server=await serve(),url=process.env.GOTR_PUBLIC_URL?.replace(/\/$/,'')||'http://127.0.0.1:'+server.address().port;
 const {executablePath}=process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{};
 const b=await chromium.launch({executablePath,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/THREE.WebGLProgram.*Error/.test(m.text()))errors.push(m.text());});
  await p.addInitScript(({key,data,id,scopedStory})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{value:2,configurable:true});
   localStorage.setItem(key,data);localStorage.setItem('shadowbox-language','en');localStorage.setItem('gotr.adv.nointro','1');
   // This disposable save resumes the walk after Bruno's offer, not at the
   // beginning of the still-unseen movie. Continue itself remains a native tap.
   localStorage.setItem('gotr.adv.intro.'+id,'1');
   localStorage.setItem(scopedStory?'gotr-scene-'+id+':dream_offer':'gotr-scene-dream_offer','1');
   localStorage.setItem('gotr.freewalk.v1.'+id,JSON.stringify({x:-33,z:155,ry:-1.34,t:Date.now()}));
  },{key:store.key,data:mem.get(store.key),id:store.current().id,scopedStory:store.current().scopedStory});
  await p.goto(url+'/?gfx=low&marinaQA=1',{waitUntil:'domcontentloaded',timeout:80000});
  await p.waitForFunction(()=>window.ringfighterGame?.store.current()&&window.app?.engine.coach?.anatomy&&window.FreeWalk,null,{timeout:100000,polling:200});
  await p.evaluate(()=>{
   const R=app.engine.renderer, render=R.render.bind(R);
   R.shadowMap.enabled=false;R.setPixelRatio(.86);
   // Keep normal RAF, scene assembly and touch handlers; draw only the two
   // requested WebGL frames so the software GPU cannot block tap dispatch.
   R.render=()=>{};
   // Use the active town/actor/renderer with a fixed photograph pose: normal
   // camera interpolation after a QA teleport would not match the reference.
   window.__marinaPhoto=({from,to})=>{
    const t=FreeWalk.qa.town,c=FreeWalk.qa.camera.clone(),S=t.S;
    c.position.fromArray(from).multiplyScalar(S);c.lookAt(new THREE.Vector3().fromArray(to).multiplyScalar(S));
    c.updateMatrixWorld();render(t.scene,c);
   };
  });
  console.log('actual game ready');
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:20000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:20000});
  console.log('phone Adventure and Continue tapped');
  const photo=async (name,from,to)=>{
   await p.evaluate(args=>window.__marinaPhoto(args),{from,to});
   await p.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:92,timeout:80000});
  };
  await p.waitForFunction(()=>window.FreeWalk?.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:150000,polling:200});
  const near=await p.evaluate(()=>{
   const t=FreeWalk.qa.town,S=t.S,g=t.grid;
   const site=g.nearest(22.1*S,44.7*S,2.5);
   if(!site||!FreeWalk.qa.teleport(site.x,site.z))throw Error('marina quay is not physically walkable');
   FreeWalk.qa.yaw=-2.10;
   return {site,time:FreeWalk.snapshot().time,mission:FreeWalk.snapshot().story,
    goal:document.querySelector('.fw-goal')?.innerText,art:!!t.map.meshes['East Quay marina boats'],boatCount:t.map.layout.marina?.boats.length,sails:t.map.layout.marina?.sailboats.length};
  });
  assert.equal(near.time,'night');assert.equal(near.mission,'docks_quay');
  assert.match(near.goal,/Walk to the Docks/);
  assert.deepEqual([near.art,near.boatCount,near.sails],[true,7,5]);
  await p.waitForFunction(({x,z})=>{const q=FreeWalk.qa.camera.position;return Math.hypot(q.x-x,q.z-z)<15;},near.site,{timeout:18000,polling:150});
  assert.equal(await p.evaluate(async () => {
    const deck = FreeWalk.qa.town.map.group.getObjectByName('East Quay pier finish');
    if (!deck) return 0;
    for(let i=0;i<80&&!deck.material.map.image?.complete;i++) await new Promise(r=>setTimeout(r,25));
    return deck.material.map.image?.naturalWidth || 0;
  }),512,'approved boards loaded in the actual Docks route');
  if(process.env.GOTR_EXPECT_VERSION)assert.equal(await p.evaluate(()=>window.APP_VERSION?.number),process.env.GOTR_EXPECT_VERSION);
  await photo('native-night-marina-393x852',[22.45,2.05,44.10],[26.93,.50,46.58]);
  console.log('night shoreline at the actual game entry',JSON.stringify(near));
  const dock=await p.evaluate(()=>{
   const t=FreeWalk.qa.town,g=t.grid,h=t.map.layout.landmarks.hangar,S=t.S;
   // Public strip beside the offending sail's legacy phase, not water or the mission trigger itself.
   const q=g.nearest(-9.43*S,51.40*S,2.6);
   if(!q||!FreeWalk.qa.teleport(q.x,q.z))throw Error('Docks corridor position is inaccessible');
   FreeWalk.qa.yaw=-2.23;
   const o=t.map.layout.inst['sailboats moving'].list.find(x=>x.x===-30&&x.z===58);
   return {q,corridor:g.allowed(q.x,q.z),target:g.allowed(t.targets.docks_quay.x,t.targets.docks_quay.z),
    dockBin:[h.x*S+6.4,(h.z+5.6)*S+.85],route:o.mv.waterRoute};
  });
  assert.ok(dock.corridor&&dock.target&&dock.route.clearance>=0);
  await p.waitForFunction(({x,z})=>{const q=FreeWalk.qa.camera.position;return Math.hypot(q.x-x,q.z-z)<15;},dock.q,{timeout:18000,polling:150});
  await photo('native-night-docks-393x852',[-5.45,1.80,49.75],[-9.49,.90,52.15]);
  const read=()=>FreeWalk.snapshot().s;
  const a=await p.evaluate(read),pad=await p.locator('.fw-pad .fw-stick').boundingBox(),session=await p.context().newCDPSession(p);
  const x=pad.x+pad.width*.5,y=pad.y+pad.height*.5;
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:9}]});
  await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+44,y:y+3,id:9}]});
  await p.waitForFunction(q=>{const z=FreeWalk.snapshot().s;return Math.hypot(z.x-q.x,z.z-q.z)>.24;},a,{timeout:14000,polling:180});
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const walk=await p.evaluate(q=>{
   const p=FreeWalk.snapshot().s;
   return {distance:Math.hypot(q.x-p.x,q.z-p.z),walkable:FreeWalk.qa.town.grid.allowed(p.x,p.z)};
  },a);
  assert.ok(walk.walkable&&walk.distance>.24);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'native.json'),JSON.stringify({near,dock,walk},null,2)+'\n');
  console.log('PASS actual Adventure > Continue Docks leg, native joystick and two WebGL views',JSON.stringify(walk));
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
