// The Sports Hall's light beams: a switch for everybody, one kept on the device, and off by themselves when frames are slow.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname, '..', 'adventure/story/league-places.js'), 'utf8');
function boot({ low = false, quality = 'auto', stored } = {}) {
  let now = 0; const mem = new Map(stored ? [['gotr.beams', stored]] : []);
  const window = { addEventListener() {}, GameLife: { low }, DreamScenes: { quality: () => quality } };
  const localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const src = code.replace('window.LeaguePlaces = Object.freeze({', 'window.__watcher = watcher; window.LeaguePlaces = Object.freeze({');
  vm.runInNewContext(src, { window, localStorage, performance: { now: () => now }, console });
  const slow = window.__watcher(), play = (ms, n) => { let out = false; for (let i = 0; i < n; i++) { now += ms; out = slow() || out; } return out; };
  return { L: window.LeaguePlaces, play };
}
test('beams stay on a phone at 60 or 30 pictures a second and go out below 28', () => {
  for (const ms of [16.7, 33.4]) { const g = boot(); assert.equal(g.play(ms, 400), false); assert.equal(g.L.on, true); }
  const g = boot(); assert.equal(g.play(45, 200), true); assert.equal(g.L.on, false); assert.equal(g.L.struggles, true);
});
test('one long pause does not put them out', () => { const g = boot(); g.play(16.7, 60); g.play(5000, 3); assert.equal(g.play(16.7, 200), false); assert.equal(g.L.on, true); });
test('lighter form, low picture quality and the stored switch', () => {
  assert.equal(boot({ low: true }).L.on, false); assert.equal(boot({ quality: 'low' }).L.on, false); assert.equal(boot({ stored: 'off' }).L.on, false);
  const g = boot({ stored: 'on', low: true }); assert.equal(g.L.on, true); assert.equal(g.play(80, 300), false);
  assert.equal(g.L.beams('off'), 'off'); assert.equal(g.L.on, false); assert.equal(g.L.beams('auto'), 'auto');
});
