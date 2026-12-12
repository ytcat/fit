// node tests/town-crew.test.cjs — the realistic town people (town-crew.js), made in Blender like the Docks crew (dock-crew.js).
// Owner 2026-12-09: "continue with rest of not main figures in all the game in the same style ... business people, moms kids,
// criminals, neighborhood teenagers, skaters, shop owners, market sellers, street cleaners, builders, cops".
// Each person is one picture (assets/town-crew/<who>.webp: idle + an 8-frame walk, 5 directions) shown as an upright card.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
global.THREE = require('../assets/vendor/three.min.js'); global.window = global;
global.document = { createElement: () => ({ getContext: () => null }) };
const T = require('../town-crew.js'), root = path.join(__dirname, '..');

// The cast: every kind of background person the owner listed, each an animal in everyday clothes (no humans), human heights.
assert.deepEqual([...T.cast], ['suit', 'officecat', 'mom', 'kid', 'girl', 'teen', 'skater', 'cleaner', 'builder', 'cop', 'hyena', 'shopkeep', 'seller', 'granny',
  'dad', 'lanky', 'boxer', 'grandpa', 'badger', 'ewe']);
// Owner 2026-12-09: "different sizes, smaller, taller, fat, skinny, muscular, old and gray" - modelled builds, not stretched copies.
const builds = new Set(T.cast.map(w => T.info(w).build));
for (const b of ['average', 'small', 'fat', 'skinny', 'muscular', 'stout', 'old']) assert.ok(builds.has(b), 'build ' + b);
assert.ok(T.info('lanky').height > 1.9 && T.info('badger').height < 1.6, 'tall and short grown-ups');
// ...and everyone a little different on top: height +-6% (children +-10%), width +-8%, the same every time for the same person.
const vs = Array.from({ length: 40 }, (_, n) => T.vary('cop', n)); assert.deepEqual(T.vary('cop', 7), vs[7]);
assert.ok(vs.every(v => Math.abs(v.height / 1.84 - 1) <= .06 + 1e-9 && Math.abs(v.wide - 1) <= .08 + 1e-9));
assert.ok(Math.max(...vs.map(v => v.wide)) - Math.min(...vs.map(v => v.wide)) > .1, 'widths spread');
const sizeCheck=T.person('cop', { wide: 1.07 });assert.equal(sizeCheck.userData.townCrew.card.material.uniforms.width.value,1.07);sizeCheck.userData.dispose();
const roles = new Set(T.cast.map(w => T.info(w).role));
for (const r of ['business', 'parent', 'child', 'teen', 'worker', 'police', 'crook', 'shop', 'market', 'elder', 'athlete']) assert.ok(roles.has(r), 'role ' + r);
for (const w of T.cast) { const i = T.info(w); assert.ok(i.height > 1.1 && i.height < 1.95, w + ' height'); assert.ok(!/human|man|woman/.test(i.animal)); }
assert.ok(T.info('kid').height < 1.3 && T.info('girl').height < 1.3, 'children are small');
assert.equal(T.info('nobody'), undefined); assert.throws(() => T.person('nobody'));

// Atlases: one WebP per person, 8 x 6 cells of 1:2 (9 poses x 5 directions = 45 cells), small enough for phones.
assert.equal(T.poses, 9); assert.equal(T.dirs, 5); assert.ok(T.poses * T.dirs <= T.cols * T.rows);
const sizeOf = b => { const t = b.toString('ascii', 12, 16); if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; };
let bytes = 0; const hashes = new Set();
// Until every picture ships, TownCrew.complete stays false and the game keeps its modelled figures (no empty cards).
const shipped = T.cast.filter(w => fs.existsSync(path.join(root, 'assets/town-crew', w + '.webp')));
assert.equal(T.complete, shipped.length === T.cast.length, 'complete only with every picture: ' + shipped.length + '/' + T.cast.length);
for (const w of shipped) {
  const b = fs.readFileSync(path.join(root, 'assets/town-crew', w + '.webp'));
  assert.equal(b.toString('ascii', 0, 4), 'RIFF'); assert.equal(b.toString('ascii', 8, 12), 'WEBP');
  const [x, y] = sizeOf(b); assert.ok(x === 128 * T.cols && y === 256 * T.rows, w + ' atlas ' + x + 'x' + y);
  assert.ok(b.length < 600e3, w + ' ' + b.length + ' bytes'); bytes += b.length; hashes.add(require('node:crypto').createHash('md5').update(b).digest('hex'));
}
assert.equal(hashes.size, shipped.length, 'every person has their own picture');
// the shader's cell lookup (mirrored here): every (pose, direction) lands in its own cell inside the grid
const used = new Set(); for (let p = 0; p < 9; p++) for (let f = 0; f < 8; f++) { const k = f > 4.5 ? 8 - f : f, i = p * 5 + k; assert.ok(Math.floor(i / 8) < 6); used.add(i); }
assert.equal(used.size, 45);

