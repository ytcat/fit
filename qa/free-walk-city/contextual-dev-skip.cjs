'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),http=require('node:http');
const {chromium}=require(process.env.GOTR_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'../..'),types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',webp:'image/webp',svg:'image/svg+xml'};
(async()=>{
 const s=http.createServer((req,res)=>{
  try{
   const uri=new URL(req.url,'http://localhost'),file=decodeURIComponent(uri.pathname).replace(/^\//,'')||'index.html';
   if(file.includes('..'))throw Error('invalid fixture path');
   const data=fs.readFileSync(path.join(root,file));
   res.writeHead(200,{'Content-Type':types[file.split('.').at(-1)]||'application/octet-stream'});
   res.end(file==='version.js'&&req.headers.host?.startsWith('127.')?data.toString().replace("channel:'dev'","channel:'live'"):data);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(r=>s.listen(0,r));
 const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 try{
  async function load(prod=false){
   const cx=await b.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
   const p=await cx.newPage(),errors=[];p.setDefaultTimeout(65000);
   p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{localStorage.setItem('gotr.adv.nointro','1');Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});});
   await p.goto('http://'+(prod?'127.0.0.1':'localhost')+':'+s.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.ringfighterGame?.store&&app.engine.coach?.root,null,{timeout:90000});
   await p.evaluate(async()=>{
    const store=ringfighterGame.store;
    if(!store.current())await store.withWrite(()=>store.create('Temporary skip QA',false,'lion',true));
    for(const el of document.querySelectorAll('dialog[open]'))el.close();
    app.setLanguage('en');
   });
   return {cx,p,errors};
  }
  const {cx,p,errors}=await load();
  const prefix=id=>p.evaluate(async id=>{
   const store=ringfighterGame.store;
   for (const {id:step,side} of StoryFlow.chapters[1].steps){
    if(side)continue;
    if(step===id)break;
    if(AdventureProgress.dreamDone(store.game(),step))continue;
    const r=await store.actionAsync({type:'adventure-dev-complete',id:step,profile:store.current().id,confirmed:true});
    if(!r.ok)throw Error(step+': '+r.error);
   }
  },id);
  const openCurrent=id=>p.evaluate(id=>{
   const g=ringfighterGame;
   if(StoryFlow.state(g.store.game(),1).current?.id!==id)throw Error('Unexpected story snapshot');
   for(const d of document.querySelectorAll('dialog[open]'))d.close();
   AdventureOldTown.before({store:g.store,startTraining:g.startTraining,startFight:g.startFight,change:async a=>(await g.store.actionAsync(a)).ok},id,{walked:true});
  },id);
  const shot=async name=>{const dir=process.env.GOTR_SKIP_EVIDENCE;if(!dir)return;fs.mkdirSync(dir,{recursive:true});await p.screenshot({path:path.join(dir,name+'.jpg'),type:'jpeg',quality:85,timeout:20000}).catch(()=>{});};
  const skip=(id,within)=>p.locator(within+' [data-dev-skip-mission="'+id+'"]');
  const prompt=p.locator('dialog.sf-dev-skip-dialog[open]');
  // The cleaning is a film now, so the cancel path is checked on the old bag drill (it stands in when its mini-game cannot load).
  await p.evaluate(()=>{GymGames.off=true;});
  await prefix('night_bag');await openCurrent('night_bag');console.error('Old bag prelude');
  await p.waitForFunction(()=>document.querySelector('#sfBeat .sf-beat-main,dialog[data-gym-prompt=night_bag] .sf-beat-main')||AdventureOldTown.run?.id==='night_bag',null,{timeout:90000});
  if(!await p.evaluate(()=>AdventureOldTown.run?.id==='night_bag'))await p.locator('.sf-beat-main:visible').first().tap();
  await p.waitForFunction(()=>AdventureOldTown.run?.id==='night_bag'&&!!app.engine.career.active,null,{timeout:90000});
  const devBag=skip('night_bag','#advGoal');
  await devBag.waitFor({state:'visible'});console.error('Actual old bag drill');await shot('old-bag');
  await devBag.tap();await shot('confirm');await prompt.getByRole('button',{name:'Cancel',exact:true}).tap();
  assert.ok(await devBag.isVisible());
  assert.equal(await p.evaluate(()=>AdventureProgress.dreamDone(ringfighterGame.store.game(),'night_bag')),false);
  await devBag.tap();await prompt.getByRole('button',{name:'Confirm completion',exact:true}).tap();
  await p.waitForFunction(()=>AdventureProgress.dreamDone(ringfighterGame.store.game(),'night_bag')&&!app.engine.career.active);
  const afterBag=await p.evaluate(()=>({now:StoryFlow.state(ringfighterGame.store.game(),1).current?.id,coins:ringfighterGame.store.wallet().coins,stars:ringfighterGame.store.game().adventure.missions.night_bag?.stars}));
  assert.deepEqual(afterBag,{now:'dream_apology',coins:0,stars:1});
  await prefix('advanced_training');await openCurrent('advanced_training');console.error('Advanced prelude');
  await p.waitForFunction(()=>!!StoryScenes.playing||document.querySelector('#sfBeat')||AdventureOldTown.run?.id==='advanced_training',null,{timeout:90000});
  // The ordinary cinematic Skip is distinct; use it just to enter the real drill.
  if(await p.locator('dialog.dream-scene[open] .dream-skip').count())await p.locator('dialog.dream-scene[open] .dream-skip').tap();
  else if(await p.getByRole('button',{name:/Let.s go/}).count())await p.getByRole('button',{name:/Let.s go/}).tap();
  await p.waitForFunction(()=>AdventureOldTown.run?.id==='advanced_training'&&!!app.engine.career.active,null,{timeout:90000});
  console.error('Actual live pads exercise');await shot('advanced');
  const beforeDrill=await p.evaluate(()=>({coins:ringfighterGame.store.wallet().coins,history:ringfighterGame.store.game().history?.length??0}));
  await skip('advanced_training','#advGoal').tap();await prompt.getByRole('button',{name:'Confirm completion',exact:true}).tap();
  await p.waitForFunction(()=>AdventureProgress.dreamDone(ringfighterGame.store.game(),'advanced_training')&&!app.engine.career.active);
  const afterDrill=await p.evaluate(()=>({coins:ringfighterGame.store.wallet().coins,history:ringfighterGame.store.game().history?.length??0,now:StoryFlow.state(ringfighterGame.store.game(),1).current?.id,stars:ringfighterGame.store.game().adventure.missions.advanced_training?.stars,autoMap:!!document.querySelector('.adv-live-map')}));
  assert.deepEqual(afterDrill,{...beforeDrill,now:'fair_kai',stars:1,autoMap:false});
  console.error('Confirmed both skippable exercises');await cx.close();
  const prod=await load(true);
  assert.equal(await prod.p.evaluate(()=>AdventureOldTown.devSkipButton('dream_arrival')),null);
  assert.equal(await prod.p.evaluate(async()=>{const d=ringfighterGame.store;return (await d.actionAsync({type:'adventure-dev-complete',id:'dream_arrival',profile:d.current().id,confirmed:true})).ok;}),false);
  assert.deepEqual(errors,[]);assert.deepEqual(prod.errors,[]);
  console.log('PASS native phone-sized contextual DEV Skip: old bag drill and advanced exercise, cancel, same save, no cash/history, next objectives, production denied');
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
