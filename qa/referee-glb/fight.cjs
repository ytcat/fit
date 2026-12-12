// Real fight in the game page with the rigged referee: node qa/referee-glb/fight.cjs <out dir> [seed] [video=1 records out/video/*.webm]
// A watched quick fight (AI vs AI) from the welcome dialog; shots through the bout, the scoring and the raised-wrist ceremony.
const { chromium } = require('playwright'), fs = require('fs');
const [out = '/tmp/ref-fight', seed = '11', video] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 402, height: 690 }, ...(video ? { recordVideo: { dir: out + '/video', size: { width: 402, height: 690 } } } : {}) }), errs = [];
  p.setDefaultTimeout(600000); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('gotr.adv.nointro', '1'); } catch { } });
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForFunction(() => window.ringfighterGame && app.engine?.coach?.anatomy);
  await p.waitForFunction(() => document.querySelector('dialog.career-welcome[open]') || window.ringfighterGame?.store?.current?.(), null, { timeout: 120000 });
  await p.evaluate(() => { const d = document.querySelector('dialog.career-welcome[open]'); if (d) { d.querySelector('input').value = 'Ref QA'; d.querySelector('button[type=submit]').click(); } });
  await p.waitForTimeout(1500); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  await p.evaluate(s => ringfighterGame.startFight({ watch: true, seed: +s }), seed);
  await p.waitForFunction(() => app.engine.arena?.fightView?.referee?.isModel, null, { timeout: 120000 }).catch(() => errs.push('referee model never loaded'));
  const state = () => p.evaluate(() => { const v = app.engine.arena.fightView, m = v.match; return { phase: m.phase, t: +(m.phaseTime || 0).toFixed(1), model: !!v.referee.isModel, winner: m.result?.winner, reach: (() => { const r = v.referee, g = r.lastGrip; if (!g) return null; const gs = g.isVector3 ? { [r.lastSide]: g } : g; return Object.entries(gs).map(([s, w]) => { const l = r.root.worldToLocal(w.clone()), M = r.model?.arm[s], sh = M ? M.shoulder : new THREE.Vector3(s * .315, 1.49, 0); return { s, need: +l.distanceTo(sh).toFixed(3), have: M ? +(M.upper + M.fore).toFixed(3) : .8, grip: l.toArray().map(x => +x.toFixed(2)) }; }); })() }; });
  const shot = async n => { await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await p.screenshot({ path: `${out}/${n}.png` }); console.log(n, JSON.stringify(await state())); };
  await p.waitForTimeout(2500); await shot('a-intro');
  await p.waitForFunction(() => app.engine.arena.fightView.match.phase === 'fight', null, { timeout: 120000 }).catch(() => {});
  await p.waitForTimeout(4000); await shot('b-fight');
  await p.waitForTimeout(6000); await shot('c-fight');
  await p.waitForFunction(() => ['scoring', 'ceremony'].includes(app.engine.arena.fightView.match.phase), null, { timeout: 300000 }).catch(() => {});
  await p.waitForTimeout(2500); await shot('d-scoring');
  await p.waitForFunction(() => app.engine.arena.fightView.match.phase === 'ceremony' && app.engine.arena.fightView.match.phaseTime > 2.5, null, { timeout: 300000 }).catch(() => {});
  await shot('e-ceremony'); if (video) await p.waitForTimeout(4000);
  console.log('arms', JSON.stringify(await p.evaluate(() => { const r = app.engine.arena.fightView.referee, B = r.model.B, L = o => r.root.worldToLocal(o.getWorldPosition(new THREE.Vector3())).toArray().map(x => +x.toFixed(2)); const out = {}; for (const s of [-1, 1]) { const k = r.model.arm[s].k, pt = r.arms[s].points; out[s] = { want: Object.fromEntries(Object.entries(pt).filter(([n, v]) => v?.isVector3).map(([n, v]) => [n, v.toArray().map(x => +x.toFixed(2))])), lift: +(pt.lift || 0).toFixed(3), upper: L(B['upper' + k]), fore: L(B['fore' + k]), hand: L(B['hand' + k]) }; } out.rootRot = r.root.rotation.y; out.scale = r.root.getWorldScale(new THREE.Vector3()).x; return out; })));
  // the rigged bones must sit on the IK points (root space) - a mirrored parent once sent the arms sideways
  const err = await p.evaluate(() => { const r = app.engine.arena.fightView.referee, B = r.model.B, L = o => r.root.worldToLocal(o.getWorldPosition(new THREE.Vector3())); let e = 0; for (const s of [-1, 1]) { const k = r.model.arm[s].k, pt = r.arms[s].points; e = Math.max(e, L(B['fore' + k]).distanceTo(pt.elbow), L(B['hand' + k]).distanceTo(pt.wrist)); } return e; });
  console.log('bone error', err.toFixed(4), err < .02 ? 'PASS' : 'FAIL');
  console.log('errors', JSON.stringify(errs.slice(0, 5)));
  if (err >= .02 || errs.length) process.exitCode = 1;
  await p.close(); await b.close(); server.close();
})();
