// Owner 2026-12-09: the town people "to the arena crowds and fair too". The town crowd (dock-crew.js TownCrowd: the 16 grown-up
// town people in the Docks crew's six crowd poses, two atlases) fills the standing crowds of the street, underground, boxing club
// and gym rematch venues, the ringside fans (fight-referee.js FightAudience); TownCrew cards stand at the fair (families, stall
// and ride staff), the market stalls and the Copper Tap pub. Every switch is off until the pictures ship; this test forces it on.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
global.THREE = require('../assets/vendor/three.min.js'); global.window = global; global.performance = require('node:perf_hooks').performance;
global.document = { createElement: () => ({ getContext: () => new Proxy({ measureText: t => ({ width: t.length * 25 }) }, { get: (o, k) => o[k] || (() => { }) }) }) };
const root = path.join(__dirname, '..'), src = f => fs.readFileSync(path.join(root, f), 'utf8');
const C = require('../dock-crew.js'), sets = require('../arena-sets.js'), town = C.town;
assert.equal(town.names.length, 16); assert.equal(new Set(town.names).size, 16);
assert.ok(town.halves.every(h => h.rows === 8 && h.url.includes('assets/town-crew/crowd-')));

// Plans: deterministic, both halves, all 16 people, heights from each person's own (1.52 m badger .. 1.94 m lanky).
const seen = new Set();
for (let i = 1; i < 600; i++) { const s = (Math.imul(i, 2654435761) >>> 0) || 1, a = town.plan({ seed: s }); assert.deepEqual(a, town.plan({ seed: s })); seen.add(a.name); assert.ok(a.h > 1.45 && a.h < 2.2, a.name + ' ' + a.h); }
assert.equal(seen.size, 16, 'every town person in the crowds');

// Forced on: the standing venues become town cards, the Docks stays the dock crew, the seated venues stay modelled.
window.TownCrowd = town;
const counts = {};
for (const id of ['street', 'underground', 'boxing_club', 'docks', 'championship']) {
  const v = sets.build(id, 'en'), p = v.stats.people, cards = []; v.group.traverse(m => { if (m.userData.townCrowd) cards.push(m); });
  counts[id] = cards.reduce((s, m) => s + m.geometry.index.count / 6, 0);
  if (['street', 'underground', 'boxing_club'].includes(id)) {
    assert.ok(p.cards === p.count && counts[id] === p.count && p.count > 30, id + ' crowd is town cards ' + JSON.stringify({ p: p.count, cards: counts[id] }));
    assert.ok(cards.every(m => m.material.isShaderMaterial && /crowd-[ab]/.test(m.material.uniforms.map.value.image?.src || 'crowd-a')), id);
    v.tick?.(0, 0, 3.2); assert.ok(cards.every(m => m.material.uniforms.time.value === 3.2), id + ' town cards animate');
  } else assert.equal(counts[id], 0, id + ' keeps its own crowd');
}
window.TownCrowd = null;
assert.ok(!sets.build('street', 'en').stats.people.cards, 'off: the street keeps its modelled crowd');

// Ringside fans: 72 cards facing the ring, all 16 people, clapping with the bout; off: the 72 modelled blobs.
window.TownCrowd = town; require('../fight-referee.js');
const fans = new window.FightAudience(new THREE.Group()), who = new Set(fans.root.children.map(m => m.userData.townCrowd));
assert.equal(fans.root.children.length, 72); assert.equal(who.size, 16);
assert.ok(fans.root.children.every(m => m.userData.audienceSide >= 0 && m.geometry.index.count === 6));
for (const m of fans.root.children) { const yaw = m.geometry.attributes.info.getX(0), p = m.position; assert.ok(Math.sin(yaw) * -p.x + Math.cos(yaw) * -p.z > 0, 'fan faces the ring'); }
fans.update(2, true); assert.equal(fans.mats[0].uniforms.cheer.value, 1); assert.equal(fans.mats[1].uniforms.time.value, 2);
window.TownCrowd = null; assert.ok(new window.FightAudience(new THREE.Group()).root.children.length > 72, 'off: modelled fans');

// TownCrew forced complete: market stall keepers and fair staff (venue-attendants.js), fair families, the pub.
global.document = { createElement: () => ({}) }; // no 2-D canvas here: plain shadows
require('../town-crew.js'); const TC = window.TownCrew; window.TownCrew = Object.assign({}, TC, { complete: true });
window.ArenaSets = sets; require('../adventure/story/dog-walker.js'); require('../adventure/story/street-life.js');
require('../adventure/free-walk/venue-attendants.js'); require('../adventure/free-walk/fair-families.js');
const VA = window.FreeWalkVenueAttendants, scene = new THREE.Scene();
const stalls = VA.mount(scene, ['baker', 'fish', 'spice', 'olive', 'textile', 'fruit'].map((theme, i) => ({ id: 'stall' + i, theme, x: i * 3, z: 0, yaw: .3 })), { tier: 'high' });
assert.equal(stalls.stats().placed, 6); assert.ok(stalls.stats().cards.every(w => TC.cast.includes(w)));
assert.ok(stalls.group.userData.anchors.every(a => a.worldHeight > 1.4 && a.worldHeight < 2.1), 'market keepers at 1:1 scale');
const grid = { allowed: () => true, height: () => .7 };
const fair = VA.mountFair(scene, { fairOperatingHours: { attendants: 'always' }, fairAttendants: [{ id: 'f1', theme: 'ring-toss', x: 1, z: 1 }, { id: 'f2', theme: 'tickets', x: 5, z: 2 }, { id: 'f3', theme: 'haunted-mansion', x: 9, z: 2 }] }, grid, {});
assert.deepEqual(fair.stats().cards.length, 3); assert.ok(fair.group.userData.anchors.every(a => a.worldHeight > 1.6 && a.worldHeight < 2.5), 'fair staff at the fair scale');
stalls.dispose(); fair.dispose();
const lay = { fairAttractions: [{ id: 'x', path: [[5, 8], [6, 8]] }], fairAttendants: [] }, ground = { allowed: () => true, height: () => .71 };
const fam = window.FreeWalkFairFamilies.mount(new THREE.Scene(), lay, ground, { tier: 'high' });
const r = window.FreeWalkFairFamilies.plan(lay, ground)[0]; for (let i = 0; i < 30; i++) fam.update(1 / 30, { x: r.center[0], z: r.center[1] });
assert.ok(fam.group.children.some(g => g.userData.fairFamily?.who), 'fair families are town cards');
window.TownCrew = TC;

// Source wiring: every switch keyed to the shipped pictures.
assert.ok(/TownCrew\?\.complete/.test(src('adventure/free-walk/city-storefronts.js')), 'the pub');
assert.ok(/const TOWN_READY = (true|false);/.test(src('dock-crew.js')));
console.log('PASS town crowd:', JSON.stringify(counts), '72 ringside fans', [...who].length, 'people');
