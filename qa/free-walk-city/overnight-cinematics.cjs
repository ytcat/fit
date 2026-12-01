'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('./serve.cjs');
(async () => {
  const server = await serve();
  const browser = await chromium.launch({ executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  try {
    const p = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const wait = (f, a) => p.waitForFunction(f, a, { timeout: 180000, polling: 120 });
    await p.addInitScript(() => localStorage.setItem('gotr.adv.nointro','1'));
    await p.goto('http://127.0.0.1:' + server.address().port + '/?qa=overnight');
    await wait(() => window.DreamScenes && window.ringfighterGame?.store?.current() && window.app?.engine?.career?.editPlayerName);
    await p.evaluate(() => app.engine.career.editPlayerName('Overnight QA'));
    await wait(() => app.engine.coach?.anatomy);
    const proofs = process.argv[2];
    if (proofs) fs.mkdirSync(proofs, { recursive: true });
    for (const [id, lang, marks] of [
      ['dream_fair_invite', 'he', [[1.2, 'קח ערב חופשי'],[3.1,'מחר יש לך קרב חשוב']]],
      ['dream_fair_departure', 'ru', [[.5, ''],[2.5,'пора спать']]],
      ['dream_morning_rematch', 'en', [[1.1, ''],[4.23,''],[6.25,''],[8.0,'warm-up']]]
    ]) {
      await p.evaluate(([id, lang]) => {
        app.lang = lang; StoryScenes.stop(); window.qaOvernightDone = null;
        StoryScenes.play(id, { timeScale: .0001, onDone: r => { window.qaOvernightDone = r; } });
      }, [id, lang]);
      await wait(id => DreamScenes.playing === id && DreamScenes.debug.phase === 'play' && DreamScenes.debug.set, id);
      // Stop expensive continuous software re-renders while capturing sample shots. Use the original render
      // loop's function for each sampled scene, including real geometry, borrowed actors and the subtitle DOM.
      await p.evaluate(() => { const d = DreamScenes.debug; window.qaPaint = d.frame; d.frame = () => {}; });
      for (const [time, text] of marks) {
        const s = await p.evaluate(t => {
          DreamScenes.seek(t); qaPaint(.04);
          const d = DreamScenes.debug, group = d.set.group;
          return { subtitle: document.querySelector('.dream-text').textContent, locale: document.querySelector('dialog.dream-scene').lang,
            visible: d.rigs.fighter.root.visible, fit: StoryCast.outfitOf(d.rigs.fighter), sun: d.set.sun.intensity,
            gallery: !!group.getObjectByName('Kai exhibition originals (cinema)'), tent: !!group.getObjectByName('canvas roof'),
            marquee: !!group.getObjectByName('Kai Roo entrance marquee (cinema)'), cot: !!group.getObjectByName('cot mattress') };
        }, time);
        assert.equal(s.locale, lang); assert.ok(s.subtitle.includes(text), JSON.stringify(s));
        if (id === 'dream_fair_departure') assert.ok(s.tent && s.marquee && s.gallery && s.visible);
        if (id === 'dream_morning_rematch') {
          assert.ok(s.cot);
          if (time === 1.1) assert.ok(s.visible && s.fit === 'street' && s.sun < .2);
          if (time === 4.23) assert.ok(!s.visible && s.sun < .2);
          if (time === 6.25) assert.ok(!s.visible && s.sun > 1.2);
          if (time === 8) assert.ok(s.visible && s.fit === 'kit' && s.sun > 1.2);
        }
        if (proofs) await p.screenshot({ path: path.join(proofs, id + '-' + time + '.png'), timeout: 90000 });
      }
      await p.evaluate(() => { const d = DreamScenes.debug; DreamScenes.seek(d.scene0.duration - .000001); qaPaint(.05); delete window.qaPaint; });
      await wait(() => !!window.qaOvernightDone && !DreamScenes.playing && !app.engine.fightIQDemo);
      assert.equal(await p.evaluate(() => qaOvernightDone.skipped), false);
      console.log('PASS actual portrait film and natural close:', id);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.closeAllConnections(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
