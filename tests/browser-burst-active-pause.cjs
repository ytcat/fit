// Native Chromium touch fixture for the exact production Burst HUD, BoxingInput and BoxingFight.
// node tests/browser-burst-active-pause.cjs BASE_ROOT CANDIDATE_ROOT
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const [base,candidate]=process.argv.slice(2);assert(base&&candidate,'pass baseline and candidate roots');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const lang of ['en','he','ru'])for(const [root,expected] of [[base,false],[candidate,true]]){
  const cx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await cx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;background:#20242a}#stageContainer{height:100vh;position:relative}#burstControl{position:absolute;left:130px;top:420px;min-width:108px;min-height:84px} .burst-meter svg{width:24px;height:24px} .burst-tip{position:absolute}</style><main id="stageContainer"></main>');
  for(const f of ['boxing-input.js','boxing-fight.js'])await page.addScriptTag({path:path.resolve(base,f)});
  await page.evaluate(lang=>{
   const m=new BoxingFight({seed:41,preset:'quick'}),e={coach:{species:'lion'},arena:{mode:'fight',fightView:{match:m}},targetMode:'fight',isPlaying:true,animTime:0};
   let updates=0,orders=0,clicks=0;
   window.app={lang,engine:e,setLanguage(s){this.lang=s;},updatePlayBtnText(){updates++;}};e.player=new BoxingInput(e);e.player.setEnabled(true);
   for(let i=0;i<400&&m.phase!=='round';i++)m.advance(1/60);if(m.phase!=='round')throw Error('no round');
   m.fighters.lion.action=null;m.fighters.lion.burst.charge=1;if(!m.requestBurst('lion'))throw Error('no Burst');m.burstStep('lion');
   if(m.burstState('lion').status!=='active')throw Error('no active Burst');
   const request=m.requestBurst.bind(m);m.requestBurst=a=>{orders++;return request(a);};
   document.addEventListener('click',ev=>{if(ev.isTrusted&&ev.target.closest?.('#burstControl'))clicks++;});
   window.qa={m,e,get counters(){return {updates,orders,clicks};},snapshot:()=>JSON.stringify({time:m.time,state:m.burstState('lion'),action:m.fighters.lion.action?.id,condition:m.fighters.lion.condition,events:m.events.length,orders})};
  },lang);
  await page.addScriptTag({path:path.resolve(root,'burst-ui.js')});
  const b=page.locator('#burstControl');assert(await b.isVisible());assert(await b.isDisabled(),'actual running Burst button disabled');
  const before=await page.evaluate(()=>{qa.e.isPlaying=false;burstControl.paint();return qa.snapshot();});
  assert.equal(await b.isDisabled(),!expected,lang+' active paused button state');
  assert.equal(await b.getAttribute('data-state'),'active');
  if(expected)assert.equal(await b.locator('.burst-caption').textContent(),await page.evaluate(()=>BurstUI.WORDS[app.lang].paused));
  const rect=await b.boundingBox();assert(rect&&rect.width>40&&rect.height>40);
  const touch=()=>page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
  await touch();
  const got=await page.evaluate(()=>({playing:qa.e.isPlaying,snapshot:qa.snapshot(),...qa.counters}));
  assert.equal(got.playing,expected,lang+' first physical tap resumes in candidate only');
  assert.equal(got.snapshot,before,'no extra Burst order or simulation advance on resume');
  assert.equal(got.updates,expected?1:0);assert.equal(got.clicks,expected?1:0,'trusted browser event delivered only when native button enabled');
  assert(await b.isDisabled(),'still-active Burst immediately returns to disabled');
  await touch();assert.equal(await page.evaluate(()=>qa.snapshot()),before,'second tap cannot request active Burst');
  assert.equal(await page.evaluate(()=>qa.counters.clicks),expected?1:0);
  if(expected){
   // Preserve the prior ready-pause contract from .51: resume first, then deliberate second touch.
   await page.evaluate(()=>{for(let i=0;i<500&&qa.m.burstState('lion').status==='active';i++)qa.m.advance(1/120);for(let i=0;i<500&&qa.m.burstState('lion').status==='recover';i++)qa.m.advance(1/120);qa.m.fighters.lion.burst.charge=1;qa.e.isPlaying=false;burstControl.paint();});
   assert.equal(await b.getAttribute('data-state'),'paused');assert(!await b.isDisabled());
   const s=await page.evaluate(()=>qa.snapshot());await touch();assert.equal(await page.evaluate(()=>qa.snapshot()),s);assert.equal(await b.getAttribute('data-state'),'ready');assert(!await b.isDisabled());
   await touch();assert.equal(await page.evaluate(()=>qa.counters.orders),1,'only deliberate ready tap calls model request');
  }
  assert.deepEqual(errors,[],'zero browser JS errors');
  console.log(expected?'CANDIDATE':'BASELINE',lang,JSON.stringify(got));
  await cx.close();
 }
 console.log('PASS real Chromium mobile touch: paused active Burst baseline stays paused, candidate resumes without new order and immediately disables; existing ready resume-only works; EN/HE/RU.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
