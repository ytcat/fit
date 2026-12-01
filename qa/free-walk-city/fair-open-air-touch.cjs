'use strict';
// Real street entrance, touch controls, Web Lock and wallet. Coordinates only seed reproducible disposable saves.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const daytime=process.env.GOTR_FAIR_DAY==='1';
 const deployed=process.env.GOTR_FAIR_QA_URL,expected=process.env.GOTR_FAIR_QA_EXPECT;
 const server=deployed?null:await serve();
 const gameUrl=deployed||'http://127.0.0.1:'+server.address().port+'/?gfx=low';
 const b=await chromium.launch({...(deployed&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  seed.create('Disposable Booth QA',false,'lion');const id=seed.current().id;
  if(!daytime)seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  for(let i=0;i<4;i++)seed.award({id:'fair-arcade-native-earned-'+i,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  let coins=seed.wallet().coins;assert.ok(coins>=10);
  if(!daytime)data.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),C.serialize({x:279.92,z:-62.47,ry:Math.PI/2}));
  data.set('shadowbox-language','en');
  await ctx.addInitScript(kv=>{for(const [k,v] of kv)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(gameUrl,{waitUntil:'domcontentloaded',timeout:50000});
  await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:95000});
  if(expected) assert.equal(await p.evaluate(()=>window.APP_VERSION?.number),expected);
  if(process.env.GOTR_FAIR_INPUT_ONLY)await p.evaluate(()=>{app.engine.renderer.render=()=>{};const open=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=open(...a);t.ready=async()=>true;return t;};});
  if(daytime)await p.evaluate(()=>FreeWalk.open({start:'resume',look:'morning'}));
  else await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  if(!daytime)await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  const snap=()=>p.evaluate(()=>FreeWalk.snapshot()),wallet=()=>p.evaluate(()=>ringfighterGame.store.wallet().coins);
  await p.waitForFunction(()=>!!FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:110000});
  const boot = await snap();
  console.log('street ready',boot.time,boot.story,boot.s,boot.fairSkillEntries);
  assert.equal(boot.fairSkillEntries.filter(x=>daytime?x.closedVisible:x.visible).length,4);
  const show=n=>p.locator('.fw-arcade').getByRole('button',{name:n,exact:true});
  const walkFromMainAisle=async(place,title)=>{
   // Station 5 faces the main north/south public aisle; cross it from its west edge.
   // Seed a spot on that aisle several steps away, never on the ticket ring.
   const start={x:place.x-4,z:place.z};
   assert.ok(Math.hypot(start.x-place.x,start.z-place.z)>3.7);
   assert.equal(await p.evaluate(({start,place})=>{
    const t=FreeWalk.qa.town;
    FreeWalk.qa.yaw=Math.atan2(start.x-place.x,start.z-place.z);
    return t.grid.allowed(start.x,start.z)&&!t.blocked(start.x,start.z)&&FreeWalk.qa.teleport(start.x,start.z);
   },{start,place}),true);
   await p.locator('.fw-arcade').waitFor({state:'hidden'});
   assert.equal((await snap()).walk,null,'no story guidance in the public aisle');
   const coins=await wallet(),pad=await p.locator('.fw-stick[aria-label]').boundingBox();
   assert.ok(pad);
   const a={x:pad.x+pad.width/2,y:pad.y+pad.height/2,id:1};
   const touch=await ctx.newCDPSession(p);
   const send=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
   try {
    await send('touchStart',[a]);await send('touchMove',[{...a,y:a.y-34}]);
    await p.waitForFunction(t=>document.querySelector('.fw-arcade:not([hidden]) .fw-arcade-title')?.textContent===t,title,{timeout:25000});
    const at=(await snap()).s;
    assert.ok(Math.hypot(start.x-at.x,start.z-at.z)>2);
    assert.ok(Math.hypot(place.x-at.x,place.z-at.z)<1.33);
    assert.equal(await wallet(),coins,'walking from the aisle never charges a ticket');
    console.log('PASS High Striker approach from the public aisle',daytime?'daytime, blocked':'night, available',start,at);
   } catch(e) {
    console.error('High Striker approach',start,place,await p.evaluate(()=>({p:FreeWalk.snapshot().s,yaw:FreeWalk.snapshot().yaw,walk:FreeWalk.snapshot().walk,blocked:document.querySelector('.fw-stick')?.classList.contains('blocked'),title:document.querySelector('.fw-arcade-title')?.textContent})));
    throw e;
   } finally {await send('touchEnd',[]);await touch.detach();}
   await p.waitForTimeout(400);
   assert.ok(await p.locator('.fw-arcade').isVisible());
  };
  const prompts=[['boxing-machine','The Midnight Bell','.fair-punch-hit'],['high-striker','High Striker','.fair-striker-hit']];
  assert.equal(boot.time,daytime?'morning':'night');
  for(const [game,title,button] of prompts) {
   const place=boot.fairSkillEntries.find(e=>e.game===game);
   if(game==='high-striker')await walkFromMainAisle(place,title);
   else assert.ok(await p.evaluate(a=>FreeWalk.qa.teleport(a.x,a.z),place));
   await p.waitForFunction(t=>document.querySelector('.fw-arcade-title')?.textContent===t,title);
   const street=(await snap()).s, before=await wallet();
   if (daytime) {
    assert.ok(await p.getByText('Closed. Opens during night chapters or missions.',{exact:true}).isVisible());
    assert.equal(await show('Play').count(),0);assert.equal(await wallet(),before);
    continue;
   }
   if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/street-'+game+'.png'});
   await show('Play').tap();assert.equal(await wallet(),before);
   await show('Cancel').tap();assert.equal(await wallet(),before);
   await show('Play').tap();await show('Pay 5 coins and play').tap();
   await p.locator(button).waitFor();
   await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
   assert.equal(await wallet(),before-5);
   assert.equal((await snap()).arcadeOpen,true);
   if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/paid-'+game+'.png'});
   await p.locator('.fw-arcade-game button').filter({hasText:/Back to fair/i}).first().tap();
   await p.waitForFunction(()=>!FreeWalk.snapshot().arcadeOpen);
   assert.deepEqual((await snap()).s,street);assert.equal(await wallet(),before-5);
  }
  assert.deepEqual(errors,[]);
  console.log(daytime?'PASS both daytime approaches show closed, with no entry action or debit':'PASS night native street-to-game touch; two virtual tickets, no charges on approach or cancel, same pose on return');
 }finally{await b.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
