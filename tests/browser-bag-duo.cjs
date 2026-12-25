'use strict';
// Native phone-size saved paid delivery -> Home Adventure Continue -> actual
// bag_duo generic renderer/set loading error -> local gym Retry -> actual
// bag_duo scene/canvas and trusted punch. No fake progression or extra debit.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline',healthy=process.argv[4]==='healthy';
const {serve}=require(path.join(ROOT,'qa/free-walk-city/serve.cjs'));
const {CareerStore}=require(path.join(ROOT,'career-progress.js')),A=require(path.join(ROOT,'adventure-progress.js')),C=require(path.join(ROOT,'adventure/free-walk/free-walk-core.js'));
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Disposable Bag Startup Retry QA'));
  // Same legitimate saved arrival + paid delivery path as repository
  // qa/approved-city/bruno-delivery-to-drill.cjs --saved-door --seen.
  for(const step of ['dream_arrival','dream_gym_talk','first_brick','clean_gym','night_shadow','night_bag','dream_apology','market_robber','buy_heavy_bag']){
   const m=A.missions.find(x=>x.id===step);
   const req=step==='clean_gym'?{adventure:'gym-delivery',pairs:12,play:1}:m?{adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:step==='market_robber'?{outcome:'won'}:{})};
   const r=await store.actionAsync({type:'adventure',...req});assert.ok(r.ok,step+': '+r.error);
  }
  const id=store.current().id,x=158.93,z=-113.87,ry=Math.PI,coins=store.wallet().coins;
  data.set('gotr.adv.intro.'+id,'1');data.set('shadowbox-language','en');data.set('gotr-scene-dream_new_bag','1');
  const pos={x,z,ry,t:Date.now()};data.set(C.saveKey(id),JSON.stringify(pos));data.set(C.walkKey(id),JSON.stringify({step:'bag_drill',phase:'arrived',open:false,...pos}));
  await page.addInitScript(items=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>page.waitForFunction(fn,arg,{timeout:180000,polling:100});
  await wait(()=>window.app?.engine?.renderer&&window.FreeWalkTown&&window.FreeWalk&&window.StoryFlow&&window.ringfighterGame?.store?.current()&&window.StoryScenes&&window.StorySets);
  const read=()=>page.evaluate(()=>{
   const s=ringfighterGame.store,g=s.game(),id=s.current().id;
   const d=document.querySelector('dialog.sf-gym-result[data-gym-prompt="bag_drill"][open]'),f=FreeWalk.snapshot();
   return {v:APP_VERSION.number,id,current:StoryFlow.state(g,1).current?.id,
    record:JSON.parse(localStorage.getItem(FreeWalkCore.walkKey(id))||'null'),gear:g.ledger.filter(t=>t.gearId==='heavy_bag'),coins:s.wallet().coins,
    story:g.adventure.story,result:g.adventure.missions.bag_drill??null,purchaseDone:StoryFlow.doneOf(g,StoryFlow.find('buy_heavy_bag')),
    kit:GameDomain.ownsGear(g,'heavy_bag'),city:!!f,map:!!f?.mapOpen,home:!!document.querySelector('.first-menu[open]'),
    dialog:!!d,dialogText:d?.querySelector('#sfBeat')?.textContent??null,active:StoryScenes.playing??null,canvas:!!app.engine.renderer.domElement.closest('dialog.story-scene[open]'),
    stats:window.qaBag?{faults:qaBag.faults,starts:qaBag.starts,results:qaBag.results,maps:qaBag.maps,missionWrites:qaBag.missionWrites}:null};
  });
  await page.evaluate(({inputOnly,healthy})=>{
   const q=window.qaBag={faults:0,starts:[],results:[],maps:0,missionWrites:0};
   const ready=StorySets.ready;
   StorySets.ready=function(...a){
    if(!healthy&&StoryScenes.playing==='bag_duo'&&!q.faults){q.faults++;return Promise.reject(new Error('QA: temporary bag set allocation failure'));}
    return ready.apply(this,a);
   };
   const play=StoryScenes.play;StoryScenes.play=function(name,opts={}){
    const done=opts.onDone;
    // Observe actual returned true before async generic catch callback.
    const ret=play.call(this,name,{...opts,onDone:r=>{q.results.push({scene:name,id:r.id,error:r.error??null,skipped:!!r.skipped,replaced:!!r.replaced});return done?.(r)}});
    q.starts.push({scene:name,returned:ret});return ret;
   };
   const render=AdventureUI.render;AdventureUI.render=function(...a){q.maps++;return render.apply(this,a);};
   const st=ringfighterGame.store,act=st.actionAsync;st.actionAsync=function(a){if(a.type==='adventure'&&a.adventure==='mission'&&a.missionId==='bag_drill')q.missionWrites++;return act.call(this,a);};
   if(inputOnly){app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};}
  },{inputOnly:!!process.env.GOTR_FAIR_INPUT_ONLY,healthy});
  const before=await read();console.log('SAVED PAID BRUNO DELIVERY',JSON.stringify(before));
  assert.equal(before.v,fs.readFileSync(path.join(ROOT,'version.js'),'utf8').match(/number:'([^']+)'/)[1]);
  assert.equal(before.id,id);assert.equal(before.current,'bag_drill');assert.equal(before.result,null);assert.equal(before.kit,true);assert.equal(before.purchaseDone,true);
  assert.equal(before.gear.length,1);assert.equal(before.coins,coins);assert.equal(before.record.phase,'arrived');
  const same=s=>{assert.equal(s.id,id);assert.equal(s.current,'bag_drill');assert.equal(s.result,null);assert.equal(s.kit,true);assert.equal(s.purchaseDone,true);assert.equal(s.coins,coins);assert.deepEqual(s.gear,before.gear);assert.deepEqual(s.story,before.story);assert.deepEqual(s.record,before.record);assert.equal(s.city,false);assert.equal(s.map,false);assert.equal(s.home,false);assert.equal(s.stats.maps,0);assert.equal(s.stats.missionWrites,0);};
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  if(!healthy){
   await wait(()=>qaBag.faults===1&&qaBag.results.length===1);
   await wait(()=>!document.querySelector('dialog.sf-gym-transition[open]'));
   const fault=await read();console.log('ACTUAL ASYNC BAG STARTUP ERROR',JSON.stringify(fault));same(fault);
   assert.deepEqual(fault.stats.starts,[{scene:'bag_duo',returned:true}]);assert.deepEqual(fault.stats.results,[{scene:'bag_duo',id:'bag_duo',error:'QA: temporary bag set allocation failure',skipped:true,replaced:false}]);assert.equal(fault.active,null);assert.equal(fault.canvas,false);
   if(baseline){
    await page.waitForTimeout(700);const stranded=await read();same(stranded);assert.equal(stranded.active,null);assert.equal(stranded.dialog,false);assert.equal(stranded.canvas,false);
    assert.deepEqual(stranded.stats.starts,fault.stats.starts);assert.deepEqual(errors,[]);
    console.log('REPRODUCED actual paid bag drill renderer error leaves idle gym without retry');return;
   }
   assert.equal(fault.dialog,true);assert.match(fault.dialogText,/Two-sided|bag|Bag/i);
   const retry=page.locator('dialog.sf-gym-result[data-gym-prompt="bag_drill"][open] #sfBeat .sf-beat-main');
   await retry.waitFor({state:'visible',timeout:60000});await retry.tap({timeout:60000});
  }
  const drill=page.locator('dialog.story-scene[data-game="bag_duo"][open]');
  await drill.locator('button[data-punch="straight"]').waitFor({state:'visible',timeout:180000});
  await wait(()=>StoryScenes.playing==='bag_duo'&&!!StoryScenes.debug?.sim&&app.engine.fightIQDemo===StoryScenes.debug&&!!app.engine.renderer.domElement.closest('dialog.story-scene[open]'));
  const entered=await read();console.log('REAL PLAYABLE BAG DRILL',JSON.stringify(entered));same(entered);assert.equal(entered.active,'bag_duo');assert.equal(entered.canvas,true);assert.equal(entered.dialog,false);
  assert.deepEqual(entered.stats.starts,healthy?[{scene:'bag_duo',returned:true}]:[{scene:'bag_duo',returned:true},{scene:'bag_duo',returned:true}]);
  assert.equal(entered.stats.faults,healthy?0:1);
  // Real input in the actual minigame; wait for tutorial to finish then tap
  // a real punch and see the game's own read-only debug action receipt.
  await wait(()=>StoryScenes.debug?.intro===0);
  await drill.locator('button[data-punch="straight"]').tap({timeout:60000});
  await wait(()=>StoryScenes.debug?.memo?.act?.k==='straight'&&StoryScenes.debug.memo.act.n>0);
  const input=await page.evaluate(()=>({key:StoryScenes.debug.memo.act.k,n:StoryScenes.debug.memo.act.n}));console.log('ACTUAL RETRY PUNCH ACCEPTED',JSON.stringify(input));
  const final=await read();same(final);assert.equal(final.active,'bag_duo');assert.equal(final.canvas,true);assert.deepEqual(errors,[]);
  console.log(healthy?'PASS original healthy bag drill entry remains playable':'PASS same-gym Retry after actual async loader fault, one original paid receipt, real bag drill controls and no false progression');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e?.stack||e);process.exitCode=1;});

