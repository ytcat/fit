'use strict';
// Dock crew in the real Docks films (owner 2026-12-07): node qa/dock-crew/film.cjs <out dir>
// Plays dream_docks (the walk in through the crowd) and dream_docks_after (the win), seeks to the shots that face the crew,
// renders them with the game's renderer and checks the crowd is the realistic crew of dock-crew.js (picture cards).
const fs = require('node:fs'), assert = require('node:assert/strict');
const { chromium } = require('playwright'), { serve } = require('../free-walk-city/serve.cjs');
const out = process.argv[2] || '/tmp/gotr-dock-crew'; fs.mkdirSync(out, { recursive: true });
const SHOTS = { dream_docks: [4.6, 6.6, 8.0], dream_docks_after: [11.7, 12.6] };
(async () => {
  const server = await serve(), b = await chromium.launch({ executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  try {
    const p = await b.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block' }), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto('http://127.0.0.1:' + server.address().port + '/?gfx=low', { waitUntil: 'commit', timeout: 150000 });
    await p.waitForFunction(() => window.ringfighterGame && window.app?.engine?.coach?.anatomy && window.DreamCore?.scenes?.dream_docks_after, null, { timeout: 150000 });
    const crew = await p.evaluate(() => { const b = ArenaSets.build('docks', 'en'), s = b.stats.people; b.dispose(); return { loaded: !!window.DockCrew, cards: s.cards, count: s.count, species: s.species }; });
    assert.ok(crew.loaded && crew.cards === crew.count && crew.species.walrus && crew.species.rhino, 'the Docks crowd is the realistic dock crew (dock-crew.js): ' + JSON.stringify(crew));
    await p.waitForFunction(() => [...document.images].length >= 0 && performance.getEntriesByType('resource').some(r => r.name.includes('dock-crew/crew.webp')), null, { timeout: 60000 }); await p.waitForTimeout(1500); // the atlas
    const shots = [];
    for (const [film, times] of Object.entries(SHOTS)) {
      await p.evaluate(film => {
        document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (!ringfighterGame.store.current()) ringfighterGame.store.create('Disposable Dock Crew QA');
        app.lang = 'en'; DreamScenes.quality('low'); try { StoryScenes.stop?.(); } catch { }
        const r = app.engine.renderer; window.dockCrewRender ??= r.render.bind(r); r.render = (s, c) => { if (!DreamScenes.debug || r.getRenderTarget() || window.dockCrewFrame) return window.dockCrewRender(s, c); };
        if (!StoryScenes.play(film, { timeScale: .0001 })) throw Error('Cannot enter ' + film);
      }, film);
      await p.waitForFunction(f => DreamScenes.debug?.phase === 'play' && DreamScenes.debug?.id?.startsWith?.(f) !== false, film, { timeout: 150000 });
      for (const t of times) {
        const { canvas, ...state } = await p.evaluate(t => {
          const d = DreamScenes.debug, r = app.engine.renderer, frame = d.__paint ??= d.frame; d.frame = () => { }; d.seek(t);
          for (let k = 0; k < 19; k++) frame(1 / 60);
          window.dockCrewFrame = true; r.render(d.scene, d.camera); window.dockCrewFrame = false; const i = r.info.render;
          return { t, calls: i.calls, triangles: i.triangles, canvas: r.domElement.toDataURL('image/jpeg', .92) };
        }, t);
        fs.writeFileSync(`${out}/${film}-${t}.jpg`, Buffer.from(canvas.split(',')[1], 'base64')); shots.push({ film, ...state });
      }
      await p.evaluate(() => { try { StoryScenes.stop?.(); } catch { } });
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ crew, shots }));
  } finally { await b.close(); server.closeAllConnections(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
