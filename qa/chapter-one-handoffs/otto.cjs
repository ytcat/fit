// Run from a clean candidate: node qa/chapter-one-handoffs/otto.cjs chromium NEW_OUT [--fail-town]
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { CareerStore } = require('../../career-progress.js');
const Adventure = require('../../adventure-progress.js');
const Walk = require('../../adventure/free-walk/free-walk-core.js');
const { serve, root } = require('../free-walk-city/serve.cjs');

const [engine, out, variant] = process.argv.slice(2);
assert.ok(['chromium','webkit'].includes(engine) && out && (!variant || variant === '--fail-town'),
  'Usage: otto.cjs chromium|webkit NEW_OUT [--fail-town]');
fs.mkdirSync(out);
const started = Date.now();
const log = (event, data = {}) => {
  const line = JSON.stringify({ at: new Date().toISOString(), ms: Date.now()-started, event, ...data });
  fs.appendFileSync(path.join(out, 'events.jsonl'),line+'\n');
  console.log(line);
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function prePurchaseSave() {
  const mem = new Map();
  const store = new CareerStore({ getItem:k=>mem.get(k)??null, setItem:(k,v)=>mem.set(k,String(v)), removeItem:k=>mem.delete(k) });
  const profile = await store.withWrite(() => store.create('Disposable Otto QA'));
  for (const step of ['dream_arrival', 'dream_gym_talk', 'first_brick', 'clean_gym', 'night_shadow', 'night_bag', 'dream_apology', 'market_robber']) {
    const mission = Adventure.missions.find(m => m.id === step);
    const request = step === 'clean_gym' ? { adventure:'gym-delivery', pairs:12, play:1 } :
      mission ? { adventure:'mission', missionId:step, measured:{[mission.metric]:mission.thresholds[0]} } :
        { adventure:'story', step, outcome:step === 'first_brick' ? 'lost' : step === 'market_robber' ? 'won' : undefined };
    assert.ok((await store.actionAsync({type:'adventure',...request})).ok,step);
  }
  const pos = {x:181.2, z:-53.06, ry:0};
  mem.set(Walk.walkKey(profile.id),JSON.stringify({step:'buy_heavy_bag',phase:'walk',open:false,...pos,t:Date.now()}));
  mem.set(Walk.saveKey(profile.id),Walk.serialize(pos));
  mem.set('gotr.active.adventure',profile.id);
  mem.set('gotr.adv.intro.'+profile.id,'1');
  mem.set('shadowbox-language','en');
  return { entries:[...mem], id:profile.id };
}

function browserObserver() {
  // Sample UI ownership and completed draw calls. All reads follow the application's normal renderer.
  const audit = window.ottoAudit = { changes:[], touches:[] };
  let last = '';
  const sample = () => {
    const film = window.DreamScenes?.playing || null;
    const walk = window.FreeWalk?.playing;
    const notice = document.querySelector('.free-walk[open] .fw-notice:not([hidden])');
    const state = {
      film, street:!!walk, notice: notice?.textContent?.replace(/\d+%/g,'')?.trim() || null,
      home:!!document.querySelector('.first-menu[open],.game-home[open],.adv-live-map,.fw-city-map'),
      dialog:document.querySelector('dialog[open]:last-of-type')?.className || null
    };
    const key = JSON.stringify(state);
    if (last !== key) { audit.changes.push({t:performance.now(),...state}); last=key; }
  };
  new MutationObserver(sample).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden']});
  document.addEventListener('pointerdown', ev => audit.touches.push({t:performance.now(),type:ev.pointerType,trusted:ev.isTrusted,target:ev.target.className}),true);
}

function current() {
  const st = ringfighterGame.store, snapshot = window.FreeWalk?.snapshot();
  return {
    time:performance.now(), version:APP_VERSION.number, profile:st.current().id, coins:st.wallet().coins,
    adventure:st.game().adventure, next:window.FreeWalk?.storyPlan()?.step,
    film:window.DreamScenes?.playing || null, phase:window.DreamScenes?.debug?.phase || null,
    t:window.DreamScenes?.debug?.t, bought:window.DreamScenes?.debug?.bought,
    walk:JSON.parse(localStorage.getItem(FreeWalkCore.walkKey(st.current().id))),
    street:snapshot && {s:snapshot.s,busy:snapshot.busy,carry:snapshot.carry,goal:snapshot.goal,story:snapshot.story,calls:snapshot.perf.calls},
    dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.className),
  };
}

async function drawTrace(page) {
  // Observe the first default-framebuffer street submission, and loader ownership at that instant.
  await page.evaluate(() => {
    const renderer = app.engine.renderer, original = renderer.render;
    renderer.render = function(scene,...args) {
      const value = original.call(this,scene,...args);
      if (!ottoAudit.firstDraw && !this.getRenderTarget() && window.DreamScenes?.playing !== 'dream_otto_shop'
          && FreeWalk.qa.town?.scene === scene && FreeWalk.snapshot().carry === 'heavybag') {
        ottoAudit.firstDraw = {t:performance.now(),calls:this.info.render.calls,notice:!!document.querySelector('.free-walk[open] .fw-notice:not([hidden])')};
        renderer.render = original;
      }
      return value;
    };
  });
}

