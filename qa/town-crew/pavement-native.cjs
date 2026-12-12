'use strict';
// Observe real City pedestrians on the actual final walkable grid, through
// native touch Adventure → Continue. QA advances the City simulation clock.
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block',deviceScaleFactor:1}),errors=[];
  p.setDefaultTimeout(90000);p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.message);});
  p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text().slice(0,300));});
  const {CareerStore}=require('../../career-progress.js'), data=new Map(), store=new CareerStore({
   getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)
  });
  await store.withWrite(()=>store.create('Disposable Town Crew QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({key,value})=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,value);
   localStorage.setItem('shadowbox-language','en');
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>8,configurable:true});
  },{key:store.key,value:data.get(store.key)});
  await p.goto(base+'/?gfx=high',{waitUntil:'domcontentloaded',timeout:100000});
  {
   await p.waitForFunction(()=>window.app?.engine?.renderer&&window.FreeWalkTown,null,{timeout:90000});
   await p.evaluate(()=>{
    const R=app.engine.renderer,render=R.render.bind(R),build=FreeWalkTown.build;let last=0;
    FreeWalkTown.build=(...args)=>{
     const town=build(...args);
     town.ready=async progress=>{progress?.(1);return true;}; // QA: skip only the expensive one-pixel GPU warm-up
     return town;
    };
    R.render=(scene,camera)=>{
     if(window.__civilianReadback||R.getRenderTarget()||performance.now()-last>=1000){
      last=performance.now();return render(scene,camera);
     }
    };
   });
  }
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:110000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:110000});
  console.log('native Adventure > Continue tapped');
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&FreeWalk.snapshot().town.walkers>=4,null,{timeout:220000});
  const evidence=await p.evaluate(()=>{
    const town=FreeWalk.qa.town,st=FreeWalk.snapshot(),camera=FreeWalk.qa.camera;
    const persons=()=>town.scene.children.filter(o=>o.visible&&o.userData.townCrew);
    const blocked=[];
    let worst=0, frames=0, maxStep=0, pathCuts=0;const moved=new Set();
    const player={...st.s};
    for(let i=0;i<900;i++){
      const before=new Map(persons().map(o=>[o,[o.position.x,o.position.z]]));
      // Seeded clock advance uses actual town update and the live collision map.
      town.update(.05,player,camera);
      for(const o of persons()){
        const {x,y,z}=o.position;
        if(!town.grid.allowed(x,z))blocked.push({who:o.userData.townCrew.who,x,y,z});
        if(before.has(o)){
          const [a,b]=before.get(o),step=Math.hypot(x-a,z-b);
          maxStep=Math.max(maxStep,step);if(step>.02)moved.add(o);
          for(let j=1,n=Math.ceil(step/.025);j<n;j++){
            const t=j/n;if(!town.grid.allowed(a+(x-a)*t,b+(z-b)*t))pathCuts++;
          }
        }
        frames++;
      }
      worst=Math.max(worst,persons().length);
    }
    return {bad:blocked.length,examples:blocked.slice(0,4),frames,worst,maxStep,pathCuts,moving:moved.size,loops:town.snapshot().loops};
  });console.log('WALKABILITY '+JSON.stringify(evidence));
  assert.ok(evidence.frames>3000);assert.ok(evidence.worst>=4);
  assert.ok(evidence.moving>=4,'pedestrians keep walking');
  assert.ok(evidence.maxStep<.25, 'no sideways snap between sampled frames');
  assert.equal(evidence.pathCuts,0, 'no crossing a blocked cell between positions');
  assert.equal(evidence.bad,0,'pedestrians remain on the same live walkable grid as the player');
  assert.deepEqual(errors,[]);
  // This motion test does not wait for high-tier parked-town expiry; atlas
  // release/sharing/fallback contracts are covered by town-crew-lifecycle.test.cjs.
  await p.evaluate(()=>{FreeWalk.close('quiet');FreeWalkTown.drop();});
  console.log('PASS native town pedestrian pavement movement');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
