'use strict';
/* game-life.js: the page that died in play goes back to the same place; no endless loop; one bad frame, one refused save or one
 * loading cover that does not move never ends the game. The module runs here in a small stand-in page with a hand-turned clock. */
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const file = path.join(__dirname, '../game-life.js'), src = fs.readFileSync(file, 'utf8'), { rules, TEXT } = require(file), KEY = 'gotr.life.v1', MIN = 60000;
const now = 1.8e12, base = { v: 1, sid: 'a-1', pid: 'p1', at: now - 5000, out: null, place: { k: 'run', step: 'clean_hands', was: false }, back: null, falls: null, log: [] };
const decide = (o = {}, c = {}) => rules.decide(rules.parse(JSON.stringify({ ...base, ...o })), { pid: 'p1', now, sameTab: false, ...c });

// ---- what the next start does
let d = decide(); assert.deepEqual([d.auto, d.low, d.cause, d.falls.n], [true, false, 'died', 1], 'first death: straight back, same picture');
d = decide({ falls: { key: 'run:clean_hands', n: 1, at: now - MIN } }); assert.deepEqual([d.auto, d.low, d.falls.n], [true, true, 2], 'second death at the same place: straight back, lighter picture');
d = decide({ falls: { key: 'run:clean_hands', n: 2, at: now - MIN } }); assert.deepEqual([d.auto, d.low, d.falls.n], [false, true, 3], 'third: the menu with Continue, lighter picture');
d = decide({ falls: { key: 'city:', n: 2, at: now - MIN } }); assert.deepEqual([d.auto, d.low, d.falls.n], [true, false, 1], 'another place starts its own count');
d = decide({ falls: { key: 'run:clean_hands', n: 5, at: now - 11 * MIN } }); assert.deepEqual([d.auto, d.falls.n], [true, 1], 'an old count is forgotten');
d = decide({ out: 'page' }); assert.deepEqual([d.auto, d.cause, d.place.step], [false, 'closed', 'clean_hands'], 'closed politely, new tab: the menu offers Continue');
d = decide({ out: 'page' }, { sameTab: true }); assert.deepEqual([d.auto, d.cause, d.falls], [true, 'reload', null], 'a reload goes straight back and is not a death');
d = decide({ out: 'restart' }); assert.deepEqual([d.auto, d.falls.n], [true, 1], 'our own restart is counted, so it cannot go round for ever');
d = decide({ out: 'sleep', falls: { key: 'run:clean_hands', n: 1, at: now - MIN } }); assert.deepEqual([d.auto, d.low, d.cause, d.falls.n], [true, false, 'sleep', 1], 'ended while the phone was locked: straight back, not counted against the place');
assert.equal(decide({ at: now - 13 * 3600000 }).auto, false, 'the next day: the menu offers Continue');
assert.equal(decide({}, { pid: 'p2' }), null, 'never into another player'); assert.equal(decide({}, { pid: '' }), null);
d = decide({ place: { k: 'menu' }, back: { k: 'city' } }); assert.deepEqual([d.auto, d.place.k], [false, 'city'], 'left by the menu: Continue only');
d = decide({ place: { k: 'menu' }, back: { k: 'city' }, falls: { key: 'city:', n: 3, at: now - MIN } }); assert.deepEqual([d.auto, d.low], [false, true], 'the page died in the menu after three falls: Continue still uses the lighter picture');
d = decide({ falls: { key: 'run:clean_hands', n: 5, at: now + 9 * 864e5 } }); assert.deepEqual([d.auto, d.falls.n], [true, 1], 'the clock was set back: an old count is forgotten all the same');
assert.equal(decide({ place: null }), null);
for (const bad of ['', '{', '[]', '{"v":2}', JSON.stringify({ ...base, sid: '<b>' }), 'x'.repeat(5000)]) assert.equal(rules.parse(bad), null, bad.slice(0, 20));
assert.equal(rules.parse(JSON.stringify({ ...base, place: { k: 'run', step: '<img>' } })).place, null, 'a damaged place is no place'); assert.equal(rules.place({ k: 'elsewhere' }), null);
for (const l of ['he', 'ru']) assert.deepEqual(Object.keys(TEXT[l]), Object.keys(TEXT.en), l + ' has every text');

