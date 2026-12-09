'use strict';
// Dock crew motion (owner 2026-12-09: "are they moving naturally and cheering and clapping naturally?"):
// node qa/dock-crew/motion.cjs <out dir> - holds the win film (dream_docks_after) on a shot into the crowd and renders it 8 times,
// 0.15 s apart in real time: the crew's poses must change between frames (clapping, fist pumps), and the page must stay error-free.
const fs = require('node:fs'), assert = require('node:assert/strict');
const { chromium } = require('playwright'), { serve } = require('../free-walk-city/serve.cjs');
const out = process.argv[2] || '/tmp/gotr-dock-crew-motion'; fs.mkdirSync(out, { recursive: true });
(async () => {
  const server = await serve(), b = await chromium.launch({ executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  try {
    const p = await b.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block' }), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && /WebGLProgram|shader/i.test(m.text())) errors.push(m.text().slice(0, 400)); }); // three.js shader errors
    await p.goto('http://127.0.0.1:' + server.address().port + '/?gfx=low', { waitUntil: 'commit', timeout: 150000 });
    await p.waitForFunction(() => window.ringfighterGame && window.app?.engine?.coach?.anatomy && window.DreamCore?.scenes?.dream_docks_after, null, { timeout: 150000 });
    await p.evaluate(() => ArenaSets.build('docks', 'en').dispose()); // starts the atlas loading
    await p.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.includes('dock-crew/crew.webp')), null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const shots = [];
    for (const [film, t] of [['dream_docks', 4.6], ['dream_docks_after', 11.7]]) {
      await p.evaluate(film => {
        document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (!ringfighterGame.store.current()) ringfighterGame.store.create('Disposable Dock Crew QA');
        app.lang = 'en'; DreamScenes.quality('low'); try { StoryScenes.stop?.(); } catch { }
        const r = app.engine.renderer; window.dockCrewRender ??= r.render.bind(r); r.render = (s, c) => { if (!DreamScenes.debug || r.getRenderTarget() || window.dockCrewFrame) return window.dockCrewRender(s, c); };
        if (!StoryScenes.play(film, { timeScale: .0001 })) throw Error('Cannot enter ' + film);
      }, film);
      await p.waitForFunction(() => DreamScenes.debug?.phase === 'play', null, { timeout: 150000 });
      await p.evaluate(t => { const d = DreamScenes.debug, frame = d.__paint ??= d.frame; d.frame = () => { }; d.seek(t); for (let k = 0; k < 19; k++) frame(1 / 60); }, t);
      const frames = [];
      for (let i = 0; i < 8; i++) {
        const shot = await p.evaluate(() => { const d = DreamScenes.debug, r = app.engine.renderer; window.dockCrewFrame = true; r.render(d.scene, d.camera); window.dockCrewFrame = false;
          let cheer = null, time = null; d.scene.traverse(m => { if (m.userData?.dockCrew && cheer === null) { cheer = m.material.uniforms.cheer.value; time = m.material.uniforms.time.value; } });
          return { cheer, time, canvas: r.domElement.toDataURL('image/png') }; });
        const png = Buffer.from(shot.canvas.split(',')[1], 'base64'); fs.writeFileSync(`${out}/${film}-${i}.png`, png); frames.push({ cheer: shot.cheer, time: shot.time, png });
        await p.waitForTimeout(150);
      }
      const changed = frames.slice(1).filter((f, i) => !f.png.equals(frames[i].png)).length;
      assert.ok(frames.every(f => f.cheer !== null) && frames[7].time > frames[0].time, film + ': the crew clock runs ' + JSON.stringify(frames.map(f => f.time)));
      assert.ok(changed >= 5, film + ': the crowd moves between frames (' + changed + ' of 7 changed)');
      shots.push({ film, t, cheer: frames[0].cheer, changed });
      await p.evaluate(() => { try { StoryScenes.stop?.(); } catch { } });
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ shots }));
  } finally { await b.close(); server.closeAllConnections(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
