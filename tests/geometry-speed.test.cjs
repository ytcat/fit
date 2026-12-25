// node tests/geometry-speed.test.cjs - smooth normals are bit for bit what three.js makes; slices give the same value and stop cleanly.
const assert = require('node:assert/strict'), path = require('node:path'); process.chdir(path.join(__dirname, '..'));
global.THREE = require('../assets/vendor/three.min.js'); global.window = global; const own = THREE.BufferGeometry.prototype.computeVertexNormals; require('../geometry-speed.js');
const same = (g, name) => { const a = g.clone(), b = g.clone(); own.call(a); b.computeVertexNormals(); assert.deepEqual(Buffer.from(b.attributes.normal.array.buffer), Buffer.from(a.attributes.normal.array.buffer), name); };
const wild = new THREE.TorusKnotGeometry(1, .3, 90, 14); for (let i = 0; i < wild.attributes.position.array.length; i++) wild.attributes.position.array[i] += Math.sin(i * 12.9898) * .02; same(wild, 'indexed'); same(wild.toNonIndexed(), 'loose triangles');
const bare = new THREE.BufferGeometry(); bare.setAttribute('position', wild.attributes.position.clone()); bare.setIndex(wild.index.clone()); same(bare, 'no normals yet');
const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0], 3)); flat.setIndex([0, 1, 2, 0, 0, 2, 0, 3, 1]); same(flat, 'triangles without area');
global.document = { hidden: false }; require('../slices.js');
(async () => {
  let closed = 0; const steps = function* (n) { try { let s = 0; for (let i = 0; i < n; i++) { const t = performance.now(); while (performance.now() - t < 3); s += i; yield; } return s; } finally { closed++; } };
  assert.equal(Slices.drain(steps(4)), 6); let turns = 0; const beat = setInterval(() => turns++, 1); assert.equal(await Slices.run(steps(30), { ms: 10 }), 435); assert.ok(turns >= 5, 'the page had its turns (' + turns + ')');
  let n = 0; assert.equal(await Slices.run(steps(1000), { ms: 5, alive: () => ++n < 3 }), undefined); clearInterval(beat); assert.equal(closed, 3, 'the builder cleans up when it is stopped');
  console.log('geometry speed and slices ok');
})().catch(e => { console.error(e); process.exit(1); });
