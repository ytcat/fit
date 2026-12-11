'use strict';
// Manual Continue from the installed mobile menu; deliberately fail one City
// build or first full frame. Saving, dialogs, ownership and taps are real.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js');
const {saveKey}=require('../../adventure/free-walk/free-walk-core.js');
const mode=process.argv[2]||'one';
const firstFrame=process.argv.includes('--frame');
const full=process.argv.includes('--draw');
const lang=process.argv.includes('--he')?'he':process.argv.includes('--ru')?'ru':'en';
const repeat=mode==='twice'?2:1,baseline=mode==='baseline',back=mode==='back',lost=mode==='lost';
const viewport=process.argv.includes('--landscape')?{width:568,height:320}:{width:393,height:852};
(async()=>{
  const server=await serve();let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
    const p=await browser.newPage({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    p.setDefaultTimeout(75000);const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.message)});
    if(process.env.GOTR_RECOVERY_DEBUG){p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log('BROWSER',m.text().slice(0,200));});p.on('requestfailed',q=>console.log('BLOCKED',q.url(),q.failure()));}
    const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
    await store.withWrite(()=>store.create('City Scene Startup QA'));
    assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
    const id=store.current().id,pos={x:107.67,z:-114.88,ry:1.628,t:42};
    data.set(saveKey(id),JSON.stringify(pos));
    await p.addInitScript(({entries,l})=>{for(const [k,v] of entries)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);localStorage.setItem('shadowbox-language',l);},{entries:[...data],l:lang});
    await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.ringfighterGame?.store?.current()&&window.app?.engine?.coach?.anatomy&&window.FreeWalkTown);
    const snapshot=()=>p.evaluate(()=>{const s=ringfighterGame.store,g=s.game(),id=s.current().id;return {id,coins:s.wallet().coins,chapter:g.adventure.story,missions:g.adventure.missions,walk:localStorage.getItem(FreeWalkCore.saveKey(id))};});
    const before=await snapshot();
    await p.evaluate(({n,first,full})=>{
      const r=app.engine.renderer,oldDraw=r.render,build=FreeWalkTown.build;
      window.cityTryProof={builds:0,sceneFails:0,disposed:0,origin:app.engine.stage.parentElement,originalFit:app.engine.fitCameraToModel};
      if(!full)r.compile=()=>{};
      r.render=function(s,c){
        const q=cityTryProof,live=FreeWalk.qa.town;
        if(first&&live?.scene===s&&FreeWalk.snapshot()?.busy&&q.sceneFails<n){
          q.sceneFails++;throw Error('QA: City first full frame unavailable');
        }
        if(full)return oldDraw.call(this,s,c);
      };
      FreeWalkTown.build=function(o){
        cityTryProof.builds++;
        if(!first&&cityTryProof.builds<=n)throw Error('QA: City scene construction unavailable');
        const t=build.call(this,o),dispose=t.dispose;
        t.dispose=function(...args){cityTryProof.disposed++;return dispose.apply(this,args);};
        if(!full)t.ready=async()=>true;
        return t;
      };
    },{n:repeat,first:firstFrame,full});
    await p.locator('.first-menu[open] [data-entry=adventure]').tap();
    await p.locator('.first-menu[open] [data-adventure-action=continue]').tap();
    if(process.env.GOTR_RECOVERY_DEBUG){await p.waitForTimeout(3000);console.log('STATE',await p.evaluate(()=>({open:[...document.querySelectorAll('dialog[open]')].map(e=>[e.className,e.innerText.slice(0,230)]),snap:FreeWalk.snapshot()?.town?.build,notice:document.querySelector('.fw-notice')?.dataset.phase,cityTry:cityTryProof.builds,map:!!GlorylandMap?.build})).catch(e=>e.message));}
    const d=p.locator('dialog.free-walk[open]'), retry=d.locator('.fw-map-retry'), exit=d.locator('.fw-map-back');
    if(baseline){
      await p.locator('dialog.adv-town-open[open]').waitFor({state:'visible'});
      assert.equal(await d.count(),0);assert.equal(await retry.isVisible(),false);assert.equal(await exit.isVisible(),false);
      assert.equal(await p.evaluate(()=>cityTryProof.builds),1);assert.deepEqual(await snapshot(),before);
      assert.deepEqual(errors,[]);
      console.log('REPRO manual Continue: scene failure redirects immediately to Adventure map without Retry',firstFrame?'first frame':'builder');return;
    }
    const choice=async attempt=>{
      await d.locator('.fw-notice[data-phase=cityUnavailable]').waitFor({state:'visible'});
      assert.equal(await p.evaluate(()=>cityTryProof.builds),attempt,'one real startup per user tap, no automatic loop');
      assert.deepEqual(await snapshot(),before,'failed start does not move/pay/advance');
      assert.equal(await d.evaluate(e=>getComputedStyle(e).direction),'ltr');
      assert.equal(await retry.textContent(),{en:'Retry city',he:'לטעון שוב',ru:'Загрузить снова'}[lang]);
      for(const btn of [retry,exit]){const b=await btn.boundingBox();assert.ok(b.height>=44&&b.y>=0&&b.y+b.height<=viewport.height&&b.x>=0&&b.x+b.width<=viewport.width);}
    };
    await choice(1);
    if(process.env.GOTR_CITY_RECOVERY_SHOT)await p.screenshot({path:process.env.GOTR_CITY_RECOVERY_SHOT});
    if(lost||mode==='restore'){
      await p.evaluate(()=>{const ext=app.engine.renderer.getContext().getExtension('WEBGL_lose_context');if(!ext)throw Error('real context loss unavailable');window.cityTryExt=ext;ext.loseContext();});
      await d.locator('.fw-notice[data-phase=lost]').waitFor({state:'visible'});
      assert.equal(await retry.isVisible(),false);assert.equal(await exit.isVisible(),true);
      if(mode==='restore'){
        await p.waitForTimeout(300);
        await p.evaluate(()=>cityTryExt.restoreContext());
        await d.locator('.fw-notice[data-phase=cityUnavailable]').waitFor({state:'visible'});
        assert.equal(await retry.isVisible(),true);assert.equal(await exit.isVisible(),true);
      }
    }
    if(back||lost){
      await exit.tap();await p.locator('.first-menu[open]').waitFor({state:'visible'});
      assert.deepEqual(await snapshot(),before);
      const q=await p.evaluate(()=>({playing:FreeWalk.playing,stage:app.engine.stage.parentElement===cityTryProof.origin,fit:app.engine.fitCameraToModel===cityTryProof.originalFit,builds:cityTryProof.builds,disposed:cityTryProof.disposed}));
      assert.deepEqual(q,{playing:false,stage:true,fit:true,builds:1,disposed:firstFrame?1:0});
    }else{
      await retry.tap();
      if(repeat===2){await p.waitForFunction(()=>cityTryProof.builds===2);await choice(2);await retry.tap();}
      await p.waitForFunction(()=>FreeWalk.snapshot()?.town&&!FreeWalk.snapshot()?.busy&&document.querySelector('.fw-notice').hidden);
      assert.equal(await d.count(),1);
      const [proof,sp]=await p.evaluate(()=>[{builds:cityTryProof.builds,disposed:cityTryProof.disposed,frameFailures:cityTryProof.sceneFails},FreeWalk.snapshot()]);
      assert.deepEqual(proof,{builds:repeat+1,disposed:firstFrame?repeat:0,frameFailures:firstFrame?repeat:0});
      assert.ok(Math.hypot(sp.s.x-pos.x,sp.s.z-pos.z)<.1&&Math.abs(sp.s.ry-pos.ry)<.002,JSON.stringify(sp.s));
      if(full)await p.waitForFunction(()=>FreeWalk.snapshot()?.perf.calls>0&&app.engine.renderer.domElement.closest('dialog.free-walk[open]'));
      const {walk:old,...prior}=before,{walk:now,...current}=await snapshot();
      assert.deepEqual(current,prior);const a=JSON.parse(old),b=JSON.parse(now);delete a.t;delete b.t;assert.deepEqual(b,a);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS actual mobile Continue startup recovery',JSON.stringify({mode,firstFrame,draw:full,lang,viewport}));
  }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
