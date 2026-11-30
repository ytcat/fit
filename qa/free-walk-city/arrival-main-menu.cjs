'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { CareerStore } = require('../../career-progress.js');
const { serve } = require('./serve.cjs');

(async () => {
  const server = await serve();
  const browser = await chromium.launch({ executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  const transient = process.argv.includes('--transient');
  try {
    const page = await browser.newPage({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const data = new Map();
    const seed = new CareerStore({ getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,String(v)), removeItem: k => data.delete(k) });
    await seed.withWrite(() => seed.create('Disposable arrival QA'));
    await page.addInitScript(({key,value}) => { if (!localStorage.getItem(key)) localStorage.setItem(key,value); }, { key: seed.key, value: data.get(seed.key) });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://localhost:' + server.address().port + '/', { timeout: 90000 });
    await page.waitForFunction(() => !!window.FreeWalk && window.app?.engine?.coach?.anatomy, null, {timeout: 120000});
    await page.evaluate(transient => {
      const trace = window.arrivalTrace={tries:[],storyMaps:0};
      const observer = new MutationObserver(events => {
        for (const ev of events) for (const n of ev.addedNodes) if (n.matches?.('dialog.game-home')) trace.storyMaps++;
      });
      observer.observe(document.body, {childList:true});
      const open = FreeWalk.open;
      FreeWalk.open = opts => {
        trace.tries.push(opts);
        if (transient && trace.tries.length===1 && opts.arrivalStart) return Promise.resolve(false);
        return open(opts);
      };
    }, transient);
    await page.locator('.first-menu [data-entry=adventure]').tap({timeout: 60000});
    await page.locator('.first-menu [data-adventure-action=new]').tap({timeout: 60000});
    const snap = () => page.evaluate(() => ({
      scene:window.StoryScenes?.playing, phase:window.DreamScenes?.debug?.phase, time:window.DreamScenes?.debug?.t,
      city:window.FreeWalk?.snapshot(), map:!!document.querySelector('dialog.game-home[open]'), trace:window.arrivalTrace,
      step:window.FreeWalk?.storyNow()
    }));
    try {
      await page.waitForFunction(() => DreamScenes.playing==='dream_opening' && DreamScenes.debug?.phase==='play', null, {timeout: 140000});
      await page.evaluate(() => DreamScenes.seek(14.85)); // advance to the visible exit, do not bypass the actual cut
      await page.waitForFunction(() => FreeWalk.qa.town && !FreeWalk.snapshot()?.busy && !DreamScenes.playing, null, {timeout: 150000});
    } catch (error) { throw new Error('New Game bus handoff: '+JSON.stringify(await snap()),{cause:error}); }
    const state=await snap();
    assert.equal(state.map,false);
    assert.equal(state.trace.storyMaps,0,'no detached story map before or after the opening');
    assert.equal(state.city.destination,'bruno');
    assert.equal(state.city.walk,'dream_gym_talk');
    assert.equal(state.city.ticket,'dream_gym_talk');
    assert.equal(state.city.carry,'duffel');
    const fromStop=await page.evaluate(() => {const s=FreeWalk.snapshot().s, a=FreeWalk.qa.town.targets.bus_stop; return Math.hypot(s.x-a.x,s.z-a.z);});
    assert.ok(fromStop<1,'the player starts at the bus stop: '+fromStop);
    assert.deepEqual(state.trace.tries.map(o=>o.quality||'default'),transient?['default','low']:['default']);
    assert.deepEqual(errors,[]);
    console.log('PASS real New Game bus-to-street',transient?'with one transient handoff failure':'normally',{fromStop,tries:state.trace.tries});
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
