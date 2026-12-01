'use strict';
// Direct arrival on a disposable save, using the real mobile map controls and current mission ticket.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const deployed=process.env.GOTR_FAIR_QA_URL,expected=process.env.GOTR_FAIR_QA_EXPECT;
 const server=deployed?null:await serve();
 const gameUrl=deployed||'http://127.0.0.1:'+server.address().port+'/?gfx=low';
 const b=await chromium.launch({...(deployed&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  seed.create('Disposable Docks Route QA',false,'lion');const id=seed.current().id;
  seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  for(let i=0;i<4;i++)seed.award({id:'fair-arcade-native-earned-'+i,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  let coins=seed.wallet().coins;assert.ok(coins>=10);
  data.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),C.serialize({x:276,z:52,ry:Math.PI/2}));
  data.set('shadowbox-language','en');
  await ctx.addInitScript(kv=>{for(const [k,v] of kv)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('page:',e.message);});
  p.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ABORTED'))console.error(r.failure()?.errorText,r.url());});
  await p.goto(gameUrl,{waitUntil:'domcontentloaded',timeout:50000});
  try {await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:95000});}
  catch(error){console.log(await p.evaluate(()=>({url:location.href,state:document.readyState,walk:!!window.FreeWalk,town:!!window.FreeWalkTown,app:!!window.app,coach:!!window.app?.engine?.coach,boot:document.documentElement.dataset.boot})));throw error;}
  if(expected) assert.equal(await p.evaluate(()=>window.APP_VERSION?.number),expected);
  if(process.env.GOTR_FAIR_INPUT_ONLY)await p.evaluate(()=>{app.engine.renderer.render=()=>{};const open=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=open(...a);t.ready=async()=>true;return t;};});
  await p.evaluate(()=>{
   const raw=FreeWalkNav.planner;
   FreeWalkNav.planner=(...a)=>{const t=raw(...a),find=t.find;t.find=(...args)=>{const start=performance.now(),res=find(...args);window.docksPlan={res,ms:performance.now()-start};return res;};return t;};
  });
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});

  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:110000});
  const before=await p.evaluate(()=>FreeWalk.snapshot());
  assert.deepEqual([before.s.x,before.s.z],[276,52]);assert.equal(before.story,'docks_quay');
  if(process.env.GOTR_FAIR_INPUT_ONLY)await p.evaluate(()=>{
    // Street geometry, controls, route planner, arrival ticket and save remain real.
    // This fallback skips allocating another GL context for the overhead map.
    THREE.WebGLRenderer=class {
      constructor(){this.domElement=document.createElement('canvas');this.shadowMap={};}
      setPixelRatio(){} setSize(){} render(){} dispose(){}
    };
  });
  await p.locator('.fw-exit').tap();
  const map=p.locator('.fw-city-map');
  try{await map.locator('.adv-canvas').waitFor({timeout:55000});}
  catch(error){console.log(await p.evaluate(()=>({walk:FreeWalk.snapshot(),map:document.querySelector('.adv-status')?.textContent,language:app.lang})));throw error;}
  await map.getByRole('button',{name:'Next mission',exact:true}).tap();
  const go=map.getByRole('button',{name:'Go',exact:true});await go.waitFor();
  assert.ok(await go.isEnabled());
  const audit=await p.evaluate(()=>{
    const t=FreeWalk.qa.town,{res,ms}=window.docksPlan;
    return {ms,distance:res.distance,target:res.target,points:res.points.length,
      valid:res.points.slice(1).every((a,i)=>FreeWalkNav.visible(t.grid,res.points[i],a))};
  });
  assert.deepEqual(audit.target,{x:-40.75,z:148.25});assert.ok(audit.valid&&audit.points>80);
  if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/native-map-next-mission.png'});
  await go.tap();
  await p.waitForFunction(()=>!FreeWalk.snapshot().mapOpen&&FreeWalk.snapshot().manual?.story===true);
  const after=await p.evaluate(()=>FreeWalk.snapshot());assert.deepEqual(after.s,before.s);
  assert.equal(after.manual.step,'docks_fight');
  assert.deepEqual(after.manual.target,{x:-40.75,z:148.25});
  await p.locator('.fw-exit').tap();
  await map.locator('.adv-canvas').waitFor();
  await map.getByRole('button',{name:'Next mission',exact:true}).tap();
  const direct=map.getByRole('button',{name:'Go directly',exact:true});
  await direct.waitFor();
  assert.ok(await direct.isEnabled());
  assert.deepEqual(await p.evaluate(()=>FreeWalk.snapshot().s),before.s,'preview never travels');
  await direct.tap();
  await p.waitForFunction(()=>!FreeWalk.playing||FreeWalk.snapshot()?.arrived,null,{timeout:20000});
  const at=await p.evaluate(id=>{
    const last=JSON.parse(localStorage.getItem(FreeWalkCore.saveKey(id)));
    const {store}=ringfighterGame;
    return {x:last.x,z:last.z,coins:store.wallet().coins,scored:!!store.game().adventure.missions.docks_fight};
  },id);
  assert.deepEqual(at,{x:-40.75,z:148.25,coins,scored:false});
  assert.deepEqual(errors,[]);
  console.log('PASS native 393×852: Go walks, Go directly arrives at the actual Docks quay, no reward or mission completion',at);
 }finally{await b.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
