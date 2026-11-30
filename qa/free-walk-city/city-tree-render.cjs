'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const out=process.argv[2], baseline=process.env.GOTR_TREE_BASELINE;
  fs.mkdirSync(out,{recursive:true});
  const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true}),errors=[];
  if(baseline) for(const name of ['adventure/story/city-trees.js','adventure/free-walk/free-walk-sets.js']){
    const text=execFileSync('git',['show',baseline+':'+name],{encoding:'utf8'});
    await p.route('**/'+name+'*',r=>r.fulfill({body:text,contentType:'text/javascript'}));
  }
  p.on('pageerror',e=>errors.push(e.message));
  const tier=process.argv[3]==='low'?'low':'normal';
  const seed=new Map(),store=new CareerStore({getItem:k=>seed.get(k)??null,setItem:(k,v)=>seed.set(k,String(v)),removeItem:k=>seed.delete(k)});
  await store.withWrite(()=>store.create('Disposable Park QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({key,value,tier})=>{
    Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>tier==='low'?2:8,configurable:true});
    if(!localStorage.getItem(key))localStorage.setItem(key,value);
    localStorage.setItem('shadowbox-language','en');
  },{key:store.key,value:seed.get(store.key),tier});
  await p.goto('http://127.0.0.1:'+s.address().port+'/?parkQA='+tier,{waitUntil:'domcontentloaded',timeout:80000});
  await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:90000});
  console.log('Loaded actual application');
  const onDemand=process.env.GOTR_NO_STREET_WARMUP==='1', liteWorld=process.env.GOTR_TREE_LITE_WORLD==='1', inputOnly=process.env.GOTR_TREE_INPUT_ONLY==='1';
  if(onDemand)await p.evaluate(({tier,liteWorld})=>{
   // On a software-WebGL host retain full scene rendering, but capture on demand
   // so a render never blocks all pending native touch events. Not an FPS test.
   if(liteWorld && tier!=='low'){
    const dress=FreeWalkSets.dressing;
    FreeWalkSets.dressing=opts=>dress({...opts,tier:'high'});
   }
   const build=FreeWalkTown.build;FreeWalkTown.build=opts=>{const t=build(tier==='low'||liteWorld?{...opts,quality:'low'}:opts);t.ready=async()=>true;
      if (!opts.renderer.cityTreeQA) {
       const render=opts.renderer.render.bind(opts.renderer);
       opts.renderer.cityTreeQA=true; opts.renderer.render=(scene,camera)=>{
        const street=scene===FreeWalk.qa.town?.scene&&camera===FreeWalk.qa.camera&&!opts.renderer.getRenderTarget();
        if(!street)return render(scene,camera);
        if(!window.cityTreeQADraws)return;
        window.cityTreeQADraws--;
        opts.renderer.setPixelRatio(Math.min(1,opts.renderer.getPixelRatio()));
        const result=render(scene,camera);
        window.cityTreeImage=opts.renderer.domElement.toDataURL('image/jpeg',.92);
        return result;
       };
      }
      return t;};
   app.engine.renderer.render=()=>{};
  },{tier,liteWorld});
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:80000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:80000});
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:200000});
  console.log('Entered playable city');
  const report={}, cdp=await p.context().newCDPSession(p);
  for(const mode of (process.env.GOTR_TREE_DISTRICT||'rows,park,waterfront').split(',')){
   const location=await p.evaluate(mode=>{
    const {town}=FreeWalk.qa, {layout:l}=town.map, {grid:g,S}=town;
    const parks=l.blocks.filter(b=>b.kind==='park'), center=l.landmarks.homeGym;
    const hash=(x,z)=>Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1;
    const listed=l.inst[mode==='waterfront'?'palms':'trees'], list=listed.list;
    const outsideMarket=o=>{
     const f=l.marketFrame,dx=o.x-f.o[0],dz=o.z-f.o[1], u=dx*f.U[0]+dz*f.U[1], w=dx*f.Wv[0]+dz*f.Wv[1];
     return !(u>-6&&u<56&&Math.abs(w)<16);
    };
    const items=list.filter((o,i)=>!o.parkArt&&(mode==='waterfront'||(mode==='park'?o.parkTone&&hash(o.x*S+19,o.z*S-31)<.5:
      !o.parkTone&&outsideMarket(o)&&hash(o.x*S+19,o.z*S-31)<.29&&parks.every(b=>Math.hypot(b.x-o.x,b.z-o.z)>8))));
    if(mode==='rows'&&center)items.sort((a,b)=>Math.hypot(a.x-center.x,a.z-center.z)-Math.hypot(b.x-center.x,b.z-center.z));
    for(const o of items)for(const d of [7,9,11,15])for(let i=0;i<16;i++){
      const x=o.x*S,z=o.z*S,y=(o.y||0)*S, a=i*Math.PI/8, sx=x+Math.sin(a)*d,sz=z+Math.cos(a)*d;
      if(!g.allowed(sx,sz)||Math.abs(g.height(sx,sz)-y)>1)continue;
      if([1,3,5,7,9,11,14,17].some(m=>g.top(sx+Math.sin(a)*m,sz+Math.cos(a)*m)>y+1.8))continue;
      if([1,2,3,4,5,6].filter(m=>m<d).some(m=>g.top(x+Math.sin(a)*m,z+Math.cos(a)*m)>y+2.2))continue;
      if(!FreeWalk.qa.teleport(sx,sz))continue;
      FreeWalk.qa.yaw=a;
      return {at:[sx,sz],target:[x,z],a,cell:g.idx(sx,sz)};
    }
   },mode);
   assert.ok(location,mode+' has playable nearby ground');
   console.log('District fixture',mode,location);
   await p.waitForTimeout(1100);
   if(onDemand&&!inputOnly){
    await p.evaluate(()=>window.cityTreeQADraws=1);
    await p.waitForFunction(()=>window.cityTreeQADraws===0,null,{timeout:90000});
   }
   const capture=await p.evaluate(()=>{const s=FreeWalk.snapshot();return {s:s.s,perf:s.perf,dressing:s.town.dressing,camDist:s.camDist};});
   if(!baseline&&tier==='normal')assert.ok(capture.dressing.some(s=>s.form===({rows:'upright',park:'willow',waterfront:'palm'})[mode]&&s.shown>0),mode+' close LOD present');
   if(tier==='low')assert.equal(capture.dressing,null);
   if(tier==='normal')assert.ok(capture.dressing.filter(s=>s.kind!=='lamps').reduce((n,s)=>n+s.shown,0)<=36);
   const photo=path.join(out,mode+'.jpg');
   if(onDemand&&!inputOnly){
    const data=await p.evaluate(()=>window.cityTreeImage);
    assert.ok(data?.startsWith('data:image/jpeg;base64,'));
    const photoBytes=Buffer.from(data.split(',')[1],'base64');
    assert.ok(photoBytes.length>5000,'street framebuffer must not be a blank image');
    fs.writeFileSync(photo,photoBytes);
   }else if(!inputOnly) await p.screenshot({path:photo,type:'jpeg',quality:90});
   const {x,y}=await p.evaluate(()=>{const r=document.querySelector('.fw-stick').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};});
   const touch=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:y+dy,id:1}]});
   await touch('touchStart',0); await touch('touchMove',-30);
   await p.waitForTimeout(1350); const moved=await p.evaluate(()=>FreeWalk.snapshot().s);
   await touch('touchEnd');
   const delta=Math.hypot(moved.x-capture.s.x,moved.z-capture.s.z);
   assert.ok(delta>.25,mode+' held walk moved'); report[mode]={location,...capture,moved,delta};
  }
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'stats.json'),JSON.stringify(report,null,2));
  console.log('PASS city/tree walk',JSON.stringify({tier,baseline,liteWorld,inputOnly, report}));

 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