// ---- a stand-in page
function page({ store = {}, session = {}, step = 'clean_hands', finished = [], walk = null, refuse = false, city = true } = {}) {
  const local = new Map(Object.entries(store)), tab = new Map(Object.entries(session)), P = { t: now, frames: [], timers: [], calls: [], refuse, open: new Set(), lost: false, errors: [] }; let ids = 0;
  const area = m => ({ getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { if (P.refuse) throw Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: k => m.delete(k) });
  const node = tag => ({ tag, dataset: {}, style: {}, kids: [], textContent: '', append(...x) { this.kids.push(...x); if (tag === 'body') P.top = x[0]; }, setAttribute() {}, addEventListener() {}, showModal() { P.open.add(this); }, close() { P.open.delete(this); }, remove() { P.open.delete(this); this.gone = true; } });
  const on = {}, listen = (n, f) => (on[n] ||= []).push(f), seen = {}; P.shown = seen; P.fire = (n, ev = {}) => (on[n] || []).forEach(f => f(ev));
  const document = { hidden: false, documentElement: { lang: 'en', setAttribute: (k, v) => { P[k] = v; } }, head: node('head'), body: node('body'), createElement: node, addEventListener: listen, querySelector: q => q === 'dialog[open]' ? P.open.size ? {} : null : seen[q] || null, querySelectorAll: q => q === 'dialog[open]' ? P.cards || [] : [] };
  const steps = [['league_form', 'ch2_form'], ['clean_hands', 'ch2_vix'], ['league_kit', 'ch2_otto'], ['king_hyena', 'ch2_hall']].map(([id, scene]) => ({ id, scene, chapter: 2 })), game = { adventure: { missions: { clean_hands: { stars: 2 } } } }, done = new Set(finished); P.done = done;
  const w = P.w = { document, setInterval: f => P.timers.push({ f, every: true }), setTimeout: (f, ms) => { P.timers.push({ f, at: P.t + (ms || 0), id: ++ids }); return ids; }, clearTimeout: id => { P.timers = P.timers.filter(x => x.id !== id); }, requestAnimationFrame: f => { P.frames.push([++ids, f]); return ids; }, cancelAnimationFrame: id => { P.frames = P.frames.filter(x => x[0] !== id); }, addEventListener: listen, console: { warn: (...a) => P.errors.push(a.map(String).join(' ')) }, localStorage: area(local), sessionStorage: area(tab), location: { reload: () => P.calls.push('reload') }, Math, JSON, Promise, WeakMap, Map, Set, Error };
  w.Date = { now: () => P.t }; w.window = w;
  w.StoryFlow = { chapters: { 2: { steps } }, find: id => steps.find(s => s.id === id), doneOf: (g, s) => done.has(s.id), chapterOpen: () => true, state: () => ({ current: steps.find(s => !done.has(s.id)) }), playable: () => true };
  w.FreeWalk = { playing: false, available: () => city, storyWalk: () => walk && !P.arrived ? { step: walk } : null, storyNow: () => walk && { step: walk }, arrive: id => { P.arrived = id; }, snapshot: () => ({ busy: !!P.busy }), close: () => { w.FreeWalk.playing = false; }, open: async o => { P.calls.push('city ' + JSON.stringify(o)); w.FreeWalk.playing = city; return city; } };
  w.StoryScenes = { playing: null, play: id => { P.calls.push('film ' + id); w.StoryScenes.playing = id; return true; }, stop: () => { P.calls.push('stop film'); w.StoryScenes.playing = null; } };
  w.AdventureOldTown = { run: null, defs: { league_form: { kind: 'film', scene: 'ch2_form' }, clean_hands: { kind: 'fight', after: 'ch2_stamp1' }, league_kit: { kind: 'buy', film: 'ch2_kit' }, king_hyena: {} }, caseContext: () => ({}), before: (c, id, o) => { P.calls.push('card ' + id + (local.has('gotr-scene-' + w.StoryFlow.find(id).scene) ? '' : ' with its film')); return true; }, leagueAfter: (id, at, first, o) => { P.calls.push('after ' + id + ' stars ' + at.stars + (o.filmDone ? '' : ' with its film')); }, resumeVictoryFilm: () => false };
  w.ringfighterGame = { store: { current: () => ({ id: 'p1' }), game: () => game }, home: o => P.calls.push('home ' + JSON.stringify(o)), activity: false }; w.GameMainMenu = { show: () => P.calls.push('menu') }; w.gotrBoot = { mode: () => 'adventure', adventure() {}, done: () => P.calls.push('uncover') };
  w.app = { lang: 'en', engine: { ensureTrainingBoxer: async () => true, renderer: { getContext: () => ({ isContextLost: () => P.lost }), forceContextLoss: () => P.calls.push('free the graphics') } } };
  vm.runInNewContext(src, w, { filename: 'game-life.js' }); P.life = w.GameLife; P.store = local; P.session = tab; P.rec = () => JSON.parse(local.get(KEY));
  P.tick = (n = 1) => { for (; n > 0; n--) { P.t += 1000; for (const x of [...P.timers]) if (x.every) x.f(); else if (x.at <= P.t) { P.timers = P.timers.filter(y => y !== x); try { x.f(); } catch (err) { P.errors.push(err.message); } } } };
  P.frame = (n = 1) => { for (; n > 0; n--) { const q = P.frames; P.frames = []; for (const [, f] of q) f(P.t); } };
  P.die = () => ({ store: Object.fromEntries(local), session: Object.fromEntries(tab) }); return P;
}
const settle = async () => { for (let i = 0; i < 30; i++) await null; };
/** Plays to a place with `go`, ends the page without a word, starts again. */
async function again(go, o = {}, o2 = {}) { const a = page(o); a.life.start(); await go(a); a.tick(2); const b = page({ ...o, finished: [...a.done], ...a.die(), ...o2 }); const plan = b.life.start(); if (plan?.auto) { assert.equal(await b.life.resume(), true); await settle(); } b.calls = b.calls.filter(c => c !== 'uncover'); return { a, b, plan }; }

(async () => {
  assert.equal(page().life.start(), null, 'a first start has nothing to go back to');
  // the city
  let r = await again(a => a.w.FreeWalk.open({})); assert.equal(r.b.calls[0], 'city {"start":"resume","resumePosition":true}'); assert.match(r.b['data-boot-text'], /back/i);
  // killed while the city was still loading: the place was written before the loading began
  { const a = page(); a.life.start(); void a.w.FreeWalk.open({}); assert.equal(a.rec().place.k, 'city'); }
  // the middle of a bout: the step's card, one tap from the bell
  r = await again(a => { a.w.AdventureOldTown.run = { id: 'clean_hands' }; a.tick(3); }, { finished: ['league_form'], store: { 'gotr-scene-ch2_vix': '1' } }); assert.deepEqual(r.b.calls, ['card clean_hands']);
  // the bout was won and saved, the page died before the film after it
  r = await again(a => { a.w.AdventureOldTown.run = { id: 'clean_hands' }; a.tick(2); a.w.AdventureOldTown.run.ended = true; a.done.add('clean_hands'); }, { finished: ['league_form'] }); assert.deepEqual(r.b.calls, ['after clean_hands stars 2 with its film']);
  // in that film, and at the cards after it
  r = await again(a => a.w.StoryScenes.play('ch2_stamp1'), { finished: ['league_form', 'clean_hands'] }); assert.deepEqual(r.b.calls, ['after clean_hands stars 2 with its film']);
  r = await again(a => { a.w.StoryScenes.play('ch2_stamp1'); a.tick(); a.w.StoryScenes.playing = null; }, { finished: ['league_form', 'clean_hands'] }); assert.deepEqual(r.b.calls, ['after clean_hands stars 2']);
  // cut off in the film before a step: the film starts again, although it was already marked as seen
  r = await again(a => a.w.StoryScenes.play('ch2_vix'), { finished: ['league_form'], store: { 'gotr-scene-ch2_vix': '1' } }); assert.deepEqual(r.b.calls, ['card clean_hands with its film']);
  // inside a step that is walked to: no second walk; at the card before the walk: the city
  r = await again(a => a.w.StoryScenes.play('ch2_kit'), { finished: ['league_form', 'clean_hands'], walk: 'league_kit' }); assert.deepEqual(r.b.calls, ['card league_kit with its film']);
  r = await again(a => { a.shown['#sfBeat'] = { classList: { contains: () => false } }; }, { finished: ['league_form', 'clean_hands'], walk: 'league_kit' }); assert.match(r.b.calls[0], /^city/);
  // no city on this phone: the story map, never nothing
  r = await again(a => { a.w.FreeWalk.playing = true; }, { city: true }, { city: false }); assert.equal(r.b.calls.at(-1), 'home {"story":true}');
  // round and round: straight back, straight back and lighter, then the menu with one Continue
  { let a = page(); a.life.start(); await a.w.FreeWalk.open({}); const seen = [];
    for (let i = 0; i < 3; i++) { a = page(a.die()); const p = a.life.start(); seen.push([p.auto, a.life.low]); if (p.auto) await a.life.resume(); a.t += 1; }
    assert.deepEqual(seen, [[true, false], [true, true], [false, true]]);
    const scene = { append: b => { scene.b = b; } }; a.life.menuButton(scene, async () => true); assert.equal(scene.b.kids[0].textContent, TEXT.en.cont); await scene.b.onclick(); assert.match(a.calls.find(c => c.startsWith('city')), /"quality":"low"/, 'and Continue uses the lighter picture'); }
  // closed politely, opened again in a new tab: the menu, with Continue
  { const a = page(); a.life.start(); a.w.FreeWalk.playing = true; a.tick(2); a.fire('pagehide'); const b = page({ store: a.die().store }), p = b.life.start(); assert.deepEqual([p.auto, b.life.back.k], [false, 'city']); assert.equal(page(a.die()).life.start().auto, true, 'the same tab reloaded goes straight back'); }
  // a record is one short line, written when the place changes and then every five seconds
  { const a = page(); a.life.start(); let writes = 0; const set = a.w.localStorage.setItem; a.w.localStorage.setItem = (k, v) => { writes++; set(k, v); }; a.w.FreeWalk.playing = true; a.tick(60); assert.ok(writes <= 13, 'writes in a minute: ' + writes); assert.ok(a.store.get(KEY).length < 500); }
  // the page freezes for an hour in the background: nothing is counted as stuck
  { const a = page(); a.life.start(); a.w.FreeWalk.playing = true; a.busy = true; a.shown['dialog.free-walk[open]'] = { querySelector: () => null }; a.tick(10); a.w.document.hidden = true; a.fire('visibilitychange'); a.tick(3600); a.w.document.hidden = false; a.fire('visibilitychange'); a.tick(5); assert.equal(a.open.size, 0);
    // a loading cover that does not move: a way out, and it is one tap to the same place
    a.tick(30); assert.equal(a.open.size, 1); const [box] = a.open; assert.equal(box.kids[0].textContent, TEXT.en.slow); assert.equal(box.kids.length, 3); box.kids[1].onclick(); assert.deepEqual(a.calls.slice(-2), ['free the graphics', 'reload']); assert.equal(a.rec().out, 'restart'); a.fire('pagehide'); assert.equal(a.rec().out, 'restart'); assert.equal(page(a.die()).life.start().auto, true); }
  // the wait ends by itself: the box goes away
  { const a = page(); a.life.start(); a.shown['dialog.sf-gym-transition[open]'] = {}; a.tick(27); assert.equal(a.open.size, 1); a.shown['dialog.sf-gym-transition[open]'] = null; a.tick(); assert.equal(a.open.size, 0);
    a.shown['dialog.sf-gym-transition[open]'] = {}; a.cards = [{ matches: () => false }]; a.tick(60); assert.equal(a.open.size, 0, 'a stamp or a question over the cover may stay as long as the player likes'); }
  // lost graphics: given back within a few seconds, or the place starts again by itself
  { const a = page(); a.life.start(); a.w.FreeWalk.playing = true; a.tick(); a.w.app.engine.isPlaying = true; a.lost = true; a.tick(); assert.equal(a.w.app.engine.isPlaying, false, 'the round stops while there is no picture'); a.tick(3); assert.equal(a.open.size, 1); a.lost = false; a.tick(); assert.equal(a.w.app.engine.isPlaying, true); assert.equal(a.open.size, 0); assert.ok(!a.calls.includes('reload')); a.lost = true; a.tick(8); assert.ok(a.calls.includes('reload')); }
  // an empty gym after a story step: the city
  { const a = page({ finished: ['league_form'] }); a.life.start(); a.w.AdventureOldTown.run = { id: 'clean_hands' }; a.tick(2); a.w.AdventureOldTown.run = null; a.tick(5); assert.equal(a.calls.length, 0); a.tick(5); await settle(); assert.match(a.calls[0], /^city/); }
  // one bad frame: the loop goes on. A loop that fails for two seconds: the film is left, or the place starts again
  { const a = page(); a.life.start(); let n = 0, bad = f => f === 5; const loop = () => { n++; if (bad(n)) throw Error('bad frame'); a.w.requestAnimationFrame(loop); }; a.w.requestAnimationFrame(loop); a.frame(20); assert.equal(n, 20); a.tick(); assert.deepEqual(a.errors, ['bad frame'], 'the error is still reported');
    a.w.FreeWalk.playing = true; a.tick(); bad = () => true; a.frame(60); assert.ok(!a.calls.includes('reload')); a.frame(80); assert.ok(a.calls.includes('reload')); }
  { const a = page(); a.life.start(); a.w.StoryScenes.play('ch2_form'); const loop = () => { a.w.requestAnimationFrame(loop); throw Error('x'); }; a.w.requestAnimationFrame(loop); a.frame(125); assert.equal(a.calls.at(-1), 'stop film'); }
  { const a = page(); let n = 0; const loop = () => { n++; if (n === 4) throw Error('x'); a.w.requestAnimationFrame(loop); }; a.w.requestAnimationFrame(loop); a.frame(2); const id = a.w.requestAnimationFrame(loop); void id; a.frame(1); let once = 0; const f = () => { once++; throw Error('y'); }; a.w.requestAnimationFrame(f); a.frame(3); assert.equal(once, 1, 'a single callback is not repeated'); }
  { const a = page(); let n = 0, id; const loop = () => { n++; if (n === 4) throw Error('x'); id = a.w.requestAnimationFrame(loop); }; id = a.w.requestAnimationFrame(loop); a.frame(4); a.w.cancelAnimationFrame(id); a.frame(3); assert.equal(n, 4, 'the owner can still stop a loop that was kept alive'); }
  // a refused save is kept, repeated, and never lost while the game is open; no storage at all works the same
  { const a = page(), real = a.w.localStorage, k = a.life.keep(real); a.refuse = true; k.setItem('ringfighter-career-v1', 'new'); assert.equal(k.getItem('ringfighter-career-v1'), 'new'); assert.equal(real.getItem('ringfighter-career-v1'), null); a.tick(10); a.refuse = false; a.tick(10); assert.equal(real.getItem('ringfighter-career-v1'), 'new'); assert.equal(k.held, 0);
    const none = a.life.keep(undefined); none.setItem('x', '1'); assert.equal(none.getItem('x'), '1'); assert.equal(none.getItem('y'), null); }
  { const { CareerStore } = require('../career-progress.js'), full = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { if (this.full) throw Error('full'); this.m.set(k, v); }, removeItem(k) { this.m.delete(k); } }, a = page(), s = new CareerStore(a.life.keep(full)); s.create('Leo'); full.full = true; assert.equal(s.setSpecies('rabbit'), true, 'the game goes on'); assert.equal(s.species(), 'rabbit'); full.full = false; a.tick(9); assert.equal(new CareerStore(full).species(), 'rabbit', 'and the phone has it once it accepts writes again'); }
  // a full phone: every write that needs more room than there is fails; the old place must not stay, and the falls still count
  { const full = a => { const s = a.w.localStorage, size = () => [...a.store].reduce((n, [k, v]) => n + k.length + v.length, 0), max = size(); s.setItem = (k, v) => { v = String(v); const old = a.store.has(k) ? k.length + a.store.get(k).length : 0; if (size() - old + k.length + v.length > max) throw Error('QuotaExceededError'); a.store.set(k, v); }; };
    const a = page(); a.life.start(); a.w.FreeWalk.playing = true; a.tick(2); full(a); a.w.FreeWalk.playing = false; a.shown['dialog.first-menu[open]'] = {}; a.tick(2); assert.ok(!page(a.die()).life.start()?.auto, 'full phone: the menu he chose stays the menu');
    let b = page(); b.life.start(); b.w.FreeWalk.playing = true; b.tick(2); const seen = []; for (let i = 0; i < 4; i++) { b = page(b.die()); full(b); const p = b.life.start(); seen.push([p.auto, p.low]); } assert.deepEqual(seen, [[true, false], [true, true], [false, true], [false, true]], 'full phone: the falls are counted as on any other'); }
  // reloaded again while it was still starting: still the same tab
  { const a = page(); a.life.start(); a.w.FreeWalk.playing = true; a.tick(2); a.fire('pagehide'); const b = page(a.die()); b.fire('pagehide'); assert.equal(page(b.die()).life.start().auto, true, 'a second reload during the start goes straight back too'); }
  // the phone ends the page while it is locked, three times: always straight back, never blamed on the place
  { let a = page(); a.life.start(); a.w.FreeWalk.playing = true; a.tick(2); for (let i = 0; i < 4; i++) { a.w.document.hidden = true; a.fire('visibilitychange'); a = page(a.die()); const p = a.life.start(); assert.deepEqual([p.auto, a.life.low, p.falls], [true, false, null]); a.w.FreeWalk.playing = true; a.tick(2); }
    a.w.document.hidden = true; a.fire('visibilitychange'); a.w.document.hidden = false; a.fire('visibilitychange'); a = page(a.die()); assert.equal(a.life.start().falls.n, 1, 'awake again and then dead: counted'); }
  // the page dies while the fighters load after Continue: counted for that place, lighter the second time (the preview page asks for the way back itself)
  { let a = page(); a.life.start(); await a.w.FreeWalk.open({}); const n = []; for (let i = 0; i < 3; i++) { a = page(a.die()); a.w.gotrOwnReturn = true; const p = a.life.start(); n.push([p.falls.n, a.life.low]); a.shown['dialog.first-menu[open]'] = {}; a.tick(2); a.w.app.engine.ensureTrainingBoxer = () => new Promise(() => {}); void a.life.resume(); a.tick(2); } assert.deepEqual(n, [[1, false], [2, true], [3, true]]); assert.equal(a.life.back.k, 'city', 'the menu keeps its Continue'); }
  // progress that only this page holds: no restart by itself, the player is told; once it is stored the place restarts as usual
  { const a = page(), k = a.life.keep(a.w.localStorage); a.life.start(); a.w.FreeWalk.playing = true; a.tick(); a.refuse = true; k.setItem('ringfighter-career-v1', 'points'); a.lost = true; a.tick(30); assert.ok(!a.calls.includes('reload'), 'unsaved points are not thrown away'); assert.equal([...a.open][0].kids[0].textContent, TEXT.en.risk); a.refuse = false; [...a.open][0].kids[1].onclick(); assert.equal(a.w.localStorage.getItem('ringfighter-career-v1'), 'points', 'one more try before the page goes'); assert.ok(a.calls.includes('reload')); }
  console.log('PASS game life: back to the city, film, bout, result and cards after a dead page; loop guard; way out of a stuck cover; lost graphics; bad frames; refused saves');
})().catch(err => { console.error(err); process.exit(1); });
