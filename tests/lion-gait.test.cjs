'use strict';
/* The new lion's walk in the city: his own driver (lion.stride) moves him, the city holds him back at walls, gives him the
 * height of the paving and the doors; the old lion keeps his numbers. A made-up driver with the same interface stands in;
 * GOTR_LION_PACKAGE=<folder> runs the full checks (feet, speed, heading, walls, kerbs) on the lion's real package. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), T = require(path.join(root, 'assets/vendor/three.min.js'));
const Gait = require(path.join(root, 'adventure/free-walk/lion-gait.js')), P = Gait.SPEED, FPS = 60;

// ---- a made-up driver: goes at once where he is told, feet beside him
function stick() {
  class Stride { constructor(l) { this.l = l; this.o = {}; this.log = []; } get speed() { return Math.hypot(this.S.vx, this.S.vz); } get moving() { return this.speed > .03; } _goes() { return this.moving; }
    begin(x, z, deg) { this.log.push('begin'); this.S = { x, z, vx: 0, vz: 0, ax: 0, az: 0, h: deg * Math.PI / 180, wh: 0 }; this.step = false; this.F = {}; for (const s of ['L', 'R']) this.F[s] = { sw: false, x, z, h: 0, ax: x, az: z, y: .1, v: 0, g: { x, z } }; this.l.pose = this._fn = dt => this._pose(dt); return this; }
    go(dt, x, z, run) { const S = this.S, top = run ? this.o.run : this.o.walk; S.vx = x * top; S.vz = z * top; S.x += S.vx * dt; S.z += S.vz * dt; if (this.moving) S.h = Math.atan2(S.vx, S.vz); this.step = this.moving; this.last = { x, z, run }; }
    end(clip) { this.log.push('end ' + clip); this.l.pose = null; } into(clip) { this.log.push('into ' + clip); this.on = true; this.going = clip; } _up() { return 0; } _pose() {} }
  const names = ['Hips', 'Foot.L', 'Toes.L', 'Foot.R', 'Toes.R'], lion = { root: new T.Group(), bone: {}, kit: { names, rest: {}, clip: async () => {} }, clipName: n => n, pose: null, update(dt) { if (this.pose) this.pose(dt); } };
  for (const n of names) { lion.bone[n] = new T.Bone(); lion.root.add(lion.bone[n]); lion.kit.rest[n] = new T.Matrix4(); } lion.stride = new Stride(lion); return lion;
}
async function thin() {
  const lion = stick(), st = lion.stride, dt = 1 / 60, g = await Gait.create({ lion, T, ground: x => x > 10 ? .1 : 0 }), near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, (m || '') + a + ' ~= ' + b);
  assert.deepEqual([st.o.walk, st.o.run], [P.walk, P.run]); g.reset(0, 0, 0, 0);
  let v = g.pace(dt, { x: 0, z: P.walk }); near(v.z, P.walk); assert.equal(st.last.run, false); v = g.pace(dt, { x: 0, z: P.run }); near(v.z, P.run); assert.equal(st.last.run, true); g.reset(0, 0, 0, 0); near(g.pace(dt, { x: P.walk / 2, z: 0 }).x, P.walk / 2, 'half a stick ');
  g.place(dt, { x: 0, y: 0, z: 0 }); near(st.S.x, 0); assert.ok(st.S.vx < .8 * P.walk / 2, 'the wall takes his speed'); near(lion.root.position.x, 0); near(g.pace(dt, { x: P.walk, z: P.walk }).x, 0, 'does not push on '); assert.ok(st.S.vz > 1, 'goes along the wall');
  g.place(dt, { x: 60, y: 0, z: 60, jump: 2 }); near(g.heading, 2, 'a door '); near(st.S.x, 60);
  g.reset(9.9, 0, 0, .04); near(st.ground(10.2, 0), .1, 'his driver asks for the kerb '); near(st.ground(9, 0), 0);
  assert.equal(g.release('talk', .3), 'talk'); assert.equal(st.log.at(-1), 'into talk'); g.pace(dt, { x: 0, z: 1 }); near(st.last.z, 0, 'his last steps go to the talk, not after the stick '); assert.ok(g.settling); st.on = false; g.pace(dt, null); assert.ok(!g.settling); g.pace(dt, { x: 0, z: 1 }); near(st.last.z, 0); near(st.S.x, 9.9); lion.bone.Hips.quaternion.set(0, 1, 0, 0); g.resume(); lion.bone.Hips.quaternion.set(0, 0, 0, 1); lion.update(.01); assert.ok(lion.bone.Hips.quaternion.y > .9, 'comes back out of the talk softly');
  g.dispose(); assert.equal(lion.pose, null); await assert.rejects(Gait.create({ lion: {}, T }), /no stride/);
}
async function real(dir) {
  globalThis.window = globalThis.self = globalThis; globalThis.THREE = T; T.GLTFLoader = class { parse(a, b, ok, no) { no(Error('no meshes here')); } };
  for (const f of [path.join(root, 'assets/vendor/meshopt-decoder.js'), path.join(dir, 'lion-all.js')]) vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f });
  return globalThis.LionBody.load({ dir: dir + '/', outfit: 'street', detail: 'far', swing: false, read: async (f, j) => { const b = fs.readFileSync(f); return j ? JSON.parse(b) : b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } });
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), when = (log, ok, from = 0) => log.find(p => p.t > from && ok(p)).t - from;
async function walk(lion) {
  const steps = []; let kerb = () => 0, room = () => true; const g = await Gait.create({ lion, T, ground: (x, z) => kerb(x, z), free: (x, z) => room(x, z), onStep: s => steps.push(s) }); let worst = 0, deep = 0;
  /** list: seconds, speed, degrees. stop(x, z): where the world lets him be */
  function ride(name, list, world, floor) {
    kerb = floor || (() => 0); g.reset(5, -3, 0); steps.length = 0; const p = { x: 5, z: -3 }, log = [], slide = {}; let last = null, t = 0, y = 0;
    for (const [sec, v, deg] of list) for (let i = 0; i < sec * FPS; i++) {
      const a = deg * Math.PI / 180, w = g.pace(1 / FPS, { x: Math.sin(a) * v, z: Math.cos(a) * v }); p.x += w.x / FPS; p.z += w.z / FPS; if (world) world(p); y += (kerb(p.x, p.z) - y) * (1 - Math.exp(-12 / FPS)); g.place(1 / FPS, { x: p.x, y, z: p.z }); lion.update(1 / FPS); const r = g.report(); t += 1 / FPS;
      assert.ok(Math.abs(lion.root.position.x - p.x) < 1e-9 && Math.abs(lion.root.position.z - p.z) < 1e-9, 'the city alone says where he is');
      for (const s of ['L', 'R']) { const f = r.feet[s], K = ['heel', 'ball', 'tip'], up = K.map(k => f[k][1] - kerb(f[k][0], f[k][2])); assert.ok(f.heel.every(Number.isFinite)); if (!floor) deep = Math.min(deep, ...up); if (f.on && !floor) assert.ok(Math.min(...up) < .02, name + ': standing foot in the air ' + Math.min(...up));
        if (last && f.on && last[s].on) { slide[s] += Math.min(...K.map(k => Math.hypot(f[k][0] - last[s][k][0], f[k][2] - last[s][k][2]))); worst = Math.max(worst, slide[s]); } else slide[s] = 0; assert.ok(slide[s] < (world ? .04 : .015), name + ': a standing foot slid ' + (slide[s] * 100).toFixed(1) + ' cm'); }
      last = r.feet; log.push({ t, v: r.speed, h: r.heading, x: p.x, z: p.z, state: r.state, r }); }
    for (let i = 1; i < log.length; i++) { if (!world) assert.ok(Math.abs(log[i].v - log[i - 1].v) < 9 / FPS, name + ': no jump of speed ' + (log[i].v - log[i - 1].v)); assert.ok(Math.abs(wrap(log[i].h - log[i - 1].h)) < 7.5 / FPS, name + ': no jump of heading ' + (log[i].h - log[i - 1].h)); }
    return log;
  }
  const w = ride('walk', [[.6, 0, 0], [3, P.walk, 0], [2.6, 0, 0]]), r = ride('run', [[.6, 0, 0], [4, P.run, 0], [3, 0, 0]]);
  for (const [log, v] of [[w, P.walk], [r, P.run]]) { assert.ok(Math.abs(Math.max(...log.map(q => q.v)) - v) < .08, 'full speed'); assert.equal(log.at(-1).state, 'stand'); }
  const T1 = [when(w, q => q.v > .9 * P.walk, .6), when(r, q => q.v > .9 * P.run, .6), when(w, q => q.v < .1, 3.6), when(r, q => q.v < .2, 4.6)]; assert.ok(T1[0] < 1.6 && T1[1] < 2.2 && T1[2] < 1.4 && T1[3] < 1.8, 'start and stop ' + T1.map(q => q.toFixed(2)));
  ride('turns', [[1.5, P.walk, 0], [1.5, P.walk, 60], [1.5, P.walk, -60], [1.5, P.run, 0], [1.5, P.run, 60], [2, 0, 0]]);
  const round = ride('round', [[.5, 0, 0], [2.5, P.walk, 180], [2.5, 0, 0]]); assert.ok(Math.abs(wrap(round.at(-1).h - Math.PI)) < .1, 'gets round');
  const wall = ride('wall ahead', [[2, P.run, 0], [2, P.run, 0], [1.5, 0, 0]], p => { p.z = Math.min(p.z, 0); }); assert.ok(wall.at(-1).z <= 1e-9 && wall.at(-1).state === 'stand', 'stands at the wall');
  room = (x, z) => z < 0; let before = null, bump = 0; const seen = ride('sees the wall', [[4, P.run, 0], [1, 0, 0]], p => { p.z = Math.min(p.z, 0); }); room = () => true;
  for (const q of seen) { if (before) bump = Math.max(bump, Math.abs(q.v - before.v)); before = q; } assert.ok(bump < .4, 'slows down before it ' + bump); assert.ok(seen.at(-1).z > -1 && seen.at(-1).z <= 0 && Math.max(...seen.map(q => q.r.drop)) < .06, 'and stands on straight legs');
  const along = ride('along a wall', [[3, P.walk, 30]], p => { p.z = Math.min(p.z, -2); }); assert.ok(along.at(-1).x > 6, 'goes along it'); assert.ok(steps.length > 3);
  ride('kerb', [[4, P.walk, 0], [2, 0, 0]], null, (x, z) => .12 * Math.min(1, Math.max(0, (z + .3) / .3))); ride('kerb running', [[3, P.run, 0], [2.5, 0, 0]], null, (x, z) => .12 * Math.min(1, Math.max(0, (z + .3) / .3)));
  g.release('stand', .1); lion.update(1 / FPS); g.resume(); lion.update(1 / FPS); g.dispose(); assert.ok(!Object.hasOwn(lion.stride, '_pose')); assert.ok(deep > -.012, 'foot in the ground ' + deep);
  console.log('package: worst slide ' + (worst * 100).toFixed(2) + ' cm, deepest sole ' + (deep * 100).toFixed(2) + ' cm, seconds to walk, run, stop, stop from a run: ' + T1.map(q => q.toFixed(2)).join(' '));
}

