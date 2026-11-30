'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const out=process.argv[2],tier=process.argv[3]||'high', mode=process.argv[4]||'day', draw=process.env.GOTR_FAIR_FAMILY_DRAW==='1';
  fs.mkdirSync(out,{recursive:true});
  const page=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const m=new Map(),store=new CareerStore({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)});
  await store.withWrite(()=>store.create('Fair family QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await page.addInitScript(({key,value,tier})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>tier==='low'?2:8,configurable:true});
   localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');
  },{key:store.key,value:m.get(store.key),tier});
  await page.goto('http://127.0.0.1:'+s.address().port+'/?walkq=0',{waitUntil:'domcontentloaded',timeout:95000});
  await page.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:95000});
  await page.evaluate(({tier,mode})=>{
   // Limit continuous drawing on the software GPU. Keep original scene and
   // world interactions; use side-by-side on-demand draw for visual comparison.
   const build=FreeWalkTown.build;
   FreeWalkTown.build=opts=>{
    const t=build({...opts,quality:tier,time:mode}),r=opts.renderer,render=r.render.bind(r);
    r.render=(scene,camera)=>{
     if(scene!==t.scene)return render(scene,camera);
    };
    let cap=null;
    window.captureFairFamily=(cam)=>{
     const frame=t.scene.getObjectByName('Fair families and balloons');
     const data=[];
     if(!cap){
      cap=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
      cap.outputEncoding=THREE.sRGBEncoding;
      cap.setPixelRatio(1);
      cap.setSize(393,852,false);
     }
     // The test-only renderer shares live skin objects; force their current
     // bones into its texture instead of trusting another renderer's counter.
     frame.updateWorldMatrix(true,true);
     frame.traverse(m=>{if(m.isSkinnedMesh){m.skeleton.frame=-1;m.skeleton.update();}});
     for(const visible of [false,true]){
      frame.visible=visible;
      cap.render(t.scene,cam);
      data.push(cap.domElement.toDataURL('image/webp',.92));
     }
     frame.visible=true;
     return data;
    };
    t.ready=async()=>true;
    return t;
   };
   app.engine.renderer.render=()=>{};
  },{tier,mode});
  console.log('app ready');
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:75000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:75000});
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:120000});
  const staged=await page.evaluate(()=>{
   const T=FreeWalk.qa.town,{layout}=T.map,{grid:g,S}=T;
   const families=FreeWalkFairFamilies.plan(layout,g,S);
   return {routes:families.map(r=>({id:r.id,center:r.center,len:r.len})),state:T.snapshot().fairFamilies,staff:T.snapshot().fairAttendants,place:T.places.find(p=>p.id==='fair')};
  });
  console.log('routes',JSON.stringify(staged));
  assert.equal(staged.routes.length,3,'three geographically separate family loops at Fair');
  const cdp=await page.context().newCDPSession(page), logs=[], matches=[];
  for(const r of staged.routes){
   const setup=await page.evaluate(r=>{
    const T=FreeWalk.qa.town,g=T.grid,[x,z]=r.center,v0=g.height(x,z);
    for(let i=0;i<32;i++){
     const a=i*Math.PI/16,vx=Math.sin(a),vz=Math.cos(a),d=6,
      px=x+d*vx,pz=z+d*vz;
     if(!Array.from({length:5},(_,i)=>g.allowed(px-vx*i*.35,pz-vz*i*.35)).every(Boolean))continue;
     if(Math.abs(g.height(px,pz)-v0)>.45)continue;
     if([0,1,3,5,7,9,11].some(i=>g.top(px+vx*i,pz+vz*i)>v0+1.8))continue;
     if(!FreeWalk.qa.teleport(px,pz))continue;
     FreeWalk.qa.yaw=a;
     return {px,pz,a};
    }
   },r);
   // Other vetted near slots remain useful when a roof makes a photograph's
   // 11 m rear corridor unavailable; this is the live walk, not a studio spawn.
   assert.ok(setup,r.id+' a nearby player safely sees the group');
   await page.waitForTimeout(400);
   const before=await page.evaluate(id=>{
    const t=FreeWalk.qa.town,fp=t.snapshot().fairFamilies;
    return {s:FreeWalk.snapshot().s,balloons:fp.balloons,anchor:fp.maxAnchorError,actors:fp.routes.find(r=>r.id===id).actors};
   },r.id);
   assert.ok(before.balloons>0&&before.anchor<.001);
   const {x,y}=await page.evaluate(()=>{const q=document.querySelector('.fw-stick').getBoundingClientRect();return{x:q.x+q.width/2,y:q.y+q.height/2};});
   const touch=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x,y:y+dy}]});
   await touch('touchStart',0);await touch('touchMove',-30);await page.waitForTimeout(1050);await touch('touchEnd');
   const after=await page.evaluate(id=>{
    const t=FreeWalk.qa.town,fp=t.snapshot().fairFamilies;
    return {s:FreeWalk.snapshot().s,balloons:fp.balloons,anchor:fp.maxAnchorError,actors:fp.routes.find(r=>r.id===id).actors};
   },r.id);
   const moved=Math.hypot(after.s.x-before.s.x,after.s.z-before.s.z);
   assert.ok(moved>.3,r.id+' native player moved freely');
   assert.ok(after.actors.every(a=>before.actors.some(z=>a.role===z.role&&Math.hypot(a.x-z.x,a.z-z.z)>.18)),r.id+' actual families are strolling');
   assert.ok(after.actors.some(a=>a.role==='child'&&a.size<.71)&&after.actors.some(a=>a.role==='parent'&&a.size>.9));
   if(draw){
    const rgba=await page.evaluate(({setup,r})=>{
     const T=THREE,t=FreeWalk.qa.town,f=t.snapshot().fairFamilies.routes.find(it=>r.id===it.id);
     const p=f.actors.find(v=>v.role==='child');
     const cam=new T.PerspectiveCamera(44,393/852,.08,90),y=t.grid.height(p.x,p.z);
     const a=setup.a+.48;
     cam.position.set(p.x+5*Math.sin(a),y+2.02,p.z+5*Math.cos(a));cam.lookAt(p.x,y+1.08,p.z);
     return window.captureFairFamily(cam);
    },{setup,r});
    for(const [i,data] of rgba.entries()){
     const buf=Buffer.from(data.split(',')[1],'base64');assert.ok(buf.length>7000,'nonblank fair render');
     fs.writeFileSync(path.join(out,r.id+(i?'-after':'-before')+'.webp'),buf);
    }
    matches.push(r.id);
   }
   logs.push({id:r.id,setup,moved,before,after});console.log('validated',r.id,moved);
  }
  const close=await page.evaluate(()=>{
   const t=FreeWalk.qa.town,g=t.scene.getObjectByName('Fair families and balloons');
   FreeWalk.close('quiet');return !g.parent&&!FreeWalk.playing;
  });
  assert.ok(close,'family rig/tree removed at true exit');
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'stats.json'),JSON.stringify({staged,logs,close,matches},null,2));
  console.log('PASS Fair families',JSON.stringify({tier,mode,matches}));
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
