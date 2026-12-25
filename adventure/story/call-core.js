/* "Coach calls" drills (owner, 2026-11-22: "clicking three times on three buttons in 50 seconds is not training"; "shadow boxing with
 * the same punch 50 times … is not a game"). Pure rules, no DOM, no three.js: adventure/oldtown.js runs them on the live trainings
 * (shadowboxing, heavy bag, mitts) and tests/call-drills.test.cjs in node.
 *
 * The coach calls a short combination (1-4 moves); press it in order before its window closes. A wrong move breaks it; the next call
 * comes after a short rest. The introductory drills stay on single punches; later drills build toward combinations and shrink their windows.
 * Optional `power`: the last punch of every call must also land hard (power(): the station reports a hit at the power mark).
 * value = completed calls (the mission's metric 'combos').
 *
 * Moves: straight hook uppercut slip duck. Input ids from boxing-input.js map onto them (CallCore.moveOf). */
(() => {
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const rng = seed => { let a = seed >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; };
  const BAG_POWER = .48;
  const ST = 'straight', isMove = (want, m) => m === want || want === ST && (m === 'jab' || m === 'cross');
  const J = 'jab', C = 'cross', H = 'hook', U = 'uppercut', SL = 'slip', D = 'duck', HG = 'high_guard', LG = 'body_guard';
  // Early Chapter 1 teaches every basic punch in short, single-input calls.
  // Later Chapter 1 keeps its defenses and progressively longer sequences.
  // The default lead uppercut lands at ~46 on the actual manual heavy bag.
  // Keep lower-energy contacts below the drill mark without changing impact physics.
  const bagPowerMark = move => move === U ? .45 : BAG_POWER;
  const singles = Object.freeze([J,C,H,U].map(m=>Object.freeze([m])));
  const DRILLS = Object.freeze({
    shadow: { time: 40, intro: true, rhythm: {base:1.42,squeeze:.10}, stages: [singles] },
    bag: { time: 45, intro: true, rhythm: {base:1.30,squeeze:.15,powerWait:.85}, power: true, stages: [singles] },
    mitts: { time: 45, stages: [[[HG], [LG]], [[SL], [D], [HG,J], [LG,C]], [[J,C,SL,J], [D,H,U], [C,H,D], [HG,J,H]], [[J,C,H,D,H], [LG,C,H,U], [D,H,H,C], [J,SL,C,H]]] },
    counter: { time: 50, stages: [[[HG,J], [LG,C], [SL,J,C], [D,H]], [[SL,C,H], [D,H,U], [HG,U,H]], [[LG,C,H,U], [D,U,H,C], [SL,J,C,H]], [[D,H,U,H], [HG,C,H,D,H]]] },
    // Chapter 2, the King's laugh (Brick acts it): every call starts with a laugh. A big one means the blow is coming: Slip, then a
    // Straight. A small dry one is bait: any move is a mistake, standing still counts. The first three are big, with the moves shown.
    laugh: { time: 45, tell: true, rhythm: { base: 1.25, squeeze: .22, first: 1.6, rest: .85, bait: 2.4, ready: .3 }, stages: [[[SL, ST]]] }
  });
  const RULES = { first: 1.2, rest: .55, penalty: 1.3, base: 1.05, perMove: .48, squeeze: .28, powerWait: .8, seed: 41 }; // penalty: the pause after a wrong move (spamming one button pays nothing)
  const moveOf = id => id === J || id === C || id === HG || id === LG ? id : /hook$/.test(id) ? H : /uppercut$/.test(id) ? U : /^slip/.test(id) ? SL : id === 'roll' ? D : null;
  // A real accepted manual order may wait behind the current punch.
  // Bind its call to the actual upcoming action serial rather than any
  // same-family glove event from the previous punch.
  function bagOrder(player, speed = 1) {
    const q = player?.queue, a = player?.current;
    if (!a || !Number.isInteger(a.id) || !Array.isArray(q) || !Number.isInteger(player.serial)) return null;
    const rate = Number.isFinite(speed) && speed > 0 ? speed : 1;
    const pending = q.length ? Math.max(0, a.start + a.duration - player.now()) + q.slice(0,-1).reduce((t,c) => t + Math.max(0,c.duration || 0),0) : 0;
    return { actionId: q.length ? player.serial + q.length : a.id, queueDelay: pending / rate };
  }

  /** The Fighter holds three moves; a quick player's fourth tap was refused and the call went on without it. In a drill one more tap is
   *  kept: it counts at once and is thrown as soon as there is room. */
  class TapBuffer {
    constructor() { this.id = null; }
    take(id, player) { if (this.id != null || !moveOf(id) || !player?.current || !(player.queue?.length >= 2)) return false; this.id = id; return true; }
    flush(player, press) { if (this.id == null || player?.queue?.length >= 2) return; const id = this.id; this.id = null; press(id); }
  }

  class CallDrill {
    constructor(kind, o = {}) {
      const d = DRILLS[kind]; if (!d) throw Error('unknown drill ' + kind);
      this.kind = kind; this.d = d; this.r = { ...RULES, ...d.rhythm, ...o }; this.time = o.time || d.time; this.R = rng(this.r.seed + kind.length * 7);
      this.t = 0; this.done = false; this.value = 0; this.misses = 0; this.streak = 0; this.best = 0; this.calls = 0; this.flash = null; this.last = null;
      this.call = null; this.next = this.r.first; this.deck = [];
    }
    get progress() { return clamp(this.t / this.time); }
    window(len) { return (this.r.base + this.r.perMove * len) * (1 - this.r.squeeze * this.progress); }
    deal() {
      const st = this.d.stages, pool = st[Math.min(st.length - 1, Math.floor(this.progress * st.length))];
      let seq;
      if (this.d.tell) { // a shuffled deck keeps it fair: three big laughs to learn it, then 3 big + 2 small in every five
        this.calls++; let bait = false;
        if (this.calls > 3) { if (!this.deck.length) { this.deck = [0, 0, 0, 1, 1]; for (let i = 4; i > 0; i--) { const j = Math.floor(this.R() * (i + 1)); [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]; } } bait = !!this.deck.shift(); }
        this.call = { seq: bait ? [] : pool[0], bait, shown: this.calls <= 3, at: 0, start: this.t, end: this.t + (bait ? 1.25 : this.window(2)), wait: null }; return;
      }
      if (this.d.intro) {
        // Shuffle a complete deck, not each individual prompt. Every quartet
        // contains all four punches, even if the player misses or times out.
        if (!this.deck.length) {
          this.deck = pool.slice();
          for (let i=this.deck.length-1;i>0;i--) { const j=Math.floor(this.R()*(i+1));[this.deck[i],this.deck[j]]=[this.deck[j],this.deck[i]]; }
          if (this.deck[0]===this.last) [this.deck[0],this.deck[1]]=[this.deck[1],this.deck[0]];
        }
        seq = this.deck.shift();
      } else do seq = pool[Math.floor(this.R() * pool.length)]; while (pool.length > 1 && this.last && seq.join() === this.last.join());
      this.last = seq; this.calls++;
      this.call = { seq, at: 0, start: this.t, end: this.t + this.window(seq.length), wait: null };
    }
    end(ok, why, contactPower) {
      if (why === 'calm' && !this.streak) { /* standing still pays only for a boxer who also answers the big laughs */ }
      else if (ok) { this.value++; this.streak++; this.best = Math.max(this.best, this.streak); } else { this.misses++; this.streak = 0; }
      this.flash = { ok, why: why || null, contactPower, t: this.t, seq: this.call.seq, want: why === 'wrong' || why === 'late' ? this.call.seq[this.call.at] || null : null }; this.call = null; this.next = this.t + (why === 'bait' ? this.r.bait : ok || why !== 'wrong' ? this.r.rest : this.r.penalty);
    }
    /** A move the player made (a name from moveOf). Returns 'hit' | 'done' | 'wrong' | 'ignored'. */
    input(move, order = null) {
      if (this.done || !move || (this.d.intro && !singles.some(([p])=>p===move))) return 'ignored'; const c = this.call; if (!c || c.wait != null) return 'ignored';
      if (c.bait) { this.end(false, 'bait'); return 'wrong'; }
      if (this.d.tell && this.t - c.start < this.r.ready) return 'ignored'; // still laughing: the blow is not on its way yet
      if (!isMove(c.seq[c.at], move)) { this.end(false, 'wrong'); return 'wrong'; }
      c.at++;
      if (c.at < c.seq.length) return 'hit';
      if (this.d.power && [J,C,H,U].includes(c.seq.at(-1))) { c.bagActionId = Number.isInteger(order?.actionId) ? order.actionId : null; c.wait = this.t + this.r.powerWait + (c.bagActionId != null && Number.isFinite(order?.queueDelay) ? clamp(order.queueDelay,0,3) : 0); return 'hit'; } // the last punch must still land hard
      this.end(true); return 'done';
    }
    /** The station reported a hit at the power mark (heavy bag). */
    power() { const c = this.call; if (c && c.wait != null) this.end(true); }
    /** Only the prompted player's punch landing on the actual heavy bag can resolve a pending call. */
    bagContact(hit, power) {
      const c = this.call;
      if (this.kind !== 'bag' || !c || c.wait == null || this.t > c.wait ||
          hit?.actor !== 'lion' || hit?.receiver !== 'heavy' || hit?.kind !== 'bag' ||
          moveOf(hit.move) !== c.seq.at(-1) || (c.bagActionId != null && hit.bagActionId !== c.bagActionId) || !(power > 0)) return false;
      const mark = bagPowerMark(c.seq.at(-1));
      this.end(power >= mark, power < mark ? 'soft' : null, power);
      return true;
    }
    step(dt) {
      if (this.done || !(dt > 0)) return this; this.t += Math.min(dt, .1);
      const c = this.call;
      if (c?.bait && this.t > c.end) this.end(true, 'calm');
      else if (c) { if (c.wait != null ? this.t > c.wait : this.t > c.end) this.end(false, c.wait != null ? 'no-contact' : 'late'); }
      else if (this.t >= this.next && this.t < this.time - .4) this.deal();
      if (this.t >= this.time && !this.call) this.done = true;
      return this;
    }
    view() {
      const c = this.call;
      return { kind: this.kind, t: this.t, left: Math.max(0, this.time - this.t), value: this.value, misses: this.misses, streak: this.streak, best: this.best, calls: this.calls, power: !!this.d.power,
        tell: this.d.tell ? c ? c.bait ? 'small' : 'big' : 'none' : null, shown: !!c?.shown, call: this.calls,
        seq: c ? c.seq : null, at: c ? c.at : 0, waiting: !!(c && c.wait != null), share: c ? clamp((c.end - this.t) / (c.end - c.start)) : 0, flash: this.flash && this.t - this.flash.t < (this.flash.ok ? .7 : 1.25) ? this.flash : null, done: this.done };
    }
  }
  const api = { TapBuffer, bagOrder, bagPowerMark, DRILLS, RULES, CallDrill, moveOf, MOVES: Object.freeze([J,C,H,U,SL,D,HG,LG]) };
  if (typeof module !== 'undefined') module.exports = api; else window.CallCore = api;
})();
