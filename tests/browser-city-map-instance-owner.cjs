'use strict';
const path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const {serve}=require(root+'/qa/free-walk-city/serve.cjs'),{CareerStore}=require(root+'/career-progress.js'),C=require(root+'/adventure/free-walk/free-walk-core.js');
(async()=>{
 const local=new Map(),storage={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,String(v)),removeItem:k=>local.delete(k)};
 const seed=new CareerStore(storage);seed.create('Disposable City Instance GPU',false,'lion');const id=seed.current().id;
 assert.equal(seed.gameAction({type:'adventure',adventure:'story',step:'dream_arrival'}).ok,true);
 local.set(C.walkKey(id),JSON.stringify({step:'dream_gym_talk',phase:'arrived',open:false,t:Date.now()}));
 local.set('gotr.adv.intro.'+id,'1');local.set(C.saveKey(id),C.serialize({x:107.67,z:-114.88,ry:Math.PI/2}));
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||process.env.CHROME,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const ctx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.addInitScript(items=>{for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});},[...local]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>window.FreeWalk&&window.app?.engine?.renderer,null,{timeout:120000});
  await p.evaluate(()=>{
   const renderer=app.engine.renderer;
   window.qaRealDraw=renderer.render.bind(renderer);renderer.render=()=>{};
   const build=FreeWalkTown.build;
   FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};
  });
  const enter=async()=>{
   await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
   await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
   await p.waitForFunction(()=>window.FreeWalk?.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:180000});
  };
  await enter();
  const first=await p.evaluate(()=>{
   const town=FreeWalk.qa.town,map=town.map,renderer=app.engine.renderer,gl=renderer.getContext();
   const names=['gondolas','Midnight Fair bumper car colored shells','Midnight Fair bumper car trim and power shoes'];
   const objects=[...new Set([...Object.values(map.layout.inst).map(r=>r.mesh),...names.map(n=>map.group.getObjectByName(n))].filter(Boolean))];
   const carousel=['Carousel ten fitted pods','Carousel ride posts'].map(n=>map.group.getObjectByName(n)).filter(Boolean);
   if(!objects.length||objects.some(m=>!m.isInstancedMesh)||carousel.length!==2)throw Error('Missing actual map instance owners');
   const receipts=[...objects.map(mesh=>({mesh,kind:'new',name:mesh.name,n:0})),...carousel.map(mesh=>({mesh,kind:'existing',name:mesh.name,n:0}))];
   for(const r of receipts)r.mesh.addEventListener('dispose',()=>r.n++);
   // GPU proof on one original, actual map-owned mesh and the actual shared
   // game renderer. Whole-city warm-up/draw is suppressed to avoid loading
   // software WebGL with all street objects; this diagnostic draw is genuine.
   const gond=map.group.getObjectByName('gondolas');
   if(!gond?.instanceColor)throw Error('Missing Ferris wheel gondola instance colors');
   const arrays=new Map([[gond.instanceMatrix.array,'matrix'],[gond.instanceColor.array,'color']]),binding=new Map(),tracked=new Map(),deletes={matrix:0,color:0};
   const bind=gl.bindBuffer,buffer=gl.bufferData,del=gl.deleteBuffer;
   gl.bindBuffer=function(target,b){binding.set(target,b);return bind.call(this,target,b)};
   gl.bufferData=function(target,data,...args){if(arrays.has(data)&&binding.get(target))tracked.set(binding.get(target),arrays.get(data));return buffer.call(this,target,data,...args)};
   gl.deleteBuffer=function(b){if(tracked.has(b))deletes[tracked.get(b)]++;return del.call(this,b)};
   const parent=gond.parent,visible=gond.visible,cull=gond.frustumCulled,oldTarget=renderer.getRenderTarget();
   const tiny=new THREE.Scene(),camera=new THREE.PerspectiveCamera(55,1,.01,500),target=new THREE.WebGLRenderTarget(32,32);
   camera.position.set(0,0,15);camera.lookAt(0,0,0);tiny.add(new THREE.AmbientLight(0xffffff,1),gond);gond.visible=true;gond.frustumCulled=false;
   try{renderer.setRenderTarget(target);qaRealDraw(tiny,camera);}finally{renderer.setRenderTarget(oldTarget);target.dispose();parent.add(gond);gond.visible=visible;gond.frustumCulled=cull;}
   window.qaCityInstances={town,receipts,tracked,deletes,gl};
   return {tier:town.tier,ownerCount:objects.length,existing:carousel.length,bytes:objects.reduce((n,m)=>n+m.instanceMatrix.array.byteLength+(m.instanceColor?.array.byteLength||0),0),buffers:[...tracked.values()].sort(),id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,position:FreeWalk.snapshot().s};
  });
  console.log('REAL CITY MAP OWNERS AND GL UPLOAD',JSON.stringify(first));assert.equal(first.id,id);assert.equal(first.tier,'low');assert(first.ownerCount>5);assert.deepEqual(first.buffers,['color','matrix']);
  await p.locator('.fw-options').tap({timeout:30000});
  await p.locator('dialog.game-player-options [data-option=home]').tap({timeout:30000});
  await p.waitForFunction(()=>!FreeWalk.playing&&!!document.querySelector('.first-menu [data-entry=adventure]'),null,{timeout:90000});
  const closed=await p.evaluate(()=>({parked:FreeWalkTown.parked,receipts:qaCityInstances.receipts.map(({name,kind,n})=>({name,kind,n})),deletes:qaCityInstances.deletes,bufferLive:[...qaCityInstances.tracked].map(([b,name])=>[name,qaCityInstances.gl.isBuffer(b)])}));
  console.log('REAL HOME RELEASE',JSON.stringify(closed));assert.equal(closed.parked,null);
  assert(closed.receipts.filter(x=>x.kind==='new').every(x=>x.n===(baseline?0:1)));
  assert(closed.receipts.filter(x=>x.kind==='existing').every(x=>x.n===1));
  assert.deepEqual(closed.deletes,baseline?{matrix:0,color:0}:{matrix:1,color:1});
  assert(closed.bufferLive.every(x=>x[1]===baseline));
  await enter();
  const reopened=await p.evaluate(()=>({different:FreeWalk.qa.town!==qaCityInstances.town,id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,position:FreeWalk.snapshot().s}));
  console.log('REAL CONTINUE CITY',JSON.stringify(reopened));assert.equal(reopened.different,true);assert.equal(reopened.id,first.id);assert.equal(reopened.coins,first.coins);assert.equal(reopened.position.x,first.position.x);assert.equal(reopened.position.z,first.position.z);
  assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED missing real instance disposal and two live WebGL buffers after low-tier City exit':'PASS real City Home releases registered map-owned instance objects and the real gondola GL buffers exactly once, Continue preserves saved city/profile/wallet');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
