// Fang's walk in the real game, frame by frame on a stepped clock (window.__fangClock): the film frame plus a side and a front camera that follow him.
// T0=0.5 T1=3.3 [FPS=15] [FILMONLY=1] [STEADY=1] node qa/wolf-glb/walk-video.cjs <out dir> [film]   -> v###.png, s###.jpg, f###.jpg; prints the walk cycle weight per frame
const { chromium, devices } = require('playwright'), fs = require('fs'), path = require('path');
const [out = '/tmp/wolf-film', film = 'dream_market_robbery', times = '2,5,6.2,7.5,9,11.5,13,14.5,15.5,17'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 690 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }), errors = [];
  p.setDefaultTimeout(600000); p.on('crash', () => console.log('PAGE CRASH')); p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 700))); p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.addInitScript(old => { window.__fangClock = 0; window.__castClock = 0; { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(ts => { try { if (window.__steady) { while (performance.now() - (window.__rafAt || 0) < 260) { } window.__rafAt = performance.now(); } if (window.__seekT != null) { window.DreamScenes?.seek(Math.max(0, window.__seekT - (window.__steady ? .25 : 0))); if (window.__steady && window.DreamScenes?.debug) DreamScenes.debug.clock = Math.max(0, window.__seekT - .25); } } catch { } cb(ts); }); } // the film clock is held on the asked time for every frame drawn
    try { localStorage.setItem('gotr.adv.nointro', '1'); localStorage.setItem('gotr.film.quality', 'high'); } catch { } if (old) window.__fangModelOff = true;}, !!process.env.OLD);
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForFunction(() => window.ringfighterGame && app.engine.coach?.anatomy && window.StoryCast?.market && window.DreamScenes && window.CityAssets);
  await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); setInterval(() => document.querySelectorAll('dialog[open]:not(.dream-scene)').forEach(d => d.close()), 300); if (!app.engine.career.store.current()) app.engine.career.store.create('Wolf QA'); app.engine.qualityLock = 6; app.engine.updateQuality(0); });
  await p.evaluate(() => CityAssets.ready(240000, Object.keys(CityAssets.FILES)).catch(() => null));
  if (!process.env.OLD) console.log('model', await p.evaluate(async () => [window.FangModel ? await FangModel.ready(120000) : 'no FangModel', window.HazelModel ? await HazelModel.ready(120000) : 'no HazelModel']));
  if (process.env.TINT) await p.evaluate(k => { window.__fangTint = k; }, +process.env.TINT);
  const frames = async n => { const n0 = await p.evaluate(() => app.engine.renderer.info.render.frame); await p.waitForFunction(([n0, n]) => app.engine.renderer.info.render.frame >= n0 + n, [n0, n]); };
  await p.evaluate(id => { DreamScenes.quality('high'); StoryScenes.play(id, { onDone: () => { }, onBuy: () => true }); }, film);
  await p.waitForFunction(() => DreamScenes.debug && DreamScenes.debug.phase === 'play');
  if (process.env.STEADY) await p.evaluate(() => { window.__steady = true; }); // every frame lasts the film's longest step (.25 s), so the film shows exactly the asked time
  const T0 = +(process.env.T0 || 1.5), T1 = +(process.env.T1 || 6.2), FPS = +(process.env.FPS || 15), WHO = process.env.WHO || 'fang', VIEWS = process.env.VIEWSET ? process.env.VIEWSET.split(',').map(v => { const [n, a, d] = v.split(':'); return [n, +a, +d]; }) : process.env.FILMONLY ? [] : [['s', 1.35, 4.6], ['f', .45, 4.6]]; let k = 0; const cw = [], tr = []; // WHO: whose follow views; VIEWSET: name:angle:distance,...
  for (let u = Math.max(0, T0 - 1); u < T0; u += .2) { await p.evaluate(u => DreamScenes.seek(u), u); await frames(1); }
  for (let t = T0; t <= T1; t += 1 / FPS) {
    await p.evaluate(t => { window.__fangClock = window.__castClock = t; window.__seekT = t; DreamScenes.seek(t); }, t);
    try { await Promise.race([frames(2), new Promise((_, r) => setTimeout(() => r(new Error('no frame')), 25000))]); } catch (e) { console.log('stall at', t.toFixed(2), JSON.stringify(await p.evaluate(() => ({ ph: DreamScenes.debug?.phase, f: app.engine.renderer.info.render.frame, playing: app.engine.isPlaying }))), errors.slice(-2)); }
    cw.push(await p.evaluate(() => { const M = StoryCast.rig('fang', app.engine)?.fangModel; return [+(M?.cw ?? 0).toFixed(2), +(M?.spd ?? 0).toFixed(2), +(DreamScenes.debug?.t ?? -1).toFixed(2), +(M?.mw ?? 0).toFixed(2)]; })); for (const [nm, ang, dist] of VIEWS) { const url = await p.evaluate(([ang, dist, who]) => { const d = DreamScenes.debug, r = app.engine.renderer, f = StoryCast.rig(who, app.engine), c = d.camera.clone(), o = f.root.getWorldPosition(new THREE.Vector3()), q = f.root.getWorldQuaternion(new THREE.Quaternion()), fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q), a = Math.atan2(fw.x, fw.z) + ang;
      c.fov = 34; c.aspect = r.domElement.width / r.domElement.height; c.updateProjectionMatrix(); c.position.set(o.x + Math.sin(a) * dist, o.y + 1.25, o.z + Math.cos(a) * dist); c.lookAt(o.x, o.y + 1.0, o.z); c.updateMatrixWorld(true); r.render(d.scene, c); return r.domElement.toDataURL('image/jpeg', .9); }, [ang, dist, WHO]);
      fs.writeFileSync(path.join(out, `${nm}${String(k).padStart(3, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64')); }
    if (process.env.TRACE) { tr.push(await p.evaluate(() => { const M = StoryCast.rig('fang', app.engine)?.fangModel, o = [+(DreamScenes.debug?.t ?? -1).toFixed(3)]; for (const n of ['Hips', 'Head', 'HandL', 'HandR', 'FootL', 'FootR']) { const v = M.B[n].getWorldPosition(new THREE.Vector3()); o.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)); } { const hz = StoryCast.rig('hazel', app.engine), bag = hz && StoryCast.market.handbag(hz), v = bag ? bag.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(); o.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4));
      const H = hz?.castModel; if (H) for (const n of ['Hips', 'Head', 'HandL', 'HandR', 'FootL', 'FootR']) { const w = H.B[n].getWorldPosition(new THREE.Vector3()); o.push(+w.x.toFixed(4), +w.y.toFixed(4), +w.z.toFixed(4)); }
      for (const X of [H, M]) { if (!X) continue; const a = X.B.HandR.getWorldPosition(new THREE.Vector3()), f = X.B.Fingers1R.getWorldPosition(new THREE.Vector3()), g = a.lerp(f, .78); o.push(+g.x.toFixed(4), +g.y.toFixed(4), +g.z.toFixed(4)); }
      if (H) for (const n of ['Jaw', 'LidL', 'Tail1']) o.push(+H.B[n].quaternion.angleTo(H.rest.get(H.B[n]).q).toFixed(3)); } return o; })); // after the bag: Hazel's Hips..FootR, the grips of her bag hand and of Fang's (both the model's .R), her jaw, lid and tail angles
      if (process.env.TRACE === 'only') { k++; continue; } }
    await p.screenshot({ path: path.join(out, `v${String(k++).padStart(3, '0')}.png`) });
  }
  if (process.env.TRACE) fs.writeFileSync(path.join(out, 'trace.json'), JSON.stringify(tr));
  console.log('frames', k, 'cycle', JSON.stringify(cw), errors.length ? errors.slice(0, 3) : 'clean'); await b.close(); server.close();
})();
