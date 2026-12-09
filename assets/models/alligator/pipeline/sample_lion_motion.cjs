'use strict';
const fs = require('node:fs');
const { chromium } = require('playwright'), { serve, boot } = require('/home/user/fit/qa/free-walk-city/serve.cjs');
(async () => {
  const server = await serve(), browser = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block' });
    p.on('pageerror', e => console.log('PAGEERROR', e.message));
    await boot(p, 'http://127.0.0.1:' + server.address().port, 'en', 'Sampler'); console.log('booted');
    const data = await p.evaluate(() => {
      const c = app.engine.roster?.get ? app.engine.roster.get('lion') : app.engine.coach;
      const names = Object.keys(c.joints), inv = new THREE.Matrix4(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
      const snap = () => { c.root.updateWorldMatrix(true, true); inv.copy(c.root.matrixWorld).invert(); const f = {};
        for (const n of names) { m.multiplyMatrices(inv, c.joints[n].matrixWorld); m.decompose(v, q, s); f[n] = [+q.w.toFixed(5), +q.x.toFixed(5), +q.y.toFixed(5), +q.z.toFixed(5), +v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)]; } return f; };
      const env = (t, a, b, c2, d) => t < a ? 0 : t < b ? (t - a) / (b - a) : t < c2 ? 1 : t < d ? 1 - (t - c2) / (d - c2) : 0;
      const sm = x => x * x * (3 - 2 * x);
      const FPS = 30, D = 1.22, out = { names, clips: {}, errors: {} };
      const run = (name, move, optf, dur = D, combo = 'one_two') => { const fr = []; try { for (let i = 0; i <= Math.round(dur * FPS); i++) { const t = i / FPS; c.update(move === 'combo' ? t : Math.min(t, D - 1e-4), move, combo, optf ? optf(t) : {}); fr.push(snap()); } out.clips[name] = fr; } catch (e) { out.errors[name] = String(e.message || e); } };
      run('Guard_Idle', 'guard'); run('Jab', 'jab'); run('Cross', 'cross'); run('Hook', 'hook'); run('Rear_Hook', 'rear_hook');
      run('Uppercut', 'uppercut'); run('Rear_Uppercut', 'rear_uppercut'); run('Slip_Left', 'slip', () => ({ defenceSide: 1 })); run('Slip_Right', 'slip', () => ({ defenceSide: -1 }));
      run('Roll', 'roll'); run('Step', 'step');
      run('Block', 'guard', t => ({ guardTightness: 1, brace: sm(env(t, .05, .22, .8, 1.1)), hitReaction: { part: 'guard', amount: sm(env(t, .35, .42, .5, .8)) } }));
      run('Hit_Head', 'guard', t => ({ hitReaction: { part: 'head', amount: sm(env(t, .05, .14, .22, .75)), side: 1 }, recoil: .05 * sm(env(t, .05, .14, .22, .75)) }));
      run('Hit_Body', 'guard', t => ({ hitReaction: { part: 'body', amount: sm(env(t, .05, .14, .25, .8)) } }));
      run('Combo_One_Two', 'combo', null, 2.0, 'one_two'); run('Combo_One_Two_Hook', 'combo', null, 3.0, 'one_two_hook');
      const st = {}; for (const n of names) { const j = c.joints[n]; st[n] = { parent: Object.keys(c.joints).find(k => c.joints[k] === j.parent) || null }; }
      out.tree = st; out.species = c.species; out.metricsKeys = Object.keys(c.metrics || {});
      return out;
    });
    console.log('clips', Object.keys(data.clips).map(k => k + ':' + data.clips[k].length).join(' '), 'errors', JSON.stringify(data.errors), data.species);
    console.log('names', data.names.join(','));
    fs.writeFileSync('/home/user/alligator/ai/work/lion_motion.json', JSON.stringify(data));
    const g = data.clips.Guard_Idle[0], j = data.clips.Jab; const pk = j[Math.round(j.length * .42)];
    for (const n of ['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'kneeL']) console.log(n, 'guard', g[n].slice(4), 'jab', pk[n].slice(4));
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
