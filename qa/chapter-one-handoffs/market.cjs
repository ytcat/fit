'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium, webkit } = require('playwright');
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

function observe() {
  const samples = window.marketSamples = [];
  let previous = '', lastFilmSecond = -1;
  function inspect() {
    const movie = window.DreamScenes?.debug;
    const view = window.app?.engine?.arena?.fightView;
    const state = {
      film: movie?.id || null, phase: movie?.phase || null, bout: window.AdventureOldTown?.run?.id || null,
      opponent: view?.careerEntry?.opponentName || null, match: view?.match?.phase || null,
      dialogs: [...document.querySelectorAll('dialog[open]')].map(d => d.className),
      loader: [...document.querySelectorAll('.story-busy,.fw-notice,.gotr-loading')].filter(n => n.checkVisibility?.() && n.getBoundingClientRect().height).map(n => n.className),
      home: !!document.querySelector('.first-menu[open],.game-home[open],.adv-live-map'),
      pad: window.fighterPad?.shown || false
    };
    const key = JSON.stringify(state), second = Math.floor(movie?.t ?? -1);
    if (key !== previous || second !== lastFilmSecond) {
      samples.push({ ms: Math.round(performance.now()), ...state, filmTime: movie?.t, renderFrame: window.app?.engine?.renderer?.info.render.frame });
      previous = key;
      lastFilmSecond = second;
    }
    requestAnimationFrame(inspect);
  }
  requestAnimationFrame(inspect);
  document.addEventListener('pointerdown', ev => samples.push({ ms: Math.round(performance.now()), pointer: ev.pointerType, trusted: ev.isTrusted, target: ev.target.closest('button')?.outerHTML.slice(0, 150) }), true);
}

