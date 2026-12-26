// The practice round with Bruno (adventure/story/coach-round.js): its rules, a whole round in the real fight engine with three kinds of
// players and a stand-in for the pictures, and the result that is saved with the way on in the story.
const assert = require('node:assert/strict'), fs = require('fs'), read = f => fs.readFileSync(__dirname + '/../' + f, 'utf8');
global.window = global;
class V { constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); } clone() { return new V(this.x, this.y, this.z); } sub(o) { this.x -= o.x; this.y -= o.y; this.z -= o.z; return this; } setY(y) { this.y = y; return this; } length() { return Math.hypot(this.x, this.y, this.z); }
  normalize() { return this.multiplyScalar(1 / (this.length() || 1)); } multiplyScalar(k) { this.x *= k; this.y *= k; this.z *= k; return this; } divideScalar(k) { return this.multiplyScalar(1 / k); } addScaledVector(o, k) { this.x += o.x * k; this.y += o.y * k; this.z += o.z * k; return this; } dot(o) { return this.x * o.x + this.y * o.y + this.z * o.z; } toArray() { return [this.x, this.y, this.z]; } }
global.THREE = { Vector3: V };
const node = () => ({ children: [], dataset: {}, hidden: false, textContent: '', setAttribute() {}, append(...x) { this.children.push(...x); }, remove() { this.gone = true; } });
const classes = new Set(); global.document = { createElement: node, body: { dataset: {}, classList: { add: c => classes.add(c), remove: c => classes.delete(c) }, append() {} } };
require('../boxing-fight.js'); require('../adventure/story/coach-round.js');
const C = global.CoachRound, A = require('../adventure-progress.js'); global.AdventureProgress = A; const F = require('../adventure/story-flow.js'), S = require('../adventure/story.js');

// 1. the window: an answer that starts within 1.2 s after a slip counts, once; one already on its way counts too
{ const r = new C.Rules(); r.slipped(10); assert.deepEqual(r.landed(9.8), { counter: true, points: 1 }); assert.equal(r.landed(10.2).counter, false, 'one answer per slip');
  r.slipped(20); assert.equal(r.landed(21.19).counter, true); r.slipped(30); assert.equal(r.landed(31.3).counter, false, 'too late'); r.slipped(40); assert.equal(r.landed(39.2).counter, false, 'thrown before the slip'); assert.equal(r.points, 2);
  r.slipped(50, true); assert.deepEqual(r.landed(50.5), { counter: true, points: 2 }, 'double in the second part'); assert.equal(r.points, 4); assert.equal(r.counters, 3);
  r.slipped(60); r.touched(); assert.equal(r.landed(60.1).counter, false, 'hit first: no answer'); }
{ const r = new C.Rules(); assert.deepEqual([1, 2, 3, 4].map(() => !!r.landed(1).wait), [false, false, true, false], 'after three punches without a slip he says Wait for mine'); assert.equal(r.points, 0); }
assert.deepEqual([0, 29.9, 30, 31.6, 31.8, 49.9, 50].map(C.Rules.stage), ['drill', 'drill', 'change', 'change', 'box', 'box', 'end']);
// 2. stars: the step's own measure and marks are unchanged
const M = A.missions.find(m => m.id === 'advanced_training'), stars = p => A.starsFor('advanced_training', C.measure(p));
assert.equal(M.metric, 'combos'); assert.deepEqual([...M.thresholds], [8, 14, 20]);
assert.deepEqual([0, 1, 2, 6, 7, 11, 12, 40].map(stars), [0, 0, 1, 1, 2, 2, 3, 3]); for (let p = 1; p < 40; p++) assert.ok(C.measure(p) >= C.measure(p - 1) && Number.isInteger(C.measure(p)));
const graded = p => { const r = new C.Rules(); r.points = p; return r.grade; }; assert.deepEqual([0, 2, 7, 12].map(graded), ['none', 'weak', 'middle', 'good']);
// 3. every word in three languages, the goal at most five words, the last line as written
for (const w of Object.values(C.WORDS).flat()) for (const l of ['en', 'he', 'ru']) assert.ok(w[l] && !/undefined/.test(w[l])); for (const k of ['slip', 'double']) for (const l of ['en', 'he', 'ru']) assert.ok(C.WORDS[k][l].split(' ').length <= 5, k + l);
assert.equal(C.WORDS.good.en, "That's how you win twice."); assert.equal(C.WORDS.middle.en, 'Better than at the Docks.'); assert.equal(C.WORDS.weak.en, 'Tomorrow again.');

