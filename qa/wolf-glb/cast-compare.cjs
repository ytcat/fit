// Fang through fang-model.js and through the shared cast layer (cast-model.js, window.__castShared): the same film on a stepped clock, traced twice and compared.
// [T0=2 T1=19 FPS=6] [WALL=1] node qa/wolf-glb/cast-compare.cjs <out dir> [film]   -> default/trace.json, shared/trace.json (AGAIN=1: again/, default once more; ORDER=shared,default,shared2: runs and order); prints the largest difference
// During the trace the page clock (performance.now, frame timestamps) stands on the film time, so both runs see the same rig; WALL=1 leaves it running.
const { chromium, devices } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [out = '/tmp/cast-compare', film = 'dream_market_robbery'] = process.argv.slice(2);
const COLS = ['Hips', 'Head', 'HandL', 'HandR', 'FootL', 'FootR', 'handbag'].flatMap(n => ['x', 'y', 'z'].map(a => n + '.' + a));

async function trace(dir, shared) {
  fs.mkdirSync(dir, { recursive: true });
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 402, height: 690 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }), errors = [];
  p.setDefaultTimeout(600000); p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 700))); p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await p.addInitScript(sh => { window.__fangClock = 0; { const now = performance.now.bind(performance); performance.now = () => window.__pageMs ?? now(); const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(ts => { try { if (window.__seekT != null) window.DreamScenes?.seek(window.__seekT); } catch { } cb(window.__pageMs ?? ts); }); }
    try { localStorage.setItem('gotr.adv.nointro', '1'); localStorage.setItem('gotr.film.quality', 'high'); } catch { } if (sh) window.__castShared = true; }, shared);
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForFunction(() => window.ringfighterGame && app.engine.coach?.anatomy && window.StoryCast?.market && window.DreamScenes && window.CityAssets);
  await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); setInterval(() => document.querySelectorAll('dialog[open]:not(.dream-scene)').forEach(d => d.close()), 300); if (!app.engine.career.store.current()) app.engine.career.store.create('Wolf QA'); app.engine.qualityLock = 6; app.engine.updateQuality(0); });
  await p.evaluate(() => CityAssets.ready(240000, Object.keys(CityAssets.FILES)).catch(() => null));
  console.log(shared ? 'shared' : 'default', 'model', await p.evaluate(() => FangModel.ready(120000)));
  const frames = async n => { const n0 = await p.evaluate(() => app.engine.renderer.info.render.frame); await p.waitForFunction(([n0, n]) => app.engine.renderer.info.render.frame >= n0 + n, [n0, n]); };
  await p.evaluate(id => { DreamScenes.quality('high'); StoryScenes.play(id, { onDone: () => { }, onBuy: () => true }); }, film);
  await p.waitForFunction(() => DreamScenes.debug && DreamScenes.debug.phase === 'play');
  console.log('layer', JSON.stringify(await p.evaluate(() => { const f = StoryCast.rig('fang', app.engine); return { fangModel: !!f?.fangModel, castModel: !!f?.castModel, same: f?.fangModel === f?.castModel, cast: window.CastModel?.state('fang') }; })));
  const T0 = +(process.env.T0 || 2), T1 = +(process.env.T1 || 19), FPS = +(process.env.FPS || 6), tr = [];
  for (let u = Math.max(0, T0 - 1); u < T0; u += .2) { await p.evaluate(u => DreamScenes.seek(u), u); await frames(1); }
  for (let t = T0; t <= T1 + 1e-9; t += 1 / FPS) {
    await p.evaluate(([t, wall]) => { window.__fangClock = t; window.__seekT = t; if (!wall) window.__pageMs = 1e6 + t * 1000; DreamScenes.seek(t); }, [t, !!process.env.WALL]);
    try { await Promise.race([frames(2), new Promise((_, r) => setTimeout(() => r(new Error('no frame')), 25000))]); } catch (e) { console.log('stall at', t.toFixed(2)); }
    tr.push(await p.evaluate(() => { const M = StoryCast.rig('fang', app.engine)?.fangModel, o = [+(DreamScenes.debug?.t ?? -1).toFixed(3)]; for (const n of ['Hips', 'Head', 'HandL', 'HandR', 'FootL', 'FootR']) { const v = M.B[n].getWorldPosition(new THREE.Vector3()); o.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)); } { const hz = StoryCast.rig('hazel', app.engine), bag = hz && StoryCast.market.handbag(hz), v = bag ? bag.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(); o.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)); } return o; }));
  }
  fs.writeFileSync(path.join(dir, 'trace.json'), JSON.stringify(tr));
  console.log(process.env.CAST_CHILD, 'rows', tr.length, 'page errors', errors.length ? JSON.stringify(errors.slice(0, 5)) : 'none');
  await b.close(); server.close();
}

function compare(x, y) {
  if (!fs.existsSync(path.join(out, y, 'trace.json'))) return;
  const a = JSON.parse(fs.readFileSync(path.join(out, x, 'trace.json'))), b = JSON.parse(fs.readFileSync(path.join(out, y, 'trace.json')));
  let max = 0, at = null, bad = 0;
  if (a.length !== b.length) console.log('row count differs', a.length, b.length);
  for (let i = 0; i < Math.min(a.length, b.length); i++) for (let k = 0; k < a[i].length; k++) {
    const x = a[i][k], y = b[i][k];
    if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) { bad++; continue; }
    const d = Math.abs(x - y); if (d > max) { max = d; at = { t: a[i][0], col: k ? COLS[k - 1] : 't', a: x, b: y }; }
  }
  console.log(x, 'vs', y, 'max difference', max.toFixed(5), 'm', JSON.stringify(at), 'non-numbers', bad, max <= .005 && !bad && a.length === b.length ? 'PASS' : 'FAIL');
}

(async () => {
  if (process.env.CAST_CHILD) return trace(path.join(out, process.env.CAST_CHILD), process.env.CAST_CHILD.startsWith('shared'));
  if (!process.env.COMPARE_ONLY) for (const k of (process.env.ORDER || 'default,shared' + (process.env.AGAIN ? ',again' : '')).split(',')) execFileSync(process.execPath, [__filename, out, film], { stdio: 'inherit', env: { ...process.env, CAST_CHILD: k } }); // one browser at a time
  compare('default', 'shared');
  compare('default', 'again');
  compare('shared', 'again');
  compare('shared', 'shared2');
})();
