'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { serve, boot } = require('./serve.cjs');

(async () => {
  const server = await serve(), browser = await chromium.launch({
    executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await boot(p, 'http://localhost:' + server.address().port, 'en', 'Arrival QA');
    const snapshot = () => p.evaluate(() => {
      const s = FreeWalk.snapshot(), a = FreeWalk.qa.town.targets.bus_stop;
      return { distanceFromStop: Math.hypot(s.s.x - a.x, s.s.z - a.z), target: s.destination, carry: s.carry,
        walk: s.walk, ticket: s.ticket, time: s.time, mapOpen: !!document.querySelector('dialog.game-home[open]'),
        mapFlashes: window.arrivalMapFlashes, touch: navigator.maxTouchPoints };
    });
    async function film(replay) {
      await p.evaluate(replay => {
        const g = ringfighterGame;
        if (!replay) {
          localStorage.removeItem('gotr.adv.nointro');
          g.home();
        } else AdventureOldTown.start({ store: g.store }, 'dream_arrival');
      }, replay);
      await p.waitForFunction(() => DreamScenes.playing === 'dream_opening' && ['play', 'map'].includes(DreamScenes.debug?.phase), null, { timeout: 180000 });
      if(!replay){
        await p.evaluate(()=>DreamScenes.seek(10.3));
        const text=p.locator('dialog.dream-scene .dream-text');
        await text.waitFor({state:'visible'});
        await p.waitForFunction(()=>document.querySelector('.dream-text')?.textContent.includes('where’s Bruno’s gym?'));
        assert.match(await text.innerText(),/Gloryland. Finally/);
      }
      // Advance to the visible bus exit and let the real film player end naturally.
      await p.evaluate(() => {
        window.arrivalObserver?.disconnect();
        window.arrivalMapFlashes = 0;
        window.arrivalObserver = new MutationObserver(events => {
          if (events.some(event => [...event.addedNodes].some(node => node.matches?.('dialog.game-home')))) window.arrivalMapFlashes++;
        });
        window.arrivalObserver.observe(document.body, { childList: true });
        DreamScenes.seek(14.85);
      });
      await p.waitForFunction(() => FreeWalk.snapshot() && !FreeWalk.snapshot().busy && !DreamScenes.playing, null, { timeout: 160000 });
      return snapshot();
    }
    const first = await film(false);
    console.log('first', JSON.stringify(first));
    assert.ok(first.distanceFromStop < 1 && first.touch);
    assert.equal(first.target, 'bruno');
    assert.equal(first.carry, 'duffel');
    assert.equal(first.walk, 'dream_gym_talk');
    assert.equal(first.ticket, 'dream_gym_talk');
    assert.equal(first.mapOpen, false);
    assert.equal(first.mapFlashes, 0);
    await p.evaluate(() => FreeWalk.close('quiet'));
    const save = () => p.evaluate(() => {
      const store = ringfighterGame.store, id = store.current().id, key = FreeWalkCore.walkKey(id);
      return [store.export(), localStorage.getItem(key), localStorage.getItem(FreeWalkCore.saveKey(id))];
    });
    const beforeReplay = await save();
    const replay = await film(true);
    console.log('replay', JSON.stringify(replay));
    assert.ok(replay.distanceFromStop < 1 && replay.touch);
    assert.equal(replay.carry, 'duffel');
    assert.equal(replay.target, null);
    assert.equal(replay.ticket, null);
    assert.equal(replay.mapOpen, false);
    assert.equal(replay.mapFlashes, 0);
    assert.equal(replay.time, 'morning');
    await p.evaluate(() => FreeWalk.close('quiet'));
    assert.deepEqual(await save(), beforeReplay);
    assert.deepEqual(errors, []);
    console.log('PASS opening and replay hand off at the bus stop with no map flash; replay keeps the save');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
