'use strict';
// Saved Bruno replay: the film is opened through its production dispatcher;
// the Skip touch, venue handoff, dialogs and save all use the real app.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js');
const {saveKey}=require('../../adventure/free-walk/free-walk-core.js');
const mode=process.argv[2]||'failed', failures={baseline:2,failed:2,recovered:1,healthy:0}[mode];
assert.notEqual(failures,undefined);
const draw=process.env.GOTR_FULL_DRAW==='1';
(async()=>{
  const server=await serve();let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
    const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    p.setDefaultTimeout(75000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
    await store.withWrite(()=>store.create('Saved Bruno replay QA'));
    for(const step of ['dream_arrival','dream_gym_talk'])assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step})).ok);
    const id=store.current().id,pos={x:107.67,z:-114.88,ry:1.628,t:42};
    data.set(saveKey(id),JSON.stringify(pos));
    await p.addInitScript(list=>{for(const [k,v] of list)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
    await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.ringfighterGame?.store?.current()&&window.app?.engine?.coach?.anatomy&&window.StoryScenes&&window.FreeWalkTown);
    const snapshot=()=>p.evaluate(()=>{const s=ringfighterGame.store,g=s.game(),id=s.current().id;return {id,coins:s.wallet().coins,chapter:g.adventure.story,missions:g.adventure.missions,walk:JSON.parse(localStorage.getItem(FreeWalkCore.saveKey(id)))};});
    const before=await snapshot();
    await p.evaluate(({n,draw})=>{
      // Simulated builder fault: keep the actual UI, renderer ownership and
      // save system; render and compile are excluded on this software runner.
      if(!draw){app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};}
      const build=FreeWalkTown.build;
      window.storyReturnBuilds=[];
      FreeWalkTown.build=(options)=>{
        storyReturnBuilds.push(options.quality);
        if(storyReturnBuilds.length<=n)throw Error('QA: City construction unavailable after replay');
        const result=build(options);if(!draw)result.ready=async()=>true;return result;
      };
      // The completed-film replay dispatcher normally runs after the menu
      // has been dismissed. Reproduce that starting state for this fixture.
      document.querySelector('dialog.first-menu[open]')?.close();
      AdventureOldTown.playFilm({store:ringfighterGame.store},'dream_gym_talk');
    },{n:failures,draw});
    await p.locator('dialog.dream-scene[open] .dream-skip').tap();
    const modal='dialog.sf-gym-result[open]';
    if(mode==='baseline'){
      await p.waitForFunction(()=>document.querySelector('.fw-notice[data-phase=failed]')&&!document.querySelector('.sf-gym-transition[open]'));
      assert.equal(await p.locator('dialog.free-walk[open]').count(),1);
      assert.equal(await p.locator(modal).count(),0);
      assert.deepEqual(await p.evaluate(()=>storyReturnBuilds),['low']);
    }else if(mode==='failed'){
      await p.locator(modal).waitFor({state:'visible'});
      await p.locator('.sf-gym-transition[open]').waitFor({state:'hidden'});
      assert.equal(await p.locator('dialog.free-walk[open],.sf-gym-transition[open],.first-menu[open]').count(),0);
      assert.equal(await p.locator(modal).locator('.sf-beat-main').isEnabled(),true);
      assert.deepEqual(await p.evaluate(()=>storyReturnBuilds),['low','low']);
    }else{
      await p.waitForFunction(()=>FreeWalk.snapshot()?.s&&!FreeWalk.snapshot()?.busy&&!document.querySelector('.sf-gym-transition[open]'));
      assert.deepEqual(await p.evaluate(()=>storyReturnBuilds),Array(failures+1).fill('low'));
      if(draw)await p.waitForFunction(()=>FreeWalk.snapshot()?.perf.calls>0&&app.engine.renderer.domElement.closest('dialog.free-walk[open]'));
      const s=await p.evaluate(()=>FreeWalk.snapshot().s);
      assert.ok(Math.hypot(s.x-pos.x,s.z-pos.z)<.1,JSON.stringify(s));
    }
    const after=await snapshot(); delete before.walk.t;delete after.walk.t;
    assert.deepEqual(after,before,'replaying a film cannot move the player, pay twice, or change Chapter 1');
    assert.deepEqual(errors,[]);
    console.log('PASS saved Bruno replay, native Skip handoff',mode,draw?'real WebGL drawing':'render/compile suppressed',await p.evaluate(()=>storyReturnBuilds));
  }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