async function run() {
  const seed = await prePurchaseSave();
  const server = await serve();
  let browser, page, session, capturing = false, frames = 0;
  const commit = execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  log('start',{commit,engine,variant:variant||'normal',viewport:[393,852],mobile:true,physical:false});
  try {
    browser = await require('playwright')[engine].launch(engine === 'chromium' ? {
      executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']
    } : {});
    const context = await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,locale:'en-US'});
    await context.addInitScript(({entries,id})=>{
      if(!localStorage.getItem('gotr.adv.intro.'+id))for(const [k,v] of entries)localStorage.setItem(k,v);
    },seed);
    await context.addInitScript(browserObserver);
    page = await context.newPage();
    const errors = [];
    page.on('pageerror',e=>{errors.push(e.message);log('pageerror',{error:e.message});});
    page.on('console',c=>{if(c.type()==='error'||/free walk|story walk/.test(c.text()))log('console',{text:c.text().slice(0,500)});});
    page.on('requestfailed',r=>log('requestfailed',{url:new URL(r.url()).pathname,error:r.failure()?.errorText}));
    page.on('crash',()=>log('crash'));
    const until = (predicate,timeout=120000) => page.waitForFunction(predicate,null,{timeout,polling:220});
    const shot = async name => { const time = await page.evaluate(()=>performance.now()); await page.screenshot({path:path.join(out,name+'.png'),timeout:30000});log('screenshot',{name,t:time}); };
    await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
    log('browser',{version:browser.version(),playwright:require('playwright/package.json').version});
    await until(()=>window.FreeWalk?.available()&&window.ringfighterGame?.store.current());
    await page.locator('.first-menu [data-entry=adventure]').tap();
    await page.locator('.first-menu [data-adventure-action=continue]').tap();
    await until(()=>window.DreamScenes?.playing==='dream_otto_shop',240000);
    log('shop',await page.evaluate(current));
    await drawTrace(page);
    if(engine==='chromium'){
      session=await context.newCDPSession(page);
      session.on('Page.screencastFrame',async f=>{
        await session.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});
        if(!capturing)return;
        const stamp=Math.round(f.metadata.timestamp*1000);
        fs.writeFileSync(path.join(out,`frame-${stamp}-${++frames}.jpg`),Buffer.from(f.data,'base64'));
      });
    }
    let bought, lastTick=-1;
    const deadline=Date.now()+35*60*1000;
    while(Date.now()<deadline){
      const s=await page.evaluate(()=>{
        const d=DreamScenes.debug;
        return {film:DreamScenes.playing,t:d?.t,line:d?.lineIndex,waiting:d?.waiting,
          buy:!!document.querySelector('.dream-buy:not([hidden])'),bought:d?.bought};
      });
      if(s.film!=='dream_otto_shop')break;
      if(s.t>=lastTick+2){log('film',s);lastTick=s.t;}
      if(s.buy) {
        await page.locator('.dream-buy').tap();
        await until(()=>DreamScenes.debug?.bought===true);
        bought=await page.evaluate(current);log('bought',bought);
        if(variant)await page.evaluate(()=>{
          const build=FreeWalkTown.build;
          FreeWalkTown.build=function(...args){FreeWalkTown.build=build;window.ottoAudit.injected=performance.now();throw Error('QA: street initialization failed once');};
        });
      }else if(s.waiting){
        await page.touchscreen.tap(176,401);
        log('dialogue-tap',{line:s.line,t:s.t});
      }
      if(s.t>=37&&!capturing){
        capturing=true;
        if(session)await session.send('Page.startScreencast',{format:'jpeg',quality:75,everyNthFrame:1});
        await shot('last-shot');
      }
      await wait(300);
    }
    assert.ok(bought,'Purchase reached before film end');
    assert.ok(capturing,'Final authored shot reached');
    log('film-ended',await page.evaluate(current));
    if(variant){
      await until(()=>window.ottoAudit.injected && (DreamScenes.playing==='dream_new_bag'||
        [...document.querySelectorAll('button')].some(b=>b.textContent.trim().toLowerCase()==='retry'&&b.getClientRects().length)));
      const result=await page.evaluate(current);
      log('initialization-failure',result);await shot('initialization-failure');
      assert.equal(result.film,null,'an initialization error must not deliver the bag at Bruno');
      assert.notEqual(result.walk?.phase,'arrived','failed initialization must not mark Bruno reached');
      assert.deepEqual(result.adventure,bought.adventure);assert.equal(result.coins,bought.coins);
      await page.getByRole('button',{name:'Retry',exact:true}).tap();
    }
    await until(()=>FreeWalk.qa.town && !FreeWalk.snapshot().busy && ottoAudit.firstDraw,180000);
    const ready=await page.evaluate(current);
    log('street-ready',ready);await shot('street-ready');
    assert.equal(ready.street.carry,'heavybag');assert.equal(ready.street.story,'bruno');assert.equal(ready.next,'bag_drill');
    assert.equal(ready.profile,seed.id);assert.equal(ready.coins,bought.coins);assert.deepEqual(ready.adventure,bought.adventure);
    if(!session)throw Error('This Playwright WebKit backend exposes touchscreen tap only; a held drag to Bruno needs a physical iPhone.');
    await walkToBruno(page,session,async distance=>{
      log('first-delivered-drag',{distance,observed:await page.evaluate(current)});await shot('first-movement');
      capturing=false;await session.send('Page.stopScreencast');
    });
    await until(()=>DreamScenes.playing==='dream_new_bag' && DreamScenes.debug?.phase==='play');
    log('bruno',await page.evaluate(current));await shot('bruno');
    assert.deepEqual(errors,[]);
    const audit=await page.evaluate(()=>ottoAudit);
    const from=audit.changes.findIndex(e=>e.film==='dream_otto_shop');
    assert.ok(from>=0 && !audit.changes.slice(from).some(e=>e.home),'unexpected Home or map after shop entry');
    assert.ok(audit.touches.some(e=>e.type==='touch'&&e.trusted&&/(fw-stick|fw-pad|fw-knob|fw-glow)/.test(e.target)),'trusted stick input');
    log('pass',{frames});
  } catch(error) {
    log('failure',{error:String(error)});
    if(page&&!page.isClosed()){
      await page.screenshot({path:path.join(out,'failure.png'),timeout:10000}).catch(()=>{});
      log('last-checkpoint',await page.evaluate(current).catch(()=>({})));
    }
    throw error;
  } finally {
    if(page&&!page.isClosed())fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(await page.evaluate(()=>window.ottoAudit).catch(()=>({})),null,2));
    await browser?.close();server.close();
  }
}

