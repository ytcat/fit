// node tests/portraits-baked.test.cjs - every story character's portrait is a finished picture (no character is built for a face),
// and a picture that does not load falls back to the live render once.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'); process.chdir(path.join(__dirname, '..'));
const { imgs, box } = (() => {
  const imgs = [], el = tag => { const e = { tag, dataset: {}, children: [], style: { setProperty() { } }, isConnected: true, className: '', setAttribute() { }, append(...c) { e.children.push(...c); e.firstChild = e.children[0]; }, replaceChildren(...c) { e.children = c; e.firstChild = c[0]; }, querySelector: () => e.children.find(c => c.className === 'sp-face') }; return e; };
  let built = 0; const box = { console, setTimeout, document: { createElement: el, createElementNS: (_, t) => el(t), querySelectorAll: () => [] }, Image: function () { const i = el('img'); imgs.push(i); return i; }, window: null, get built() { return built; } };
  box.window = { app: { engine: { renderer: {}, coach: { anatomy: {}, species: 'lion', root: {}, joints: {} } } }, StoryCast: { ids: ['bruno', 'brick', 'fang', 'hazel', 'otto', 'rourke', 'vix', 'nico', 'king', 'hyena', 'raccoon', 'dash'], rig: () => { built++; return null; } }, requestAnimationFrame: f => f() };
  vm.runInNewContext(fs.readFileSync('adventure/portraits.js', 'utf8'), box); return { imgs, box };
})();
const P = box.window.StoryPortraits, ids = [...box.window.StoryCast.ids.filter(x => x !== 'rourke'), 'hook', 'pip'];
for (const id of ids) { const n = imgs.length; P.el(id, { name: id }); assert.equal(imgs.length, n + 1, id + ': a picture at once'); const f = imgs[n].src.split('?')[0]; assert.ok(fs.statSync(f).size > 1500, f); }
assert.equal(box.built, 0, 'no character is built for a face');
imgs[0].onerror(); assert.equal(box.built, 1, 'a missing picture is drawn live'); assert.equal(P.baked('bruno'), null); assert.ok(P.baked('vix')); assert.equal(P.baked('fighter'), null);
console.log('baked portraits ok');
