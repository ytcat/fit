// Fang's modelled body in the street fight (story step market_robber, launched through the game's own flow).
// node qa/wolf-glb/fight.cjs <out dir> [times=1.5,3,5,7,9]   -> the game canvas and three close views round Fang per time
const { chromium, devices } = require('playwright'), fs = require('fs'), path = require('path');
const [out = '/tmp/wolf-fight', times = '1.5,3,5,7,9'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 690 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }), errors = [];
  p.setDefaultTimeout(600000); p.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  const wait = (f, a) => p.waitForFunction(f, a);
  await p.addInitScript(old => { try { localStorage.setItem('gotr.adv.nointro', '1'); } catch { } if (old) window.__fangModelOff = true; }, !!process.env.OLD);
  await p.goto(`http://127.0.0.1:${port}/`);
  await wait(() => window.ringfighterGame && app.engine.coach?.anatomy && window.AdventureOldTown && window.StoryCast?.market && window.DreamScenes);
  await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (!app.engine.career.store.current()) app.engine.career.store.create('Wolf QA'); app.engine.qualityLock = 6; app.engine.updateQuality(0);
    setInterval(() => document.querySelectorAll('dialog[open]:not(.dream-scene):not(.story-scene)').forEach(d => d.close()), 400);
    const rg = window.ringfighterGame; window.__ctx = { store: rg.store, startTraining: rg.startTraining, startFight: rg.startFight, change: a => { const r = rg.store.gameAction(a); if (r.ok) rg.apply?.(); return r.ok; } }; });
  if (!process.env.OLD) console.log('model', await p.evaluate(() => FangModel.ready(120000)));
  await p.evaluate(() => { AdventureOldTown.launch(window.__ctx, 'market_robber', { walked: true, chapterShown: true }); });
  for (let i = 0; i < 120; i++) { if (await p.evaluate(() => app.engine.targetMode === 'fight' && !!app.engine.arena?.fightView?.match)) break; await p.evaluate(() => { const b = document.querySelector('#sfBeat .sf-beat-main'); if (b) b.click(); if (window.DreamScenes?.debug?.phase === 'play') DreamScenes.stop?.(); }); await p.waitForTimeout(500); }
  console.log('state', JSON.stringify(await p.evaluate(() => ({ mode: app.engine.targetMode, run: window.AdventureOldTown?.run?.id || null, film: window.DreamScenes?.playing || null, beat: !!document.querySelector('#sfBeat'), dialogs: [...document.querySelectorAll('dialog[open]')].map(d => d.className || d.id) }))));
  console.log('fight', JSON.stringify(await p.evaluate(() => ({ opponent: app.engine.arena.rabbit?.character, wear: app.engine.arena.rabbit?.castWear, model: !!app.engine.arena.rabbit?.fangModel, phase: app.engine.arena.fightView?.match?.phase }))));
  const frames = async n => { const n0 = await p.evaluate(() => app.engine.renderer.info.render.frame); await wait(a => app.engine.renderer.info.render.frame >= a[0] + a[1], [n0, n]); };
  for (const t of times.split(',').map(Number)) {
    await p.evaluate(async t => { const e = app.engine; for (let n = 0; n < 3000; n++) { const m = e.arena.fightView.match; if (m.result || (m.phase === 'round' && m.time > t)) break; if (!e.isPlaying || e.cameraDirector?.holdsClock) { e.isPlaying = true; e.cameraDirector?.skipIntro?.(); } await new Promise(q => setTimeout(q, 30)); } }, t);
    await frames(2);
    const urls = await p.evaluate(() => { const e = app.engine, r = e.renderer, f = e.arena.rabbit, out = []; e.isPlaying = false; r.render(e.scene, e.camera); out.push(e.canvas.toDataURL('image/jpeg', .9));
      const o = f.joints.chest.getWorldPosition(new THREE.Vector3()), q = f.root.getWorldQuaternion(new THREE.Quaternion()), fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q), a0 = Math.atan2(fw.x, fw.z);
      for (const ang of [.5, 2.4, -1.6]) { const c = e.camera.clone(), a = a0 + ang; c.fov = 34; c.updateProjectionMatrix(); c.position.set(o.x + Math.sin(a) * 3.1, o.y + .15, o.z + Math.cos(a) * 3.1); c.lookAt(o.x, o.y - .25, o.z); c.updateMatrixWorld(true); r.render(e.scene, c); out.push(e.canvas.toDataURL('image/jpeg', .9)); }
      e.isPlaying = true; return out; });
    urls.forEach((u, i) => fs.writeFileSync(path.join(out, `fight-${String(t).replace('.', '_')}-${i}.jpg`), Buffer.from(u.split(',')[1], 'base64')));
  }
  console.log(JSON.stringify(await p.evaluate(() => { const m = app.engine.arena.fightView.match; return { phase: m.phase, time: +(m.time || 0).toFixed(1), result: !!m.result }; })), errors.length ? errors : 'clean');
  await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
