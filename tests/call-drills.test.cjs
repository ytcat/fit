// Owner 2026-11-22: "you need to have few combinations and make this in shorter time, so it's not by clicking three times on three
// buttons in 50 seconds"; "shadow boxing with the same punch 50 times … is not a game. Go over all exercises." The Chapter 1 trainings
// (night shadowboxing, the old heavy bag, fight preparation on the mitts, advanced training) are coach-called combo drills.
const assert = require('assert'), fs = require('fs'), path = require('path');
const C = require('../adventure/story/call-core.js'), A = require('../adventure-progress.js');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const R = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
const play = (kind, react, gap, err, seed = 5) => { const d = new C.CallDrill(kind), r = R(seed); let at = null, last = -1;
  while (!d.done) { const v = d.view(); if (v.seq && !v.waiting) { if (d.calls !== last) { last = d.calls; at = d.t + react; } if (d.t >= at) { d.input(r() < err ? C.MOVES[Math.floor(r() * C.MOVES.length)] : v.seq[v.at]); at = d.t + gap; } } if (v.waiting) d.power(); d.step(.01); } return d; };
const spam = (kind, mv, every = 18) => { const d = new C.CallDrill(kind); let k = 0; while (!d.done) { if (k++ % every === 0) d.input(mv); if (d.view().waiting) d.power(); d.step(.01); } return d.value; };
const ids = { shadow: 'night_shadow', bag: 'night_bag', mitts: 'fight_prep', counter: 'advanced_training' };
for (const [kind, id] of Object.entries(ids)) {
  const m = A.missions.find(x => x.id === id); assert.strictEqual(m.metric, 'combos', id);
  const [one, two, three] = m.thresholds, sharp = play(kind, .45, .22, 0).value, good = play(kind, .7, .32, .05).value, ok = play(kind, .9, .42, .12).value;
  assert.ok(sharp >= three, `${kind}: a sharp player reaches gold (${sharp} >= ${three})`);
  assert.ok(good >= two && good < sharp, `${kind}: a good player gets silver (${good})`);
  assert.ok(ok >= one - 2, `${kind}: an average player is near a medal (${ok})`);
  for (const mv of C.MOVES) assert.ok(spam(kind, mv) < one, `${kind}: spamming ${mv} must not earn a star (${spam(kind, mv)})`);
  for (const every of [6, 12, 30]) assert.ok(spam(kind, 'straight', every) < one, `${kind}: spamming Straight every ${every} ticks`);
  assert.ok(C.DRILLS[kind].time <= 45, 'short');
  // variety: no single move is more than half of the moves called
  const d = new C.CallDrill(kind), seen = {}; let total = 0; while (!d.done) { const v = d.view(); if (v.seq && v.at === 0) { d.input(v.seq[0]); } if (v.waiting) d.power(); d.step(.01); }
  for (const st of C.DRILLS[kind].stages) for (const seq of st) for (const mv of seq) { seen[mv] = (seen[mv] || 0) + 1; total++; }
  assert.ok(Math.max(...Object.values(seen)) / total < .55, kind + ' varies its calls');
  assert.ok(seen.jab&&seen.cross,kind+' teaches both hands');
}
// defences are in the mitts and counter drills; every counter call starts with a defence
for (const st of C.DRILLS.counter.stages) for (const seq of st) assert.ok(['slip', 'duck','high_guard','body_guard'].includes(seq[0]), 'counter calls start with Slip or Duck');
assert.ok(C.DRILLS.mitts.stages.flat().some(s => s.includes('slip')) && C.DRILLS.mitts.stages.flat().some(s => s.includes('duck')));
// rules: wrong move breaks with a penalty pause; the heavy bag needs the power hit; a call can time out
{ const d = new C.CallDrill('shadow'); while (!d.view().seq) d.step(.01); const v = d.view(); assert.strictEqual(d.input(C.MOVES.find(m => m !== v.seq[0])), 'wrong'); assert.strictEqual(d.misses, 1); const t0 = d.t; while (!d.view().seq) d.step(.01); assert.ok(d.t - t0 >= C.RULES.penalty - .02); }
{ const d = new C.CallDrill('bag'); while (!d.view().seq) d.step(.01); for (const mv of d.view().seq) d.input(mv); assert.ok(d.view().waiting && d.value === 0, 'waits for the power hit'); d.power(); assert.strictEqual(d.value, 1); }
{ const d = new C.CallDrill('bag'); while (!d.view().seq) d.step(.01); for (const mv of d.view().seq) d.input(mv); for (let i = 0; i < 120; i++) d.step(.01); assert.strictEqual(d.value, 0, 'a soft finish does not count'); assert.strictEqual(d.flash?.why, 'soft'); }
{ const d = new C.CallDrill('mitts'); while (!d.view().seq) d.step(.01); for (let i = 0; i < 500 && d.view().seq; i++) d.step(.01); assert.strictEqual(d.misses, 1, 'too slow'); }
// input mapping (boxing-input.js ids, fighter-pad.js buttons)
assert.deepStrictEqual(['jab', 'cross', 'hook', 'rear_hook', 'uppercut', 'rear_uppercut', 'slip_left', 'slip_right', 'roll', 'guard', 'step_left'].map(C.moveOf), ['jab', 'cross', 'hook', 'hook', 'uppercut', 'uppercut', 'slip', 'slip', 'duck', null, null]);
// wiring
const town = read('adventure/oldtown.js'), html = read('index.html');
assert.match(town, /run\.caller\.input\(window\.CallCore\.moveOf\(String\(id\)\)\)/, 'real presses feed the drill');
assert.match(town, /if \(r\.caller\) \{ r\.caller\.step\(dt\); r\.value = Math\.max\(r\.value, r\.caller\.value\); paintCalls\(\); \}/);
assert.ok(html.indexOf('call-core.js') > 0 && html.indexOf('call-core.js') < html.indexOf('oldtown.js'));
// The visible power cue explains the existing contact threshold; it is not
// a separate move. Timer changes must update just the real call's bar.
assert.match(town, /const CALL_POWER = \.48;/);
assert.match(town, /p >= CALL_POWER && h\.actor === 'lion'\) r\.caller\?\.power\(\)/);
assert.match(town, /mark: Math\.round\(CALL_POWER \* 100\)/);
assert.match(town, /mk\('p', 'adv-bag-call-note'/);
assert.doesNotMatch(town, /adv-call-power|L\('Power!'/);
assert.match(town, /if \(fill && fill\.style\.width !== share\) fill\.style\.width = share/);
assert.deepEqual(A.missions.find(m=>m.id==='night_bag').thresholds,[10,18,26]);
// saves from v1.86 and earlier (old metrics) stay valid and keep their stars until a new play earns at least as many
{ const old = { night_shadow: { stars: 1, value: 20, plays: 1 }, night_bag: { stars: 3, value: 5, plays: 2 }, fight_prep: { stars: 2, value: 7, plays: 1 }, advanced_training: { stars: 1, value: 1, plays: 1 } };
  const a = A.fresh(); Object.assign(a.missions, old, { clean_gym: { stars: 1, value: 25, plays: 1 } }); const v = A.validate(JSON.parse(JSON.stringify(a)));
  for (const [id, r] of Object.entries(old)) assert.equal(v.missions[id].stars, r.stars, id + ': old stars kept');
  const forged = A.fresh(); forged.missions.night_bag = { stars: 2, value: 5, plays: 1 }; assert.throws(() => A.validate(forged), /stars do not match/, 'a record matching neither rule is refused');
  const g = { adventure: v }, keep = v.missions.night_bag;
  A.recordMission(g, 'night_bag', { combos: 12 }, true); assert.deepEqual([keep.stars, keep.value, keep.plays], [3, 5, 3], 'a 1-star play does not lower an old 3-star record');
  A.recordMission(g, 'night_bag', { combos: 27 }, true); assert.deepEqual([keep.stars, keep.value], [3, 27], 'a new 3-star play replaces it');
}
// owner 2026-11-22: the combo chips have the colours of the pad buttons that make the moves
{ const pad = read('fighter-pad.css'), css = read('adventure/story/story.css'), col = (src, re) => (src.match(re) || [])[1];
  assert.strictEqual(col(css, /\.adv-call-hook\{border-color:(#[0-9a-f]{6})/), col(pad, /\.fp-btn\[data-pad=hook\]\{--fp-c:(#[0-9a-f]{6})/), 'hook chip = hook button');
  assert.strictEqual(col(css, /\.adv-call-uppercut\{border-color:(#[0-9a-f]{6})/), col(pad, /\.fp-btn\[data-pad=uppercut\]\{--fp-c:(#[0-9a-f]{6})/), 'uppercut chip = uppercut button');
  assert.match(css, /\.adv-call-jab\{border-color:#36ddd0/);assert.match(css, /\.adv-call-cross\{border-color:#ba94ff/);
  assert.match(css, /\.adv-call-straight\{background:linear-gradient\(180deg,#e63946,#b01321\)/, 'straight chip = the red Straight button'); }
console.log('call-drills: ok');
