'use strict';
// Completed later boss result must not be erased by a still-live quit X.
// The controlled fight result uses real Match.finish (same mechanism as
// existing qa/gotr-0059/market-browser.cjs); no fabricated saved boss win.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline',active=process.argv[4]==='active';
const {serve}=require(path.join(ROOT,'qa/free-walk-city/serve.cjs'));
const {CareerStore}=require(path.join(ROOT,'career-progress.js')),A=require(path.join(ROOT,'adventure-progress.js')),SF=require(path.join(ROOT,'adventure/story-flow.js'));
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Disposable Hyena verdict QA'));
  const action=async a=>{const r=await store.actionAsync(a);assert.ok(r.ok,JSON.stringify(a)+': '+r.error);};
  // Real prerequisite story and training records. This is not a mocked
  // chapter state; no King Hyena result is seeded.
  for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,-1)]){
   const m=A.missions.find(v=>v.id===step);
   await action(A.storyEvents.includes(step)?{type:'adventure',adventure:'story',step,outcome:step==='first_brick'?'lost':['market_robber','docks_fight'].includes(step)?'won':undefined}
    :{type:'adventure',adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[2]}});
   if(step==='clean_gym')await action({type:'job',jobId:'clean_gym',stars:3});
  }
  await action({type:'adventure',adventure:'boss',bossId:'brick',won:true});
  for(const m of A.missions.filter(m=>m.chapter===2))await action({type:'adventure',adventure:'mission',missionId:m.id,measured:{[m.metric]:m.thresholds[2]}});
  // A normal replay of completed training supplies any remaining gate stars.
  if(!A.canChallenge(store.game(),'king_hyena'))for(const m of A.missions.filter(m=>m.chapter===1&&!A.dreamSteps.includes(m.id)&&m.id!=='clean_gym'))await action({type:'adventure',adventure:'mission',missionId:m.id,measured:{[m.metric]:m.thresholds[2]}});
  assert.ok(A.canChallenge(store.game(),'king_hyena'));assert.equal(SF.state(store.game(),2).current.id,'king_hyena');assert.equal(A.bossWon(store.game(),'king_hyena'),false);
  const id=store.current().id;
  data.set('gotr.adv.intro.'+id,'1');data.set('shadowbox-language','en');
  // Returning player has already watched boss intro and sees existing briefing.
  data.set('gotr-scene-hyena_intro','1');data.set('gotr-scene-ch2','1');data.set('gotr.adv.route.1','1');
  await page.addInitScript(items=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
  // Existing legacy story-map return deep link supported by game-shell home.
  // It opens the actual chapter cards, not an injected boss run.
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low#chapter1-story',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>page.waitForFunction(fn,arg,{timeout:180000,polling:100});
  await wait(()=>window.app?.engine?.renderer&&window.AdventureOldTown&&window.StoryFlow&&window.ringfighterGame?.store?.current());
  await page.evaluate(inputOnly=>{
   const q=window.qaBoss={maps:0,records:0,outros:0,inputs:[]};
   const render=AdventureUI.render;AdventureUI.render=function(...a){q.maps++;return render.apply(this,a);};
   const st=ringfighterGame.store,act=st.actionAsync;st.actionAsync=function(a){if(a.type==='adventure'&&a.adventure==='boss'&&a.bossId==='king_hyena')q.records++;return act.call(this,a);};
   const play=StoryScenes.play;StoryScenes.play=function(id,...a){if(id==='hyena_outro')q.outros++;return play.call(this,id,...a);};
   document.addEventListener('click',e=>{if(e.isTrusted)q.inputs.push({x:e.clientX,y:e.clientY,quit:!!e.target.closest('.adv-goal-quit')});},true);
   if(inputOnly){app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};}
  },!!process.env.GOTR_FAIR_INPUT_ONLY);
  // Native Home menu -> Adventure Continue -> old chapter completion card ->
  // Junior League completion gate -> Fight -> existing King Hyena briefing.
  await wait(()=>document.querySelector('.first-menu[open]')||document.querySelector('dialog.adv-dialog[open]'));
  if(await page.locator('.first-menu[open]').count()){
   await page.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
   await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  }
  const adv=page.locator('dialog.adv-dialog[open]'),primary=adv.locator('.sf-quest .sf-primary');
  await primary.waitFor({state:'visible',timeout:180000});
  if(!/Fight/.test(await primary.textContent())){
   assert.match(await primary.textContent(),/Junior League/);
   await primary.tap({timeout:70000});
  }
  await wait(()=>document.querySelector('dialog.adv-dialog[open] .sf-title')?.textContent.includes('King Hyena'));
  const title=await page.locator('dialog.adv-dialog[open] .sf-title').textContent();assert.match(title,/King Hyena/);
  await primary.tap({timeout:70000});
  await page.locator('#sfBeat .sf-beat-main').waitFor({state:'visible',timeout:70000});
  await page.locator('#sfBeat .sf-beat-main').tap({timeout:70000});
  await wait(()=>AdventureOldTown.run?.id==='king_hyena'&&AdventureOldTown.run.view===app.engine.arena?.fightView&&!!document.querySelector('#advGoal .adv-goal-quit'));
  const read=()=>page.evaluate(()=>{
   const st=ringfighterGame.store,g=st.game(),r=AdventureOldTown.run,v=app.engine.arena?.fightView;
   return {v:APP_VERSION.number,id:st.current().id,won:AdventureProgress.bossWon(g,'king_hyena'),boss:g.adventure.bosses.king_hyena??null,
    result:v?.match?.result?.winner??null,run:r?.id??null,ended:r?.ended??null,fightDone:r?.fightDone??null,quit:!!document.querySelector('#advGoal .adv-goal-quit'),
    map:!!document.querySelector('dialog.adv-dialog[open]'),film:StoryScenes.playing??null,stats:{maps:qaBoss.maps,records:qaBoss.records,outros:qaBoss.outros,inputs:qaBoss.inputs.slice(-4)}};
  });
  const before=await read();console.log('REAL KING HYENA BOUT',JSON.stringify(before));
  assert.equal(before.v,fs.readFileSync(path.join(ROOT,'version.js'),'utf8').match(/number:'([^']+)'/)[1]);
  assert.equal(before.id,id);assert.equal(before.run,'king_hyena');assert.equal(before.won,false);assert.equal(before.result,null);assert.equal(before.quit,true);assert.equal(before.map,false);
  const point=await page.locator('#advGoal .adv-goal-quit').boundingBox();assert.ok(point);
  const activeHit=await page.evaluate(p=>{const el=document.elementFromPoint(p.x+p.width/2,p.y+p.height/2);return {point:p,tag:el?.tagName,cls:el?.className?.baseVal??el?.className};},point);
  console.log('ACTIVE QUIT CENTER HIT',JSON.stringify(activeHit));
  const originMaps=before.stats.maps;
  if(active){
   await page.locator('#advGoal .adv-goal-quit').tap({timeout:60000});
   await wait(n=>qaBoss.maps>n,originMaps);
   const cancelled=await read();console.log('ACTUAL ACTIVE X STILL CANCELS',JSON.stringify(cancelled));assert.equal(cancelled.won,false);assert.equal(cancelled.stats.records,0);assert.equal(cancelled.map,true);assert.deepEqual(errors,[]);return;
  }
  // Lower raster load only for this already-mounted real arena interaction.
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};});
  const completed=await page.evaluate(()=>{
   const v=app.engine.arena.fightView,sp=v.careerEntry.species;
   // Existing real engine verdict path; no calling bossDone or writing save.
   v.match.finish(sp,'ko');return {species:sp,winner:v.match.result?.winner};
  });
  assert.equal(completed.winner,completed.species);
  // The ordinary frame hook is the one that sets fightDone and starts
  // the existing 1500ms boss verdict delay. Observe only; no fake timer.
  await page.waitForFunction(()=>AdventureOldTown.run?.fightDone===true,null,{timeout:12000});
  const during=await page.evaluate(p=>{
   const r=AdventureOldTown.run,q=document.querySelector('#advGoal .adv-goal-quit'),el=document.elementFromPoint(p.x+p.width/2,p.y+p.height/2),rect=q?.getBoundingClientRect(),hits=[];
   if(rect)for(let iy=1;iy<10;iy++)for(let ix=1;ix<10;ix++){
    const x=rect.left+rect.width*ix/10,y=rect.top+rect.height*iy/10,at=document.elementFromPoint(x,y);
    hits.push({x,y,quit:!!at?.closest('.adv-goal-quit'),tag:at?.tagName,cls:at?.className?.baseVal??at?.className});
   }
   const reachable=hits.find(h=>h.quit);
   return {winner:r?.view?.match?.result?.winner,ended:r?.ended,quit:!!q,hitQuit:!!el?.closest('.adv-goal-quit'),records:qaBoss.records,actualRect:rect?.toJSON(),target:{tag:el?.tagName,cls:el?.className?.baseVal??el?.className},hitSummary:[...new Set(hits.map(h=>h.tag+' '+h.cls+' '+h.quit))],reachable};
  },point);
  console.log('COMPLETED VERDICT BEFORE TAP',JSON.stringify(during));
  assert.equal(during.winner,completed.species);assert.equal(during.ended,false);assert.equal(during.records,0);
  assert.equal(during.quit,baseline);assert.equal(!!during.reachable,baseline,'baseline X must really be touch-reachable, not merely present');
  // Same actual former-X screen coordinate, no programmatically invoked handler.
  if(baseline){await page.locator('#advGoal .adv-goal-quit').tap({timeout:1200});}
  else{const measured=process.env.BOSS_VERDICT_POINT_FILE&&fs.existsSync(process.env.BOSS_VERDICT_POINT_FILE)?JSON.parse(fs.readFileSync(process.env.BOSS_VERDICT_POINT_FILE,'utf8')):null;const x=Number(measured?.x??process.env.BOSS_VERDICT_X??point.x+point.width/2),y=Number(measured?.y??process.env.BOSS_VERDICT_Y??point.y+point.height/2);await page.touchscreen.tap(x,y);}
  if(baseline){
   await wait(n=>qaBoss.maps>n,originMaps);
   await page.waitForTimeout(2200);
   const lost=await read();console.log('BASELINE COMPLETED WIN DISCARDED BY X',JSON.stringify(lost));
   assert.equal(lost.run,null);assert.equal(lost.won,false);assert.equal(lost.stats.records,0);assert.equal(lost.stats.outros,0);assert.equal(lost.map,true);
   assert.ok(lost.stats.inputs.some(v=>v.quit),'trusted touch reached actual X');
   if(process.env.BOSS_VERDICT_POINT_FILE){const hit=lost.stats.inputs.findLast(v=>v.quit);fs.writeFileSync(process.env.BOSS_VERDICT_POINT_FILE,JSON.stringify({x:hit.x,y:hit.y}));}
  }else{
   await wait(()=>AdventureProgress.bossWon(ringfighterGame.store.game(),'king_hyena')&&qaBoss.outros===1);
   const saved=await read();console.log('CANDIDATE COMPLETED WIN RETAINED',JSON.stringify(saved));
   assert.equal(saved.id,id);assert.equal(saved.won,true);assert.equal(saved.boss.wins,1);assert.equal(saved.stats.records,1);assert.equal(saved.stats.outros,1);
   assert.equal(saved.stats.maps,originMaps,'same-coordinate touch did not abort before normal outro');
   // Native player can still explicitly skip the actual outro to the normal result.
   if(await page.locator('dialog.story-scene[open] .story-hint.gr-skip').count())await page.locator('dialog.story-scene[open] .story-hint.gr-skip').tap({timeout:60000});
   await wait(n=>qaBoss.maps===n+1,originMaps);
   const after=await read();console.log('NORMAL BOSS SUMMARY AFTER OUTRO',JSON.stringify(after));
   assert.equal(after.won,true);assert.equal(after.stats.records,1);assert.equal(after.stats.outros,1);
  }
  assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED trust-tap of completed boss X discarding real engine result':'PASS completed boss result survives former-X tap; one earned boss win and normal outro');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e?.stack||e);process.exitCode=1;});

