// node tests/gym-sweep.test.cjs — the first evening in Bruno's gym (step clean_gym, film dream_clean_gym): the script, his feet and
// the broom, and the step itself: saved once with full pay at the end or on Skip, replay pays nothing, a failed save can be repeated.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
process.chdir(path.join(__dirname, '..'));
const C = require('../adventure/story/dream-core.js'), W = require('../adventure/story/gym-sweep.js'), Flow = require('../adventure/story-flow.js'), Story = require('../adventure/story.js');
const { CareerStore } = require('../career-progress.js'), Delivery = require('../adventure/story/gym-delivery-core.js'), A = require('../adventure-progress.js');
const s = C.scenes[W.ID], T = W.T;

// ---- the script
assert.equal(W.scene, s, 'registered with the film player'); assert.deepEqual(C.validate(s), []);
assert.ok(s.duration >= 16 && s.duration <= 20, 'length'); assert.equal(C.sample(s, s.duration).camera.shot + 1, 6, 'six shots');
assert.deepEqual(s.lines.map(l => [l.who, l.text.en]), [['bruno', 'Bed’s free. The floor isn’t.'], ['bruno', 'Not there.'], ['fighter', 'There’s dust behind it.'], ['bruno', 'It’s been there for years. Leave it.']]);
for (const l of s.lines) { assert.ok(l.hold, 'waits for a tap'); assert.ok(l.t + C.SETTLE < s.duration); for (const lang of ['he', 'ru']) assert.ok(l.text[lang] && !/[A-Za-z]/.test(l.text[lang]) && l.text[lang].length < 60, lang); }
for (let t = T.sweep + .05; t < T.bag; t += .1) assert.equal(C.sample(s, t).line, null, 'he sweeps and Bruno watches without a word: ' + t.toFixed(1));
assert.equal(C.sample(s, 6).actors.bruno.act, 'off'); assert.ok(C.sample(s, 10).actors.bruno.y > .5, 'Bruno is up on the stairs'); assert.equal(C.sample(s, 12).actors.bruno.y, 0);
assert.equal(W.hall(16.5), 1); assert.equal(W.hall(18), 0, 'the hall lamp is off, only the lamp over the bag stays');

// ---- the sweep: broom on the boards, planted feet do not slide, the boxer's stance never closes or crosses
let up = 0; const flat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), side = p => (p[0] * -Math.cos(W.YAW) + p[1] * Math.sin(W.YAW));
for (let t = T.sweep; t < T.watch - .02; t += .02) {
  const q = W.lion(t), n = W.lion(t + .02), L = W.foot('L', t), R = W.foot('R', t);
  assert.ok([q.x, q.z, ...q.broom, q.lean, q.twist].every(Number.isFinite)); assert.ok(q.broom[1] >= 0, 'never through the floor'); if (q.broom[1] > .012) up++;
  assert.ok(Math.hypot(n.x - q.x, n.z - q.z) / .02 < 2.2, 'walking pace at ' + t.toFixed(2)); assert.ok(L.down || R.down || t < T.rhythm, 'one foot on the floor');
  for (const f of ['L', 'R']) { const a = W.foot(f, t), b = W.foot(f, t + .02); if (a.down && b.down) assert.ok(flat(a.p, b.p) < 1e-9, 'a planted foot stays'); assert.ok(flat(a.p, [q.x, q.z]) < .62, 'a foot stays under him ' + t.toFixed(2)); }
  if (t > T.rhythm + .55) { assert.ok(flat(L.p, R.p) > .2, 'stance open at ' + t.toFixed(2)); assert.ok(side(R.p) - side(L.p) > .25, 'feet never cross'); }
}
assert.ok(up < 90, 'mostly on the floor: ' + up);
{ const cross = []; for (let t = T.sweep; t < T.rhythm; t += .05) cross.push(side(W.foot('R', t).p) - side(W.foot('L', t).p)); assert.ok(Math.min(...cross) < .13 && Math.min(...cross) > .1, 'the first strokes: feet too close, but not through each other'); }

// ---- words around it: nothing speaks of cartons and pairs any more
const step = Flow.find('clean_gym'), told = JSON.stringify([step.title, step.why, step.recap, step.goal, Story.lines.clean_gym, Story.lines.first_brick, C.scenes.dream_after_brick.lines, C.variant('dream_after_brick', 'win').lines, A.missions.find(m => m.id === 'clean_gym')]);
assert.doesNotMatch(told, /carton|delivery|pairs|shelf|קרטונ|משלוח|מדף|короб|достав|поставк|полк/i);
assert.deepEqual(step.title, { en: 'Sweep the gym', he: 'לטאטא את האולם', ru: 'Подмести зал' });
const html = fs.readFileSync('index.html', 'utf8'); assert.ok(html.indexOf('story/gym-sweep.js') > html.indexOf('story/dream-core.js') && html.indexOf('story/gym-sweep.js') < html.indexOf('story/dream-scenes.js'), 'load order');
assert.ok(!html.includes('story/gym-delivery.js')); assert.ok(fs.readFileSync('offline-manifest.json', 'utf8').includes('story/gym-sweep.js'));

