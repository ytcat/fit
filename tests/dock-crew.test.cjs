// Owner 2026-12-08: "create them in blender ... cook until all figures look as much realistic as possible (but fit game concept and
// colors)". The Docks crowd (arena-sets.js 'docks': the Docks films and the Rourke fight) is the realistic Blender crew of
// dock-crew.js: eight sculpted, textured workers rendered from 5 directions (3 more drawn mirrored) in six poses into one atlas, shown as cards that face the camera.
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
assert.ok(!sets.build('championship', 'en').stats.people.cards, 'seated championship keeps modelled spectators');
window.TownCrowd=null;assert.ok(!sets.build('street','en').stats.people.cards,'street falls back with TownCrowd disabled');

// The atlas: a WebP, 16 x 16 cells of 1:2 (8 workers x 6 poses x 5 directions = 240 cells), at most 4096 px a side for phones; the page loads
// dock-crew.js before arena-sets.js, and the offline cache carries both files.
const webp = fs.readFileSync(path.join(root, 'assets/dock-crew/crew.webp'));
assert.equal(webp.toString('ascii', 0, 4), 'RIFF'); assert.equal(webp.toString('ascii', 8, 12), 'WEBP');
assert.ok(webp.length < 2.5e6, 'atlas ' + webp.length + ' bytes');
const size = (() => { const t = webp.toString('ascii', 12, 16); if (t === 'VP8X') return [1 + webp.readUIntLE(24, 3), 1 + webp.readUIntLE(27, 3)]; if (t === 'VP8 ') return [webp.readUInt16LE(26) & 0x3fff, webp.readUInt16LE(28) & 0x3fff]; const b = webp.readUInt32LE(21); return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]; })();
assert.equal(C.grid, 16); assert.equal(C.dirs, 5); assert.deepEqual([...C.poses], ['idle', 'raise', 'clapA', 'clapB', 'pumpMid', 'cheer']);
assert.ok(8 * C.poses.length * C.dirs <= C.grid * C.grid, 'every cell fits');
assert.ok(size[0] % 16 === 0 && size[1] % 16 === 0 && size[1] / 16 === 2 * size[0] / 16 && Math.max(...size) <= 4096, 'atlas cells ' + size);

// The crowd moves: the set's tick drives the cards' clock and cheer; the shader's pose choice (mirrored here) has everyone on their
// own rhythm, clapping or pumping fists part of the time, more of it as the crowd cheers, and all six poses in use: arms rise
// before clapping or pumping and lower after (no jump from idle to a clap), fists go up through the halfway pose and back down.
// Directions: the two nearest views are dithered together (no jump every 45 deg), the far side's views are mirrored cells.
const mat = cards[0].material; d.tick(0, 1, 12.5); assert.equal(mat.uniforms.time.value, 12.5); assert.equal(mat.uniforms.cheer.value, 0);
d.cheer = 1.6; d.tick(0, 1, 13); assert.equal(mat.uniforms.cheer.value, 1.6); d.cheer = 0;
assert.ok(/fract\(time/.test(mat.vertexShader) && /cheer/.test(mat.vertexShader), 'the shader animates the poses');
assert.ok(/vBlend = smoothstep/.test(mat.vertexShader) && /n < vBlend \? t1 : t0/.test(mat.fragmentShader), 'neighbouring directions dithered');
assert.ok(/f > 4\.5 \? frames - f : f/.test(mat.vertexShader), 'directions 5..7 are mirrored cells');
// the shader's cell lookup, mirrored: every (worker, pose, direction) lands in its own cell inside the grid
const cellOf = (n, p, f) => { const k = f > 4.5 ? 8 - f : f, i = (n * 6 + p) * 5 + k; return [i % 16, Math.floor(i / 16)]; };
const used = new Set(); for (let n = 0; n < 8; n++) for (let p = 0; p < 6; p++) for (let f = 0; f < 8; f++) { const [c, r] = cellOf(n, p, f); assert.ok(r < 16); used.add(c + ',' + r); }
assert.equal(used.size, 240);
const fract = x => x - Math.floor(x);
const poseAt = (fx, fz, time, cheer) => { const h1 = fract(Math.sin(fx * 12.9898 + fz * 78.233) * 43758.5453), h2 = fract(h1 * 7.13 + .37), h3 = fract(h1 * 13.7 + .71);
  const T = 5 + 4 * h2, ph = fract(time / T + h3), act = Math.min(Math.max(.32 + .55 * cheer, 0), .95); if (ph >= act) return 0;
  if (Math.min(ph, act - ph) * T < .18) return 1;
  if (h2 < .62 - .3 * Math.min(cheer, 1)) return fract(time * (3 + 1.2 * h3) + h1) < .5 ? 2 : 3;
  const q = fract(time * (1.3 + .5 * h3) + h1); return q < .2 ? 4 : q < .6 ? 5 : q < .8 ? 4 : 1; };
const feet = []; for (const m of cards) { const p = m.geometry.attributes.position; for (let v = 0; v < p.count; v += 4) feet.push([p.getX(v), p.getZ(v)]); }
const share = cheer => { const c = [0, 0, 0, 0, 0, 0]; for (let t = 0; t < 30; t += .37) for (const [x, z] of feet) c[poseAt(x, z, t, cheer)]++; const n = c.reduce((a, b) => a + b); return c.map(v => v / n); };
const calm = share(0), loud = share(1.6);
assert.ok(calm[0] > .55 && calm[0] < .8 && calm[2] + calm[3] > .12 && calm[5] > .02 && calm.every(v => v > 0), 'everyday crowd: mostly standing, some clapping and cheering, every pose ' + calm.map(v => v.toFixed(2)));
assert.ok(loud[0] < .15 && loud[4] + loud[5] > .3 && loud[2] + loud[3] > .2 && loud[1] < .25, 'a roaring crowd claps and pumps fists ' + loud.map(v => v.toFixed(2)));
// smooth: from standing a worker always goes through 'raise' first, and a fist goes up to 'cheer' only from the halfway pose
let jumps = 0, steps = 0; for (const [x, z] of feet.slice(0, 60)) { let prev = poseAt(x, z, 0, 1); for (let t = .02; t < 30; t += .02) { const cur = poseAt(x, z, t, 1);
  if (cur !== prev) { steps++; if ((prev === 0 && cur !== 1) || (cur === 0 && prev !== 1) || (cur === 5 && prev !== 4) || (prev === 5 && cur !== 4)) jumps++; } prev = cur; } }
assert.ok(steps > 500 && jumps / steps < .02, 'pose changes go through the in-between poses ' + jumps + '/' + steps);
const together = feet.slice(0, 40).map(([x, z]) => poseAt(x, z, 7.3, 1.6)); assert.ok(new Set(together).size >= 3, 'not all in step');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.ok(html.indexOf('dock-crew.js') > 0 && html.indexOf('dock-crew.js') < html.indexOf('arena-sets.js'), 'index.html loads dock-crew.js before arena-sets.js');
const manifest = fs.readFileSync(path.join(root, 'offline-manifest.json'), 'utf8');
assert.ok(/dock-crew\.js/.test(manifest) && /assets\/dock-crew\/crew\.webp/.test(manifest), 'offline manifest');
assert.ok(C.url.endsWith('assets/dock-crew/crew.webp?v=' + C.url.split('?v=')[1]));
console.log(`PASS dock crew: ${p.count} cards (${Object.entries(p.species).map(([k, v]) => k + ' ' + v).join(', ')}), atlas ${size.join('x')} ${webp.length} bytes, poses calm ${calm.map(v => v.toFixed(2))} loud ${loud.map(v => v.toFixed(2))}`);
