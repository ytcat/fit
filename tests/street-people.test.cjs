'use strict';
/* The finished bodies of the street people: files light enough, five at most, two of a kind never side by side, feet that stay where they stand. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), root = path.resolve(__dirname, '..'), at = f => path.join(root, f);
const T = require(at('assets/vendor/three.min.js')), DIR = 'assets/characters/street-people/'; Object.assign(globalThis, { window: globalThis, THREE: T }); globalThis.document = { currentScript: { src: 'x/adventure/free-walk/street-people.js?v=1' } };
globalThis.fetch = async u => { const b = fs.readFileSync(at(u.replace(/^x\//, '').replace(/\?.*/, ''))); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b }; };
T.GLTFLoader = class { parse(b, _, ok) { const n = b.readUInt32LE(12), J = JSON.parse(b.slice(20, 20 + n)), scene = new T.Group(); for (const name of ['Head', 'Body', 'Hair']) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(9), 3)); g.setIndex([0, 1, 2]); const m = new T.Mesh(g, new T.MeshStandardMaterial()); m.name = name; m.material.name = 'Skin'; scene.add(m); } ok({ scene, parser: { json: J } }); } };
for (const f of ['cast-body', 'street-skirt', 'street-people']) vm.runInThisContext(fs.readFileSync(at('adventure/free-walk/' + f + '.js'), 'utf8'), { filename: f });
const SP = globalThis.StreetPeople, wait = () => new Promise(r => setTimeout(r, 5));
(async () => {
  let all = 0; for (const id of Object.keys(SP.KINDS)) for (const f of ['hi/street.glb', 'lo/street.glb', 'rig.json']) all += fs.statSync(at(DIR + id + '/' + f)).size; assert.ok(all < 6.1e6, 'files ' + all);
  for (const id of Object.values(SP.ROLE).flat()) assert.ok(SP.KINDS[id], id);
  const scene = new T.Scene(), people = new Set(), add = (id, x, z, ry = 0) => { const m = new T.Group(); m.position.set(x, 0, z); m.rotation.y = ry; m.userData.townFolk = { id, no: people.size, want: 0, b: { fade: { value: 0 }, mesh: { visible: true, castShadow: false, geometry: 0 } } }; scene.add(m); people.add(m); return m; };
  const cam = new T.PerspectiveCamera(40, .5, .1, 100); cam.position.set(0, 1.9, -4); cam.lookAt(0, 1, 6); cam.updateMatrixWorld(); const p = { x: 0, z: 0 }, kerb = (x, z) => z > 4 ? .12 : 0;
  const walker = add('flower', -1.2, 1), talk = add('porter', .8, 2, Math.PI); add('porter', .2, 3.4); add('old', -.8, 4.6); add('kid', .3, 5.2); add('runner', .9, 6); add('paper', -.3, 6.8); const far = add('old', .5, 25);
  let ph = 0, worst = 0, most = 0, same = 9, held = {}; const v = new T.Vector3(), dt = 1 / 60;
  for (let i = 0; i < 900; i++) {
    walker.position.z += (i > 300 ? .5 : 1.1) * dt; if (i > 500) walker.position.x += .4 * dt; const a = walker.userData.townFolk.cast; ph += (i > 300 ? .5 : 1.1) * dt / (a?.now ? a.metres : 1.2); if (i === 400) talk.rotation.y += 1.2;
    scene.updateMatrixWorld(true); for (const m of people) m.userData.townFolk.cast?.drive(m === walker ? 'walk' : m === talk ? 'talk' : 'stand', m === walker ? ph : i * dt, dt, m.userData.townFolk); SP.near(people, dt, p, cam, { ground: kerb }); if (i % 10 === 0) await wait();
    const on = SP.actors.filter(q => q.of); most = Math.max(most, on.length); for (const q of on) for (const r of on) if (q !== r && q.K === r.K) same = Math.min(same, q.m.position.distanceTo(r.m.position));
    for (const q of on) if (q.posed && q.fade === 1) for (const s of 'LR') { q.body.bone['Toes.' + s].getWorldPosition(v); assert.ok(Number.isFinite(v.x + v.y + v.z), 'a number'); const k = q.K.id + q.of.no + s, f = q.feet[s], h = held[k]; if (f.on && !(f.t > 0)) { if (h) { h.d += Math.hypot(v.x - h.x, v.z - h.z); h.x = v.x; h.z = v.z; worst = Math.max(worst, h.d); } else held[k] = { x: v.x, z: v.z, d: 0 }; assert.ok(v.y > -.02 && v.y < .22, k + ' foot at ' + v.y); } else held[k] = null; }
  }
  assert.equal(most, SP.limits.DRAWN); assert.ok(same > 2, 'two of a kind ' + same); assert.ok(worst < .03, 'a standing foot slid ' + worst); assert.equal(far.userData.townFolk.cast, undefined); assert.ok([...people].some(m => m.userData.townFolk.hush === 1 && !m.userData.townFolk.b.mesh.visible), 'nobody close by in an old body');
  SP.drop(); assert.ok([...people].every(m => !m.userData.townFolk.cast)); assert.equal(SP.actors.length, 0);
  const html = fs.readFileSync(at('index.html'), 'utf8'), order = ['cast-body.js', 'street-skirt.js', 'street-people.js', 'town-folk.js'].map(f => html.indexOf('/free-walk/' + f)); assert.ok(order.every((x, i) => x > 0 && (!i || x > order[i - 1]))); assert.match(fs.readFileSync(at('offline-manifest.json'), 'utf8'), /street-people\/market\/hi\/street\.glb/);
  console.log('PASS street people: ' + (all / 1e6).toFixed(2) + ' MB, at most ' + most + ' bodies, worst standing foot ' + (worst * 100).toFixed(1) + ' cm, same kind nearest ' + same.toFixed(1) + ' m');
})().catch(e => { console.error(e); process.exit(1); });
