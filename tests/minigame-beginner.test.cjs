// The repaired mini-games against simulated beginners (tests/beginner-sim.cjs: 450 ms +/-120 to react, 25% of the answers wrong).
// "before" = the same player on the rules of commit 00b55b8, measured with the same file; "pass" = one star, which lets the story go on.
const assert = require('node:assert/strict');
global.window = global;
const A = require('../adventure-progress.js'), T = require('../adventure/story/trials-core.js'), S = require('./beginner-sim.cjs');
const B = S.bots, pct = x => Math.round(x * 100) + '%', told = [];
const check = (name, before, floor, make, bot, n = 400) => { const r = S.rate(make, bot, A.starsFor, n); told.push(`${name}: pass ${before} -> ${pct(r.pass)}`); assert.ok(r.pass >= floor, `${name}: ${pct(r.pass)} of the beginners pass, at least ${pct(floor)} expected`); return r; };
// ---- Rooftop barrage: press the button that lights
{
  const keys = ['up', 'down', 'right', 'straight'], make = run => new T.BarrageTrial(undefined, { run });
  check('rooftop_barrage', '0%', .88, make, B.lit({ keys }));
  const r = check('rooftop_barrage, no wrong button', '0%', .99, make, B.lit({ keys, err: 0 })); assert.ok(r.gold > .7, 'and mostly gold');
}
// ---- Cut him off: one step per decision, get in line, then walk at him
{
  const make = run => new T.CutoffTrial(undefined, { run }), r = check('cut_him_off', '12%', .88, make, B.chase());
  assert.ok(r.results.every(x => x.catches < 5 || x.stars >= 1), 'five catches always pass (before: 28% of all runs caught him five times for nothing)');
}
// ---- The hustler's bet
{
  const make = run => new T.BetTrial(undefined, { run });
  check('hustlers_bet', '79%', .9, make, B.bet()); check('hustlers_bet, 550 ms', '34%', .88, make, B.bet({ rt: .55 }));
  const calm = S.rate(make, B.bet({ fooled: 0 }), A.starsFor, 300); assert.equal(calm.results.filter(r => r.bites).length, 0, 'a player who never falls for a feint gets no bite (before: 2.9 of 3)');
  const dbl = S.rate(make, B.bet({ fooled: .1, take: true }), A.starsFor, 500).results.filter(r => r.doubled), won = dbl.filter(r => r.score > 0).length / dbl.length;
  told.push(`hustlers_bet, double taken by a decent player: won 5% -> ${pct(won)}`); assert.ok(won >= .65, 'double or nothing can be won: ' + pct(won)); assert.ok(dbl.every(r => r.stars >= 1), 'and never costs the pass');
}
// ---- The bag with Mack: presses the punch that lights up
{
  const make = run => new T.DuoTrial(undefined, { run }); check('bag_duo', '20%', .95, make, B.duo());
  const r = check('bag_duo, no wrong button', '73%', .99, make, B.duo({ err: 0 })); assert.ok(r.gold > .6, 'gold can be reached: ' + pct(r.gold) + ' (before: 0%)');
}
// ---- Advanced training through the real input queue
{
  const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), C = require('../adventure/story/call-core.js'); for (const f of ['boxing-routines.js', 'boxing-input.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
  const run = (time, buffered, o, n = 300) => { const d = S.dice(7), out = []; for (let i = 0; i < n; i++) out.push(A.starsFor('advanced_training', S.coach(C, BoxingInput, 'counter', { time, buffer: buffered ? new C.TapBuffer() : null, ...o })(d).value)); return k => out.filter(x => x >= k).length / n; };
  const old = run(40, false, { err: 0 }), now = run(50, true, { err: 0 }), beginner = run(50, true, {}), was = run(40, false, {});
  assert.equal(old(3), 0, 'gold was out of reach of a player without a single mistake'); assert.ok(now(3) > .9, 'and is not any more: ' + pct(now(3))); assert.ok(beginner(1) >= .98 && beginner(2) > was(2) + .2, 'more silver for a beginner');
  told.push(`advanced_training: pass ${pct(was(1))} -> ${pct(beginner(1))}, two stars ${pct(was(2))} -> ${pct(beginner(2))}, gold without a mistake ${pct(old(3))} -> ${pct(now(3))}`);
}
// ---- Bruno's delivery: a player who remembers the last few cartons
{
  const G = require('../adventure/story/gym-delivery-core.js'), d = S.dice(3), turns = [];
  for (let i = 0; i < 300; i++) { const g = new G.Delivery(1 + i); let seen = [], n = 0; while (!g.completed) { n++; const closed = g.view().boxes.filter(b => b.state === 'closed').map(b => b.id), know = seen.slice(-5).filter(x => closed.includes(x.id)), pair = know.find(x => know.some(y => y.id !== x.id && y.k === x.k)), a = pair ? pair.id : d.pick(closed); g.tap(a); const ka = g.view().boxes[a].item.id, mate = know.find(x => x.k === ka && x.id !== a), b = mate ? mate.id : d.pick(closed.filter(x => x !== a)); const e = g.tap(b), kb = g.view().boxes[b].item.id; seen = seen.filter(x => x.id !== a && x.id !== b); seen.push({ id: a, k: ka }, { id: b, k: kb }); g.resolve(e.token); } turns.push(n); }
  turns.sort((x, y) => x - y); told.push(`clean_gym: median ${turns[150]} turns, about ${Math.round(turns[150] * 3.2)} s`); assert.ok(turns[150] <= 18, 'a short job: ' + turns[150] + ' turns');
}
// ---- saves: only the first marks of whistle_chase (40 -> 60) and nico_name (9 -> 18) got easier with Chapter 2, so a result saved before loads now and a result saved now loads in an older build (both check value against stars)
{
  const marks = { rooftop_balloons: [6, 9, 12], whistle_chase: [60, 30, 20], grandma_groceries: [4, 8, 12], bag_drill: [15, 25, 35], advanced_training: [8, 14, 20], nico_name: [18, 5, 2], clean_gym: [25, 50, 75] };
  for (const [id, t] of Object.entries(marks)) assert.deepEqual(A.missions.find(m => m.id === id).thresholds, t, id);
  const g = { adventure: A.fresh() }; for (const [id, t] of Object.entries(marks)) A.recordMission(g, id, t[0], true);
  const slow = S.play(new T.CutoffTrial(undefined, { run: 5 }), B.chase({ rt: .55 })(S.dice(4))).result(A.starsFor); assert.ok(slow.catches === 5 && slow.time > 40, 'a slow success: ' + JSON.stringify(slow)); A.recordMission(g, 'whistle_chase', slow.value, true);
  assert.doesNotThrow(() => A.validate(JSON.parse(JSON.stringify(g.adventure)))); assert.equal(g.adventure.missions.whistle_chase.stars, 1);
}
console.log('minigame-beginner ok\n  ' + told.join('\n  '));
