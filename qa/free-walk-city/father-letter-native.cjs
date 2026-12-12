'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { CareerStore } = require('../../career-progress.js');
const { serve } = require('./serve.cjs');

(async () => {
  const server = await serve();
  const browser = await chromium.launch({ executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  const journalLocale=process.env.GOTR_JOURNAL_LOCALE||'en';
  const appleCold=process.argv.includes('--apple-cold-entry'), reloadThirty=process.argv.includes('--reload-city-thirty');
  const transient = process.argv.includes('--transient'), reloadMap=process.argv.includes('--reload-map'),
    reloadFilm=reloadThirty||process.argv.includes('--reload-film'),
    cityGl=process.argv.includes('--city-warm-graphics-recovery'),
    interruptedOpening=process.argv.includes('--interrupt-opening'),
    lostGraphics=process.argv.includes('--opening-graphics-recovery'), resume = reloadMap||process.argv.includes('--continue');
  try {
    const viewport=journalLocale==='ru'?{width:375,height:667}:{width:393,height:852};
    const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const data = new Map();
    const seed = new CareerStore({ getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,String(v)), removeItem: k => data.delete(k) });
    await seed.withWrite(() => seed.create('Disposable arrival QA'));
    // The CareerStore/data format is unchanged from 2.05. Model the save
    // left by that release after the opening but before the walk to Bruno.
    if (resume) assert.ok((await seed.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
    await page.addInitScript(({key,value,completed,appleCold,journalLocale}) => {
      localStorage.setItem('shadowbox-language',journalLocale);
      if (!localStorage.getItem(key)) localStorage.setItem(key,value);
      if(completed) localStorage.setItem('gotr.adv.intro.'+completed,'1');
      if(appleCold){
        Object.defineProperty(Navigator.prototype,'platform',{configurable:true,get:()=> 'iPhone'});
        Object.defineProperty(Navigator.prototype,'userAgent',{configurable:true,get:()=> 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit Version/26.0 Mobile Safari'});
        Object.defineProperty(Navigator.prototype,'deviceMemory',{configurable:true,get:()=>undefined});
      }
    }, { key: seed.key, value: data.get(seed.key), completed: resume ? seed.current().id : null, appleCold,journalLocale });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://localhost:' + server.address().port + '/', { timeout: 90000 });
    await page.waitForFunction(() => !!window.FreeWalk && window.app?.engine?.coach?.anatomy, null, {timeout: 120000});
    await page.evaluate(({transient,reloadFilm,reloadThirty,cityGl}) => {
      const stages=window.fatherLetterTrace=[];
      new MutationObserver(entries=>entries.forEach(m=>{
        if(m.target.matches?.('[data-cm-panel]')) {
          const stage=m.target.getAttribute('data-cm-opening')||m.oldValue;
          if(stage&&!stages.some(x=>x.stage===stage))stages.push({stage,film:DreamScenes.playing});
        }
      })).observe(document.body,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['data-cm-opening']});
      const trace = window.arrivalTrace={tries:[],storyMaps:0,builds:[],discarded:0,firstStreetDraw:null};
      const renderer=app.engine.renderer,draw=renderer.render.bind(renderer);
      const buildSet=StorySets.build;
      StorySets.build=(...args)=>{
        const set=buildSet(...args);
        if(args[2]?.openingBus){
          const dispose=set.dispose;
          set.dispose=()=>{
            let disposed=0;
            const targets=[...new Set([set.sun?.shadow?.map,set.sun?.shadow?.mapPass].filter(Boolean))];
            for(const rt of targets)rt.addEventListener('dispose',()=>disposed++);
            dispose();
            trace.openingShadow={count:targets.length,disposed,cleared:!set.sun?.shadow?.map&&!set.sun?.shadow?.mapPass,sameRenderer:renderer===app.engine.renderer};
          };
        }
        return set;
      };
      renderer.render=(scene,camera)=>{
        if(!trace.firstStreetDraw&&FreeWalk.qa.town?.scene===scene&&camera===FreeWalk.qa.camera){
          const cover=document.querySelector('dialog.free-walk[open] .fw-fade');
          trace.firstStreetDraw={covered:cover?.classList.contains('active')===true,busy:FreeWalk.snapshot().busy,
            progress:document.querySelector('.fw-town-progress')?.value};
        }
        return draw(scene,camera);
      };
      const observer = new MutationObserver(events => {
        for (const ev of events) for (const n of ev.addedNodes) if (n.matches?.('dialog.game-home')) trace.storyMaps++;
      });
      observer.observe(document.body, {childList:true});
      const open = FreeWalk.open;
      FreeWalk.open = opts => {
        trace.tries.push(opts);
        if(reloadFilm&&opts.arrivalStart){
          if(!reloadThirty)return new Promise(()=>{}); // interrupt before town prep
          const prepare=FreeWalkTown.prepare;
          FreeWalkTown.prepare=async (ms,progress)=>{
            if(typeof progress!=='function')return prepare(ms);
            FreeWalkTown.prepare=prepare;
            // Hold after real asset preparation, at the same visible 30%
            // boundary as the user's Safari recording.
            await prepare(ms,progress);progress(1);window.arrivalAtThirty=true;
            return new Promise(()=>{});
          };
        }
        return open(opts);
      };
      if(cityGl){
        trace.loss={lost:0,restored:0,protectedCover:false};
        const build=FreeWalkTown.build;
        FreeWalkTown.build=opts=>{
          const town=build(opts);
          trace.builds.push(opts.quality);
          if(trace.builds.length===1){
            trace.playerAtLoss={id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins};
            const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_lose_context');
            if(!ext) throw Error('Native WebGL loss extension is required');
            const canvas=renderer.domElement;
            canvas.addEventListener('webglcontextlost',()=>{trace.loss.lost++;trace.loss.protectedCover=document.querySelector('dialog.free-walk[open] .fw-fade')?.classList.contains('active')===true},{once:true});
            canvas.addEventListener('webglcontextrestored',()=>trace.loss.restored++,{once:true});
            const ready=town.ready.bind(town),dispose=town.destroy.bind(town);
            town.destroy=()=>{trace.discarded++;return dispose();};
            town.ready=(...a)=>{
              const pending=ready(...a);
              ext.loseContext();
              setTimeout(()=>ext.restoreContext(),750);
              return pending;
            };
          }
          return town;
        };
      }
      if (transient) {
        const build = FreeWalkTown.build;
        FreeWalkTown.build = opts => {
          const town = build(opts);
          trace.builds.push(opts.quality);
          if (trace.builds.length===1) {
            town.ready = async () => { throw Error('QA: first allocated town cannot finish warming'); };
            const destroy=town.destroy;
            town.destroy=() => { trace.discarded++; return destroy(); };
          }
          return town;
        };
      }
    }, {transient,reloadFilm,reloadThirty,cityGl});
    await page.locator('.first-menu [data-entry=adventure]').tap({timeout: 60000});
    await page.locator(resume?'.first-menu [data-adventure-action=continue]':'.first-menu [data-adventure-action=new]').tap({timeout: 60000});
    if(interruptedOpening){
      await page.waitForFunction(() => DreamScenes.debug?.phase==='play' && DreamScenes.debug.t>.25, null, {timeout:120000});
      const player=await page.evaluate(()=>{
        const id=ringfighterGame.store.current().id;
        localStorage.setItem('gotr.adv.intro.'+id,'1'); // displaced-2.22.14 marker, intentionally still present
        if (AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_arrival')) throw Error('Opening already done before simulated interruption');
        return id;
      });
      await page.reload({waitUntil:'domcontentloaded',timeout:90000});
      await page.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
      await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
      // A fresh renderer after reload has its own asset/shader warmup. A short
      // bound for opening the actual dialog catches failed Continue separately
      // from software-renderer startup time. Never advance or Skip this replay.
      const mountedAt=Date.now();
      try{
        await page.waitForFunction(() => window.DreamScenes?.playing==='dream_opening',null,{timeout:35000});
        console.log('Continue mounted the same opening film',Date.now()-mountedAt,'ms');
        await page.waitForFunction(() => window.DreamScenes?.playing==='dream_opening' && DreamScenes.debug?.phase==='play',null,{timeout:180000});
      }catch(error){
        const details=await page.evaluate(()=>({
          version:window.APP_VERSION?.number,film:window.DreamScenes?.playing,phase:window.DreamScenes?.debug?.phase,
          time:window.DreamScenes?.debug?.t,loss:window.app?.engine?.renderer?.getContext?.()?.isContextLost?.(),
          dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.className)
        }));
        throw new Error('Opening after Continue: '+JSON.stringify({elapsed:Date.now()-mountedAt,details,errors}),{cause:error});
      }
      assert.equal(await page.evaluate(()=>ringfighterGame.store.current().id),player,'Continue keeps the same player');
    }
    let graphicsPlayer=null,beforeTownReload=null;
    if(lostGraphics){
      await page.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug.t>.25,null,{timeout:150000});
      graphicsPlayer=await page.evaluate(()=>{
        const ext=app.engine.renderer.getContext().getExtension('WEBGL_lose_context');
        if(!ext)throw Error('Native graphics-loss extension is required');
        ext.loseContext();
        return {id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins};
      });
      await page.waitForFunction(()=>app.engine.renderer.getContext().isContextLost()&&document.querySelector('.dream-scene[data-graphics-lost]'),null,{timeout:15000});
      console.log('Native graphics paused; attempting explicit opening recovery');
      await Promise.all([
        page.waitForNavigation({waitUntil:'domcontentloaded',timeout:90000}),
        page.getByRole('button',{name:'Skip and reload',exact:true}).tap({timeout:15000})
      ]);
      console.log('Opening recovery reloaded the same game');
    }
    const snap = () => page.evaluate(() => ({
      scene:window.StoryScenes?.playing, phase:window.DreamScenes?.debug?.phase, time:window.DreamScenes?.debug?.t,
      city:window.FreeWalk?.snapshot(), map:!!document.querySelector('dialog.game-home[open]'), trace:window.arrivalTrace,
      step:window.FreeWalk?.storyNow()
    }));
    try {
      if (!resume && !interruptedOpening && !lostGraphics && !appleCold) {
        await page.waitForFunction(() => DreamScenes.playing==='dream_opening' && DreamScenes.debug?.phase==='play', null, {timeout: 140000});
        if(cityGl) await page.locator('dialog.dream-scene .dream-skip').tap({timeout:20000});
        else await page.evaluate(() => DreamScenes.seek(14.85)); // advance to the visible exit, do not bypass the actual cut
      }
      if(reloadFilm){
        await page.waitForFunction(thirty=>JSON.parse(sessionStorage.getItem('gotr.adventure.handoff'))?.kind==='arrival'&&arrivalTrace.tries.some(o=>o.arrivalStart)&&
          (!thirty||(window.arrivalAtThirty&&document.querySelector('.fw-town-progress')?.value===30)),reloadThirty,{timeout:65000});
        beforeTownReload=await page.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins}));
        await page.reload({waitUntil:'domcontentloaded',timeout:75000});
      }
      await page.waitForFunction(() => FreeWalk.qa.town && !FreeWalk.snapshot()?.busy && !DreamScenes.playing, null, {timeout: 150000});
    } catch (error) { throw new Error('New Game bus handoff: '+JSON.stringify(await snap()),{cause:error}); }
    const state=await snap();
    assert.equal(state.map,false);
    if(cityGl){
      assert.deepEqual(state.trace.loss,{lost:1,restored:1,protectedCover:true},JSON.stringify(state.trace));
      assert.equal(state.trace.tries.length,1,'recover the existing handoff instead of restarting it from the caller: '+JSON.stringify(state.trace));
      assert.equal(state.trace.discarded,1,'retire the interrupted town once');
      assert.deepEqual(state.trace.builds,[state.trace.builds[0],'low'],'recover once with the existing low-memory tier');
      assert.deepEqual(await page.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins})),state.trace.playerAtLoss,'same player and wallet after recovery');
      if(process.env.GOTR_RECOVERY_CAPTURE)await page.screenshot({path:process.env.GOTR_RECOVERY_CAPTURE,timeout:20000});
      console.log('CITY_WARM_GL_RECOVERY',JSON.stringify(state.trace));
    }

    if(!reloadFilm&&!interruptedOpening&&!lostGraphics){
      assert.equal(state.trace.firstStreetDraw?.covered,true,'first real street frame must be behind the cover');
      assert.equal(state.trace.firstStreetDraw.busy,true,'street inputs must wait for its first frame');
      assert.ok(state.trace.firstStreetDraw.progress<100,'loading cannot say 100% before the first street draw');
    }
    if(!reloadFilm&&!interruptedOpening&&!lostGraphics)assert.equal(state.trace.storyMaps,0,'no detached story map before or after the opening');
    assert.equal(await page.locator('dialog.first-menu[open]').count(),0,'adventure stays active');
    if(resume){assert.equal(state.trace.tries[0].resumePosition,true);assert.equal(state.trace.tries[0].arrivalStart,undefined);}
    if(lostGraphics){
      const after=await page.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,
        done:AdventureProgress.dreamDone(ringfighterGame.store.game(),'dream_arrival'),token:sessionStorage.getItem('gotr.adventure.handoff')}));
      assert.deepEqual(after,{...graphicsPlayer,done:true,token:null},'explicit skip preserves profile and wallet and consumes the arrival token');
    }
    if(beforeTownReload){
      const after=await page.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,token:sessionStorage.getItem('gotr.adventure.handoff')}));
      assert.deepEqual(after,{...beforeTownReload,token:null},'interrupted city startup resumes same profile and wallet, clears the token');
    }
    assert.equal(state.city.destination,'bruno');
    assert.equal(state.city.walk,'dream_gym_talk');
    assert.equal(state.city.ticket,'dream_gym_talk');
    assert.equal(state.city.carry,'duffel');
    const fromStop=await page.evaluate(() => {const s=FreeWalk.snapshot().s, a=FreeWalk.qa.town.targets.bus_stop; return Math.hypot(s.x-a.x,s.z-a.z);});
    assert.ok(fromStop<1,'the player starts at the bus stop: '+fromStop);
    if(!resume){
      const book=page.locator('[data-cm-panel][data-cm-father]:not([hidden])');
      await book.waitFor({timeout:30000});
      await page.waitForFunction(()=>document.querySelector('.cm-father-art')?.naturalWidth===1155&&!document.querySelector('[data-cm-panel]').hasAttribute('data-cm-opening'),null,{timeout:20000});
      const proof=await book.evaluate(panel=>{
        const p=panel.querySelector('.cm-father-page'),img=panel.querySelector('.cm-father-art'),r=panel.getBoundingClientRect();
        const save=JSON.parse(localStorage.getItem('gotr.mystery.v2.'+ringfighterGame.store.current().id));
        return {language:panel.lang,src:img.getAttribute('src'),visual:[img.naturalWidth,img.naturalHeight],height:p.clientHeight,scroll:p.scrollHeight,bottom:r.bottom,
          trace:fatherLetterTrace,found:save.found,markers:Object.keys(FreeWalk.qa.mysteryAnchors),next:FreeWalk.storyNow()?.step};
      });
      assert.equal(proof.language,journalLocale);
      assert.ok(proof.src.endsWith('father-letter-'+journalLocale+'.webp?v=22238father1'));
      assert.equal(proof.height,proof.scroll);
      assert.ok(proof.bottom<=viewport.height);
      assert.deepEqual(proof.found,['father_letter']);
      assert.ok(['father_letter','ticket','clock','ticket_end'].every(id=>!proof.markers.includes(id)));
      assert.ok(['growing','playing','revealing'].every(k=>proof.trace.some(x=>x.stage===k&&!x.film)),JSON.stringify(proof.trace));
      assert.equal(proof.next,'dream_gym_talk');
      console.log('FATHER_LETTER',JSON.stringify(proof));
      if(process.env.GOTR_JOURNAL_CAPTURE)await page.screenshot({path:process.env.GOTR_JOURNAL_CAPTURE,timeout:20000});
      await book.locator('[data-cm-close]').tap();
      await page.locator('button[data-cm-journal]').tap();
      await page.waitForFunction(()=>document.querySelector('.cm-father-art')?.naturalWidth===1155&&!document.querySelector('[data-cm-panel]').hasAttribute('data-cm-opening'),null,{timeout:20000});
      const beforeWalk=await snap();
      const continueWalk=book.locator('[data-cm-continue-walk=bruno]');
      assert.equal(await continueWalk.textContent(),{en:'Back to the street',he:'חזרה לרחוב',ru:'Вернуться на улицу'}[journalLocale]);
      assert.equal(await book.locator('[data-cm-map]').count(),0);
      await continueWalk.tap();
      await book.waitFor({state:'hidden'});
      const afterWalk=await snap();
      assert.equal(afterWalk.city.mapOpen,false,'journal never opens the city map');
      assert.equal(afterWalk.trace.storyMaps,beforeWalk.trace.storyMaps,'journal never opens an overhead map');
      assert.deepEqual(afterWalk.city.s,beforeWalk.city.s,'journal returns to exactly the same street position');
      assert.equal(afterWalk.city.headingTarget,beforeWalk.city.headingTarget,'journal does not turn the player');
      assert.equal(afterWalk.city.destination,'bruno');
      assert.equal(afterWalk.step.step,'dream_gym_talk');
      assert.equal(await page.locator('.adv-live-go:visible').count(),0,'no floating map action');
      console.log('FATHER_STREET_CONTINUE_OK');
    }
    const stick=await page.locator('dialog.free-walk .fw-pad .fw-stick').boundingBox();
    assert.ok(stick?.width&&stick?.height);
    const input=await page.context().newCDPSession(page);
    const x=stick.x+stick.width/2,y=stick.y+stick.height/2;
    const touch=(type,dy)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:y+dy,id:1}]});
    await touch('touchStart',0);
    try {
      await touch('touchMove',-Math.min(34,stick.height*.45));
      await page.waitForFunction(a=>{const q=FreeWalk.snapshot()?.s;return q&&Math.hypot(a.x-q.x,a.z-q.z)>.18},state.city.s,{timeout:16000,polling:100});
    } finally { await touch('touchEnd',0); }
    assert.equal((await snap()).step.step,'dream_gym_talk','moving does not complete Bruno’s objective');
    if(!resume){
      await page.locator('.fw-exit').tap();
      await page.waitForFunction(()=>FreeWalk.snapshot()?.mapOpen);
      await page.locator('.fw-city-map .adv-live-back').tap();
      await page.waitForFunction(()=>!FreeWalk.snapshot()?.mapOpen);
      console.log('STANDALONE_MAP_OK');
    }
    if(transient){assert.equal(state.trace.discarded,1);assert.equal(state.trace.builds.at(-1),'low');}

    if(reloadMap){
      const saved=await page.evaluate(()=>FreeWalk.snapshot().s);
      await page.locator('.fw-exit').tap();
      await page.waitForFunction(()=>FreeWalk.snapshot()?.mapOpen&&JSON.parse(sessionStorage.getItem('gotr.adventure.handoff'))?.kind==='map');
      await page.reload({waitUntil:'domcontentloaded',timeout:75000});
      await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:150000});
      const s=await page.evaluate(()=>({pos:FreeWalk.snapshot().s,next:FreeWalk.storyNow()?.step,armed:sessionStorage.getItem('gotr.adventure.handoff')}));
      assert.ok(Math.hypot(saved.x-s.pos.x,saved.z-s.pos.z)<.04,'same street position after the map was interrupted');
      assert.equal(s.next,'dream_gym_talk');assert.equal(s.armed,null);
      assert.equal(await page.locator('dialog.first-menu[open]').count(),0);
      await page.reload({waitUntil:'domcontentloaded',timeout:75000});
      await page.locator('dialog.first-menu[open]').waitFor({timeout:120000}); // the recovery token is one-shot
    }
    if(!reloadFilm&&!interruptedOpening&&!lostGraphics)assert.deepEqual(state.trace.tries.map(o=>o.quality||'default'),transient?['default','low']:appleCold?['low']:['default']);
    if(appleCold)assert.equal(await page.evaluate(()=>FreeWalk.qa.town.tier),'low','Apple cold arrival uses bounded town tier without a restart');
    if(!resume&&!reloadFilm&&!interruptedOpening&&!lostGraphics){
      const discard=state.trace.openingShadow;
      assert.ok(discard?.cleared&&discard.sameRenderer,JSON.stringify(discard));
      assert.equal(discard.disposed,discard.count,'each allocated opening shadow target is disposed before City');
    }
    assert.deepEqual(errors,[]);
    console.log(resume?'PASS Continue with completed opening':'PASS real New Game bus-to-street',transient?'with one late warmup failure and disposal':'normally',{fromStop,tries:state.trace?.tries??[],recoveredFilmReload:reloadFilm,recoveredAtThirty:reloadThirty});
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
