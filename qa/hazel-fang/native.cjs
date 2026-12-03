'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium, webkit } = require('playwright');
const { clockSummary } = require('./clock-summary.cjs');
const { serve } = require('../free-walk-city/serve.cjs');
const { CareerStore } = require('../../career-progress.js');
const progress = require('../../adventure-progress.js');
const walk = require('../../adventure/free-walk/free-walk-core.js');

async function preMarketSave() {
  const mem = new Map();
  const store = new CareerStore({
    getItem: key => mem.get(key) ?? null, setItem: (key, value) => mem.set(key, String(value)),
    removeItem: key => mem.delete(key)
  });
  const player = await store.withWrite(() => store.create('Disposable Market Handoff'));
  for (const step of ['dream_arrival', 'dream_gym_talk', 'first_brick', 'clean_gym', 'night_shadow', 'night_bag', 'dream_apology']) {
    const mission = progress.missions.find(m => m.id === step);
    let action = { adventure: 'story', step };
    if (step === 'first_brick') action.outcome = 'lost';
    if (mission) action = { adventure: 'mission', missionId: step, measured: { [mission.metric]: mission.thresholds[0] } };
    if (step === 'clean_gym') action = { adventure: 'gym-delivery', pairs: 12, play: 1 };
    assert.ok((await store.actionAsync({ type: 'adventure', ...action })).ok, step);
  }
  // Authored street position at Hazel’s counter. No location or progress writes once the page starts.
  const at = { x: 117.02, z: -70.34, ry: 0 };
  mem.set(walk.walkKey(player.id), JSON.stringify({ ...at, step: 'market_robber', phase: 'walk', open: true, t: Date.now() }));
  mem.set(walk.saveKey(player.id), walk.serialize(at));
  mem.set('gotr.active.adventure', player.id);
  mem.set('gotr.adv.intro.' + player.id, '1');
  mem.set('shadowbox-language', 'en');
  return [...mem];
}

// The wall-clock sampler runs separately from requestAnimationFrame. A long
// sample gap can include a blocked main thread; it cannot prove a frozen GPU.
function observe() {
  let frames = 0, lastFrame = 0, maxGap = 0, previous = null;
  let lost = false, watching = false, unexpectedSurface = false;
  const touched = [], peaks = {}, rows = [], losses = [];
  function raf(time) {
    if (lastFrame) maxGap = Math.max(maxGap, time - lastFrame);
    lastFrame = time; frames++;
    const film = window.DreamScenes?.debug;
    if (film) peaks[film.id] = Math.max(peaks[film.id] || 0, film.t);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);
  document.addEventListener('webglcontextlost', () => { lost = true; losses.push([performance.now(),'lost']); }, true);
  document.addEventListener('webglcontextrestored', () => { lost = false; losses.push([performance.now(),'restored']); }, true);
  document.addEventListener('pointerdown', e => touched.push({t:performance.now(), type:e.pointerType,
    trusted:e.isTrusted, control:e.target.closest('button')?.dataset.pad || e.target.className}), true);
  const checkSurface = () => {
    if (window.DreamScenes?.playing === 'dream_market_robbery') watching = true;
    if (watching && document.querySelector('.first-menu[open],.game-home[open],.adv-live-map,.fw-city-map:not([hidden])')) unexpectedSurface = true;
  };
  new MutationObserver(checkSurface).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden']});
  function sample() {
    checkSurface();
    const d = window.DreamScenes?.debug, renderer = window.app?.engine?.renderer;
    const draw = renderer?.info.render.frame ?? 0, now = Math.round(performance.now());
    const glLost = lost || !!renderer?.getContext()?.isContextLost();
    const row = {ms:now, film:d?.id ?? null, t:d?.t ?? null, phase:d?.phase ?? null,
      ack:d?.ack, line:d?.lineIndex, waiting:!!d?.waiting, clock:d?.clock, frames, draw,
      gapMs:Math.round(maxGap), hidden:document.hidden, lost:glLost};
    const same = d && previous?.film === d.id;
    if (!d) row.state = 'outside film';
    else if (glLost) row.state = 'graphics context lost';
    else if (document.hidden) row.state = 'page hidden';
    else if (d.phase === 'load') row.state = 'loading';
    else if (d.waiting) row.state = 'awaiting dialogue tap';
    else if (!same) row.state = 'film started';
    else if (previous.t === d.t) row.state = draw === previous.draw ? 'clock and draws stationary' : 'clock stationary with draws';
    else row.state = 'advancing';
    rows.push(row); previous=row;maxGap=0;
  }
  setInterval(sample,750);
  window.hazelAudit = () => ({rows,touched,peaks,losses,unexpectedSurface});
}