// 4. a whole round in the real engine; a punch reaches the other one in the middle of its way
function play(bot, seed = 7) {
  const m = new BoxingFight({ seed, preset: 'quick', roundSeconds: 50, restSeconds: 0, careerActor: 'lion' }); m.setPlayer('lion'); m.manualGap = 1.75; let end = null, disposed = 0; const lines = [], hands = [];
  global.StoryCast = { hands: (rig, k) => hands.push(k) };
  const rig = () => ({ joints: { head: { rotation: { x: 0 }, getWorldPosition: v => v } }, root: { position: new V() } });
  const view = { match: m, coaches: { lion: rig(), rabbit: rig() }, cast: { worldToLocal: v => v }, arena: { group: { rotation: {} } }, engine: {}, specs: {}, careerEntry: { species: 'lion' }, pose() {}, applyReach() {}, travelCapacity: () => 1, dispose() { disposed++; } };
  C.attach(view, { onLine: w => lines.push(w?.en), onEnd: r => { end = r; } }); const st = view.coachRound.state; let cue = '', at = 0, n = 0;
  for (let i = 0; i < 60 * 70 && !end; i++) {
    m.advance(1 / 60); view.specs = { lion: m.spec('lion'), rabbit: m.spec('rabbit') }; view.pose();
    for (const a of ['lion', 'rabbit']) { const s = view.specs[a], act = m.fighters[a].action; if (s.attack && s.phase > .45 && s.phase < .7 && !act?.recorded) m.contact({ actor: a, action: act.id, part: 'head', speed: 3 }); }
    if (st.cue !== cue) { cue = st.cue; at = m.time; n = 0; } if (m.phase === 'round') bot(m, cue, m.time - at, () => !n++, st);
    for (const f of Object.values(m.fighters)) assert.ok(f.condition === 100 && !f.down, 'nobody is hurt, nobody goes down');
  }
  assert.ok(end, 'the round ends by itself'); assert.equal(m.result, null, 'no winner'); assert.equal(m.requestPlayerMove({ move: 'jab', duration: .6 }), false); assert.deepEqual(hands, ['mitts', 'gloves']);
  assert.deepEqual(lines, ['Slip, then hit back', 'Slip, hit back: double!', undefined]); view.dispose(); assert.equal(disposed, 1); assert.equal(hands.pop(), null, 'his own hands again'); assert.ok(!classes.has('coach-round') && !document.body.dataset.coachCue); return end;
}
const press = (m, move) => m.requestPlayerMove({ move, duration: move === 'slip' ? .62 : .7, defenceSide: 1, defend: move === 'slip', attack: move !== 'slip' });
const good = (m, cue, q, once) => { if (cue === 'slip' && q > .35 && once()) press(m, 'slip'); if (cue === 'hit' && q > .2 && once()) press(m, 'cross'); };
const best = play(good); assert.ok(best.counters >= 10 && best.points > best.counters && best.touches === 0, JSON.stringify(best)); assert.equal(best.grade, 'good');
const early = play((m, cue, q, once) => { if (cue === 'slip' && q > .05 && once()) { press(m, 'slip'); press(m, 'jab'); } }); assert.ok(early.counters >= 8, 'an early slip is no mistake: he waits beside the line');
const still = play(() => {}); assert.equal(still.points, 0); assert.ok(still.touches >= 8); assert.equal(still.grade, 'none');
const wild = play((m, cue, q, once, st) => { if (!m.fighters.lion.action) press(m, 'jab'); }); assert.equal(wild.points, 0, 'punches alone count nothing'); assert.ok(wild.touches > 0, 'and he still throws');

// 5. saved like the training before it, and the story goes on to the fair
{ const g = { adventure: A.fresh() }; for (const s of F.chapters[1].steps) { if (s.id === 'advanced_training') break; if (s.side) continue; if (A.storyEvents.includes(s.id)) A.recordStory(g, s.id, s.id === 'first_brick' ? 'lost' : 'won'); else if (!s.boss) { const m = A.missions.find(x => x.id === s.id); if (m) A.recordMission(g, s.id, m.thresholds[2], true); } }
  const now = () => F.state(g, 1).current?.id; assert.equal(now(), 'advanced_training'); A.recordMission(g, 'advanced_training', still.measured, true); assert.equal(now(), 'advanced_training', 'nothing answered: again');
  A.recordMission(g, 'advanced_training', best.measured, true); assert.equal(g.adventure.missions.advanced_training.stars, 3); assert.equal(now(), 'fair_kai'); assert.equal(F.nextAfter(g, 'advanced_training'), 'fair_kai'); }
assert.equal(S.lines.advanced_training.lost[0].text.en, 'Slip first. Then hit back.');
const town = read('adventure/oldtown.js'), pad = read('fighter-pad.js'), html = read('index.html');
assert.match(town, /onEnd: rules => \{ if \(currentBout\(r\) && !r\.ended\) \{ r\.value = rules\.measured; finishRun\(\)/); assert.match(town, /restoreCast\(active\);rg\(\)\?\.close\?\.\(\);\s*if\(firstPass&&walkOn\(\)\)return;/);
assert.match(pad, /upGuard=\(\)=>!lesson\(\)&&/); assert.ok(html.indexOf('gym-fight.js') < html.indexOf('coach-round.js')); assert.ok(read('offline-manifest.json').includes('coach-round.js?v='));
assert.match(read('adventure/story/gym-fight.js'), /if \(!boxes\) \{ bruno\.root/, 'Bruno is not the referee of his own round');
console.log('PASS practice round with Bruno');