(async () => {
  await thin();
  if (process.env.GOTR_LION_PACKAGE) await walk(await real(path.resolve(process.env.GOTR_LION_PACKAGE)));
  // ---- the city: the new speeds only with the new lion, the old numbers without him
  const Core = require(path.join(root, 'adventure/free-walk/free-walk-core.js')), win = { FreeWalkCore: Core, LionGait: Gait }, src = fs.readFileSync(path.join(root, 'adventure/free-walk/free-walk.js'), 'utf8'), tail = src.lastIndexOf('})();');
  vm.runInNewContext(src.slice(0, tail) + 'window.t={movementIntent,gaitPace,wearLion};' + src.slice(tail), { window: win, THREE: T, performance, document: { readyState: 'loading', addEventListener() {} } });
  const R = (o = {}) => ({ keys: new Set(), analog: [0, 1], ...o }), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ~= ' + b);
  near(win.t.movementIntent(R()).speed, 2.22 * 1.53); near(win.t.movementIntent(R({ autoRun: true })).speed, 2.22 * 3.2);
  near(win.t.movementIntent(R({ gait: {} })).speed, P.walk); near(win.t.movementIntent(R({ gait: {}, autoRun: true })).speed, P.run);
  const gait = { heading: 0, pace: (dt, v) => v }, r = R({ gait }); assert.deepEqual([...win.t.gaitPace(r, { h: 0, v: 1, keys: false }, 0, 1, true, .016)], [0, 1]); assert.equal(r.touchPace.steer, 'straight'); win.t.gaitPace(r, { h: 0, v: 0, keys: false }, 0, 0, false, .016); assert.equal(r.touchPace, null);
  assert.equal(await win.t.wearLion({}), false, 'no walk open: nothing happens');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), order = html.indexOf('lion-gait.js'); assert.ok(order > 0 && order < html.indexOf('/free-walk/free-walk.js?')); assert.match(fs.readFileSync(path.join(root, 'offline-manifest.json'), 'utf8'), /lion-gait\.js\?v=/);
  console.log('PASS the new lion: his own driver walks him, walls, kerbs, doors and talks belong to the city; the old lion as before.');
})().catch(e => { console.error(e); process.exit(1); });
