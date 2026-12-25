// Simulated beginners for the mini-game tests (not a test itself). Assumed, not measured: 450 ms (sd 120) from "something new on the
// screen" to the press, 25% of the answers wrong, 350 ms between the presses of a combination. Every player reads view() only (what
// the screen shows), so the same bots run on older rules too. Seeded: the same numbers on every run.
const DT = 1 / 120;
function dice(seed = 12345) {
  let s = seed; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  return { rnd, gauss, pick: l => l[Math.floor(rnd() * l.length)], react: (rt, sd) => Math.max(.2, rt + sd * gauss()) };
}
const tap = (g, k) => { g.key(k, true); g.key(k, false); };
function play(g, bot, max = 240) { let n = 0; while (!g.done && n++ < max / DT) { bot(g, g.view()); g.step(DT); } return g; }
/** Runs `n` games and returns the share that passes (at least one star) with the results. */
function rate(make, bot, starsFor, n = 400, dSeed = 12345) {
  const d = dice(dSeed), out = []; for (let i = 0; i < n; i++) out.push(play(make(i), bot(d)).result(starsFor));
  const share = k => out.filter(r => r.stars >= k).length / n; return { pass: share(1), silver: share(2), gold: share(3), results: out };
}
const other = (d, all, k) => d.pick(all.filter(x => x !== k));
const bots = {
  /** Rooftop: presses the button that lights up. */
  lit: ({ rt = .45, sd = .12, err = .25, keys = ['up', 'left', 'down', 'right', 'straight'] } = {}) => d => { let n = -1, at = 1e9, k = ''; return (g, v) => { if (v.prompt && v.i !== n) { n = v.i; at = g.t + d.react(rt, sd); k = d.rnd() < err ? other(d, keys, v.prompt) : v.prompt; } if (g.t >= at) { at = 1e9; tap(g, k); } }; },
  /** Cut him off: one step per decision: get level with him, then walk at him. */
  chase: ({ rt = .45, sd = .12, err = .25 } = {}) => d => { let at = rt; return (g, v) => { if (g.t < at) return; at = g.t + d.react(rt, sd); const [, fr] = v.cell.f, [, rr] = v.cell.rc; tap(g, d.rnd() < err ? d.pick(['left', 'right', 'up', 'down']) : fr < rr ? 'down' : fr > rr ? 'up' : 'left'); }; },
  /** The bet: hits what he takes for an opening; falls for `fooled` of the feints; `take`: accepts the double. */
  bet: ({ rt = .45, sd = .12, fooled = .25, take = false } = {}) => d => { let key = '', at = 1e9; return (g, v) => { const now = v.stage + v.phase + v.left; if (now !== key) { key = now; if (v.phase === 'open') at = g.t + d.react(rt, sd); else if (v.phase === 'feint') { if (d.rnd() < fooled) at = g.t + d.react(rt, sd); } else if (v.phase === 'offer') { at = 1e9; tap(g, take ? 'up' : 'down'); } } if (g.t >= at) { at = 1e9; tap(g, 'straight'); } }; },
  /** Bag with Mack: presses `rt` after the word starts to pulse (view().open), or after the call when `early`. */
  duo: ({ rt = .45, sd = .12, err = .25 } = {}) => d => { let key = '', at = 1e9, k = ''; return (g, v) => { const now = v.cycle + '|' + v.hits; if (v.open && now !== key) { key = now; at = g.t + d.react(rt, sd); k = d.rnd() < err ? other(d, ['straight', 'hook', 'uppercut'], v.type) : v.type; } if (g.t >= at) { at = 1e9; tap(g, k); } }; }
};
/** A coach drill through the real input queue (boxing-input.js holds three moves). `buffer`: CallCore.TapBuffer as oldtown.js uses it, or
 *  null for the rules before it. `err` per call: one move of that share of the calls is the wrong button. Returns { value, refused }. */
function coach(C, Input, kind, { time, buffer = null, rt = .45, sd = .12, next = .35, err = .25 } = {}) {
  const IDS = { jab: 'jab', cross: 'cross', hook: 'hook', uppercut: 'uppercut', slip: 'slip_right', duck: 'roll', high_guard: 'high_guard', body_guard: 'body_guard' };
  return d => {
    const g = new C.CallDrill(kind, time ? { time } : {}), eng = { coach: { species: 'lion' }, targetMode: 'pads', arena: { mode: 'pads', previousTime: 0, fightView: null } }, p = new Input(eng); p.enabled = true; p.context = p.key();
    let cur = null, at = 1e9, bad = -1, t = 0, refused = 0;
    while (!g.done) { t += 1 / 60; eng.arena.previousTime = t; p.frame(t); buffer?.flush(p, id => p.press(id)); if (g.call !== cur) { cur = g.call; if (cur) { at = t + d.react(rt, sd); bad = d.rnd() < err ? Math.floor(d.rnd() * cur.seq.length) : -1; } else at = 1e9; }
      if (cur && t >= at) { const want = cur.seq[cur.at], mv = cur.at === bad ? other(d, ['jab', 'cross', 'hook', 'uppercut'], want) : want, id = IDS[mv]; if (p.press(id) || buffer?.take(id, p)) { g.input(mv); at = t + Math.max(.15, next + .06 * d.gauss()); } else { refused++; at = t + .2; } }
      g.step(1 / 60); }
    return { value: g.value, refused };
  };
}
module.exports = { coach, DT, dice, tap, play, rate, bots };
