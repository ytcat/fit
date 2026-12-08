// Owner 2026-12-07: "Redesign better some port workers from Fight with alligator. Make them more realistic and less geometric
// than now. Make different ones." The Docks crowd (arena-sets.js 'docks', the Docks films and the Rourke fight) is the dock crew of
// dock-workers.js: eight working species, three builds, layered workwear, three levels of detail inside the phone budget.
const assert = require('node:assert/strict');
global.THREE = require('../assets/vendor/three.min.js'); global.window = global;
global.document = { createElement: () => ({ getContext: () => new Proxy({ measureText: t => ({ width: t.length * 25 }) }, { get: (o, k) => o[k] || (() => { }) }) }) };
const W = require('../dock-workers.js'), sets = require('../arena-sets.js'), tri = g => g ? g.index.count / 3 : 0;
const PERSON_MAX = 1500;

for (const s of ['bear', 'bull', 'boar', 'walrus', 'hippo', 'rhino', 'bulldog', 'wolf']) assert.ok(W.species.includes(s), 'species ' + s);
for (const o of ['vestTee', 'overalls', 'jacket', 'rain', 'singlet']) assert.ok(W.outfits.includes(o), 'outfit ' + o);

// Every worker: three levels of detail that fall in cost, the finest under the per-person cap, shade and slot on every vertex.
const seen = { species: new Set(), outfit: new Set(), pose: new Set(), build: new Set(), hat: new Set() };
let worst = 0;
for (let i = 0; i < 600; i++) {
  const pl = W.plan({ seed: i * 2654435761 >>> 0 || 1, st: { cheer: .3 }, up: 0 });
  for (const k of Object.keys(seen)) seen[k].add(pl[k]);
  const cost = [0, 1, 2].map(t => { const q = W.parts(t, pl); return tri(q.body) + tri(q.head) + tri(q.hat); });
  assert.ok(cost[0] < cost[1] && cost[1] < cost[2], `levels fall in cost ${cost} (${pl.species}/${pl.outfit})`);
  worst = Math.max(worst, cost[2]);
  const q = W.parts(2, pl);
  for (const g of [q.body, q.head]) { const S = g.attributes.slot, H = g.attributes.shade; assert.equal(S.count, g.attributes.position.count); for (let v = 0; v < S.count; v++) { assert.ok(S.getX(v) >= 0 && S.getX(v) < W.slots); assert.ok(H.getX(v) > .3 && H.getX(v) < 1.3); } }
  // Join: the top of the neck sits inside the skull at the plan's head position and size (no gap under the chin, no floating head).
  const P = q.body.attributes.position, sl = q.body.attributes.slot; let top = -1, topZ = 0;
  for (let v = 0; v < P.count; v++) if (sl.getX(v) === 0 && Math.abs(P.getX(v)) < .06 && P.getY(v) > 1.45 && P.getY(v) > top) { top = P.getY(v); topZ = P.getZ(v); }
  const hb = q.head.attributes.position; let lo = 9; for (let v = 0; v < hb.count; v++) lo = Math.min(lo, hb.getY(v));
  const skullBottom = pl.headAt[1] + pl.hs / pl.sc * Math.max(lo, -.12);
  assert.ok(top > skullBottom - .005 && top < pl.headAt[1], `neck top ${top.toFixed(3)} reaches into the head (bottom ${skullBottom.toFixed(3)}) for ${pl.species}`);
}
assert.ok(worst <= PERSON_MAX, 'worst dock worker ' + worst);
assert.ok(seen.species.size === 8 && seen.outfit.size >= 7 && seen.pose.size >= 10 && seen.build.size === 3 && seen.hat.size >= 4, 'variety ' + JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v]]))));

// Where the realistic crew (dock-crew.js, tests/dock-crew.test.cjs) is switched off, the Docks venue uses this crew: the front ring
// at full detail, inside the venue budget; other venues keep their spectators.
window.DockCrew = false;
const d = sets.build('docks', 'en'), p = d.stats.people;
assert.ok(p.species.walrus && p.species.rhino && p.species.bull && !p.species.rabbit, 'Docks crowd is the dock crew ' + JSON.stringify(p.species));
assert.ok(p.tiers[2] >= 15 && p.max <= PERSON_MAX && d.stats.triangles <= 57500, `docks ${p.tiers} ${p.max} ${d.stats.triangles}`);
assert.equal(sets.build('docks', 'en').stats.triangles, d.stats.triangles, 'deterministic');
assert.ok(!sets.build('street', 'en').stats.people.species.walrus, 'street crowd unchanged');
console.log(`PASS dock workers: ${[...seen.species].join(', ')}; worst ${worst} triangles; docks ${p.count} people (levels ${p.tiers.join('/')}), set ${d.stats.triangles}`);
