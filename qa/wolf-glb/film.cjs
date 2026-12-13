// Fang's modelled body in the real game: plays a film, seeks to the given times, saves the frame, reports the model's state.
// node qa/wolf-glb/film.cjs <out dir> [film=dream_market_robbery] [times=2,5,6.2,7.5,9,11.5,13,14.5,15.5,17]   (OLD=1: the old Fang)
const { chromium, devices } = require('playwright'), fs = require('fs'), path = require('path');
const [out = '/tmp/wolf-film', film = 'dream_market_robbery', times = '2,5,6.2,7.5,9,11.5,13,14.5,15.5,17'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 690 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }), errors = [];
  p.setDefaultTimeout(600000); p.on('pageerror', e => errors.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.addInitScript(old => { try { localStorage.setItem('gotr.adv.nointro', '1'); localStorage.setItem('gotr.film.quality', 'high'); } catch { } if (old) window.__fangModelOff = true; }, !!process.env.OLD);
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForFunction(() => window.ringfighterGame && app.engine.coach?.anatomy && window.StoryCast?.market && window.DreamScenes && window.CityAssets);
  await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); setInterval(() => document.querySelectorAll('dialog[open]:not(.dream-scene)').forEach(d => d.close()), 300); if (!app.engine.career.store.current()) app.engine.career.store.create('Wolf QA'); app.engine.qualityLock = 6; app.engine.updateQuality(0); });
  await p.evaluate(() => CityAssets.ready(240000, Object.keys(CityAssets.FILES)).catch(() => null));
  if (!process.env.OLD) console.log('model', await p.evaluate(() => window.FangModel ? FangModel.ready(120000) : 'no FangModel'));
  if (process.env.TINT) await p.evaluate(k => { window.__fangTint = k; }, +process.env.TINT);
  const frames = async n => { const n0 = await p.evaluate(() => app.engine.renderer.info.render.frame); await p.waitForFunction(([n0, n]) => app.engine.renderer.info.render.frame >= n0 + n, [n0, n]); };
  await p.evaluate(id => { DreamScenes.quality('high'); StoryScenes.play(id, { onDone: () => { }, onBuy: () => true }); }, film);
  await p.waitForFunction(() => DreamScenes.debug && DreamScenes.debug.phase === 'play');
  // LIVE=1: the film plays in real time from the start for 9 s; prints Fang's measured speed and how far his own walk cycle is switched on
  if (process.env.LIVE) { await p.evaluate(() => DreamScenes.seek(0)); const rows = []; for (let i = 0; i < 36; i++) { await p.waitForTimeout(250); rows.push(await p.evaluate(() => { const M = StoryCast.rig('fang', app.engine)?.fangModel; const r_ = StoryCast.rig('fang', app.engine), D = DreamScenes.debug, tt = D.time ?? D.t ?? D.clock ?? D.now ?? -1, hk = M?.handKids; return M ? [typeof tt === 'number' ? +tt.toFixed(1) : Object.keys(D).join('|'), hk && ['L', 'R'].some(s => r_.joints['hand' + s].children.some(c => c.visible && !hk[s].has(c))) ? 1 : 0, +(M.spd ?? 0).toFixed(2), +(M.cw ?? 0).toFixed(2), +(M.cph ?? 0).toFixed(2)] : null; })); }
    console.log('live [film t, holds, speed, cycle, phase]', JSON.stringify(rows)); await b.close(); server.close(); return; }
  // GAIT=1: his own walk cycle is forced on (walking pace), one phase step per time, so the cycle can be read frame by frame
  let gi = 0; const gn = times.split(',').length;
  for (const t of times.split(',').map(Number)) {
    if (process.env.GAIT) await p.evaluate(ph => { window.__fangGait = { speed: 1, phase: ph }; }, gi++ / gn);
    for (let u = Math.max(0, t - 1.2); u < t; u += .2) { await p.evaluate(u => DreamScenes.seek(u), u); await frames(1); }
    await p.evaluate(t => DreamScenes.seek(t), t); await frames(3);
    if (process.env.TINT) { await p.evaluate(() => { const M = StoryCast.rig('fang', app.engine)?.fangModel; if (M && !M.tinted) { M.tinted = true; M.scene.traverse(o => { const m = o.material; if (m && /wolf_body|wolf_fur/.test(m.name)) m.color.multiplyScalar(window.__fangTint); }); } }); await frames(2); }
    await p.screenshot({ path: path.join(out, `${film}-${String(t).replace('.', '_')}.png`) });
    if (process.env.TALK) { // the speaking mouth: one head close-up with the film's own talk call at 0 and at 1
      for (const amt of [0, 1]) { const url = await p.evaluate(amt => { const d = DreamScenes.debug, r = app.engine.renderer, f = StoryCast.rig('fang', app.engine), c = d.camera.clone(); StoryCast.talk(f, amt); const o = f.joints.head.getWorldPosition(new THREE.Vector3()), q = f.root.getWorldQuaternion(new THREE.Quaternion()), fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q), a = Math.atan2(fw.x, fw.z) + .7;
        c.fov = 30; c.near = .05; c.aspect = r.domElement.width / r.domElement.height; c.updateProjectionMatrix(); c.position.set(o.x + Math.sin(a) * 1.5, o.y + .1, o.z + Math.cos(a) * 1.5); c.lookAt(o.x, o.y + .12, o.z); c.updateMatrixWorld(true); r.render(d.scene, c);
        return { url: r.domElement.toDataURL('image/jpeg', .9), jaw: +(f.castMouth?.lower?.rotation.x || 0).toFixed(3), bone: +f.fangModel?.B.Jaw.quaternion.angleTo(f.fangModel.rest.get(f.fangModel.B.Jaw).q).toFixed(3) }; }, amt);
        console.log('talk', amt, url.jaw, url.bone); fs.writeFileSync(path.join(out, `${film}-${String(t).replace('.', '_')}-talk${amt}.jpg`), Buffer.from(url.url.split(',')[1], 'base64')); } }
    if (process.env.HANDS) for (const side of ['L', 'R']) for (const [i, ang] of [[0, .6], [1, -1.2]]) { // each hand from two sides, with the film's own scene and renderer
      const url = await p.evaluate(([side, ang]) => { const d = DreamScenes.debug, r = app.engine.renderer, f = StoryCast.rig('fang', app.engine), c = d.camera.clone(), o = f.joints['hand' + side].getWorldPosition(new THREE.Vector3()), q = f.root.getWorldQuaternion(new THREE.Quaternion()), fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q), a = Math.atan2(fw.x, fw.z) + ang;
        c.fov = 34; c.near = .05; c.aspect = r.domElement.width / r.domElement.height; c.updateProjectionMatrix(); c.position.set(o.x + Math.sin(a) * 1.1, o.y + .25, o.z + Math.cos(a) * 1.1); c.lookAt(o.x, o.y + .1, o.z); c.updateMatrixWorld(true); r.render(d.scene, c); return r.domElement.toDataURL('image/jpeg', .9); }, [side, ang]);
      fs.writeFileSync(path.join(out, `${film}-${String(t).replace('.', '_')}-hand${side}${i}.jpg`), Buffer.from(url.split(',')[1], 'base64')); }
    if (process.env.FACE) for (const [i, ang] of [[0, 0], [1, .7], [2, -.7]]) { // the face from the front and both quarters, with the film's own scene and renderer
      const url = await p.evaluate(ang => { const d = DreamScenes.debug, r = app.engine.renderer, f = StoryCast.rig('fang', app.engine), c = d.camera.clone(), o = f.fangModel.B.Head.getWorldPosition(new THREE.Vector3()), q = f.root.getWorldQuaternion(new THREE.Quaternion()), fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q), a = Math.atan2(fw.x, fw.z) + ang;
        c.fov = 30; c.near = .05; c.aspect = r.domElement.width / r.domElement.height; c.updateProjectionMatrix(); c.position.set(o.x + Math.sin(a) * 1.25, o.y + .12, o.z + Math.cos(a) * 1.25); c.lookAt(o.x, o.y + .16, o.z); c.updateMatrixWorld(true); r.render(d.scene, c); return r.domElement.toDataURL('image/jpeg', .92); }, ang);
      fs.writeFileSync(path.join(out, `${film}-${String(t).replace('.', '_')}-face${i}.jpg`), Buffer.from(url.split(',')[1], 'base64')); }
    if (process.env.CLOSE) for (const [i, ang] of [[0, .5], [1, 2.4], [2, -1.6]]) { // close views round Fang with the film's own scene and renderer
      const url = await p.evaluate(ang => { const d = DreamScenes.debug, r = app.engine.renderer, f = StoryCast.rig('fang', app.engine), c = d.camera.clone(), o = f.joints.chest.getWorldPosition(new THREE.Vector3()), q = f.root.getWorldQuaternion(new THREE.Quaternion()), fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q), a = Math.atan2(fw.x, fw.z) + ang;
        c.fov = 34; c.aspect = r.domElement.width / r.domElement.height; c.updateProjectionMatrix(); c.position.set(o.x + Math.sin(a) * 3.1, o.y + .15, o.z + Math.cos(a) * 3.1); c.lookAt(o.x, o.y - .25, o.z); c.updateMatrixWorld(true); r.render(d.scene, c); return r.domElement.toDataURL('image/jpeg', .9); }, ang);
      fs.writeFileSync(path.join(out, `${film}-${String(t).replace('.', '_')}-c${i}.jpg`), Buffer.from(url.split(',')[1], 'base64')); }
  }
  console.log(JSON.stringify(await p.evaluate(() => { const r = StoryCast.rig('fang', app.engine), M = r?.fangModel; return { state: window.FangModel?.state(), attached: !!M, inScene: !!M?.scene.parent, wear: r?.castWear, calls: app.engine.renderer.info.render.calls, tris: app.engine.renderer.info.render.triangles }; })), errors.length ? errors : 'clean');
  await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
