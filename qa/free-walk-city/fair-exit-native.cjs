'use strict';
// Real street entrance, touch controls, Web Lock and wallet. Coordinates only seed reproducible disposable saves.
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
  seed.create('Disposable Fair Exits QA',false,'lion');const id=seed.current().id;
  seed.transaction(()=>{seed.game().adventure.story.done=['dream_arrival'];});
  for(let i=0;i<4;i++)seed.award({id:'fair-arcade-native-earned-'+i,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  let coins=seed.wallet().coins;assert.ok(coins>=10);
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),C.serialize({x:240,z:-94.05,ry:Math.PI/2}));
  data.set('shadowbox-language','en');
  await ctx.addInitScript(kv=>{for(const [k,v] of kv)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(gameUrl,{waitUntil:'domcontentloaded',timeout:50000});
  await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:95000});
  if(expected) assert.equal(await p.evaluate(()=>window.APP_VERSION?.number),expected);
  if(process.env.GOTR_FAIR_INPUT_ONLY)await p.evaluate(()=>{app.engine.renderer.render=()=>{};const open=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=open(...a);t.ready=async()=>true;return t;};});
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});

  await p.waitForFunction(()=>!!FreeWalk.snapshot()?.town&&!FreeWalk.snapshot().busy,null,{timeout:115000});
  const touch=await ctx.newCDPSession(p);
  for(const {name,x,z,yaw,limit,axis,sign} of [
    {name:'south',x:80,z:-34.62,yaw:0,limit:-38.53,axis:'z',sign:-1},
    {name:'main',x:86,z:4.8,yaw:Math.PI,limit:8.56,axis:'z',sign:1},
    {name:'west',x:69.86,z:-27.9,yaw:Math.PI/2,limit:66.34,axis:'x',sign:-1},
    {name:'east',x:102.28,z:-7.05,yaw:-Math.PI/2,limit:106.28,axis:'x',sign:1},
  ]){
    assert.ok(await p.evaluate(({x,z,yaw})=>{const t=FreeWalk.qa.town.S;FreeWalk.qa.yaw=yaw;return FreeWalk.qa.teleport(x*t,z*t);},{x,z,yaw}));
    await p.waitForTimeout(280);
    if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/native-'+name+'-approach.png'});
    const stick=await p.locator('.fw-stick[aria-label]').boundingBox();const a={x:stick.x+stick.width/2,y:stick.y+stick.height/2,id:1};
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
    await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...a,y:a.y-34}]});
    try {
      await p.waitForFunction(({axis,limit,sign})=>FreeWalk.snapshot().s[axis]*sign>3*limit*sign,{axis,limit,sign},{timeout:50000});
    } catch(e) {
      console.error(name,await p.evaluate(()=>({position:FreeWalk.snapshot().s,yaw:FreeWalk.snapshot().yaw,performance:FreeWalk.snapshot().perf})));
      throw e;
    } finally {await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    const pos=await p.evaluate(()=>FreeWalk.snapshot().s);console.log('PASS phone walk through '+name+' sidewalk crossing',pos);
  }
  assert.deepEqual(errors,[]);await touch.detach();
 }finally{await b.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
