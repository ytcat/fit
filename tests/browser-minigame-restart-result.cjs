'use strict';
// Actual Chapter 2 rooftop game, deterministic real rule-driven completion,
// genuine delayed career write, trusted Restart, no fake saved result.
// Scoped to restart while the completed result is saving.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline',fail=process.argv[4]==='fail';
const {serve}=require(path.join(ROOT,'qa/free-walk-city/serve.cjs'));
const {CareerStore}=require(path.join(ROOT,'career-progress.js')),A=require(path.join(ROOT,'adventure-progress.js')),SF=require(path.join(ROOT,'adventure/story-flow.js'));
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Disposable Rooftop Result QA'));
  const action=async a=>{const r=await store.actionAsync(a);assert.ok(r.ok,JSON.stringify(a)+': '+r.error);};
  for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,-1)]){
   const m=A.missions.find(v=>v.id===step);
   await action(A.storyEvents.includes(step)?{type:'adventure',adventure:'story',step,outcome:step==='first_brick'?'lost':['market_robber','docks_fight'].includes(step)?'won':undefined}
    :{type:'adventure',adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[2]}});
   if(step==='clean_gym')await action({type:'job',jobId:'clean_gym',stars:3});
  }
  await action({type:'adventure',adventure:'boss',bossId:'brick',won:true});
  for(const step of ['curb_footwork','clean_hands','kids_skateboard']){
   const m=A.missions.find(v=>v.id===step);await action({type:'adventure',adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[2]}});
  }
  assert.equal(SF.state(store.game(),2).current.id,'rooftop_balloons');assert.equal(store.game().adventure.missions.rooftop_balloons,undefined);
  const id=store.current().id,coins=store.wallet().coins;
  data.set('gotr.adv.intro.'+id,'1');data.set('shadowbox-language','en');data.set('gotr-scene-ch2','1');data.set('gotr.adv.route.1','1');
  await page.addInitScript(items=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low#chapter1-story',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>page.waitForFunction(fn,arg,{timeout:180000,polling:100});
  await wait(()=>window.app?.engine?.renderer&&window.AdventureOldTown&&window.StoryFlow&&window.ringfighterGame?.store?.current()&&window.StoryScenes);
  await page.evaluate(inputOnly=>{
   const q=window.qaRoof={maps:0,records:0,failures:0,oldSim:null,clicks:0};
   const render=AdventureUI.render;AdventureUI.render=function(...a){q.maps++;return render.apply(this,a);};
   const st=ringfighterGame.store,act=st.actionAsync;st.actionAsync=function(a){if(a.type==='adventure'&&a.adventure==='mission'&&a.missionId==='rooftop_balloons')q.records++;return act.call(this,a);};
   document.addEventListener('click',e=>{if(e.isTrusted&&e.target.closest('.story-retry'))q.clicks++;},true);
   if(inputOnly){app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};}
  },!!process.env.GOTR_FAIR_INPUT_ONLY);
  await wait(()=>document.querySelector('.first-menu[open]')||document.querySelector('dialog.adv-dialog[open]'));
  if(await page.locator('.first-menu[open]').count()){
   await page.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
   await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  }
  const primary=page.locator('dialog.adv-dialog[open] .sf-quest .sf-primary');
  await primary.waitFor({state:'visible',timeout:180000});
  const t=await page.locator('dialog.adv-dialog[open] .sf-title').textContent();
  if(!/Rooftop barrage/.test(t)){assert.match(await primary.textContent(),/Junior League/);await primary.tap({timeout:70000});}
  await wait(()=>document.querySelector('dialog.adv-dialog[open] .sf-title')?.textContent.includes('Rooftop barrage'));
  await primary.tap({timeout:70000});
  await page.locator('#sfBeat .sf-beat-main').waitFor({state:'visible',timeout:70000});
  await page.locator('#sfBeat .sf-beat-main').tap({timeout:70000});
  const dialog=page.locator('dialog.story-scene[data-game="rooftop_barrage"][open]'),restart=dialog.locator('.story-retry');
  await restart.waitFor({state:'visible',timeout:120000});
  await wait(()=>StoryScenes.playing==='rooftop_barrage'&&!!StoryScenes.debug?.sim&&app.engine.fightIQDemo===StoryScenes.debug&&StoryScenes.debug.intro===0);
  const read=()=>page.evaluate(()=>{
   const st=ringfighterGame.store,g=st.game(),r=StoryScenes.debug,d=document.querySelector('dialog.story-scene[data-game="rooftop_barrage"][open]'),sim=r?.sim;
   return {v:APP_VERSION.number,id:st.current().id,stored:g.adventure.missions.rooftop_balloons??null,coins:st.wallet().coins,game:StoryScenes.playing,
    done:sim?.done??null,t:sim?.t??null,oldSim:!!sim&&sim===qaRoof.oldSim,result:r?.result?.stars??null,
    card:!!d?.querySelector('.story-result'),cardText:d?.querySelector('.story-result-detail')?.textContent??null,
    disabled:d?.querySelector('.story-retry')?.disabled??null,busy:d?.getAttribute('aria-busy')??null,
    stats:{maps:qaRoof.maps,records:qaRoof.records,failures:qaRoof.failures,clicks:qaRoof.clicks}};
  });
  const started=await read();console.log('REAL ROOFTOP BARRAGE',JSON.stringify(started));
  assert.equal(started.v,fs.readFileSync(path.join(ROOT,'version.js'),'utf8').match(/number:'([^']+)'/)[1]);
  assert.equal(started.id,id);assert.equal(started.stored,null);assert.equal(started.coins,coins);assert.equal(started.disabled,false);assert.equal(started.card,false);assert.equal(started.done,false);
  // Positive active-game Restart also works (real touch, before result).
  await page.evaluate(()=>window.qaRoof.oldSim=StoryScenes.debug.sim);
  await restart.tap({timeout:60000});
  await wait(()=>StoryScenes.debug.sim!==qaRoof.oldSim);const active=await read();assert.equal(active.done,false);assert.equal(active.card,false);
  // Queue the real CareerStore commit behind the actual origin write lock.
  await page.evaluate(()=>new Promise(ready=>navigator.locks.request('ringfighter-career-v1:atomic',()=>new Promise(release=>{window.releaseRoofWrite=release;ready();}))));
  if(fail)await page.evaluate(key=>{
   const set=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){if(k===key&&typeof v==='string'&&v.includes('"rooftop_balloons":')&&!qaRoof.failures){qaRoof.failures++;throw new DOMException('Controlled unavailable storage','QuotaExceededError');}return set.call(this,k,v);};
  },store.key);
  const result=await page.evaluate(()=>{
   // Controlled, deterministic genuine game play: do not assign result,
   // health, score, stars, done, or persisted progress. Advance the live
   // BarrageTrial's actual time steps and dodge keys under its own rules.
   const t=window.qaRoof.oldSim=StoryScenes.debug.sim;let n=0;
   while(!t.done&&n++<10000){const b=t.b;if(b.state==='fly'&&t.t>=b.land-.20&&t.t<b.land&&(!t.dodge||t.dodge.t0<b.t0))t.key(t.r.keys[b.kind],true);t.step(1/120);}
   return t.result(AdventureProgress.starsFor);
  });
  assert.equal(result.finished,true);assert.equal(result.stars,3);assert.equal(result.value,12);console.log('REAL RULE-DRIVEN GOLD RESULT',JSON.stringify(result));
  // waitForFunction treats a Promise object as truthy before its boolean
  // resolves. Poll the synchronous game state first, then separately verify
  // the actual write queue via an awaited browser evaluation.
  await wait(()=>qaRoof.records===1&&StoryScenes.debug?.result?.stars===3);
  const lockDeadline=Date.now()+30000;
  let lockPending=false;
  do{
   lockPending=await page.evaluate(async()=>{const q=await navigator.locks.query();return q.pending.some(k=>k.name==='ringfighter-career-v1:atomic');});
   if(!lockPending)await page.waitForTimeout(100);
  }while(!lockPending&&Date.now()<lockDeadline);
  assert.equal(lockPending,true,'the genuine career write must be queued before the Restart touch');
  const pending=await read();console.log('GOLD RESULT WHILE REAL WRITE QUEUED',JSON.stringify(pending));
  assert.equal(pending.result,3);assert.equal(pending.done,true);assert.equal(pending.oldSim,true);assert.equal(pending.stored,null);assert.equal(pending.card,false);assert.equal(pending.coins,coins);
  assert.equal(pending.disabled,!baseline);
  const point=await restart.boundingBox();assert.ok(point);
  // Trusted same control coordinate. Candidate deliberately disables it
  // pending save. Baseline visible real Restart consumes the tap.
  if(baseline)await restart.tap({timeout:60000});else await page.touchscreen.tap(point.x+point.width/2,point.y+point.height/2);
  if(baseline)await wait(()=>StoryScenes.debug.sim!==qaRoof.oldSim&&StoryScenes.debug.result===null);
  else await page.waitForTimeout(500);
  const attempted=await read();console.log('RESTART TOUCH DURING SAVE',JSON.stringify(attempted));
  assert.equal(attempted.oldSim,!baseline);assert.equal(attempted.result,baseline?null:3);assert.equal(attempted.stored,null);assert.equal(attempted.card,false);
  assert.equal(attempted.stats.records,1);
  await page.evaluate(()=>releaseRoofWrite());
  await dialog.locator('.story-result').waitFor({state:'visible',timeout:70000});
  const after=await read();console.log('OLD RESULT AFTER SAVE',JSON.stringify(after));
  assert.equal(after.oldSim,!baseline);assert.equal(after.done,!baseline);assert.equal(after.result,baseline?null:3);assert.equal(after.card,true);
  assert.equal(after.stored?.stars??null,fail?null:3);if(fail)assert.match(after.cardText,/save/i);assert.equal(after.coins,coins);assert.equal(after.disabled,false);assert.equal(after.busy,null);assert.equal(after.stats.records,1);
  // Baseline fresh simulation really runs underneath the old result card;
  // candidate completed simulation remains frozen until deliberate Again.
  await page.waitForTimeout(700);const later=await read();assert.equal(later.card,true);
  if(baseline)assert.ok(later.t>after.t,'fresh round clock advances behind old result');
  else assert.equal(later.t,after.t);
  await dialog.locator('.story-result button').filter({hasText:/Try again/}).tap({timeout:60000});
  await wait(()=>StoryScenes.debug.result===null&&!document.querySelector('dialog.story-scene[open] .story-result')&&!StoryScenes.debug.sim.done);
  const retried=await read();console.log('NORMAL AGAIN AFTER SETTLEMENT',JSON.stringify(retried));
  assert.equal(retried.oldSim,false);assert.equal(retried.result,null);assert.equal(retried.card,false);assert.equal(retried.disabled,false);assert.equal(retried.stats.records,1);assert.equal(retried.stored?.stars??null,fail?null:3);
  assert.equal(retried.stats.maps,started.stats.maps);assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED stale Rooftop result over freshly restarted live trial':'PASS completed Rooftop result owns Restart until real save settles; normal Restart still works');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e?.stack||e);process.exitCode=1;});


