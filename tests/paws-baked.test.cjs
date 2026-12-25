// node tests/paws-baked.test.cjs - the baked paw files are what paws.js builds (positions, normals, colours, triangles), every
// species has both files, and a page that cannot read them still gets its paws from the worker.
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
process.chdir(path.join(__dirname, '..')); global.THREE = require('../assets/vendor/three.min.js'); global.window = global;
const FILE = path.resolve('adventure/story/paws.js'), Sync = require(FILE); assert.equal(Sync.sync, true);
const page = (fetch, Worker) => { global.document = { currentScript: { src: 'http://x/paws.js' } }; global.location = { href: 'http://x/' }; global.fetch = fetch; if (Worker) global.Worker = Worker; else delete global.Worker; const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(FILE, 'utf8'))(m, m.exports); delete global.document; return m.exports; };
const asked = [], file = async u => { asked.push(u); return new Response(fs.readFileSync(u.split('?')[0])); }, wait = async f => { for (let i = 0; i < 400 && !f(); i++) await new Promise(r => setTimeout(r, 5)); assert.ok(f()); };
(async () => {
  const P = page(file, null); assert.equal(P.sync, false);
  for (const sp of P.species) for (const wraps of [false, true]) assert.equal(P.request(sp, 'fist', wraps, 1), true);
  await wait(() => P.species.every(sp => P.isReady(sp, 'open', false) && P.isReady(sp, 'open', true))); assert.equal(asked.length, 16, 'one file per species and kind');
  for (const [sp, sh, wraps] of [['lion', 'fist', false], ['croc', 'relaxed', true], ['doe', 'open', false]]) {
    const a = Sync.build(sp, sh, 'R', { wraps }), t = Date.now(), b = P.build(sp, sh, 'R', { wraps }), ms = Date.now() - t; assert.ok(ms < 60, ms + ' ms');
    for (const [x, y] of [[a, b], [a.lod, b.lod]]) {
      assert.deepEqual([...y.idx], [...x.idx]); const far = (k, e) => { let w = 0; for (let i = 0; i < x[k].length; i++) w = Math.max(w, Math.abs(x[k][i] - y[k][i])); assert.equal(y[k].length, x[k].length); assert.ok(w <= e, k + ' ' + w); };
      far('pos', 3e-6); far('nor', 3e-4); far('base', .0041); far('coatW', .002); far('streak', .003); far('gloss', .002);
    }
  }
  assert.equal(P.debug.page.length, 0, 'nothing is built on the page');
  const jobs = [], Q = page(async () => new Response('', { status: 404 }), class { postMessage(q) { jobs.push(q); } terminate() { } }), warn = console.warn; console.warn = () => { };
  Q.request('wolf', 'fist', false, 1); await wait(() => jobs.length); console.warn = warn; assert.deepEqual([jobs[0].species, jobs[0].shape], ['wolf', 'fist'], 'no file: the worker builds it');
  console.log('paws baked ok');
})().catch(e => { console.error(e); process.exit(1); });
