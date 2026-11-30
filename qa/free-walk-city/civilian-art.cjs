'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
const out=process.argv[2]||'/tmp/gotr-civilian-art',mode=process.argv[3]||'studio';
fs.mkdirSync(out,{recursive:true});
const save=(name,url)=>fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(url.split(',')[1],'base64'));
(async()=>{
 const server=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block',deviceScaleFactor:1}),errors=[];
  p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text());});
  if(mode==='studio'){
   await p.route(base+'/__people__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"></body>'}));
   await p.goto(base+'/__people__');
   for(const js of ['assets/vendor/three.min.js','adventure/story/street-life.js'])await p.addScriptTag({url:base+'/'+js});
   const product=await p.evaluate(()=>{
    const T=THREE,L=StreetLife,V=(...a)=>new T.Vector3(...a);
    const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,852);R.outputEncoding=T.sRGBEncoding;
    const S=new T.Scene();S.background=new T.Color('#687983');S.add(new T.HemisphereLight(0xeef4ff,0x594c46,1.27));
    for(const [x,y,z,i,col] of [[-2,4,3,1.29,0xffe5cb],[3,4,-5,.56,0xc0dbff],[2,1,1,.37,0xffeedb]]){const sun=new T.DirectionalLight(col,i);sun.position.set(x,y,z);S.add(sun);}
    const C=new T.PerspectiveCamera(41,393/852,.08,35),a={},budgets=[];
    const dispose=m=>{S.remove(m);m.geometry.dispose();m.material.dispose();m.skeleton.dispose?.();};
    const take=(name,m,angle,dist,phase,low=false)=>{
     L.walkPose(m,phase);m.position.set(0,0,0);m.rotation.set(0,0,0);S.add(m);
     if(S.children.filter(o=>o.visible&&o.isSkinnedMesh).length!==1)throw Error('comparison requires exactly one visible person');
     const q=angle*Math.PI/180,y=dist>=5?.97:1.05;
     C.position.set(Math.sin(q)*dist,(low?.43:y+.31),Math.cos(q)*dist);
     C.lookAt(0,y,.015);R.render(S,C);
     a[name]=R.domElement.toDataURL('image/jpeg',.90);
     return {calls:R.info.render.calls,triangles:R.info.render.triangles};
    };
    const stockFor={hare:0,fox:2,bear:1,cat:2,terrier:3,raccoon:3};
    for(let i=0;i<L.civilianLooks.length;i++){
     const o=L.civilianLooks[i],m=L.civilianWalker(o);
     budgets.push({id:o.id,...take('candidate-'+i+'-mobile',m,-20,5.4,.17),vertices:m.geometry.attributes.position.count});
     take('candidate-'+i+'-front',m,0,3.05,.17);
     if(i<6){take('candidate-'+i+'-quarter',m,37,3.05,.48);take('candidate-'+i+'-profile',m,88,3.05,.34);take('candidate-'+i+'-rear',m,167,3.05,.68);take('candidate-'+i+'-below',m,-35,3.05,.82,true);
       S.remove(m);
       const old=L.walker(L.walkers[stockFor[o.species]]);take('stock-'+i+'-mobile',old,-20,5.4,.17);take('stock-'+i+'-front',old,0,3.05,.17);dispose(old);}
     dispose(m);
    }
    return {a,budgets,revision:T.REVISION};
   });
   assert.equal(product.revision,'128');assert.ok(product.budgets.every(m=>m.calls===1&&m.triangles<3100));
   for(const [name,data] of Object.entries(product.a))save(name,data);
   delete product.a;
   assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(product,null,2));
   console.log('PASS r128 civilian mobile, front, profile, rear and below',JSON.stringify(product.budgets));
   return;
  }
  const {CareerStore}=require('../../career-progress.js'), data=new Map(), store=new CareerStore({
   getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)
  });
  await store.withWrite(()=>store.create('Disposable Civilian Art QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({key,value})=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,value);
   localStorage.setItem('shadowbox-language','en');
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
  },{key:store.key,value:data.get(store.key)});
  await p.goto(base+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:100000});
  const software=process.env.GOTR_CIVILIAN_SOFTWARE==='1';
  if(software){
   await p.waitForFunction(()=>window.app?.engine?.renderer&&window.FreeWalkTown,null,{timeout:90000});
   await p.evaluate(()=>{
    const R=app.engine.renderer,render=R.render.bind(R),build=FreeWalkTown.build;let last=0;
    FreeWalkTown.build=(...args)=>{
     const town=build(...args);
     town.ready=async progress=>{progress?.(1);return true;}; // QA: skip only the expensive one-pixel GPU warm-up
     return town;
    };
    R.render=(scene,camera)=>{
     if(window.__civilianReadback||R.getRenderTarget()||performance.now()-last>=175){
      last=performance.now();return render(scene,camera);
     }
    };
   });
  }
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:110000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:110000});
  console.log('native Adventure > Continue tapped');
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&FreeWalk.snapshot().town.walkers>=4,null,{timeout:220000});
  const pop=()=>p.evaluate(()=>{
   const {scene}=FreeWalk.qa.town;
   const m=scene.children.filter(o=>o.isSkinnedMesh&&o.name.startsWith('walker ')),st=FreeWalk.snapshot();
   return {p:st.s,w:st.town.walkers,draw:st.perf,pool:m.map(o=>({name:o.name,meta:o.userData.civilian,visible:o.visible,pos:o.position.toArray()}))};
  });
  const before=await pop(); console.log('native pool',JSON.stringify({visible:before.w,pool:before.pool.length}));
  assert.equal(before.pool.length,10);assert.ok(before.pool.every(o=>o.meta));assert.ok(before.w>=4&&before.w<=6);
  const pos=await p.locator('.fw-stick[role=group]').evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};});
  const cdp=await p.context().newCDPSession(p),touch=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:pos.x,y:pos.y+dy,id:1}]});
  await touch('touchStart',0);await touch('touchMove',-44);await p.waitForTimeout(2300);await touch('touchEnd');
  const after=await pop(), len=Math.hypot(after.p.x-before.p.x,after.p.z-before.p.z), mover=after.pool.find(o=>{const prev=before.pool.find(x=>x.name===o.name);return o.visible&&prev.visible&&Math.hypot(o.pos[0]-prev.pos[0],o.pos[2]-prev.pos[2])>.08;});
  assert.ok(len>.18&&mover,'real touch moved the Fighter while at least one civilian continued its actual path');
  console.log('touch and walking residents',len,mover.name);
  await p.evaluate(()=>{window.__civilianReadback=true;const town=FreeWalk.qa.town;app.engine.renderer.render(town.scene,FreeWalk.qa.camera);window.__civilianReadback=false;});
  await p.screenshot({path:path.join(out,'actual-walk.png')});
  const compare=await p.evaluate(()=>{
   window.__civilianReadback=true;
   const T=THREE, L=StreetLife, {scene,grid}=FreeWalk.qa.town, R=app.engine.renderer, s=FreeWalk.snapshot(), V=(...x)=>new T.Vector3(...x);
   const W=scene.children.filter(o=>o.visible&&o.isSkinnedMesh&&o.userData.civilian);
   const pick=W.sort((a,b)=>Math.hypot(a.position.x-s.s.x,a.position.z-s.s.z)-Math.hypot(b.position.x-s.s.x,b.position.z-s.s.z));
   const aspect=R.domElement.width/R.domElement.height,C=new T.PerspectiveCamera(42,aspect,.10,240), captures=[];
   const types={hare:0,fox:2,bear:1,cat:2,terrier:3,raccoon:3}, used=new Set();
   for(const w of pick) {
    if(captures.length>=3||used.has(w.userData.civilian.species))continue;
    const view=[-30,24,-50,46,0,-70,70,-110,110].map(a=>{
      const q=w.rotation.y+Math.PI*a/180,d=5.10,p=w.position.clone().add(V(Math.sin(q)*d,1.62,Math.cos(q)*d));
      return {a,p,ok:[.55,.89,1].every(t=>{const x=w.position.x+(p.x-w.position.x)*t,z=w.position.z+(p.z-w.position.z)*t;return !grid.top||grid.top(x,z)<w.position.y+1.43;})};
    }).find(v=>v.ok);
    if(!view)continue;
    const target=w.position.clone().add(V(0,1.0,0));
    C.position.copy(view.p);C.lookAt(target); C.updateMatrixWorld(true);
    const before=L.walker(L.walkers[types[w.userData.civilian.species]]);
    before.position.copy(w.position);before.rotation.copy(w.rotation);before.scale.copy(w.scale);
    for(const [k,node] of Object.entries(before.userData.bones)){
      node.position.copy(w.userData.bones[k].position);node.quaternion.copy(w.userData.bones[k].quaternion);
    }
    before.visible=false;scene.add(before);R.render(scene,C);
    const candidate=R.domElement.toDataURL('image/jpeg',.88),cand={calls:R.info.render.calls,triangles:R.info.render.triangles};
    w.visible=false;before.visible=true;R.render(scene,C);
    const baseline=R.domElement.toDataURL('image/jpeg',.88),base={calls:R.info.render.calls,triangles:R.info.render.triangles};
    w.visible=true;scene.remove(before);before.geometry.dispose();before.material.dispose();before.skeleton.dispose?.();
    const nd=target.clone().project(C);
    captures.push({id:w.name,look:w.userData.civilian,dist:5.1,pose:w.userData.bones.thighL.rotation.x,at:[(nd.x+1)*.5,(1-nd.y)*.5],candidate,baseline,cand,base});
    used.add(w.userData.civilian.species);
   }
   window.__civilianReadback=false;return captures;
  });
  assert.ok(compare.length>=2,'at least two already-active residents photographed in the native town');
  for(const [i,u] of compare.entries()) {save('live-'+i+'-candidate',u.candidate);save('live-'+i+'-stock',u.baseline);delete u.candidate;delete u.baseline;}
  assert.deepEqual(errors,[]);
  await p.evaluate(()=>FreeWalk.close('quiet'));
  assert.equal(await p.evaluate(()=>FreeWalk.playing),false);
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({before,after,touchMoved:len,mover:mover.name,compare,errors,software},null,2));
  console.log('PASS real FreeWalk entry, active residents, phone touch, matched scene renders and teardown');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