(async () => {
  const [engine,out] = process.argv.slice(2);
  assert.ok(['chromium','webkit'].includes(engine) && out, 'native.cjs chromium|webkit NEW_DIRECTORY');
  fs.mkdirSync(out);
  const report = {sha:execFileSync('git',['rev-parse','HEAD'],{cwd:__dirname,encoding:'utf8'}).trim(),
    engine, physical:false, start:new Date().toISOString(), viewport:{width:393,height:852}, actions:[], checkpoints:[], errors:[]};
  const save = () => fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  save();
  const server = await serve();
  let browser,page;
  try {
    browser = await ({chromium,webkit})[engine].launch(engine==='chromium' ? {
      executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader']} : {});
    report.browser=browser.version(); report.playwright=require('playwright/package.json').version;
    page=await browser.newPage({viewport:report.viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1,locale:'en-US'});
    page.on('pageerror', e => { report.errors.push(e.message); save(); });
    page.on('crash', () => { report.errors.push('page crash'); save(); });
    page.on('console', m => { if (m.type()==='error'||m.type()==='warning') fs.appendFileSync(path.join(out,'console.jsonl'),JSON.stringify([Date.now(),m.type(),m.text()])+'\n'); });
    await page.addInitScript(entries => {
      if (!sessionStorage.getItem('qa-initialized')) {
        for(const [k,v] of entries) localStorage.setItem(k,v);
        sessionStorage.setItem('qa-initialized','1');
      }
    },await preMarketSave());
    await page.addInitScript(observe);
    await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
    const persist = async () => {report.audit=await page.evaluate(()=>window.hazelAudit());save();};
    async function wait(fn, timeout=180000, arg=null) {
      const start=Date.now(); let saved=0;
      while(Date.now()-start<timeout) {
        if(await page.evaluate(fn,arg))return;
        if(Date.now()-saved>5000){await persist();saved=Date.now();}
        await new Promise(r=>setTimeout(r,200));
      }
      throw Error('Timeout waiting for '+fn);
    }
    async function frame(name) {
      const ms=Math.round(await page.evaluate(()=>performance.now()));
      report.checkpoints.push({name,ms});await persist();
      await page.screenshot({path:path.join(out,ms+'-'+name+'.jpg'),type:'jpeg',quality:80,timeout:60000});
    }
    const state = () => page.evaluate(() => {
      const store=ringfighterGame.store;
      return {profile:store.current().id,coins:store.wallet().coins,adventure:store.game().adventure};
    });
    await page.locator('.first-menu [data-entry=adventure]').tap({timeout:120000});
    report.runtime=await page.evaluate(()=>APP_VERSION);const before=await state();
    await page.locator('.first-menu [data-adventure-action=continue]').tap();
    await wait(()=>window.DreamScenes?.debug?.id==='dream_market_robbery'&&DreamScenes.debug.phase==='play',300000);
    await frame('robbery');
    for (const second of [6,12]) {
      await wait(second=>window.DreamScenes?.debug?.t>=second || window.AdventureOldTown?.run?.id==='market_robber',900000,second);
      await frame('robbery-'+second);
    }
    await wait(()=>window.DreamScenes?.debug?.t>=17 || window.AdventureOldTown?.run?.id==='market_robber',900000);
    await frame('robbery-ending');
    await wait(()=>window.AdventureOldTown?.run?.id==='market_robber'&&app.engine.arena?.fightView?.match.phase==='round'&&app.engine.isPlaying&&window.fighterPad?.shown);
    assert.equal(await page.evaluate(()=>app.engine.arena.fightView.careerEntry.opponentName),'Fang');
    await page.locator('#fighterPad [data-pad=straight]').tap();
    report.firstPunch=await page.evaluate(()=>fighterPad.log.find(v=>v.control==='straight'&&v.source==='pad'&&v.ok));
    assert.ok(report.firstPunch,'Fang accepted native Straight');
    assert.deepEqual(await state(),before);
    await frame('fang');
    assert.ok(report.audit.peaks.dream_market_robbery>=18.7,'robbery reached authored final shot');
    assert.ok(report.audit.touched.some(e=>e.trusted&&e.type==='touch'&&e.control==='straight'));
    report.afterBout=await require('./play-bout.cjs')({page,report,save,persist,frame,wait,state,before});
    await persist();
    assert.equal(report.audit.unexpectedSurface,false,'unrequested Home or map');
    assert.deepEqual(report.errors,[]);
    assert.equal(report.afterBout.status,'PASS',report.afterBout.reason);
    report.outcome=report.afterBout.status;
  } catch(e) {
    report.outcome='FAIL'; report.error=String(e);
    if(page&&!page.isClosed())report.audit=await page.evaluate(()=>window.hazelAudit()).catch(()=>report.audit);
    throw e;
  } finally {
    if(report.audit)report.clockSummary=clockSummary(report.audit);
    save();console.log(JSON.stringify({sha:report.sha,browser:report.browser,outcome:report.outcome,checkpoints:report.checkpoints,
      firstPunch:report.firstPunch,clocks:report.clockSummary,context:report.audit?.losses,
      homeOrMap:report.audit?.unexpectedSurface,bout:report.afterBout && {
        status:report.afterBout.status,outcome:report.afterBout.outcome,checkpoint:report.afterBout.checkpoint,
        reason:report.afterBout.reason,touches:report.afterBout.touches.length,returnTo:report.afterBout.timeline.at(-1),
        receipts:report.afterBout.after?.receipts.length,walletBefore:report.afterBout.before?.wallet.coins,
        walletAfter:report.afterBout.after?.wallet.coins,rewardPeak:report.afterBout.reward?.maxTime
      },error:report.error}));
    await browser?.close();server.closeAllConnections();server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
