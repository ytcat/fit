// Skill trials (GOTR-0061): the adventure's side games are short trials on the boxing mechanics. Rules, scoring, the value
// each mission records and its stars, escalation, risk/reward and determinism.
const assert = require('node:assert/strict');
global.window = global;
const A = require('../adventure-progress.js'), T = require('../adventure/story/trials-core.js');
const starsFor = A.starsFor, DT = 1 / 120;
const play = (g, bot, max = 200) => { let n = 0; while (!g.done && n++ < max / DT) { bot(g, g.view()); g.step(DT); } return g; };
const tap = (g, k) => { g.key(k, true); g.key(k, false); };
for (const R of [T.BAG, T.ECHO, T.BARRAGE, T.CUTOFF, T.BET]) { const m = A.missions.find(x => x.id === R.missionId); assert.ok(m, R.missionId); assert.equal(m.metric, R.metric, R.missionId + ' records the mission metric'); }

// ---- Brick's bag (GOTR-0077): a real swinging bag; the punch lands where the glove meets the leather
{
  const R = T.BAG, PUNCHES = ['straight', 'hook', 'uppercut'], ideal = (g, v) => { if (v.prompt && v.prompt !== 'back' && !g.punch && g.t >= v.due) tap(g, v.type); }, back = (g, v) => { if (v.phase === 'bite' && !v.hold && (!g.dodge || g.t > g.dodge.at + 1.3)) tap(g, 'left'); };
  const ace = play(new T.BagTrial(), ideal), r = ace.result(starsFor);
  assert.equal(r.finished, true); assert.equal(r.value, 0); assert.equal(r.hits, R.swings); assert.equal(r.stars, 3); assert.equal(r.streak, R.swings);
  assert.ok(r.time >= 25 && r.time <= 60, 'a 25-60 s trial: ' + r.time); assert.ok(r.score > R.swings * 150, 'streak multiplier: ' + r.score);
  assert.deepEqual(new Set(ace.types).size, 3, 'all three punches are called for');
  // the same bag as the picture (bag-break-core.js BAG) and a real pendulum: small swings keep the rigid pendulum's period
  const B = require('../adventure/story/bag-break-core.js').BAG; assert.deepEqual([R.r, R.h, R.d], [B.r, B.h, B.ring], 'rules and picture share the bag');
  const P = T.bagPhysics(); let q = { a1: .05, w1: 0, a2: .05, w2: 0, p: 0, wp: 0, s: 0, ws: 0 }, last = 0, cross = [];
  let amp = 0; for (let n = 0; n < 1200; n++) { const q2 = P.step(q, DT); if (q.a1 > 0 && q2.a1 <= 0) cross.push(n * DT); q = q2; if (n > 1200 - 300) amp = Math.max(amp, Math.abs(q.a1)); }
  const T2 = cross[1] - cross[0]; assert.ok(Math.abs(T2 / P.period - 1) < .03, `period ${T2.toFixed(3)} s vs ${P.period.toFixed(3)} s`); assert.ok(amp < .05 && amp > .025, 'light damping, the swing dies out slowly: ' + amp.toFixed(3));
  // every hit is decided at the glove: at the moment the rules land it the striking hand is on the leather (within 5 mm), never inside
  const g = new T.BagTrial(), landed = []; let n = 0;
  while (!g.done && n++ < 30000) { const v = g.view(); ideal(g, v); const p = g.punch; g.step(DT); if (p && p.contact && !p.checked && g.t >= p.contact.t) { p.checked = true; const L = g.phys.leather(g.bagAt(p.contact.t - 1e-6), p.contact.hand); landed.push(L.gap - R.glove); } }
  assert.equal(landed.length, R.swings); for (const gap of landed) assert.ok(gap <= .001 && gap > -.006, 'glove on the leather: ' + gap);
  // neither hand ever goes into the leather over a clean run: the striking hand (out, on the leather, back), the other hand all along
  // the punch, both guard hands between punches (the rules' hand paths are the rig's, measured in the running trial)
  { const g2 = new T.BagTrial(), at = (Tb, ph) => { const u = Math.min(11, Math.max(0, (ph - T.PH.start) / T.PH.step)), i = Math.min(10, Math.floor(u)), f = u - i; return Tb[i].map((x, k) => x + (Tb[i + 1][k] - x) * f); }; let worst = 9, n2 = 0;
    while (!g2.done && n2++ < 30000) { ideal(g2, g2.view()); const p = g2.punch, q = g2.bagAt(g2.t), fx = g2.fighterX(g2.t), fz = g2.fighterZ(g2.t), c = p?.contact, tau = p ? g2.t - p.at : 0;
      const ph = !p ? null : c ? (tau < c.tau ? T.PH.start + tau * T.PH.rate : tau < c.tau + R.hold ? c.ph : c.ph - (c.ph - T.PH.start) * Math.min(1, (tau - c.tau - R.hold) / .22)) : Math.min(.58, T.PH.start + tau * T.PH.rate);
      for (const h of p ? [at(T.HANDS[p.move], ph), at(T.OTHER[p.move], ph)] : T.GUARD) worst = Math.min(worst, g2.phys.leather(q, [h[0] + fx, h[1], h[2] + fz]).gap - R.glove);
      g2.step(DT); }
    assert.ok(worst > -.003, 'no glove inside the bag: ' + worst.toFixed(3)); }
  // the call is the range: the bag stops furthest from the Fighter for a Straight, closer for a Hook (he steps in), closest for an
  // Uppercut; the swings stay moderate and nothing comes into the guard
  const apex = type => { const h = new T.BagTrial(); h.types[0] = type; h.i = 0; h.call(0, -.2); let s = h.sw.start, body = 9; for (let k = 0; k < 300; k++) { s = h.phys.step(s, DT); body = Math.min(body, h.bodyGap(s, h.sw.stance[0], null, h.moveFor(type, true), h.sw.stance[1])); if (s.w1 <= 0 && k > 4) break; } const ax = h.phys.axis(s); return { a: s.a1, range: ax.ring[0] + R.d * ax.u[0] - h.sw.stance[0], body, win: h.sw.close - h.sw.open }; };
  const st = apex('straight'), hk = apex('hook'), up = apex('uppercut');
  assert.ok(st.range > hk.range + .1 && hk.range > up.range + .05, `range at the top of the swing ${st.range.toFixed(2)} > ${hk.range.toFixed(2)} > ${up.range.toFixed(2)} m`);
  for (const x of [st, hk, up]) assert.ok(x.a > .2 && x.a < .55, 'a heavy bag swing, not a wild one: ' + x.a.toFixed(2) + ' rad'); for (const x of [st, hk, up]) assert.ok(x.body >= R.clear - .005, 'clear of the guard: ' + x.body);
  for (const x of [st, hk, up]) assert.ok(x.win >= .35 && x.win <= .8, 'a fair press window: ' + x.win.toFixed(2));
  // a first-time player who presses when the ring closes, up to 0.15 s off either way, lands the first three swings
  for (const off of [-.15, -.08, 0, .08]) { const f = new T.BagTrial(); play(f, (g2, v) => { if (v.prompt && v.prompt !== 'back' && !g2.punch && g2.t >= v.due + off && g2.i < 3) tap(g2, v.type); }, 12); assert.ok(f.hits >= 2 && f.log.some(e => e.type === 'hit' || e.type === 'perfect'), `offset ${off}: ${f.hits} hits in the first swings`); }
  // wrong punch: a mistake and the bag comes back; stepping back saves the second mistake, standing still is "bagged"
  const w = new T.BagTrial(); while (!w.view().open) w.step(DT); tap(w, w.sw.type === 'hook' ? 'straight' : 'hook'); while (!w.sw.verdict) w.step(DT);
  assert.equal(w.mistakes, 1); assert.equal(w.streak, 0); assert.equal(w.flash.type, 'wrong');
  while (!w.sw.bite) w.step(DT); assert.equal(w.view().prompt, 'back'); assert.equal(w.i, 0, 'the bite belongs to the same swing');
  while (w.view().hold) w.step(DT); tap(w, 'left'); while (w.i === 0) w.step(DT); assert.equal(w.mistakes, 1, 'stepped back from the returning bag'); assert.equal(w.dodged, 1);
  const s2 = new T.BagTrial(); while (!s2.view().open) s2.step(DT); tap(s2, s2.sw.type === 'hook' ? 'straight' : 'hook'); while (s2.i === 0) s2.step(DT); assert.equal(s2.mistakes, 2); assert.equal(s2.bitten, 1);
  // doing nothing: every swing goes by and every bite lands
  const lazy = play(new T.BagTrial(), () => {}).result(starsFor); assert.equal(lazy.value, R.swings * 2); assert.equal(lazy.stars, 0);
  // too early (the glove runs out before the bag comes) is a mistake judged when the punch ends; one punch per swing: mashing loses
  const e = new T.BagTrial(); e.step(.2); tap(e, e.sw.type); for (let k = 0; k < 40; k++) e.step(DT); assert.equal(e.mistakes, 1); assert.equal(e.flash.type, 'early');
  const mash = play(new T.BagTrial(), (g2, v) => { if (!g2.punch) tap(g2, PUNCHES[Math.floor(g2.t * 7) % 3]); back(g2, v); }).result(starsFor); assert.ok(mash.value >= 12, 'mashing does not earn a medal: ' + mash.value);
  // a punch takes the bag: right after a hit it moves away from the Fighter
  const k = new T.BagTrial(); while (!k.hits) { ideal(k, k.view()); k.step(DT); } k.step(.05); assert.ok(k.view().bag.w1 < -.1, 'the bag swings away: ' + k.view().bag.w1);
  // hard: faster and tighter, still clean for a perfect player; deterministic
  const hard = play(new T.BagTrial(undefined, { hard: true }), ideal).result(starsFor); assert.equal(hard.hard, true); assert.ok(hard.time < r.time * .95, `hard is faster: ${hard.time} vs ${r.time}`); assert.equal(hard.value, 0);
  assert.deepEqual(play(new T.BagTrial(), ideal).result(starsFor), r, 'deterministic');
}
// ---- Sleep talker: repeat the growing combo
{
  const ace = play(new T.EchoTrial(), (g, v) => { if (v.phase === 'input') tap(g, v.seq[v.idx]); }), r = ace.result(starsFor);
  assert.equal(r.value, 9); assert.equal(r.stars, 3); assert.equal(r.lives, 3); assert.ok(r.time >= 20 && r.time <= 90, 'time ' + r.time);
  assert.ok(T.ECHO.lengths.every((n, i) => !i || n >= T.ECHO.lengths[i - 1]), 'sequences never shrink'); assert.equal(T.ECHO.lengths.at(-1), 6);
  const g = new T.EchoTrial(); const lit = []; while (g.view().phase !== 'input') { const v = g.view(); if (v.lit >= 0 && lit.at(-1) !== v.lit) lit.push(v.lit); g.step(DT); }
  assert.deepEqual(lit, [0, 1], 'the lamps light in order'); tap(g, g.seq[0] === 'hook' ? 'straight' : 'hook'); assert.equal(g.view().phase, 'wake', 'a wrong hit wakes him'); assert.equal(g.view().prompt, 'down');
  while (g.view().wake < .7) g.step(DT); tap(g, 'down'); while (g.phase === 'wake') g.step(DT); assert.equal(g.lives, 3, 'ducked the pillow'); assert.equal(g.round, 0, 'the round is asked again');
  const sleepy = play(new T.EchoTrial(), () => {}).result(starsFor); assert.equal(sleepy.value, 0); assert.equal(sleepy.lives, 0); assert.equal(sleepy.stars, 0);
  const half = play(new T.EchoTrial(), (g2, v) => { if (v.phase === 'input') tap(g2, v.round < 4 ? v.seq[v.idx] : v.seq[v.idx] === 'hook' ? 'straight' : 'hook'); }).result(starsFor); assert.equal(half.value, 4); assert.equal(half.stars, 1);
}
// ---- Rooftop barrage: one lit button per balloon; whoever presses when it lights is dry
{
  const B = T.BARRAGE, onLight = (rt, choose = v => v.prompt) => { let i = -1, at = 9e9; return (g, v) => { if (v.prompt && v.i !== i) { i = v.i; at = g.t + rt; } if (g.t >= at && v.i === i) { at = 9e9; tap(g, choose(v, g)); } }; };
  assert.deepEqual(B.keys, { head: 'up', low: 'down', wide: 'right' }, 'Slip is ↑ here too, as in the drills and the fights');
  for (const hard of [false, true]) for (const rt of hard ? [0, .2, .3, .45, .55] : [0, .1, .2, .3, .45, .6, .7, .95]) {
    const r = play(new T.BarrageTrial(undefined, { hard }), onLight(rt)).result(starsFor); assert.equal(r.hits, 0, `pressing ${rt * 1000} ms after the button lights is dry (hard ${hard})`); assert.equal(r.stars, 3);
  }
  const s = play(new T.BarrageTrial(), onLight(.4, (v, g) => B.keys[g.b.kind])).result(starsFor); assert.equal(s.hits, 0, 'a gold balloon can also be dodged'); assert.equal(s.value, 12); assert.equal(s.reflected, 0); assert.ok(s.time >= 20 && s.time <= 45, 'time ' + s.time);
  const bold = play(new T.BarrageTrial(), onLight(.4)).result(starsFor); assert.ok(bold.reflected >= 3, 'gold balloons: ' + bold.reflected); assert.ok(bold.score > s.score, 'punching back pays more: ' + bold.score + ' > ' + s.score);
  // the screen never asks for two things: the button is dark, then lit, and it is the same one until the balloon is gone
  { const g = new T.BarrageTrial(), seen = {}; while (!g.done) { const v = g.view(); if (v.balloon) (seen[v.i] ||= new Set()).add(v.prompt); if (v.prompt) assert.ok(g.b.land - g.t <= B.lead + 1e-9 && g.b.land - g.t <= B.lead + .01); g.step(DT); } for (const p of Object.values(seen)) assert.ok([...p].filter(Boolean).length === 1, 'one button per balloon'); }
  // too soon: the right arrow long before the light is over when the balloon lands, and the splash says so; wrong and late are told apart
  const one = act => { const g = new T.BarrageTrial(); while (!g.hits && g.i === 0) { act(g, g.view()); g.step(DT); } return g; };
  let g = one((x, v) => { if (v.balloon && x.t < x.b.t0 + .02) tap(x, 'up'); }); assert.equal(g.hits, 1); assert.deepEqual([g.flash.type, g.flash.why, g.flash.want], ['splash', 'early', 'up']);
  g = one(onLight(.3, () => 'down')); assert.deepEqual([g.flash.why, g.flash.want], ['wrong', 'up']);
  g = one(() => {}); assert.equal(g.flash.why, 'late');
  g = one((x, v) => { if (v.prompt && !x.a) { x.a = x.t; tap(x, 'down'); } if (x.a && x.t > x.a + .3 && !x.b2) { x.b2 = 1; tap(x, 'up'); } }); assert.equal(g.hits, 0, 'a wrong dodge can still be corrected');
  // an early swing at a gold one is told at once and does not cost the balloon
  { const g2 = new T.BarrageTrial(); g2.list[0] = { kind: 'low', marked: true, from: 0 }; g2.launch(.1); while (!g2.view().balloon) g2.step(DT); tap(g2, 'straight'); assert.equal(g2.flash.type, 'early'); while (!g2.view().prompt) g2.step(DT); g2.step(.1); tap(g2, 'straight'); assert.equal(g2.reflected, 1); }
  const wet = play(new T.BarrageTrial(), () => {}).result(starsFor); assert.equal(wet.hits, B.count); assert.equal(wet.value, 0); assert.equal(wet.stars, 0);
  for (const k of ['up', 'down', 'right', 'straight']) assert.equal(play(new T.BarrageTrial(), g2 => tap(g2, k)).result(starsFor).stars, 0, 'mashing one button does not pass: ' + k);
  assert.notDeepEqual(new T.BarrageTrial(undefined, { run: 1 }).list, new T.BarrageTrial().list, 'a retry brings other balloons');
}
// ---- Cut him off: stay level, step in
{
  const cut = (g, v) => { const [fc, fr] = v.cell.f, [rc, rr] = v.cell.rc; if (fr !== rr) tap(g, rr > fr ? 'down' : 'up'); else if (fc - rc > 1) tap(g, 'left'); };
  const pro = play(new T.CutoffTrial(), cut).result(starsFor); assert.equal(pro.finished, true); assert.equal(pro.catches, 5); assert.ok(pro.value >= 8, 'not over in a blink: ' + pro.value); assert.equal(pro.escapes, 0); assert.ok(pro.value <= 20 && pro.stars === 3, 'clean cut-off is gold: ' + pro.value + ' s');
  // whoever catches him five times has passed, however slowly; the mark itself (and every saved result) stays
  const mark = A.missions.find(m => m.id === 'whistle_chase').thresholds; assert.equal(T.CUTOFF.pass, 40, 'the one-star mark older builds check'); assert.deepEqual(mark, [60, 30, 20], 'the preview also saved up to 60');
  { const slow = play(new T.CutoffTrial(), (g, v) => { if (g.catches < 4 || g.t > 52) cut(g, v); }).result(starsFor); assert.equal(slow.catches, 5); assert.ok(slow.time > 42 && slow.time < T.CUTOFF.timeout, 'a slow run: ' + slow.time); assert.equal(slow.value, 40); assert.equal(slow.stars, 1); assert.equal(A.starsFor('whistle_chase', slow.value), 1); }
  // holding an arrow keeps walking; letting go stops
  { const h = new T.CutoffTrial(); h.rc.c = 0; h.nextBeat = 99; h.key('left', true); while (h.t < .6) h.step(DT); assert.equal(h.f.c, 3, 'one step at once, then one every .24 s'); h.key('left', false); while (h.t < 1.2) h.step(DT); assert.equal(h.f.c, 3); assert.equal(h.view().hint, 'left', 'the first catch shows the way'); h.f.r = 4; assert.equal(h.view().hint, 'up'); h.catches = 1; assert.equal(h.view().hint, null); }
  const idle = play(new T.CutoffTrial(), () => {}).result(starsFor); assert.equal(idle.finished, false); assert.ok(idle.escapes >= 3, 'he runs past a Fighter who does not move'); assert.equal(idle.stars, 0);
  const g = new T.CutoffTrial(); g.f = { c: 5, r: 4, fc: 5, fr: 4, t0: 0 }; g.rc = { c: 4, r: 1, fc: 4, fr: 1, t0: 0 }; assert.ok(g.options().some(o => o.c === 5), 'two lanes away: the way past is open');
  g.f = { c: 5, r: 2, fc: 5, fr: 2, t0: 0 }; assert.ok(!g.options().some(o => o.c === 5), 'level with him: the way past is closed');
  g.rc = { c: 0, r: 0, fc: 0, fr: 0, t0: 0 }; g.f = { c: 1, r: 1, fc: 1, fr: 1, t0: 0 }; assert.equal(g.options().length, 0, 'cornered'); g.f = { c: 2, r: 1, fc: 2, fr: 1, t0: 0 }; assert.ok(g.options().length > 0);
  const f = new T.CutoffTrial(); f.rc = { c: 5, r: 2, fc: 5, fr: 2, t0: 0 }; f.key('left', true); assert.deepEqual([f.f.c, f.f.r], [6, 2], 'cannot step onto him'); f.step(.5); f.key('up', true); f.key('up', true); assert.equal(f.f.r, 1, 'one step per move time');
  const esc = new T.CutoffTrial(); esc.rc = { c: 6, r: 0, fc: 6, fr: 0, t0: 0 }; esc.f = { c: 3, r: 4, fc: 3, fr: 4, t0: 0 }; esc.nextBeat = 0; const t0 = esc.t; esc.step(DT); assert.equal(esc.escapes, 1); assert.ok(esc.t - t0 >= T.CUTOFF.escape, 'an escape costs 5 s');
}
// ---- The hustler's bet: punish real openings only
{
  const read = (g, v) => { if (v.phase === 'open' && !v.punished && v.k > .15) tap(g, 'straight'); if (v.phase === 'offer') tap(g, 'down'); };
  const cool = play(new T.BetTrial(), read).result(starsFor); assert.equal(cool.hits, T.BET.opens); assert.equal(cool.value, 12); assert.equal(cool.stars, 3); assert.equal(cool.bites, 0); assert.ok(cool.time >= 25 && cool.time <= 70, 'time ' + cool.time);
  const g0 = new T.BetTrial(); assert.equal(g0.events[0], 'feint', 'he starts with a feint'); assert.equal(g0.events.filter(e => e === 'open').length, T.BET.opens);
  const greedy = play(new T.BetTrial(), (g, v) => { if (v.phase !== 'idle' && v.phase !== 'offer' && !v.punished) tap(g, 'straight'); }).result(starsFor); assert.equal(greedy.bites, 3, 'three bites lose the bet'); assert.ok(greedy.hits < T.BET.opens);
  // a punch at an opening that has just closed is too late, not a bite; after a feint, or later, it is one
  { const g = new T.BetTrial(); const to = (ph, after) => { while (g.phase !== ph) g.step(DT); if (after) { while (g.phase === ph) g.step(DT); g.step(.1); } };
    to('open', true); tap(g, 'straight'); assert.equal(g.bites, 0); assert.equal(g.flash.type, 'late'); tap(g, 'straight'); assert.equal(g.bites, 1, 'mashing is not covered'); assert.deepEqual([g.flash.type, g.flash.why], ['bite', 'closed']);
    const g3 = new T.BetTrial(); while (g3.phase !== 'feint') g3.step(DT); while (g3.phase === 'feint') g3.step(DT); g3.step(.1); tap(g3, 'straight'); assert.equal(g3.bites, 1); assert.equal(g3.flash.why, 'feint');
    const g4 = new T.BetTrial(); while (g4.phase !== 'open') g4.step(DT); while (g4.phase === 'open') g4.step(DT); while (g4.phase === 'idle' && g4.t - g4.closed <= T.BET.late) g4.step(DT); if (g4.phase === 'idle') { tap(g4, 'straight'); assert.equal(g4.bites, 1); } }
  // the first feints and openings are named on the screen, later ones are not; the order changes on every try, never more than three alike
  { const seen = []; play(new T.BetTrial(), (g, v) => { if (v.teach && seen.at(-1) !== v.teach + g.i) seen.push(v.teach + g.i); if (v.phase === 'offer') tap(g, 'down'); }); assert.equal(seen.filter(x => x.startsWith('feint')).length, 2); assert.equal(seen.filter(x => x.startsWith('open')).length, 2); }
  assert.equal(new Set(Array.from({ length: 6 }, (_, run) => new T.BetTrial(undefined, { run }).events.join())).size, 6, 'six tries, six orders');
  for (let run = 0; run < 40; run++) { const ev = new T.BetTrial(undefined, { run }).events; assert.equal(ev[0], 'feint'); assert.ok(!/(open,){3}open|(feint,){3}feint/.test(ev.join()), 'run ' + run + ': ' + ev.join()); }
  const mash = play(new T.BetTrial(), g => tap(g, 'hook')).result(starsFor); assert.equal(mash.bites, 3); assert.equal(mash.stars, 0);
  // double or nothing: only offered after four hits; winning doubles the score, losing halves the record (never below the four hits of the first star) and clears the score
  const dbl = bot => play(new T.BetTrial(), (g, v) => { if (v.phase === 'offer') tap(g, 'up'); else if (v.stage === 'bonus') bot(g, v); else if (v.phase === 'open' && !v.punished && v.k > .15 && g.hits < 6) tap(g, 'straight'); });
  const win = dbl((g, v) => { if (v.phase === 'open' && !v.punished) tap(g, 'straight'); }).result(starsFor); assert.equal(win.doubled, true); assert.equal(win.hits, 8); assert.equal(win.score > 0, true);
  const base = play(new T.BetTrial(), (g, v) => { if (v.phase === 'offer') tap(g, 'down'); else if (v.phase === 'open' && !v.punished && v.k > .15 && g.hits < 6) tap(g, 'straight'); }).result(starsFor); assert.equal(win.score, base.score * 2, 'double');
  const bust = dbl((g, v) => { if (v.phase === 'feint') tap(g, 'straight'); }).result(starsFor); assert.equal(bust.hits, 4, 'half of 6, but never under the pass'); assert.equal(bust.stars, 1); assert.equal(bust.score, 0, 'nothing');
  const slow = dbl(() => {}).result(starsFor); assert.equal(slow.hits, 4, 'missing the last opening loses the double'); assert.equal(T.BET.offerAt, A.missions.find(m => m.id === 'grandma_groceries').thresholds[0], 'the double never costs the pass');
  { const g = new T.BetTrial(); play(g, (g2, v) => { if (v.phase === 'open' && !v.punished && v.k > .15 && g2.hits < 10) tap(g2, 'straight'); if (v.stake) { assert.deepEqual([v.stake.win, v.stake.lose], [12, 5], 'the offer says what is at stake'); tap(g2, 'down'); } }); assert.equal(g.hits, 10); }
  const few = new T.BetTrial(); play(few, (g, v) => { if (v.phase === 'offer') throw Error('no offer under four hits'); }); assert.equal(few.hits, 0);
  assert.ok(T.BET.open[1] < T.BET.open[0], 'openings get shorter');
}
// streak multiplier: every four in a row add one, up to five
{ const t = new T.Trial({}); for (let i = 0; i < 30; i++) t.gain(100); assert.equal(t.mult, 5); t.fail(); assert.equal(t.mult, 1); assert.equal(t.maxStreak, 30); }
console.log('story-trials ok');