// A person: one card (2 triangles) + a soft shadow; walkPose drives the stride phase; the shader picks the view and the walk frame.
const g = T.person('cop'), card = g.userData.townCrew.card;
assert.equal(card.geometry.index.count, 6); assert.ok(card.material.isShaderMaterial && card.material.fog);
assert.equal(g.children.length, 3); assert.equal(card.userData.townCrew, 'cop');
T.walkPose(g, 1.37, 1); assert.equal(card.material.uniforms.phase.value, 1.37); assert.equal(card.material.uniforms.moving.value, 1);
T.idle(g); assert.equal(card.material.uniforms.moving.value, 0);
assert.ok(/floor\(fract\(phase\) \* 8\.0\)/.test(card.material.vertexShader), '8 walk frames per stride');
assert.ok(/f > 4\.5 \? 8\.0 - f : f/.test(card.material.vertexShader), 'directions 5..7 are mirrored cells');
assert.ok(/n < vBlend \? t1 : t0/.test(card.material.fragmentShader), 'neighbouring directions dithered');
const kid=T.person('kid'); assert.equal(kid.userData.townCrew.height, T.info('kid').height); kid.userData.dispose();

// A crowd: one mesh per kind of person + one shadow mesh, every card 2 triangles.
const c = T.crowd([{ who: 'mom', x: 0, z: 0, w: 1.08 }, { who: 'kid', x: 1, z: 0 }, { who: 'mom', x: 2, z: 1, ry: 1 }, { who: 'nobody', x: 0, z: 0 }], { tint: '#e8dccb' });
assert.deepEqual(c.userData.townCrewCrowd, { cards: 3, kinds: 2 }); assert.equal(c.children.length, 5);
assert.equal(c.children.filter(m => m.userData.townCrewCrowd).reduce((s, m) => s + m.geometry.index.count / 3, 0), 6);
assert.ok(c.children.every(m => m.userData.dispose || m.name.includes('shadows') || m.geometry.attributes.wide), 'crowd widths');
c.userData.dispose(); g.userData.dispose(); assert.equal(T.activeAtlases(),0);
for (const [sp, k] of [['hare', 0], ['fox', 1], ['bear', 0], ['cat', 1]]) assert.ok(T.cast.includes(T.forLook({ species: sp }, k)));

// Wired into the game, each with the modelled figures kept where town-crew.js is not loaded.
const src = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = src('index.html'); assert.ok(html.indexOf('town-crew.js') > 0 && html.indexOf('town-crew.js') < html.indexOf('free-walk-town.js'), 'index.html loads town-crew.js early');
const fw = src('adventure/free-walk/free-walk-town.js'); assert.ok(/TownCrew\?\.complete/.test(fw) && /userData\.townCrew/.test(fw), 'free walk town: walkers are town crew cards');
const sl = src('adventure/story/street-life.js'); assert.ok(/TownCrew/.test(sl), 'story street walkers');
const ss = src('adventure/story/story-sets.js'); assert.ok(/TC\.crowd\(folk/.test(ss), 'story market crowd');
const ms = src('adventure/story/market-sets.js'); assert.ok(/TownCrew/.test(ms) && /\.crowd\(/.test(ms), 'dream market keepers and shoppers');
const manifest = src('offline-manifest.json'); assert.ok(/town-crew\.js/.test(manifest), 'offline manifest: script');
for (const w of shipped) assert.ok(manifest.includes('assets/town-crew/' + w + '.webp'), 'offline manifest: ' + w);
console.log(`PASS town crew: ${T.cast.length} people, ${(bytes / 1e6).toFixed(2)} MB of pictures`);
