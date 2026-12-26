'use strict';
/* The new lion's walk: speed and heading never jump, a standing foot never slides, the old lion keeps his numbers.
 * A stick lion with made-up steps stands in for the real one; GOTR_LION_PACKAGE=<folder> runs the same checks on a package. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), T = require(path.join(root, 'assets/vendor/three.min.js'));
const Gait = require(path.join(root, 'adventure/free-walk/lion-gait.js')), P = Gait.SPEED, FPS = 60;

// ---- speed and heading alone
function ride(steps) { const s = Gait.pacer(), log = []; let t = 0; for (const [sec, v, deg] of steps) for (let i = 0; i < sec * FPS; i++) { s.step(1 / FPS, Math.sin(deg * Math.PI / 180) * v, Math.cos(deg * Math.PI / 180) * v); t += 1 / FPS; log.push({ t, v: s.v, h: s.h, w: s.w }); } return log; }
const when = (log, ok, from = 0) => log.find(p => p.t > from && ok(p)).t - from;
{
  const walk = ride([[2, P.walk, 0], [2, 0, 0]]), run = ride([[2, P.run, 0], [2, 0, 0]]);
  const a = when(walk, p => p.v > .95 * P.walk), b = when(run, p => p.v > .95 * P.run), c = when(walk, p => p.v < .05, 2), d = when(run, p => p.v < .2, 2);
  assert.ok(a > .2 && a < .5, 'to walking ' + a); assert.ok(b > .4 && b < .8, 'to running ' + b); assert.ok(c < .45, 'stops ' + c); assert.ok(d < .55, 'stops from a run ' + d);
  for (const log of [walk, run]) for (let i = 1; i < log.length; i++) assert.ok(Math.abs(log[i].v - log[i - 1].v) < 13.5 / FPS, 'no jump of speed');
  for (const v of [P.walk, P.run]) { const log = ride([[1.5, v, 0], [2.5, v, 170]]); for (const p of log) assert.ok(Math.abs(p.w) <= P.turnRun + 1e-6); assert.ok(Math.max(...log.map(p => Math.abs(p.w))) > 2.5); assert.ok(Math.abs(log.at(-1).h - 170 * Math.PI / 180) < .02, 'gets round'); assert.ok(Math.min(...log.filter(p => p.t > 1.5).map(p => p.v)) < v * .5, 'slows down to turn back'); }
}
assert.ok(P.walk <= 1.372 * P.rateWalk && P.run <= 2.85 * P.rateRun, 'no clip runs faster than allowed');

// ---- a stick lion
function stick() {
  const V = (x, y, z) => new T.Vector3(x, y, z), names = ['Hips', 'Chest', 'Neck', 'Head', 'UpLeg.L', 'LowLeg.L', 'Foot.L', 'Toes.L', 'UpLeg.R', 'LowLeg.R', 'Foot.R', 'Toes.R', 'Tail1', 'Tail2'];
  const par = { Chest: 'Hips', Neck: 'Chest', Head: 'Neck', 'UpLeg.L': 'Hips', 'LowLeg.L': 'UpLeg.L', 'Foot.L': 'LowLeg.L', 'Toes.L': 'Foot.L', 'UpLeg.R': 'Hips', 'LowLeg.R': 'UpLeg.R', 'Foot.R': 'LowLeg.R', 'Toes.R': 'Foot.R', Tail1: 'Hips', Tail2: 'Tail1' };
  const at = { Hips: V(0, 1, 0), Chest: V(0, 1.3, 0), Neck: V(0, 1.55, 0), Head: V(0, 1.7, 0), Tail1: V(0, .95, -.1), Tail2: V(0, .8, -.3) }; for (const [s, x] of [['L', .11], ['R', -.11]]) Object.assign(at, { ['UpLeg.' + s]: V(x, .98, 0), ['LowLeg.' + s]: V(x, .55, .02), ['Foot.' + s]: V(x, .12, 0), ['Toes.' + s]: V(x, .04, .17) });
  const lion = { root: new T.Group(), bone: {}, kit: { names, rest: {}, J: { clips: { list: {} } }, clips: {}, clip: async n => lion.kit.clips[n] }, clipName: n => n, reset() {}, play: () => null, update(dt) { if (this.pose) this.pose(dt); this.root.updateMatrixWorld(true); }, pose: null };
  for (const n of names) { const b = lion.bone[n] = new T.Bone(); b.name = n.replace('.', ''); b.position.copy(at[n]); if (par[n]) b.position.sub(at[par[n]]); b.userData.rest = { p: b.position.clone(), q: b.quaternion.clone() }; lion.kit.rest[n] = new T.Matrix4().makeTranslation(at[n].x, at[n].y, at[n].z); (par[n] ? lion.bone[par[n]] : lion.root).add(b); }
  const q = (a, b) => new T.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
  function clip(name, seconds, speed, stand) { // feet go straight back over the ground for `stand` of the time, then swing forward in an arc
    const n = 48, time = [], tr = {}, put = (k, v) => (tr[k] = tr[k] || []).push(...v), stride = speed * seconds, hy = speed ? .90 : .97;
    for (let i = 0; i <= n; i++) { time.push(seconds * i / n); put('Hips.position', [0, hy, 0]);
      for (const [s, x, o] of [['L', .11, 0], ['R', -.11, .5]]) { const u = (i / n + o) % 1, half = stride * stand / 2; let z = 0, y = .12; if (speed) { if (u < stand) z = half - stride * u; else { const k = (u - stand) / (1 - stand), e = k * k * (3 - 2 * k); z = -half + 2 * half * e; y = .12 + .10 * Math.sin(Math.PI * k); } }
        const hip = V(x, hy - .02, 0), l1 = lion.bone['LowLeg.' + s].position, l2 = lion.bone['Foot.' + s].position, foot = V(x, y, z), to = foot.clone().sub(hip), d = Math.min(to.length(), .999 * (l1.length() + l2.length())); to.normalize(); const c = (l1.lengthSq() + d * d - l2.lengthSq()) / (2 * d), pole = V(0, 0, 1).addScaledVector(to, -to.z).normalize(), knee = to.clone().multiplyScalar(c).addScaledVector(pole, Math.sqrt(Math.max(0, l1.lengthSq() - c * c)));
        const a = q(l1, knee), b = q(l2.clone().applyQuaternion(a), to.clone().multiplyScalar(d).sub(knee)).multiply(a); put('UpLeg' + s + '.quaternion', a.toArray()); put('LowLeg' + s + '.quaternion', a.clone().invert().multiply(b).toArray()); put('Foot' + s + '.quaternion', b.clone().invert().toArray()); } }
    const tracks = Object.entries(tr).map(([k, v]) => k === 'Hips.position' ? new T.VectorKeyframeTrack(k, time, v) : new T.QuaternionKeyframeTrack(k, time, v)); lion.kit.clips[name] = new T.AnimationClip(name, seconds, tracks); lion.kit.J.clips.list[name] = { seconds, speed, loop: true };
  }
  clip('stand', 4, 0, 1); clip('walk', 1.18, 1.09, .62); clip('walk_brisk', 1.05, 1.372, .6); clip('run', .74, 2.85, .38); return lion;
}
async function real(dir) {
  globalThis.window = globalThis.self = globalThis; globalThis.THREE = T; T.GLTFLoader = class { parse(a, b, ok, no) { no(Error('no meshes here')); } };
  for (const f of [path.join(root, 'assets/vendor/meshopt-decoder.js'), path.join(dir, 'lion-all.js')]) vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f });
  return globalThis.LionBody.load({ dir: dir + '/', outfit: 'street', detail: 'far', swing: false, read: async (f, j) => { const b = fs.readFileSync(f); return j ? JSON.parse(b) : b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } });
}
async function walk(lion, name) {
  const steps = [], g = await Gait.create({ lion, T, ground: () => 0, onStep: s => steps.push(s) }), before = lion.pose; assert.equal(typeof before, 'function');
  const ways = { start: [[.6, 0, 0], [3, P.walk, 0], [1.5, 0, 0]], change: [[2, P.walk, 0], [2, P.run, 0], [2, P.walk, 0]], turns: [[1.5, P.walk, 0], [1.5, P.walk, 60], [1.5, P.walk, -60], [1.5, P.run, 0], [1.5, P.run, 60], [1.5, 0, 0]], round: [[.5, 0, 0], [1.5, P.walk, 180], [1.5, P.walk, 0], [1, 0, 0]] };
  for (const [way, list] of Object.entries(ways)) {
    g.reset(5, -3, 0); steps.length = 0; let x = 5, z = -3, last = null, both = 0, n = 0; const slide = { L: 0, R: 0 };
    for (const [sec, v, deg] of list) for (let i = 0; i < sec * FPS; i++) { const a = deg * Math.PI / 180, w = g.pace(1 / FPS, { x: Math.sin(a) * v, z: Math.cos(a) * v }); x += w.x / FPS; z += w.z / FPS; g.place(1 / FPS, { x, y: 0, z }); lion.update(1 / FPS); const r = g.report(); n++;
      assert.ok(Math.abs(lion.root.position.x - x) < 1e-9 && Math.abs(lion.root.position.z - z) < 1e-9, 'the game alone moves him');
      for (const s of ['L', 'R']) { const f = r.feet[s], q = ['heel', 'ball', 'tip'].map(k => f[k]); for (const p of q) { assert.ok(p.every(Number.isFinite)); assert.ok(p[1] > -.012, name + ' ' + way + ': foot in the ground ' + p[1]); } if (f.on) assert.ok(Math.min(...q.map(p => p[1])) < .03, name + ' ' + way + ': standing foot in the air');
        if (last && f.on && last[s].on) slide[s] += Math.min(...['heel', 'ball', 'tip'].filter(k => f[k][1] < .02 && last[s][k][1] < .02).map(k => Math.hypot(f[k][0] - last[s][k][0], f[k][2] - last[s][k][2])).concat(.02)); else slide[s] = 0; assert.ok(slide[s] < .015, name + ' ' + way + ': a standing foot slid ' + (slide[s] * 100).toFixed(1) + ' cm'); }
      last = r.feet; }
    const e = g.report(); assert.ok(steps.length > 4 && steps.length < 24, way + ' steps ' + steps.length); if (list.at(-1)[1] === 0) { assert.equal(e.state, 'stand', way); assert.ok(e.feet.L.on && e.feet.R.on && e.mix === 0); }
  }
  g.place(1 / FPS, { x: 60, y: 0, z: 60, jump: 2 }); assert.ok(Math.abs(g.heading - 2) < 1e-9, 'a door sets place and heading at once'); assert.equal(g.report().state, 'stand');
  g.dispose(); assert.equal(lion.pose, null); return g;
}

(async () => {
  await walk(stick(), 'stick lion');
  if (process.env.GOTR_LION_PACKAGE) await walk(await real(path.resolve(process.env.GOTR_LION_PACKAGE)), 'package');
  // ---- the city: the new speeds only with the new lion, the old numbers without him
  const Core = require(path.join(root, 'adventure/free-walk/free-walk-core.js')), win = { FreeWalkCore: Core, LionGait: Gait }, src = fs.readFileSync(path.join(root, 'adventure/free-walk/free-walk.js'), 'utf8'), tail = src.lastIndexOf('})();');
  vm.runInNewContext(src.slice(0, tail) + 'window.t={movementIntent,gaitPace,wearLion};' + src.slice(tail), { window: win, THREE: T, performance, document: { readyState: 'loading', addEventListener() {} } });
  const R = (o = {}) => ({ keys: new Set(), analog: [0, 1], ...o }), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ~= ' + b);
  near(win.t.movementIntent(R()).speed, 2.22 * 1.53); near(win.t.movementIntent(R({ autoRun: true })).speed, 2.22 * 3.2);
  near(win.t.movementIntent(R({ gait: {} })).speed, P.walk); near(win.t.movementIntent(R({ gait: {}, autoRun: true })).speed, P.run);
  const gait = { heading: 0, pace: (dt, v) => v }, r = R({ gait }); assert.deepEqual([...win.t.gaitPace(r, { h: 0, v: 1, keys: false }, 0, 1, true, .016)], [0, 1]); assert.equal(r.touchPace.steer, 'straight'); win.t.gaitPace(r, { h: 0, v: 0, keys: false }, 0, 0, false, .016); assert.equal(r.touchPace, null);
  assert.equal(await win.t.wearLion({}), false, 'no walk open: nothing happens');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), order = html.indexOf('lion-gait.js'); assert.ok(order > 0 && order < html.indexOf('/free-walk/free-walk.js?')); assert.match(fs.readFileSync(path.join(root, 'offline-manifest.json'), 'utf8'), /lion-gait\.js\?v=/);
  console.log('PASS the new lion: even speed and heading, planted feet in start, stop, change, turn and turn round; the old lion as before.');
})().catch(e => { console.error(e); process.exit(1); });
