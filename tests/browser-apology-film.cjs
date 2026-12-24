'use strict';
// Actual Home Continue after the old bag, real DreamScenes generic set-load
// failure (not fake onDone), then native taps through existing apology dialogue.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline',skip=process.argv[4]==='skip';
const {serve}=require(path.join(ROOT,'qa/free-walk-city/serve.cjs'));
const {CareerStore}=require(path.join(ROOT,'career-progress.js')),A=require(path.join(ROOT,'adventure-progress.js'));
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Disposable Bruno apology QA'));
  for(const step of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf('dream_apology'))]){
   const m=A.missions.find(v=>v.id===step);
   const a=A.storyEvents.includes(step)?{type:'adventure',adventure:'story',step,outcome:step==='first_brick'?'lost':undefined}
    :{type:'adventure',adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}};
   const res=await store.actionAsync(a);assert.ok(res.ok,step+': '+res.error);
  }
  const id=store.current().id,coins=store.wallet().coins;
  data.set('gotr.adv.intro.'+id,'1');data.set('shadowbox-language','en');
  await page.addInitScript(items=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});for(const [k,v] of items)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(fn,arg=null)=>page.waitForFunction(fn,arg,{timeout:180000,polling:100});
  await wait(()=>window.app?.engine?.renderer&&window.FreeWalkTown&&window.FreeWalk&&window.StoryFlow&&window.ringfighterGame?.store?.current()&&window.DreamScenes&&window.StorySets);
  const read=()=>page.evaluate(()=>{
   const s=ringfighterGame.store,g=s.game(),id=s.current().id,d=document.querySelector('dialog.sf-gym-result[open]'),f=FreeWalk.snapshot();
   return {v:APP_VERSION.number,id,current:StoryFlow.state(g,1).current?.id,
    done:StoryFlow.doneOf(g,StoryFlow.find('dream_apology')),coins:s.wallet().coins,
    storyDone:g.adventure.story.done.filter(x=>x==='dream_apology').length,
    marketDone:StoryFlow.doneOf(g,StoryFlow.find('market_robber')),
    record:JSON.parse(localStorage.getItem(FreeWalkCore.walkKey(id))||'null'),city:!!f,destination:f?.destination,map:f?.mapOpen,
    dialog:!!d,dialogText:d?.querySelector('#sfBeat')?.textContent??null,film:StoryScenes.playing??null,
    stats:window.qaApology?{errors:qaApology.errors,results:qaApology.results,maps:qaApology.maps,records:qaApology.records,marketFilms:qaApology.marketFilms}:null};
  });
  await page.evaluate(({inputOnly,skip})=>{
   const q=window.qaApology={errors:0,results:[],maps:0,records:0,marketFilms:0};
   const ready=StorySets.ready;
   // Actual generic failure path in DreamScenes.load; not STORY_MAP_LOAD
   // (which already offers its own Retry). Inject only the first apology.
   StorySets.ready=function(...a){
    if(!skip&&DreamScenes.playing==='dream_apology'&&!q.errors){q.errors++;return Promise.reject(new Error('QA: temporary story set allocation failure'));}
    return ready.apply(this,a);
   };
   const play=DreamScenes.play;DreamScenes.play=function(id,opts={}){
    if(id==='dream_market_robbery')q.marketFilms++;
    if(id==='dream_apology'){const done=opts.onDone;opts={...opts,onDone:r=>{q.results.push({id:r.id,skipped:r.skipped,error:r.error??null,replaced:!!r.replaced});return done?.(r)}};}
    return play.call(this,id,opts);
   };
   const render=AdventureUI.render;AdventureUI.render=function(...a){q.maps++;return render.apply(this,a);};
   const st=ringfighterGame.store,act=st.actionAsync;st.actionAsync=function(a){if(a.type==='adventure'&&a.adventure==='story'&&a.step==='dream_apology')q.records++;return act.call(this,a);};
   if(inputOnly){app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};const build=FreeWalkTown.build;FreeWalkTown.build=function(...a){const t=build.apply(this,a);t.ready=async()=>true;return t;};}
  },{inputOnly:!!process.env.GOTR_FAIR_INPUT_ONLY,skip});
  const start=await read();console.log('SAVED NIGHT BAG PRE-APOLOGY',JSON.stringify(start));
  assert.equal(start.v,fs.readFileSync(path.join(ROOT,'version.js'),'utf8').match(/number:'([^']+)'/)[1]);
  assert.equal(start.id,id);assert.equal(start.current,'dream_apology');assert.equal(start.done,false);assert.equal(start.coins,coins);assert.equal(start.storyDone,0);
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  if(skip){
   await wait(()=>DreamScenes.playing==='dream_apology');
   await page.locator('dialog.dream-scene[open] .dream-skip').tap({timeout:70000});
  }else{
   await wait(()=>qaApology.errors===1&&qaApology.results.length===1);
   const result=await page.evaluate(()=>qaApology.results[0]);
   assert.deepEqual(result,{id:'dream_apology',skipped:true,error:'QA: temporary story set allocation failure',replaced:false});
   if(baseline){await wait(()=>StoryFlow.doneOf(ringfighterGame.store.game(),StoryFlow.find('dream_apology')));const before=await read();console.log('BASELINE AUTO-ADVANCED WITHOUT ANY INPUT',JSON.stringify(before));assert.equal(before.done,true);assert.equal(before.current,'market_robber');assert.equal(before.stats.records,1);assert.equal(before.dialog,false);}
   else{
    const dialogue=page.locator('dialog.sf-gym-result[open]'),next=dialogue.locator('#sfBeat .sf-beat-main');
    await next.waitFor({state:'visible',timeout:60000});
    await page.waitForTimeout(600);
    const first=await read();console.log('FIRST AUTHORED FALLBACK PAGE',JSON.stringify(first));
    assert.equal(first.id,id);assert.equal(first.current,'dream_apology');assert.equal(first.done,false);assert.equal(first.storyDone,0);assert.equal(first.coins,coins);
    assert.equal(first.dialog,true);assert.match(first.dialogText,/bag fell halfway through/);assert.match(first.dialogText,/chain was already worn out/);
    assert.equal(first.stats.records,0);assert.equal(first.stats.maps,0);assert.equal(first.city,false);
    await next.tap({timeout:60000});await wait(()=>document.querySelector('dialog.sf-gym-result[open] #sfBeat')?.textContent.includes('Go to Otto'));
    const second=await read();console.log('SECOND AUTHORED FALLBACK PAGE',JSON.stringify(second));
    assert.equal(second.done,false);assert.equal(second.storyDone,0);assert.equal(second.stats.records,0);assert.equal(second.city,false);
    assert.equal(second.current,'dream_apology');assert.match(second.dialogText,/Go to Otto by the market/);assert.match(second.dialogText,/new bag costs/);
    await next.tap({timeout:60000});
   }
  }
  await wait(()=>FreeWalk.qa.town&&FreeWalk.snapshot()?.destination==='market_stall'&&!FreeWalk.snapshot()?.busy).catch(async e=>{console.error('MARKET WALK',await read());throw e;});
  const final=await read();console.log('REAL MARKET WALK AFTER APOLOGY',JSON.stringify(final));
  assert.equal(final.id,id);assert.equal(final.current,'market_robber');assert.equal(final.done,true);assert.equal(final.storyDone,1);assert.equal(final.marketDone,false);assert.equal(final.coins,coins);
  assert.equal(final.record.step,'market_robber');assert.equal(final.record.phase,'walk');assert.equal(final.record.open,true);assert.equal(final.dialog,false);assert.equal(final.map,false);
  assert.equal(final.stats.records,1);assert.equal(final.stats.maps,0);assert.equal(final.stats.marketFilms,0);assert.equal(final.stats.errors,skip?0:1);
  assert.equal(final.stats.results.length,1);if(skip)assert.equal(final.stats.results[0].error,null);
  assert.deepEqual(errors,[]);
  console.log(baseline&&!skip?'REPRODUCED actual film failure auto-advancing without player input':skip?'PASS real explicit Skip preserves authored route':'PASS real renderer failure shows existing two-page gym dialogue, and only final player tap records event and starts Market walk');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e?.stack||e);process.exitCode=1;});

