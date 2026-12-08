// Owner 2026-12-08: "create them in blender ... cook until all figures look as much realistic as possible (but fit game concept and
// colors)". The Docks crowd (arena-sets.js 'docks': the Docks films and the Rourke fight) is the realistic Blender crew of
// dock-crew.js: eight sculpted, textured workers rendered from 8 directions into one atlas, shown as cards that face the camera.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
global.THREE = require('../assets/vendor/three.min.js'); global.window = global;
global.document = { createElement: () => ({ getContext: () => new Proxy({ measureText: t => ({ width: t.length * 25 }) }, { get: (o, k) => o[k] || (() => { }) }) }) };
const C = require('../dock-crew.js'), sets = require('../arena-sets.js'), root = path.join(__dirname, '..');

assert.deepEqual([...C.names], ['bear', 'bull', 'boar', 'walrus', 'hippo', 'rhino', 'bulldog', 'wolf']);
assert.equal(C.frames, 8);

// Plans: seeded, every worker and both mirror sides used, sizes in a narrow human range.
const rows = new Set(), mirrors = new Set();
for (let i = 1; i < 400; i++) { const a = C.plan({ seed: i * 2654435761 >>> 0 || 1 }), b = C.plan({ seed: i * 2654435761 >>> 0 || 1 }); assert.deepEqual(a, b); rows.add(a.row); mirrors.add(a.mirror); assert.ok(a.h > 1.7 && a.h < 2.1 && Math.abs(a.w / a.h - C.aspect) < 1e-9); }
assert.equal(rows.size, 8); assert.equal(mirrors.size, 2);

// The Docks venue: every spectator is a crew card (2 triangles), all eight workers, in the sectors' sway groups, deterministic.
const d = sets.build('docks', 'en'), p = d.stats.people;
assert.ok(p.cards === p.count && p.count > 60, 'Docks crowd is crew cards ' + JSON.stringify(p));
assert.equal(p.triangles, 2 * p.count); assert.equal(Object.keys(p.species).length, 8);
const cards = []; d.group.traverse(m => { if (m.userData.dockCrew) cards.push(m); });
assert.ok(d.sectors.flatMap(s => s.crowd).filter(m => m.userData.dockCrew).length >= 8, 'the ring crowd sways with the sectors');
assert.ok(cards.every(m => /^Arena set sector \d$/.test(m.parent.name)), 'every card in a sector (culled with it)');
assert.ok(cards.length >= 8 && cards.every(m => m.material.isShaderMaterial && m.material.fog && ['corner', 'info', 'color'].every(a => m.geometry.attributes[a])), 'card meshes');
assert.equal(cards.reduce((s, m) => s + m.geometry.index.count / 3, 0), p.triangles);
for (const m of cards) { const info = m.geometry.attributes.info; for (let v = 0; v < info.count; v++) { assert.ok(Number.isInteger(info.getY(v)) && info.getY(v) >= 0 && info.getY(v) < 8); assert.ok(Math.abs(info.getZ(v)) === 1); } }
assert.equal(sets.build('docks', 'en').stats.triangles, d.stats.triangles, 'deterministic');
assert.ok(!sets.build('street', 'en').stats.people.cards, 'other venues keep their modelled spectators');

// The atlas: a WebP, 8 columns x 8 rows of 1:2 cells, small enough for phones; the page loads dock-crew.js before arena-sets.js,
// and the offline cache carries both files.
const webp = fs.readFileSync(path.join(root, 'assets/dock-crew/crew.webp'));
assert.equal(webp.toString('ascii', 0, 4), 'RIFF'); assert.equal(webp.toString('ascii', 8, 12), 'WEBP');
assert.ok(webp.length < 1.6e6, 'atlas ' + webp.length + ' bytes');
const size = (() => { const t = webp.toString('ascii', 12, 16); if (t === 'VP8X') return [1 + webp.readUIntLE(24, 3), 1 + webp.readUIntLE(27, 3)]; if (t === 'VP8 ') return [webp.readUInt16LE(26) & 0x3fff, webp.readUInt16LE(28) & 0x3fff]; const b = webp.readUInt32LE(21); return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]; })();
assert.ok(size[0] % 8 === 0 && size[1] % 8 === 0 && size[1] / 8 === 2 * size[0] / 8, 'atlas cells ' + size);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.ok(html.indexOf('dock-crew.js') > 0 && html.indexOf('dock-crew.js') < html.indexOf('arena-sets.js'), 'index.html loads dock-crew.js before arena-sets.js');
const manifest = fs.readFileSync(path.join(root, 'offline-manifest.json'), 'utf8');
assert.ok(/dock-crew\.js/.test(manifest) && /assets\/dock-crew\/crew\.webp/.test(manifest), 'offline manifest');
assert.ok(C.url.endsWith('assets/dock-crew/crew.webp?v=' + C.url.split('?v=')[1]));
console.log(`PASS dock crew: ${p.count} cards (${Object.entries(p.species).map(([k, v]) => k + ' ' + v).join(', ')}), atlas ${size.join('x')} ${webp.length} bytes`);
