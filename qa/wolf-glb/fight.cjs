// Fang's modelled body in the street fight: street venue, Fang in the Opponent slot (StoryCast.asOpponent), a watched bout.
// PAIR=1: after each close view, the same frame with the old code-built Fang instead (the pose the game asked for)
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
  console.log('venue', JSON.stringify(await p.evaluate(async () => { try { ringfighterGame.close?.(); } catch { } const rg = window.ringfighterGame, r = await (rg.store.actionAsync?.({ type: 'venue', venueId: 'street' }) ?? rg.store.gameAction({ type: 'venue', venueId: 'street' })); if (r.ok) rg.apply?.(); return { ok: r.ok, why: r.reason || r.error || null, venue: rg.store.current()?.game?.venueId }; })));
  await p.evaluate(() => { const rg = window.ringfighterGame;
    window.__restore = StoryCast.asOpponent(app.engine, 'fang'); app.engine.fightOptions = { seed: 74 }; rg.startFight({ watch: true, rounds: 1, roundSeconds: 60, restSeconds: 0 }); });
  await wait(() => app.engine.arena?.fightView?.match);
  console.log('fight', JSON.stringify(await p.evaluate(() => ({ opponent: app.engine.arena.rabbit?.character, wear: app.engine.arena.rabbit?.castWear, model: !!app.engine.arena.rabbit?.fangModel, phase: app.engine.arena.fightView?.match?.phase }))));
  const frames = async n => { const n0 = await p.evaluate(() => app.engine.renderer.info.render.frame); await wait(a => app.engine.renderer.info.render.frame >= a[0] + a[1], [n0, n]); };
  for (const t of times.split(',').map(Number)) {
    await p.evaluate(async t => { const e = app.engine; for (let n = 0; n < 3000; n++) { const m = e.arena.fightView.match; if (m.result || (m.phase === 'round' && m.time > t)) break; if (!e.isPlaying || e.cameraDirector?.holdsClock) { e.isPlaying = true; e.cameraDirector?.skipIntro?.(); } await new Promise(q => setTimeout(q, 30)); } }, t);
    await frames(2);
    if (!process.env.OLD) console.log('probe', t, JSON.stringify(await p.evaluate(() => FangModel.probe(app.engine.arena.rabbit))));
    const urls = await p.evaluate(process_env_pair => { const e = app.engine, r = e.renderer, f = e.arena.rabbit, out = []; e.isPlaying = false; r.render(e.scene, e.camera); out.push(e.canvas.toDataURL('image/jpeg', .9));
      const o = f.joints.chest.getWorldPosition(new THREE.Vector3()), q = f.root.getWorldQuaternion(new THREE.Quaternion()), fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q), a0 = Math.atan2(fw.x, fw.z);
      for (const [ang, d, dy, jn] of [[.6, 3.7, -.2], [-.6, 3.7, -.2], [2.6, 3.7, -.2], [.25, 1.6, .28], [1.5, 1.0, 0, 'handL'], [-.3, 1.0, 0, 'handL'], [-1.5, 1.0, 0, 'handR'], [.3, 1.0, 0, 'handR'], [1.3, 1.5, 0, 'armL'], [-1.3, 1.5, 0, 'armR'], [2.6, 1.6, 0, 'armL']]) { const c = e.camera.clone(), a = a0 + ang; if (jn) f.joints[jn].getWorldPosition(o); /* close views of the wrists and armpits */ c.fov = 34; c.near = .05; c.updateProjectionMatrix(); c.position.set(o.x + Math.sin(a) * d, o.y + .15, o.z + Math.cos(a) * d); c.lookAt(o.x, o.y + dy, o.z); c.updateMatrixWorld(true); r.render(e.scene, c); out.push(e.canvas.toDataURL('image/jpeg', .9));
        if (process_env_pair && f.fangModel) { const M = f.fangModel; M.scene.visible = false; c.layers.enable(31); r.render(e.scene, c); out.push(e.canvas.toDataURL('image/jpeg', .9)); M.scene.visible = true; } }
      e.isPlaying = true; return out; }, !!process.env.PAIR);
    urls.forEach((u, i) => fs.writeFileSync(path.join(out, `fight-${String(t).replace('.', '_')}-${i}.jpg`), Buffer.from(u.split(',')[1], 'base64')));
  }
  console.log(JSON.stringify(await p.evaluate(() => { const m = app.engine.arena.fightView.match; return { phase: m.phase, time: +(m.time || 0).toFixed(1), result: !!m.result }; })), errors.length ? errors : 'clean');
  await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