(async () => {
  const [engine, out, fault] = process.argv.slice(2);
  assert.ok(!fault || fault === '--fail-fight-once');
  assert.ok(['chromium', 'webkit'].includes(engine) && out, 'market.cjs chromium|webkit NEW_DIRECTORY');
  fs.mkdirSync(out);
  const report = { engine, sha: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: __dirname }).toString().trim(),
    start: new Date().toISOString(), viewport: { width: 393, height: 852 }, touch: true, checkpoints: [], errors: [] };
  const save = () => fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
  save();
  const s = await serve();
  let browser, page;
  try {
    browser = await ({ chromium, webkit })[engine].launch(engine === 'chromium' ? { executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE, args: ['--enable-unsafe-swiftshader'] } : {});
    report.version = browser.version();
    page = await browser.newPage({ viewport: report.viewport, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'en-US', deviceScaleFactor: 1 });
    page.on('pageerror', err => { report.errors.push(err.message); save(); });
    page.on('console', m => { if (['warning', 'error'].includes(m.type())) fs.appendFileSync(path.join(out, 'console.jsonl'), JSON.stringify({ at: Date.now(), level: m.type(), text: m.text() }) + '\n'); });
    page.on('requestfailed', r => fs.appendFileSync(path.join(out, 'console.jsonl'), JSON.stringify({ at: Date.now(), url: r.url(), error: r.failure() }) + '\n'));
    const url = 'http://127.0.0.1:' + s.address().port;
    await page.context().addInitScript(entries => { if (!sessionStorage.getItem('market-fixture-initialized')) {
      for (const [k,v] of entries) localStorage.setItem(k,v);
      sessionStorage.setItem('market-fixture-initialized', '1');
    } }, await preMarketSave());
    await page.addInitScript(observe);
    await page.goto(url + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
    async function wait(fn, timeout = 120000) {
      const deadline = Date.now() + timeout;
      let lastSave = 0;
      while (Date.now() < deadline) {
        if (await page.evaluate(fn)) return;
        if (Date.now() - lastSave > 5000) {
          report.samples = await page.evaluate(() => window.marketSamples);
          save(); lastSave = Date.now();
        }
        await new Promise(resolve => setTimeout(resolve, 160));
      }
      throw Error('Timeout waiting for ' + fn);
    }
    async function frame(label) {
      const from = Math.round(await page.evaluate(() => performance.now()));
      const filename = from + '-' + label + '.jpg';
      await page.screenshot({ path: path.join(out, filename), type: 'jpeg', quality: 80, timeout: 20000 });
      report.checkpoints.push({ label, from, until: Math.round(await page.evaluate(() => performance.now())), filename });
      report.samples = await page.evaluate(() => window.marketSamples);
      save();
    }
    const state = () => page.evaluate(() => {
      const store = ringfighterGame.store, game = store.game();
      return { profile: store.current().id, wallet: GameDomain.wallet(game), adventure: game.adventure };
    });
    await page.locator('.first-menu [data-entry=adventure]').tap({ timeout: 120000 });
    report.runtime = await page.evaluate(() => APP_VERSION);
    const before = await state();
    await page.locator('.first-menu [data-adventure-action=continue]').tap();
    await wait(() => window.DreamScenes?.debug?.id === 'dream_market_robbery' && DreamScenes.debug.phase === 'play', 240000);
    await frame('hazel');
    if (fault) {
      report.beforeFailure = await page.evaluate(() => ({ career: ringfighterGame.store.export(), venue: ringfighterGame.store.game().venue }));
      await page.evaluate(() => {
        const original = trainingControls.chooseTarget;
        trainingControls.chooseTarget = function(mode, ...args) {
          if (mode === 'fight') {
            trainingControls.chooseTarget = original;
            window.marketFaultAt = performance.now();
            throw Error('QA: first fight renderer initialization failed');
          }
          return original.call(this, mode, ...args);
        };
      });
      save();
    }
    await wait(() => window.DreamScenes?.debug?.t >= 17.2, 600000);
    if (fault) {
      await wait(() => window.marketFaultAt, 90000);
      await frame('initialization-failed');
      report.afterFailure = await page.evaluate(() => ({ career: ringfighterGame.store.export(), venue: ringfighterGame.store.game().venue }));
      save();
      const retry = page.locator('dialog.game-dialog.adventure-recovery[open]').getByRole('button', { name: 'Retry', exact: true });
      await retry.waitFor({ state: 'visible', timeout: 15000 });
      assert.deepEqual(report.afterFailure, report.beforeFailure, 'failed initialization preserves complete career export and venue');
      await retry.tap();
    }
    const until = Date.now() + 120000;
    while (Date.now() < until) {
      await frame('handoff');
      if (await page.evaluate(() => app.engine.arena?.fightView?.match?.phase === 'round' && window.fighterPad?.shown)) break;
    }
    await wait(() => window.AdventureOldTown?.run?.id === 'market_robber' && app.engine.arena.fightView?.match.phase === 'round' && app.engine.isPlaying && window.fighterPad?.shown);
    assert.equal(await page.evaluate(() => app.engine.arena.fightView.careerEntry.opponentName), 'Fang');
    await page.locator('#fighterPad [data-pad=straight]').tap();
    report.firstInput = await page.evaluate(() => fighterPad.log.find(v => v.control === 'straight' && v.source === 'pad'));
    assert.ok(report.firstInput?.ok, 'Fang round accepted first Straight');
    await frame('straight');
    assert.deepEqual(await state(), before);
    const start = report.samples.findIndex(row => row.film === 'dream_market_robbery');
    assert.ok(start >= 0 && !report.samples.slice(start).some(row => row.home), 'unexpected Home or map after movie started');
    assert.ok(report.samples.some(row => row.filmTime >= 18.7), 'authored ending rendered');
    assert.deepEqual(report.errors, []);
    report.outcome = 'PASS';
  } catch (err) {
    report.outcome = 'FAIL'; report.error = String(err);
    if (page && !page.isClosed()) {
      report.samples = await page.evaluate(() => window.marketSamples).catch(() => null);
      await page.screenshot({ path: path.join(out, 'stopped.jpg'), timeout: 10000 }).catch(() => {});
    }
    throw err;
  } finally {
    save(); console.log(out, report.outcome, report.error || '');
    await browser?.close(); s.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