// Only the pedestrian grid and current position are read. Each movement uses a browser-delivered touch gesture.
async function walkToBruno(page,session,onFirstMove) {
  const pad=await page.locator('.fw-stick').first().boundingBox();
  assert.ok(pad);
  const center={x:pad.x+pad.width/2,y:pad.y+pad.height/2};
  const touch=(type,p)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:1,radiusX:5,radiusY:5}]:[]});
  const first=await page.evaluate(()=>FreeWalk.snapshot().s);
  let moved=false,stalled=0;
  const deadline=Date.now()+45*60*1000;
  while(Date.now()<deadline){
    const point=await page.evaluate(()=>{
      const s=FreeWalk.snapshot(),town=FreeWalk.qa.town;
      if(!s||!town||s.launched)return null;
      // Cache the pure pathfinding result in test state. Recalculate only when the real walk leaves its route.
      const a=window.ottoAudit;
      a.planner ||= FreeWalkNav.planner(town.grid,town.roads);
      let guide=a.route&&FreeWalkNav.guide(town.grid,a.route,s.s);
      if(!guide?.next||guide.off>2.5){
        a.route=a.planner.find(s.s,town.targets.bruno);
        guide=FreeWalkNav.guide(town.grid,a.route,s.s);
      }
      if(!guide?.next&&!guide?.arrived)throw Error('No walkable direction to Bruno');
      const next=guide.next||town.targets.bruno,dx=next.x-s.s.x,dz=next.z-s.s.z;
      return {s:s.s,dx,dz,yaw:s.yaw,remaining:guide.remaining};
    });
    if(!point)break;
    const {dx,dz,yaw}=point,length=Math.hypot(dx,dz);
    const h=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/length;
    const v=(-dx*Math.sin(yaw)-dz*Math.cos(yaw))/length;
    await touch('touchStart',center);
    try{
      await touch('touchMove',{x:center.x+60*h,y:center.y-60*v});
      await page.waitForFunction(({s,length})=>{
        const p=FreeWalk.snapshot()?.s;
        return !p||Math.hypot(p.x-s.x,p.z-s.z)>=Math.min(3.0,Math.max(.25,length*.64));
      },{s:point.s,length},{timeout:9000,polling:160}).catch(e=>{if(e.name!=='TimeoutError')throw e;});
    }finally{await touch('touchEnd');}
    const s=await page.evaluate(()=>FreeWalk.snapshot()?.s || null);
    if(!s)break;
    const travel=Math.hypot(s.x-point.s.x,s.z-point.s.z);
    log('walk',{position:s,remaining:+point.remaining.toFixed(2),travel:+travel.toFixed(2)});
    stalled=travel<.12?stalled+1:0;assert.ok(stalled<4,'four delivered thumb strokes failed to move the fighter');
    const distance=Math.hypot(s.x-first.x,s.z-first.z);
    if(!moved&&distance>.15){moved=true;await onFirstMove(distance);}
  }
  assert.ok(moved,'first touch changed player position');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