// ---- the step, with the real store
const src = fs.readFileSync('adventure/oldtown.js', 'utf8'), body = src.slice(src.indexOf('  function sweepGym(ctx'), src.indexOf('  async function gymGame(ctx'));
const tick = () => new Promise(r => setImmediate(r));
function world(disk) {
  const store = new CareerStore(disk), log = { plays: [], done: [], beats: [], briefings: [], toasts: 0 }; if (!store.current()) store.create('Sweeper');
  const S = { play(id, o) { log.plays.push(id); log.film = o.onDone; return true; } }, ctx = { store };
  const run = vm.runInNewContext(body + ';sweepGym', { window: { StoryScenes: S, GymDeliveryCore: Delivery }, DEFS: { clean_gym: { scene: W.ID } }, rg: () => ({ store, apply() {} }), SF: () => Flow, W: () => ({ err: '' }), T: x => x.en, L: (en, he, ru) => ({ en, he, ru }),
    careerAction: async (st, a) => st.gameAction(a), starsOf: (g, id) => g.adventure?.missions?.[id]?.stars || 0, coverWhile: fn => fn(), stamp() {}, toast() { log.toasts++; }, kickerOf: () => '',
    before: (c, id, o) => log.briefings.push(o), beat: b => { log.beats.push(b); return b; }, sceneDone: (id, res, o) => log.done.push({ stars: res.mission.stars, pay: res.mission.pay, auto: o.autoAdvance }), afterBeat: (id, at) => log.done.push({ replay: true, stars: at.stars, coins: at.coins }) });
  return { store, log, open: o => run(ctx, o), wages: () => store.game().ledger.filter(x => x.rule === 'job-pay-v1').length };
}
const mem = () => ({ data: new Map(), fail: false, getItem(k) { return this.data.get(k) ?? null; }, setItem(k, v) { if (this.fail) throw Error('disk full'); this.data.set(k, v); } });
const toGym = w => { for (const [id, outcome] of [['dream_arrival'], ['dream_gym_talk'], ['first_brick', 'lost']]) assert.ok(w.store.gameAction({ type: 'adventure', adventure: 'story', step: id, outcome }).ok); };
(async () => {
  for (const skipped of [false, true]) {
    const disk = mem(), w = world(disk); toGym(w); assert.equal(Flow.state(w.store.game(), 1).current.id, 'clean_gym');
    w.open(); assert.deepEqual(w.log.plays, [W.ID]); assert.equal(w.wages(), 0, 'nothing is saved while the film runs');
    // the page is loaded again in the middle of the film: the step is still open and the film plays from its start
    const again = world(disk); assert.equal(Flow.state(again.store.game(), 1).current.id, 'clean_gym'); again.open(); assert.equal(again.log.plays.length, 1);
    again.log.film({ skipped }); await tick();
    assert.deepEqual(again.log.done, [{ stars: 3, pay: 15, auto: true }], skipped ? 'Skip' : 'the end'); assert.equal(again.store.wallet().coins, 15); assert.equal(Flow.state(again.store.game(), 1).current.id, 'night_shadow');
    // reload after it, then a replay from the map: the film, no second save, no second wage
    const later = world(disk); assert.equal(later.store.wallet().coins, 15); later.open(); later.log.film({ skipped }); await tick();
    assert.deepEqual(later.log.done, [{ replay: true, stars: 3, coins: undefined }]); assert.equal(later.wages(), 1); assert.equal(later.store.game().adventure.missions.clean_gym.plays, 1); assert.equal(later.store.wallet().coins, 15);
  }
  { // the save fails: it says so, stays there, and the button saves it
    const disk = mem(), w = world(disk); toGym(w); w.open(); disk.fail = true; w.log.film({ skipped: true }); await tick();
    assert.equal(w.log.toasts, 1); assert.equal(w.log.done.length, 0); assert.equal(w.log.beats.length, 1); assert.equal(w.log.beats[0].buttons[0][0], 'Save again'); assert.equal(w.store.wallet().coins, 0);
    disk.fail = false; w.log.beats[0].buttons[0][1](); await tick(); assert.deepEqual(w.log.done, [{ stars: 3, pay: 15, auto: true }]); assert.equal(w.wages(), 1);
  }
  { // old saves keep their stars; a replaced film saves nothing; no 3D: his line first, then the story goes on
    const w = world(mem()); toGym(w); w.store.gameAction({ type: 'adventure', adventure: 'mission', missionId: 'clean_gym', measured: { marks: 30 } }); w.open(); w.log.film({}); await tick(); assert.deepEqual(w.log.done, [{ replay: true, stars: 1, coins: undefined }]);
    const x = world(mem()); toGym(x); x.open(); x.log.film({ replaced: true }); await tick(); assert.equal(x.log.done.length + x.wages(), 0);
    x.log.film({ error: 'no 3D' }); await tick(); assert.equal(x.log.briefings[0].missingFilm, true); assert.equal(x.wages(), 0); x.open({ missingFilm: true }); x.log.film({ error: 'no 3D' }); await tick(); assert.equal(x.wages(), 1);
  }
  console.log('PASS the first evening in the gym: script, feet and broom, words, one save, Skip, replay, reload, failed save');
})().catch(e => { console.error(e); process.exit(1); });
