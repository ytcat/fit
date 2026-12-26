/* The practice round with Bruno (Chapter 1, step advanced_training): fifty seconds in the game's own fight engine with one lesson,
 * slip his punch and hit back. adventure/oldtown.js starts it like a story fight on the gym floor and calls CoachRound.attach(view, options).
 *   0 to 30 s   mitts on his hands, slow steps, high guard, one clear straight at a time with the engine's own warning
 *   30 s        "Now me.": he changes to his old gloves where he stands
 *   to 50 s     twos, a feint, faster; an answer counts double
 *   the end     he lowers his hands and says one line. Nobody goes down, nobody loses, no judges, no winner screen.
 * Rules (class Rules, plain numbers, tests/coach-round.test.cjs) know nothing about pictures; attach() steers one bout by them and
 * leaves nothing behind: everything hangs on that one view and match and goes with them. Bruno is only used through StoryCast. */
(() => {
  'use strict';
  const L = (en, he, ru) => ({ en, he, ru });
  const TIME = Object.freeze({ drill: 30, change: 1.7, length: 50, window: 1.2, early: .3, end: 2.8 });
  const PACE = Object.freeze({
    first: { warn: 1.1, gap: 1.0 },                       // the first straight waits a little longer
    drill: { warn: .7, gap: 1.25, jab: 1.02, cross: 1.12 },
    box: { warn: .5, gap: .75, jab: .80, cross: .88 }
  });
  const WORDS = Object.freeze({
    slip: L('Slip, then hit back', 'התחמקו, ואז החזירו', 'Уклонись и ответь'),
    double: L('Slip, hit back: double!', 'התחמקו והחזירו: כפול!', 'Уклонись, ответь: вдвойне!'),
    yes: [L('Yes.', 'כן.', 'Да.'), L('Again.', 'שוב.', 'Ещё.'), L('Good.', 'יפה.', 'Хорошо.')],
    wait: L('Wait for mine.', 'חכה לשלי.', 'Жди моего удара.'),
    late: L('Too late.', 'מאוחר מדי.', 'Поздно.'),
    block: L("Don't block. Slip.", 'אל תחסום. תתחמק.', 'Не блокируй. Уклоняйся.'),
    me: L('Now me.', 'עכשיו אני.', 'Теперь я.'),
    good: L("That's how you win twice.", 'ככה מנצחים פעמיים.', 'Вот так побеждают дважды.'),
    middle: L('Better than at the Docks.', 'יותר טוב מאשר בנמל.', 'Лучше, чем в Доках.'),
    weak: L('Tomorrow again.', 'מחר שוב.', 'Завтра ещё раз.'),
    none: L('Slip first. Then hit back.', 'קודם תתחמק. אחר כך תחזיר.', 'Сначала уклонись. Потом бей.')
  });

  /* ---------------------------------------------------------------- the rules, without a picture */
  // points -> the step's own measure ("combos", 8 / 14 / 20 for one, two, three stars in adventure-progress.js)
  const MARKS = [[0, 0], [2, 8], [7, 14], [12, 20]];
  function measure(points) {
    const p = Math.max(0, points);
    for (let i = 1; i < MARKS.length; i++) { const [a, x] = MARKS[i - 1], [b, y] = MARKS[i]; if (p <= b) return Math.floor(x + (y - x) * (p - a) / (b - a) + 1e-9); }
    return MARKS[MARKS.length - 1][1];
  }
  class Rules {
    constructor() { this.points = 0; this.counters = 0; this.slips = 0; this.touches = 0; this.guarded = 0; this.open = null; }
    static stage(t) { return t < TIME.drill ? 'drill' : t < TIME.drill + TIME.change ? 'change' : t < TIME.length ? 'box' : 'end'; }
    get measured() { return measure(this.points); }
    get grade() { const m = this.measured; return m >= 20 ? 'good' : m >= 14 ? 'middle' : m >= 8 ? 'weak' : 'none'; }
    /** His last punch went past a slipping head at time t: the answer may start from here (or be on its way already). */
    slipped(t, double = false) { this.slips++; this.open = { from: t - TIME.early, until: t + TIME.window, double: !!double }; }
    opening(t) { return !!this.open && t <= this.open.until; }
    /** A punch of the player that began at `started` has landed on Bruno. One answer counts per slip. */
    landed(started) {
      const w = this.open;
      if (w && started >= w.from && started <= w.until) { this.open = null; this.guarded = 0; this.counters++; const n = w.double ? 2 : 1; this.points += n; return { counter: true, points: n }; }
      this.guarded++; const wait = this.guarded >= 3; if (wait) this.guarded = 0; return { counter: false, points: 0, wait };
    }
    touched() { this.touches++; this.open = null; }
  }

  /* ---------------------------------------------------------------- one bout, steered */
  const PUNCH = ['jab', 'cross', 'hook', 'rear_hook', 'uppercut', 'rear_uppercut'], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  // what he throws: x = a feint (his lead hand starts and comes back; no warning belongs to it)
  const DRILL = [['cross'], ['cross'], ['jab'], ['cross'], ['jab'], ['cross']], BOX = [['jab', 'cross'], ['x', 'cross'], ['jab', 'cross'], ['cross'], ['x', 'jab', 'cross']];
  const TURN = 1.12, DIP = .13, PASS = .17, REACH = .20;
  function sound(kind) { // a short warm note for an answer, a dull one is left to the gloves
    try {
      const a = window.app?.audio, c = a?.ctx; if (!c || !a.output || a.muted || c.state !== 'running' || kind === 'none') return;
      for (const [i, f] of (kind === 'double' ? [392, 523.25, 659.25] : [392, 523.25]).entries()) {
        const at = c.currentTime + i * .07, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.16, at + .015); g.gain.exponentialRampToValueAtTime(.001, at + .42); o.connect(g); g.connect(a.output); o.start(at); o.stop(at + .45);
      }
    } catch { /* sound is optional */ }
  }
  /** view: the FightArena of this bout. options: { hud: the story HUD's guide element, onLine(words), onEnd(rules) } */
  function attach(view, options = {}) {
    const m = view.match, you = view.careerEntry?.species || m.playerActor || 'lion', foe = you === 'lion' ? 'rabbit' : 'lion', Y = m.fighters[you], F = m.fighters[foe], rules = new Rules(), bruno = view.coaches[foe], cast = window.StoryCast;
    const s = { stage: 'drill', cue: '', ex: null, nextAt: 0, turn: 0, stepAt: 1.5, side: 1, low: 0, open: 0, nod: -9, swapped: false, change: 0, endAt: 0, ended: false, held: 0, spoke: -9, line: null };
    const now = () => m.time, words = w => w[window.app?.lang] || w.en;
    m.roundSeconds = 1e6;                                   // the bell is ours: no judges, no result
    Y.accuracy = null; F.accuracy = null;                   // a lesson: no drift of the hands
    m.chargeBurst = () => {}; m.requestBurst = m.requestFinisher = () => false;
    cast?.hands?.(bruno, 'mitts');

    /* what the player sees beside the two boxers: one line of Bruno's, a number, and the pad's own button that is wanted now */
    const box = document.createElement('div'), said = document.createElement('p'), num = document.createElement('b'); box.className = 'cr-talk'; said.className = 'cr-say'; num.className = 'cr-count'; said.dir = 'auto'; num.dir = 'ltr'; said.hidden = num.hidden = true; box.setAttribute('role', 'status'); box.append(num, said);
    (options.hud || view.engine.stage || document.body).append(box); document.body.classList.add('coach-round');
    const say = (w, seconds = 1.5) => { s.spoke = now() + seconds; s.word = w; said.textContent = words(w); said.hidden = false; };
    const cue = k => { if (s.cue === k) return; s.cue = k; if (k) document.body.dataset.coachCue = k; else delete document.body.dataset.coachCue; };
    const line = w => { if (s.line !== w) { s.line = w; options.onLine?.(w); } };
    line(WORDS.slip);

    const evading = () => { const a = Y.action; return !!a && (a.move === 'slip' || a.move === 'roll') && (now() - a.start) / a.duration > .10 && (now() - a.start) / a.duration < .86; };
    const begin = () => { // the next exchange: warning first, then his punch or punches
      const box2 = s.stage === 'box', first = !s.turn, p = box2 ? PACE.box : PACE.drill, list = box2 ? BOX : DRILL, moves = list[s.turn++ % list.length].slice(), feint = moves[0] === 'x';
      s.ex = { moves: feint ? moves.slice(1) : moves, i: 0, feint, from: now(), warnUntil: feint ? Infinity : now() + (first ? PACE.first.warn : p.warn), pace: p, action: null, past: false, slipped: 0, hit: false };
      if (feint) { F.action = null; const a = m.attack(foe, 'jab', 'head'); if (a) { a.feint = true; a.recorded = true; a.duration = 1; } } else cue('slip');
    };
    const over = (gap = 0) => { const p = s.ex?.pace || PACE.drill; s.ex = null; cue(''); s.nextAt = now() + p.gap + gap; };
    const decide = m.decide;
    m.decide = function (actor) {
      if (actor !== foe) return decide.call(m, actor);
      const x = s.ex; if (x && x.i < x.moves.length && now() >= x.warnUntil) {
        const a = m.attack(foe, x.moves[x.i], 'head'); if (a) { a.duration = x.pace[x.moves[x.i]]; x.action = a; x.past = false; x.i++; }
      } else F.next = now() + .02;
    };
    m.endRound = () => {};
    const contact = m.contact;
    m.contact = function (hit) {
      if (hit.actor === foe) {
        const a = F.action; if (!a || a.feint || s.stage === 'end' || evading()) return null;   // the glove goes past
        const trading = !!Y.action?.attack, guard = Y.action?.move === 'guard', ev = contact.call(m, hit); if (!ev) return ev;
        ev.severity = Math.min(ev.severity, .22); if (Y.reaction) Y.reaction.severity = Math.min(Y.reaction.severity, .22); // a touch, never a blow
        if (s.ex) s.ex.hit = true; rules.touched(); say(trading ? WORDS.wait : guard ? WORDS.block : WORDS.late, 1.3); heal(); return ev;
      }
      const a = Y.action, started = a?.start ?? now(), ev = contact.call(m, { ...hit, speed: Math.max(hit.speed, .8) }); if (!ev) return ev; // a glove that reaches him counts, also at the very end of the arm
      const busy = s.stage === 'end' || s.stage === 'change', r = busy ? {} : rules.landed(started);
      if (r.counter) {
        if (F.reaction) F.reaction.severity = Math.min(F.reaction.severity, .45);
        num.textContent = String(rules.points); num.hidden = false; num.dataset.beat = num.dataset.beat === 'a' ? 'b' : 'a'; num.dataset.double = String(r.points > 1);
        say(WORDS.yes[(rules.counters - 1) % WORDS.yes.length], 1.1); s.nod = now(); sound(r.points > 1 ? 'double' : 'one'); cue(''); if (s.ex) over(.35);
      } else {
        ev.legal = false; ev.blocked = true; if (F.reaction) { F.reaction.part = 'guard'; F.reaction.severity *= .4; } // it lands on his guard: no harm, no count
        if (r.wait) say(WORDS.wait, 1.6);
      }
      heal(); return ev;
    };
    const heal = () => { for (const f of [Y, F]) { f.condition = 100; f.stun = 0; f.pendingDown = false; f.down = 0; f.stamina = Math.max(f.stamina, .8); f.damage.left = f.damage.right = f.damage.body = 0; } };
    const request = m.requestPlayerMove, combo = m.requestPlayerCombo;
    const deaf = move => s.stage === 'end' || s.stage === 'change' && PUNCH.includes(move);
    m.requestPlayerMove = function (c) { return deaf(c.move) ? false : request.call(m, c); };
    m.requestPlayerCombo = function (c, id) { return s.stage === 'end' || s.stage === 'change' ? false : combo.call(m, c, id); };

    function steer(dt) {
      const t = m.roundTime, T = now(), a = F.action, x = s.ex, mine = Y.action;
      heal();
      if (s.spoke < T && !said.hidden) said.hidden = true;
      // a feint: the lead hand sets off, stops and goes home; then the real one is announced
      if (a?.feint) { if (a.back) { a.start += 2 * dt; if (T - a.start <= .02) { F.action = null; if (x) { x.warnUntil = T + x.pace.warn; cue('slip'); } } } else if ((T - a.start) / a.duration >= .20) a.back = true; }
      // he stays down beside the line until the glove has gone past, so an early slip is no mistake
      const coming = x && !x.hit && (x.i < x.moves.length || !x.past) && x.warnUntil < Infinity;
      if (mine && (mine.move === 'slip' || mine.move === 'roll')) { if (s.slipId !== mine.id) { s.slipId = mine.id; s.held = 0; } if (coming && (T - mine.start) / mine.duration >= .47 && s.held < 2.4) { mine.start += dt; s.held += dt; } }
      // his punch has gone past the head, or not
      if (x?.action && !x.past) {
        const spec = view.specs?.[foe], live = a === x.action, ph = live && spec?.id === a.id ? spec.phase : live ? 0 : 1;
        if (ph >= .30 && ph < .66 && evading()) x.dodged = x.action.id;
        if (ph >= .64) {
          x.past = true; if (x.dodged === x.action.id) x.slipped++;
          if (x.i >= x.moves.length) { if (!x.hit && x.dodged === x.action.id) { rules.slipped(T, s.stage === 'box'); s.answer = rules.open; cue('hit'); } else over(x.hit ? .35 : 0); }
        }
      }
      if (s.ex && s.cue === 'hit' && !rules.opening(T) && !(mine?.attack && mine.start <= rules.open?.until)) { rules.open = null; over(); }
      // his guard: up at once when he is hit out of turn; open for a moment after a slip
      const window_ = rules.opening(T);
      if (mine?.attack && !window_ && !F.action && s.stage !== 'end' && s.stage !== 'change' && !(x && T >= x.warnUntil)) F.action = { id: ++m.actionId, actor: foe, move: 'guard', guardStyle: mine.target === 'body' ? 'body' : mine.move === 'hook' ? 'right' : mine.move === 'rear_hook' ? 'left' : 'high', start: T, duration: Math.max(.3, mine.start + mine.duration - T + .1), attack: false, defend: true };
      if (F.action?.move === 'guard' && (window_ || x && x.i < x.moves.length && T >= x.warnUntil)) F.action = null;
      F.next = Math.min(F.next, T);
      // the stages
      const stage = Rules.stage(t);
      if (s.stage === 'drill' && stage !== 'drill' && !s.ex) { s.stage = 'change'; s.change = T; s.turn = 1e6 - 1e6 % BOX.length; say(WORDS.me, 1.7); }
      if (s.stage === 'change') { const k = (T - s.change) / TIME.change; if (k >= .5 && !s.swapped) { s.swapped = true; cast?.hands?.(bruno, 'gloves'); } if (k >= 1) { s.stage = 'box'; s.nextAt = T + .25; line(WORDS.double); } }
      if (stage === 'end' && s.stage !== 'end' && !s.ex) { s.stage = 'end'; s.endAt = T; cue(''); m.playerQueue = []; m.playerCombo = null; m.pendingPlayerCombo = null; m.emit('bell', { kind: 'end' }); say(WORDS[rules.grade], 60); s.nod = rules.grade === 'none' ? -9 : T + .5; line(null); }
      if (s.stage === 'end' && !s.ended && T - s.endAt >= TIME.end) { s.ended = true; options.onEnd?.(rules); }
      if (!s.ex && (s.stage === 'drill' || s.stage === 'box') && T >= s.nextAt && t > 1 && (!F.action || F.action.defend) && (!mine?.attack || T >= s.nextAt + .7) && !(m.manualGap > 1.98) && stage !== 'end' && !(s.stage === 'drill' && stage !== 'drill')) begin();
      const ease = (v, to, sp) => v + (to - v) * (1 - Math.exp(-dt * sp));
      s.low = ease(s.low, s.stage === 'end' || s.stage === 'change' && (T - s.change) / TIME.change < .72 ? 1 : 0, 7); s.open = ease(s.open, s.stage !== 'end' && s.stage !== 'change' && (window_ || T < s.nod + .22) ? 1 : 0, 16);
    }
    const advance = m.advance; m.advance = function (dt) { if (m.phase === 'round' && !m.result) steer(dt); return advance.call(m, dt); };
    const snapshot = m.snapshot; m.snapshot = function () { return { ...snapshot.call(m), remaining: Math.max(0, TIME.length - m.roundTime) }; };

    /* hooks of fight-arena.js: the engine's warning, his slow circle, the pose of the two */
    view.coachRound = { rules, state: s, words: WORDS };
    view.pressureCue = () => m.phase !== 'round' ? '' : s.cue === 'slip' ? 'headWarning' : s.cue === 'hit' ? 'opening' : '';
    view.foeStep = to => { // small steps round the player, only between two punches
      const T = now(); if (s.ex || s.stage === 'end' || s.stage === 'change' || T < s.stepAt || F.action || Y.action?.attack) return null;
      s.stepAt = T + (s.stage === 'box' ? .75 : 1.05); if (++s.steps % 5 === 0) s.side = -s.side; return { axis: new THREE.Vector3(-to.z * s.side, 0, to.x * s.side).normalize(), stride: .15 };
    }; s.steps = 0;
    view.tunePose = (actor, o, spec) => {
      if (actor !== foe) { if (spec.move === 'slip') o.stanceDrop = (o.stanceDrop || 0) + DIP * soft(spec.phase / .34) * (1 - soft((spec.phase - .66) / .34)); return; } // knees bend with the slip: down and aside, plain to see
      if (s.low > .01) { const k = soft(s.low); o.stance = 1 - .55 * k; o.guardCover = 1 - k; o.blockCover = 0; o.guardHeight = 1.72 - .52 * k; o.guardWidth = .24 + .03 * k; o.brace = 0; }
      else if (s.open > .01) { const k = soft(s.open); o.blockCover = 0; o.stance = 1 - .75 * k; o.guardCover = 1 - k; o.guardHeight = 1.72 - .34 * k; o.guardWidth = .24 + .10 * k; o.brace = 0; } // his hands are late coming home: that is the opening
    };
    view.arena.group.rotation.y = TURN;                     // both seen from the side: his face, his glove on its way, the head that leaves the line
    // a straight that misses goes past the other shoulder, not into the player's gloves
    const pass = dt => {
      const x = s.ex, a = F.action; if (!a?.attack || a.feint || !a.aim || a !== x?.action) return; const c = view.coaches[you], root = c.root.position;
      if (!a.line) { a.line = a.aim.slice(); a.off = 0; } if (!evading() && !a.off) return;
      if (!a.away) { const ax = root.clone().sub(bruno.root.position).setY(0).normalize(), h = view.cast.worldToLocal(c.joints.head.getWorldPosition(new THREE.Vector3())).sub(root), side = new THREE.Vector3(-ax.z, 0, ax.x), way = h.dot(side); if (Math.abs(way) < .05) return; a.away = side.multiplyScalar(way > 0 ? -1 : 1).toArray(); }
      a.off = Math.min(PASS, a.off + dt * 1.6); a.aim = a.line.map((v, i) => v + a.away[i] * a.off);
    };
    // the answer steps in, as a counter does, and steps out again
    const reach = view.applyReach; view.applyReach = function () {
      const out = reach.call(this), a = Y.action, w = s.answer; if (!a?.attack || !w || a.start < w.from || a.start > w.until) return out;
      const c = view.coaches[you].root.position, dir = bruno.root.position.clone().sub(c).setY(0), p = (now() - a.start) / a.duration, gap = dir.length(); if (gap < .5) return out; dir.divideScalar(gap);
      c.addScaledVector(dir, Math.min(Math.max(0, gap - 1.30), REACH * soft(p / .34) * (1 - soft((p - .60) / .36)), this.travelCapacity(c, dir))); return out;
    };
    const pose = view.pose; view.pose = function (...a) { pass(1 / 60); const out = pose.apply(this, a), q = (now() - s.nod) / .55; if (q > 0 && q < 1) bruno.joints.head.rotation.x += .26 * Math.sin(Math.PI * q) ** 2; return out; };
    const undo = () => { if (s.gone) return; s.gone = true; box.remove(); cue(''); document.body.classList.remove('coach-round'); delete document.body.dataset.coachCue; cast?.hands?.(bruno, null); };
    const dispose = view.dispose; view.dispose = function (...a) { undo(); return dispose.apply(this, a); };
    view.coachRound.refresh = () => { if (!said.hidden && s.word) said.textContent = words(s.word); };
    return view.coachRound;
  }
  window.CoachRound = { Rules, measure, attach, TIME, PACE, WORDS };
})();
