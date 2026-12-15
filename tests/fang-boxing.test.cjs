// node tests/fang-boxing.test.cjs — Fang boxes with recorded movement in the street fight (adventure/story/fang-model.js, clips Move_Box_* in
// assets/models/wolf/wolf_game.glb): every boxing clip is in the file with finite keys; every move the fight gives its fighters has a clip;
// a punch puts the model's fist on the game's fist at contact; a knockdown lies on the ground; window.__fangBoxOff keeps the old pose exactly.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
process.chdir(path.join(__dirname, '..'));
global.THREE = require('../assets/vendor/three.min.js'); global.window = global; global.addEventListener = () => {};
const ctx2d = () => new Proxy({}, { get: (_, k) => k === 'createImageData' ? ((w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {} });
global.document = { createElement: () => ({ getContext: ctx2d }), createElementNS: () => { const l = {}; return { addEventListener: (k, f) => { l[k] = f; }, removeEventListener() {}, set src(v) { setTimeout(() => l.load?.(), 0); } }; } };
global.self = global; global.localStorage = { getItem: () => null }; vm.runInThisContext(fs.readFileSync('assets/vendor/GLTFLoader.js', 'utf8'));
const RealLoader = THREE.GLTFLoader;
THREE.GLTFLoader = class { load(url, ok, _p, err) { const b = fs.readFileSync(url.replace(/^\.\//, '').split('?')[0]); new RealLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', ok, err); } };
for (const f of ['boxing-routines.js', 'avatar-anatomy.js', 'avatar-detail.js', 'boxing-footwear.js', 'boxing-coach-v2.js', 'adventure/story/paws.js', 'adventure/story/story-cast.js', 'adventure/story/cast-market.js', 'adventure/story/dream-pose.js', 'adventure/story/fang-model.js']) vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f });
const BOX = ['guard', 'step_in', 'step_back', 'circle_l', 'circle_r', 'jab', 'cross', 'hook_l', 'hook_r', 'uppercut', 'combo_a', 'combo_b', 'slip_l', 'slip_r', 'duck', 'block', 'stagger', 'knockdown', 'getup', 'taunt'];
const title = s => s.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join('_');

// ---- the file: every boxing clip, finite keys, under 10 MB, the page and the offline pack ask for the same file
const FILE = 'assets/models/wolf/wolf_game.glb', glb = fs.readFileSync(FILE), json = JSON.parse(glb.slice(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
assert.ok(glb.length < 10e6, 'GLB under 10 MB: ' + glb.length);
const anims = Object.fromEntries(json.animations.map(a => [a.name, a]));
const BIN = 20 + glb.readUInt32LE(12) + 8, floats = acc => { const bv = json.bufferViews[acc.bufferView], n = acc.count * { SCALAR: 1, VEC3: 3, VEC4: 4 }[acc.type], o = BIN + (bv.byteOffset || 0) + (acc.byteOffset || 0); assert.equal(acc.componentType, 5126); return Array.from({ length: n }, (_, i) => glb.readFloatLE(o + i * 4)); };
for (const b of BOX) { const a = anims['Move_Box_' + title(b)]; assert.ok(a, 'clip Move_Box_' + title(b)); assert.ok(a.channels.length > 40, a.name + ' keys the whole body');
  for (const s of a.samplers) for (const k of ['input', 'output']) assert.ok(floats(json.accessors[s[k]]).every(Number.isFinite), 'finite keys in ' + a.name); }
const src = fs.readFileSync('adventure/story/fang-model.js', 'utf8'), url = /const URL_ = '([^']+)'/.exec(src)[1];
assert.ok(url.endsWith('?v=20261215FANG26')); assert.ok(fs.readFileSync('index.html', 'utf8').includes('./adventure/story/fang-model.js?v=20261215FANG26'));
const man = JSON.parse(fs.readFileSync('offline-manifest.json', 'utf8')).urls; assert.ok(man.includes(url) && man.includes('./adventure/story/fang-model.js?v=20261215FANG26'), 'offline pack');

// ---- every move the fight hands its fighters (boxing-fight.js: punches, the AI's defences and steps, the player's orders)
const fight = fs.readFileSync('boxing-fight.js', 'utf8'), punches = JSON.parse(/const moves=(\[[^\]]+\])/.exec(fight)[1].replace(/'/g, '"'));
const others = [...new Set([...fight.matchAll(/move:(?:this\.random\(\)<[.\d]+\?)?'(\w+)'(?::'(\w+)')?/g)].flatMap(m => [m[1], m[2]]).concat(JSON.parse(/moves\.concat\((\[[^\]]+\])\)/.exec(fight)[1].replace(/'/g, '"'))).filter(Boolean))];
for (const m of ['guard', 'slip', 'roll', 'step']) assert.ok(others.includes(m), 'the fight still sends ' + m);
assert.deepEqual(punches.sort(), ['cross', 'hook', 'jab', 'rear_hook', 'rear_uppercut', 'uppercut']);

(async () => {
  const engine = { roster: { data: JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')) }, arena: { models: {} } };
  engine.roster.data.shoulderCorrectives = JSON.parse(fs.readFileSync('assets/models/shoulder-correctives-v2.json'));
  global.EQUIPMENT_SURFACES = JSON.parse(fs.readFileSync('assets/models/equipment-surfaces-r76.json'));
  assert.equal(await FangModel.ready(30000), 'ready');
  const rig = StoryCast.rig('fang', engine), scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group); group.add(rig.root); rig.root.scale.set(-1, 1, 1); StoryCast.market.wear(rig, 'fight');
  await new Promise(r => setTimeout(r, 50)); const M = rig.fangModel; assert.ok(M && M.bx, 'the boxing clips are read');
  const foe = new THREE.Object3D(), head = new THREE.Object3D(); head.position.set(0, 1.75, 1.8); foe.add(head); group.add(foe);
  const F = { rabbit: { action: null, down: 0 }, lion: { action: null, down: 0 } }, match = { phase: 'round', time: 0, phaseTime: 0, result: null, fighters: F }; let rs = null;
  const fv = { match, coaches: { lion: { joints: { head } }, rabbit: rig }, recoveryState: () => rs }; window.app = { engine: { arena: { rabbit: rig, fightView: fv } } };
  let clock = 0, id = 0; const opts = (o = {}) => ({ stance: 1, guardElbowBack: .55, guardWidth: .24, guardHeight: 1.72, guardCover: 1, keepFaceClear: true, ...o });
  const pose = (tech, phase, o) => { clock += 1 / 30; window.__fangClock = clock; match.time += 1 / 30; rig.update(phase * 1.22, tech, 'one_two', opts(o)); scene.updateMatrixWorld(true); return M.bx.dbg; };
  const act = (tech, extra = {}) => { F.rabbit.action = { id: ++id, move: tech, start: match.time, ...extra }; };
  for (let i = 0; i < 15; i++) pose('guard', .35); assert.equal(M.bx.dbg.k, 'loco'); assert.ok(M.bx.dbg.w > .99, 'the boxing is fully in after the blend');
  const kinds = {}; const finite = () => Object.values(M.B).every(b => [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w, b.position.x, b.position.y, b.position.z].every(Number.isFinite));
  // punches: the recorded punch for that hand, and at contact the model's fist on the game's fist (under 4 cm)
  for (const p of punches) { act(p); let best = 9; for (let ph = 0; ph <= 1.001; ph += 1 / 30) { const d = pose(p, ph); kinds[p] = d.k; if (Math.abs(ph - { jab: .42, cross: .42, hook: .46, rear_hook: .46, uppercut: .45, rear_uppercut: .45 }[p]) < .02) { const side = /^(jab|hook|uppercut)$/.test(p) ? 'L' : 'R'; best = Math.min(best, FangModel.probe(rig).arms[side].off); } assert.ok(finite(), p + ' pose finite'); }
    assert.equal(kinds[p], 'punch', p + ' plays a recorded punch'); assert.ok(best < .04, p + ': fist on the game\'s fist at contact, ' + best.toFixed(3) + ' m');
    act('guard'); F.rabbit.action = null; for (let i = 0; i < 8; i++) pose('guard', .35); }
  act('slip'); kinds.slip = pose('slip', .4, { defenceSide: 1 }).k; act('roll'); kinds.roll = pose('roll', .4, { defenceSide: -1 }).k; act('guard'); kinds.block = pose('guard', .3, { guardStyle: 'parry' }).k;
  act('step'); kinds.step = pose('step', .3, { stepDirection: 1 }).k; F.rabbit.action = null; kinds.guard = pose('guard', .35).k;
  assert.deepEqual([kinds.slip, kinds.roll, kinds.block, kinds.step, kinds.guard], ['slip', 'duck', 'block', 'loco', 'loco'], 'defences and footwork have their clips');
  for (const m of others) assert.ok(kinds[m] || m === 'guard', 'mapped: ' + m);
  F.rabbit.dazedUntil = match.time + .62; const feet = () => ['FootL', 'FootR'].map(n => M.B[n].getWorldPosition(new THREE.Vector3())); pose('guard', .35); const f0 = feet(); for (let i = 0; i < 12; i++) { assert.equal(pose('guard', .35).k, 'stag', 'a burst that staggers him plays the recorded stagger'); assert.ok(finite()); }
  assert.ok(feet().every((p, i) => p.distanceTo(f0[i]) < .04), 'staggering, his feet stay on the game\'s footing'); for (let i = 0; i < 12; i++) pose('guard', .35); assert.equal(M.bx.dbg.k, 'loco');
  // knocked down (the fight tips his root over, fight-arena.js recoveryState): the recorded fall lies on the ground, nothing under it, then the get-up stands him up
  F.rabbit.down = 1; for (let a = 0; a < 3.8; a += 1 / 30) { rs = { tilt: -1.47 * Math.min(1, a / .78) * (a < 2.55 ? 1 : Math.max(0, 1 - (a - 2.55) / 1.05)), roll: 0, down: 1, age: a }; rig.root.quaternion.setFromEuler(new THREE.Euler(rs.tilt, 0, 0, 'YXZ')); const d = pose('guard', .35, { down: 1 }); assert.ok(finite());
    const ys = ['Hips', 'Head', 'FootL', 'FootR'].map(n => M.B[n].getWorldPosition(new THREE.Vector3()).y), low = Math.min(...ys); assert.ok(low > -.02, 'never under the street at ' + a.toFixed(2) + ': ' + low.toFixed(3)); if (a > .15 && a < .6) assert.ok(Math.min(ys[2], ys[3]) < .3, 'falling, his feet stay down at ' + a.toFixed(2) + ': ' + ys.map(y => y.toFixed(2)));
    if (Math.abs(a - .85) < .02) { assert.equal(d.k, 'kd'); assert.ok(M.B.Hips.getWorldPosition(new THREE.Vector3()).y < .35, 'lying at .85 s'); }
    if (Math.abs(a - 3.6) < .02) { assert.equal(d.k, 'up'); assert.ok(M.B.Head.getWorldPosition(new THREE.Vector3()).y > 1.4, 'standing at 3.6 s'); } }
  F.rabbit.down = 0; rs = null; rig.root.quaternion.identity(); for (let i = 0; i < 10; i++) pose('guard', .35);
  // the switch: the old rig-copy pose, exactly as without the boxing layer
  const snap = () => Object.values(M.B).map(b => b.quaternion.toArray().concat(b.position.toArray()).map(v => v.toFixed(6)).join()).join('|');
  act('jab'); window.__fangBoxOff = true; for (let i = 0; i < 200; i++) rig.update(.42 * 1.22, 'jab', 'one_two', opts()); const off = snap(); const bx = M.bx; M.bx = null; rig.update(.42 * 1.22, 'jab', 'one_two', opts()); const none = snap(); M.bx = bx;
  assert.equal(off, none, '__fangBoxOff gives the pose without the boxing layer'); delete window.__fangBoxOff; for (let i = 0; i < 12; i++) pose('jab', .42); assert.notEqual(snap(), off, 'and the boxing changes it');
  // outside a fight nothing changes
  window.app.engine.arena.fightView = null; for (let i = 0; i < 200; i++) rig.update(.5, 'guard', 'one_two', opts()); const film = snap(); M.bx = null; rig.update(.5, 'guard', 'one_two', opts()); assert.equal(snap(), film, 'no boxing outside a bout'); M.bx = bx;
  console.log('fang-boxing ok', JSON.stringify(kinds));
})().catch(e => { console.error(e); process.exit(1); });
