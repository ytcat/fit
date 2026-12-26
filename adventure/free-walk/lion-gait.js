/* How the new lion (LionBody) walks through the city. The game says where he is, how fast he really goes and
 * where he wants to go; this file chooses the clips, sets both feet on the paving and keeps them there.
 *
 *   const gait = await LionGait.create({ lion, T: THREE, ground: (x, z) => height, onStep: side => {} });
 *   const v = gait.pace(dt, { x, z });          // wanted velocity (m/s, world) -> velocity to travel with
 *   gait.place(dt, { x, y, z });                // where the game really put him, then lion.update(dt)
 *   gait.stop(); gait.reset(x, z, heading); gait.release('talk', .3); gait.resume(); gait.dispose();
 *
 * Joint turns come from the clips. A foot that stands is fixed in the world and rolls from heel to toe over its own
 * sole; a foot in the air is steered to where the body will be, so nothing slides at any speed or in any turn. */
(function (G) {
  'use strict';
  /** All numbers of the new lion's way through the city, in one place. The old lion keeps his own (free-walk.js). */
  const SPEED = Object.freeze({
    walk: 1.55, run: 3.6,          // full stick, stick past the rim (m/s)
    rateWalk: 1.15, rateRun: 1.3,  // the most a clip may be played faster than it was made
    up: 5.2, upRun: 7.4, down: 5.2, downRun: 13, jerk: 62, // m/s2, m/s3
    turn: 3.5, turnRun: 4.5, side: 7.2, // rad/s walking (200 degrees), running (260); most sideways pull m/s2
    slow: .62, halt: 2.0           // off his course by this many rad he starts to slow down, by that many he turns on the spot
  });
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, u) => a + (b - a) * u;
  const soft = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, frac = x => x - Math.floor(x);
  const turnTo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), ease = (dt, t) => 1 - Math.exp(-dt / t);
  const bare = n => String(n).replace(/[^A-Za-z0-9_]/g, '');
  const SIDES = ['L', 'R'], GAITS = ['walk', 'brisk', 'run'], N = 96;

  /** Speed and heading: no jump of either; he slows down in a sharp turn. Usable without a lion (tests, way times). */
  function pacer(P = SPEED) {
    const s = { v: 0, a: 0, h: 0, w: 0, want: 0, err: 0, target: 0 };
    s.step = (dt, vx, vz) => {
      if (!(dt > 0)) return s;
      const want = s.want = Math.hypot(vx, vz), run = clamp((Math.max(want, s.v) - P.walk) / (P.run - P.walk), 0, 1);
      s.err = want > .02 ? turnTo(Math.atan2(vx, vz), s.h) : 0;
      const off = Math.abs(s.err), top = Math.min(mix(P.turn, P.turnRun, run), P.side / Math.max(s.v, .4));
      const w = clamp(s.err * 7, -top, top);
      s.w += clamp(w - s.w, -top * dt / .13, top * dt / .13); if (off < .002 && Math.abs(s.w) < .02) s.w = 0;
      s.h += s.w * dt;
      s.target = want * clamp((P.halt - off) / (P.halt - P.slow), 0, 1);
      const up = mix(P.up, P.upRun, run), down = mix(P.down, P.downRun, clamp((s.v - P.walk) / (P.run - P.walk), 0, 1));
      const a = clamp((s.target - s.v) / .06, -down, up), j = P.jerk * (a < s.a ? 2.2 : 1) * dt;
      s.a += clamp(a - s.a, -j, j); s.v += s.a * dt;
      if (s.v < 0 || (s.target < .02 && s.v < .03)) { s.v = 0; s.a = Math.max(0, s.a); }
      return s;
    };
    /** the world held him back: go on from the speed he really has */
    s.real = v => { if (v < s.v * .6) { s.v = Math.max(v, Math.min(s.v, .3)); s.a = Math.min(s.a, 0); } };
    return s;
  }

  async function create(o) {
    const { lion, T } = o, kit = lion.kit, names = Object.assign({ stand: 'stand', walk: 'walk', brisk: 'walk_brisk', run: 'run' }, o.clips);
    const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), UP = V(0, 1, 0), ONE = V(1, 1, 1);
    const byBare = {}; for (const n of kit.names) byBare[bare(n)] = n;
    const clips = {};
    for (const k in names) {
      const n = lion.clipName(names[k]); if (!n) throw Error('no clip ' + names[k]);
      const a = await kit.clip(n), D = kit.J.clips.list[n];
      clips[k] = { name: n, seconds: a.duration, speed: D.speed || 0, tracks: new Map(a.tracks.map(t => { const i = t.name.lastIndexOf('.'); return [t.name.slice(i + 1) + ' ' + byBare[t.name.slice(0, i)], t.createInterpolant(new Float32Array(t.getValueSize()))]; })) };
    }
    const tracked = [...new Set(Object.values(clips).flatMap(c => [...c.tracks.keys()]))].map(k => { const i = k.indexOf(' '); return { key: k, turn: k.slice(0, i) === 'quaternion', name: k.slice(i + 1) }; }).filter(x => lion.bone[x.name]);

    /* ---- the legs: lengths, sole points, and per clip when each foot stands */
    const at = n => V().setFromMatrixPosition(kit.rest[n]), leg = {};
    for (const s of SIDES) {
      const F = 'Foot.' + s, foot = at(F), toe = at('Toes.' + s), inF = kit.rest[F].clone().invert(), inT = kit.rest['Toes.' + s].clone().invert();
      leg[s] = { hip: lion.bone['UpLeg.' + s], low: lion.bone['LowLeg.' + s], foot: lion.bone[F], toe: lion.bone['Toes.' + s],
        l1: lion.bone['LowLeg.' + s].position.length(), l2: lion.bone[F].position.length(),
        heel: V(foot.x, 0, foot.z - .085).applyMatrix4(inF), ball: V(toe.x, 0, toe.z).applyMatrix4(inF), tip: V(toe.x, 0, toe.z + .095).applyMatrix4(inT) };
    }
    const t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = Q(), q2 = Q(), q3 = Q();
    const value = (c, key, time, out) => { const t = c.tracks.get(key); if (!t) return false; const r = t.evaluate(time); out.fromArray(r); return true; };
    const rest = n => lion.bone[n].userData.rest;
    /** ankle and foot of one clip at one time in the lion's own room */
    function legAt(c, time, s) {
      const p = V(), q = Q(), a = Q(), v = V();
      if (!value(c, 'position Hips', time, p)) p.copy(rest('Hips').p); if (!value(c, 'quaternion Hips', time, q)) q.copy(rest('Hips').q);
      for (const n of ['UpLeg.', 'LowLeg.', 'Foot.']) { p.add(v.copy(lion.bone[n + s].position).applyQuaternion(q)); q.multiply(value(c, 'quaternion ' + n + s, time, a) ? a : a.copy(rest(n + s).q)); }
      const toe = Q(); if (!value(c, 'quaternion Toes.' + s, time, toe)) toe.copy(rest('Toes.' + s).q);
      return { p, q: q.normalize(), toe };
    }
    /** the three points of a sole from the ankle, foot turned by q */
    function sole(s, q, toe, out) {
      const L = leg[s]; out[0].copy(L.heel).applyQuaternion(q); out[1].copy(L.ball).applyQuaternion(q);
      out[2].copy(L.tip).applyQuaternion(toe).add(L.toe.position).applyQuaternion(q); return out;
    }
    const pts = [V(), V(), V()], pts2 = [V(), V(), V()];
    for (const k of GAITS) {
      const c = clips[k], stride = c.stride = c.speed * c.seconds; c.table = {}; c.land = {}; c.stand = {};
      for (const s of SIDES) {
        const A = []; for (let i = 0; i < N; i++) A.push(legAt(c, c.seconds * i / N, s));
        const on = A.map((a, i) => { const b = A[(i + 1) % N]; sole(s, a.q, a.toe, pts); sole(s, b.q, b.toe, pts2); let ok = false;
          for (let j = 0; j < 3; j++) { const move = Math.hypot(pts2[j].x + b.p.x - pts[j].x - a.p.x, pts2[j].z + b.p.z - pts[j].z - a.p.z + stride / N) / (c.seconds / N); if (pts[j].y + a.p.y < .02 && move < c.speed * .35) ok = true; } return ok; });
        let best = 0, from = 0; for (let i = 0; i < N; i++) if (on[i] && !on[(i + N - 1) % N]) { let n = 0, gap = 0; for (let j = 0; j < N; j++) { if (on[(i + j) % N]) { n = j + 1; gap = 0; } else if (++gap > 3) break; } if (n > best) { best = n; from = i; } }
        if (!best) throw Error('no standing foot in ' + c.name); c.table[s] = A; c.land[s] = from / N; c.stand[s] = best / N;
      }
      // both feet of a gait stand equally long; his left foot comes down at phase 0 in every clip
      c.shift = c.land.L; c.half = frac(c.land.R - c.land.L); c.on = (c.stand.L + c.stand.R) / 2;
    }
    const still = {}; for (const s of SIDES) still[s] = legAt(clips.stand, 0, s);
    const tableAt = (k, phase, s, out) => { const A = clips[k].table[s], t = frac(phase + clips[k].shift) * N, i = Math.floor(t) % N, a = A[i], b = A[(i + 1) % N]; out.p.lerpVectors(a.p, b.p, t - Math.floor(t)); out.q.copy(a.q).slerp(b.q, t - Math.floor(t)); out.toe.copy(a.toe).slerp(b.toe, t - Math.floor(t)); return out; };

    /* ---- what he is doing */
    const P = Object.assign({}, SPEED, o.speed), S = pacer(P), size = () => lion.root.scale.y || 1;
    const foot = {}; for (const s of SIDES) foot[s] = { s, on: true, w: V(), th: 0, gy: 0, dy: 0, y: 0, q: Q(), toe: Q(), a: { p: V(), q: Q(), toe: Q() }, from: V(), vel: V(), psi: 0, e: V(), u: 0, phase0: 0, T: 0, raise: 0 };
    const g = { lion, clips, pacer: S, speed: 0, heading: 0, moving: 0, phase: 0, rate: 0, state: 'stand', foot, weight: { walk: 1, brisk: 0, run: 0 }, stats: { steps: 0, early: 0 } };
    let x = 0, y = 0, z = 0, first = true, standTime = o.standTime || 0, drop = 0, lean = 0, pitch = 0, look = 0, leanV = 0, pitchV = 0, lookV = 0, sway = 0, take = null, takeAt = 0, on = true, lastV = 0, acc = 0, turnRate = 0, held = 0;
    const tmp = { p: V(), q: Q(), toe: Q() }, tmp2 = { p: V(), q: Q(), toe: Q() };
    const ground = (a, b) => o.ground ? o.ground(a, b) : y;
    const yaw = (q, a) => q.setFromAxisAngle(UP, a);
    const toWorld = (p, out) => { const k = size(), c = Math.cos(S.h), n = Math.sin(S.h); return out.set(x + (p.x * c + p.z * n) * k, y + p.y * k, z + (p.z * c - p.x * n) * k); };
    const toRoom = (p, out) => { const k = size(), c = Math.cos(S.h), n = Math.sin(S.h), a = p.x - x, b = p.z - z; return out.set((a * c - b * n) / k, (p.y - y) / k, (b * c + a * n) / k); };

    /** both feet at once where the standing clip has them: after a cut, a jump, a load */
    g.reset = (nx, nz, heading, ny) => {
      x = nx; z = nz; y = ny === undefined ? ground(nx, nz) : ny; S.h = g.heading = heading; S.v = S.a = S.w = 0; g.speed = lastV = acc = turnRate = 0; g.moving = 0; g.state = 'stand'; drop = lean = pitch = look = leanV = pitchV = lookV = sway = 0;
      for (const s of SIDES) { const f = foot[s]; f.on = true; f.th = heading; f.dy = f.raise = 0; toWorld(still[s].p, f.w); f.gy = ground(f.w.x, f.w.z); f.w.y = f.gy; f.vel.set(0, 0, 0); f.up = 0; }
      first = false; lion.root.position.set(x, y, z); lion.root.rotation.set(0, S.h, 0); lion.reset(); return g;
    };
    g.pace = (dt, want) => { S.step(dt, want ? want.x : 0, want ? want.z : 0); g.heading = S.h; return { x: Math.sin(S.h) * S.v, z: Math.cos(S.h) * S.v }; };
    g.stop = () => { S.v = S.a = S.w = 0; };
    g.place = (dt, p) => {
      const d = Math.hypot(p.x - x, p.z - z), ny = p.y === undefined ? ground(p.x, p.z) : p.y;
      if (first || d > Math.max(1.2, 12 * dt)) { g.reset(p.x, p.z, p.jump === undefined ? S.h : p.jump, ny); return g; /* a door, the map: his heading comes with it */ }
      const v = dt > 0 ? d / dt : 0; if (dt > 0) { if (S.v > .3 && v < S.v * .6) { held += dt; if (held > .06) S.real(v); } else held = 0; }
      x = p.x; z = p.z; y = ny; g.speed = v;
      if (dt > 0) { acc += (clamp((v - lastV) / dt, -12, 12) - acc) * ease(dt, .06); lastV = v; turnRate += (S.w - turnRate) * ease(dt, .04); }
      lion.root.position.set(x, y, z); lion.root.rotation.set(0, S.h, 0); return g;
    };

    /* ---- one picture */
    const stride = () => { let a = 0; for (const k of GAITS) a += g.weight[k] * clips[k].stride; return a * size(); }, stands = () => { let a = 0; for (const k of GAITS) a += g.weight[k] * clips[k].on; return a; };
    function gaits(dt, v) {
      const W = g.weight, k = size(), a = clips.walk.speed * k, b = clips.brisk.speed * k, c = clips.run.speed * k, full = b * P.rateWalk;
      const toRun = soft((v - full - .06) / Math.max(.2, (c * .8 - full))), quick = clamp((v - a) / (b - a), 0, 1), want = { walk: (1 - quick) * (1 - toRun), brisk: quick * (1 - toRun), run: toRun };
      for (const n of GAITS) W[n] += clamp(want[n] - W[n], -dt / .24, dt / .24); const sum = GAITS.reduce((q, n) => q + W[n], 0) || 1; for (const n of GAITS) W[n] /= sum;
    }
    /** one joint pose out of the clips by weight */
    const acu = Q(), one = Q(), vec = V(), sumv = V();
    function pose(m) {
      const list = []; if (m < 1) list.push([clips.stand, standTime % clips.stand.seconds, 1 - m]); for (const k of GAITS) if (m * g.weight[k] > .0005) list.push([clips[k], frac(g.phase + clips[k].shift) * clips[k].seconds, m * g.weight[k]]);
      for (const t of tracked) {
        const b = lion.bone[t.name], r = b.userData.rest; let w = 0;
        if (t.turn) { for (const [c, time, k] of list) { if (!value(c, t.key, time, one)) one.copy(r.q); w += k; if (w === k) acu.copy(one); else acu.slerp(one, k / w); } b.quaternion.copy(acu); }
        else { sumv.set(0, 0, 0); for (const [c, time, k] of list) { if (!value(c, t.key, time, vec)) vec.copy(r.p); sumv.addScaledVector(vec, k); w += k; } b.position.copy(sumv.multiplyScalar(1 / w)); }
      }
    }
    /** ankle, foot and toe as the clips have them now */
    function wish(s, m, phase, out) {
      let w = 0; out.p.set(0, 0, 0);
      for (const k of GAITS) { const c = m * g.weight[k]; if (c < .0005) continue; tableAt(k, phase, s, tmp); out.p.addScaledVector(tmp.p, c); w += c; if (w === c) { out.q.copy(tmp.q); out.toe.copy(tmp.toe); } else { out.q.slerp(tmp.q, c / w); out.toe.slerp(tmp.toe, c / w); } }
      const c = 1 - w; if (c > .0005) { const a = still[s]; out.p.addScaledVector(a.p, c); if (!w) { out.q.copy(a.q); out.toe.copy(a.toe); } else { out.q.slerp(a.q, c); out.toe.slerp(a.toe, c); } } return out;
    }
    const lowest = (s, q, toe) => { sole(s, q, toe, pts); return pts[1].y < pts[0].y ? (pts[2].y < pts[1].y - .004 ? 2 : 1) : 0; };
    const phaseOf = s => s === 'L' ? g.phase : g.phase - .5; // his right foot half a turn later
    function lift(f, time) { f.on = false; f.aim = null; f.air = 0; { const i = lowest(f.s, f.q, f.toe); f.pin = { i, x: f.w.x + pts[i].x * size(), z: f.w.z + pts[i].z * size() }; } f.phase0 = phaseOf(f.s); f.phase1 = Math.floor(f.phase0) + 1; f.u = 0; f.T = time || 0; f.from.copy(f.w); f.th0 = f.th; f.y0 = f.w.y; f.v0 = f.vel.clone().multiplyScalar(.6); f.raise0 = f.raise; toRoom(f.w, f.e).sub(f.a.p); f.e.y = 0; f.psi = turnTo(f.th, S.h); }
    function put(f) { f.on = true; const was = f.w.y; f.gy = ground(f.w.x, f.w.z); yaw(q1, f.th).multiply(f.a.q); lowest(f.s, q1, f.a.toe); const low = Math.min(pts[0].y, pts[1].y, pts[2].y) * size(); f.dy = was - (f.gy - low); f.stood = 0; g.stats.steps++; if (o.onStep && g.speed > .2) o.onStep(f.s); }

    function feet(dt) {
      const k = size(), v = g.speed, go = S.target > .12 || (S.want === 0 && v > 1.5 * P.walk / 1.55), was = g.state, other = f => foot[f.s === 'L' ? 'R' : 'L'];
      gaits(dt, Math.max(v, S.target > v ? mix(v, S.target, .35) : v));
      if (go && was !== 'go') { // the foot that carries less goes first; a foot already in the air stays the first
        const hips = lion.bone.Hips.position.x, air = !foot.L.on ? foot.L : !foot.R.on ? foot.R : null, lead = air || (Math.abs(S.err) > .5 ? (S.err > 0 ? foot.L : foot.R) : hips > .02 ? foot.R : foot.L);
        const f = stands(), u = air ? clamp(air.u, 0, .85) : .12, at_ = f + (1 - f) * u; g.phase = Math.floor(g.phase) + 1 + (lead.s === 'L' ? at_ : at_ + .5); if (air) { const a = foot[lead.s]; a.phase0 = phaseOf(lead.s); a.phase1 = Math.floor(a.phase0) + 1; toRoom(a.w, a.e).sub(wish(a.s, 0, g.phase, a.a).p); a.e.y = 0; a.psi = turnTo(a.th, S.h); a.T = 0; a.pin = null; }
        g.began = 0; g.state = 'go';
      } else if (!go && was === 'go') { g.state = 'settle'; for (const s of SIDES) if (!foot[s].on) { const f = foot[s], left = clamp((1 - f.u) * (1 - stands()) / Math.max(.6, g.rate), .16, .34); f.from.copy(f.w); f.th0 = f.th; f.y0 = f.w.y; f.v0 = f.vel.clone(); f.u = 0; f.T = left; } }
      else if (!go && v < .03 && foot.L.on && foot.R.on) g.state = 'stand';
      g.began = (g.began || 0) + dt;
      const m = g.moving = clamp(g.moving + (go ? dt / .3 : -dt / mix(.36, .5, g.weight.run)), 0, 1), M = soft(m); g.mix = M;
      // steps a second: the clip's own at its speed; slower than the walk he takes shorter steps, not a slow film
      const slow = clamp(v / (clips.walk.speed * k), 0, 1), natural = v / Math.max(.1, stride()), base = clips.walk.speed * k / clips.walk.stride / k; let own = 0; for (const n of GAITS) own += g.weight[n] * clips[n].speed * k; const over = Math.max(1, v / own);
      // faster than the clip was made: partly longer steps, partly quicker ones, or a heavy man patters
      let rate = slow < 1 ? Math.max(natural, base * Math.pow(Math.max(slow, .12), .5)) : natural * Math.pow(over, -.45);
      if (g.state === 'go' && g.began < .45) rate = Math.max(rate, mix(1.25, rate, soft(g.began / .45)));
      if (g.state === 'go' && Math.abs(turnRate) > 1.6 && v < 1.2) rate = Math.max(rate, 1.05);
      g.stress = Math.max(0, (g.stress || 0) - dt * 3); g.rate += (rate * (1 + .3 * g.stress) - g.rate) * (g.rate ? ease(dt, .05) : 1); if (g.state !== 'go') g.rate = rate; g.phase += g.rate * dt; standTime += dt;
      const f0 = stands(), Ts = f0 / Math.max(.5, g.rate), ahead = v + clamp((S.target > .12 ? S.target : v) - v, -P.down * Ts / 4, P.up * Ts / 4), w = clamp(turnRate, -5, 5);
      for (const s of SIDES) { const f = foot[s]; wish(s, M, g.phase, f.a); }
      for (const s of SIDES) {
        const f = foot[s], ph = phaseOf(s), pos = frac(ph), O = other(f);
        if (f.on) {
          f.stood = (f.stood || 0) + dt; toRoom(f.w, t1); const twist = turnTo(S.h, f.th), back = t1.z;
          if (g.state === 'go') {
            const due = pos >= f0 && f.stood > .05, far = back < -mix(.40, .52, g.weight.run) || Math.abs(twist) > .62 || Math.abs(twist) > .3 && back < -.30 || f.up > .2 || Math.hypot(t1.x - f.a.p.x, t1.z - f.a.p.z) > .5;
            if (far && !O.on && !due) g.stress = Math.min(1, (g.stress || 0) + dt * 14);
            if (due || far && O.on && O.stood > .04) { if (!due) g.stats.early++; lift(f); }
          } else if (O.on) { // standing, turning on the spot, coming to a stop: one foot after the other goes where it belongs
            const T_ = Math.abs(w) > .8 ? .27 : .34, e = spot(f, T_ + .02), eo = spot(O, T_ + .02); const size_ = q => q.d + .3 * Math.abs(q.t), big = e.d > .065 || Math.abs(e.t) > (Math.abs(w) > .5 ? .38 : .16);
            if (big && size_(e) >= size_(eo) && f.stood > .03) lift(f, T_ + clamp(e.d - .25, 0, .4) * .2);
          }
        }
        if (f.on) { // rolls over the sole point that is lowest and does not move
          const i = lowest(s, yaw(q1, f.th).multiply(f.a.q), f.a.toe); const fresh = f.lowOld; if (fresh) { const n = sole(s, q1, f.a.toe, pts2)[i], p0 = sole(s, f.q, f.toe, pts)[i]; f.w.x += (p0.x - n.x) * k; f.w.z += (p0.z - n.z) * k; } f.q.copy(q1); f.toe.copy(f.a.toe); f.lowOld = true;
          sole(s, f.q, f.toe, pts); const low = Math.min(pts[0].y, pts[1].y, pts[2].y); f.dy *= Math.exp(-dt / .035); f.w.y = f.gy - low * k + f.dy;
        } else {
          const past = V().copy(f.w); let down = false;
          if (g.state === 'go') {
            f.u = clamp((ph - f.phase0) / Math.max(.05, f.phase1 - f.phase0), 0, 1); down = ph >= f.phase1; const u = soft(f.u);
            // where this foot has to come down so that the body passes over it in the middle of its stand
            const half = Ts / 2, dth = clamp(w * half, -.5, .5), A = wish(s, M, s === 'L' ? 0 : .5, tmp2), lx = A.p.x, lz = A.p.z; let run = 0; for (const n of GAITS) run += M * g.weight[n] * clips[n].stride * f0 / 2;
            const way = ahead * half / k, bx = lx, bz = lz - run, c = Math.cos(dth), n = Math.sin(dth); let ex = way * Math.sin(dth / 2) + bx * c + bz * n - lx, ez = way * Math.cos(dth / 2) + bz * c - bx * n - lz; const l = Math.hypot(ex, ez); if (l > .42) { ex *= .42 / l; ez *= .42 / l; } ez = Math.min(ez, Math.max(.40, lz) - lz);
            const keep = s === 'L' ? .045 : -.045; if ((lx + ex - keep) * Math.sign(keep) < 0) ex = keep - lx; // feet never cross
            if (f.aim) { const c2 = ease(dt, .07); ex = f.aim[0] += (ex - f.aim[0]) * c2; ez = f.aim[1] += (ez - f.aim[1]) * c2; } else f.aim = [ex, ez]; // a sudden change of mind does not throw the foot
            // clear of the paving: up at once, down at the end, no gliding a finger's breadth over the stones
            const over = mix(.045, mix(.026, .014, g.weight.run), M) * Math.min(clamp(f.u / .1, 0, 1), soft((1 - f.u) / .2));
            const p = V(f.a.p.x + mix(f.e.x, ex, u), f.a.p.y + over, f.a.p.z + mix(f.e.z, ez, u)); toWorld(p, f.w); f.th = S.h + mix(f.psi, dth, u); const gy = ground(f.w.x, f.w.z); f.gy = mix(f.gy, gy, clamp(dt / .06, 0, 1)); f.w.y = Math.max(f.gy + p.y * k, f.gy);
          } else {
            f.u += dt / f.T; const u = clamp(f.u, 0, 1), e = spot(f, Math.max(0, 1 - u) * f.T), h1 = soft((u - .1) / .78), h2 = u * (1 - u) * (1 - u) * f.T; f.w.x = mix(f.from.x, e.x, h1) + f.v0.x * h2 * .7; f.w.z = mix(f.from.z, e.z, h1) + f.v0.z * h2 * .7; f.th = f.th0 + turnTo(e.h, f.th0) * h1;
            const gy = ground(e.x, e.z); f.gy = gy; const top = gy + f.a.p.y * k; f.w.y = mix(f.y0, top, h1) + f.v0.y * h2 * .5 + (.035 + .06 * clamp(e.far, 0, .5)) * (1 - Math.pow(2 * u - 1, 4)) * (f.y0 > top + .06 ? .35 : 1); down = u >= 1;
          }
          yaw(f.q, f.th).multiply(f.a.q); if (g.state !== 'go') { t1.set(1, 0, 0).applyQuaternion(yaw(q1, f.th)); f.q.premultiply(q2.setFromAxisAngle(t1, .22 * Math.sin(Math.PI * clamp(f.u, 0, 1)) * (1 - 1.4 * f.u))); } f.toe.copy(f.a.toe); sole(s, f.q, f.toe, pts); const low = Math.min(pts[0].y, pts[1].y, pts[2].y);
          if (g.state === 'go' && f.pin) { f.air += dt; const c = soft(f.air / .1), at_ = pts[f.pin.i]; f.w.x = mix(f.pin.x - at_.x * k, f.w.x, c); f.w.z = mix(f.pin.z - at_.z * k, f.w.z, c); if (c >= 1) f.pin = null; } // the toe leaves the ground upward, then he takes it forward
          f.w.y = Math.max(f.w.y, f.gy - low * k + (down ? 0 : .002)); f.lowOld = true;
          if (dt > 0) f.vel.subVectors(f.w, past).multiplyScalar(1 / dt); if (down) put(f);
        }
      }
    }
    /** where a standing foot belongs a moment from now, and how far it is from there */
    function spot(f, time) {
      const k = size(), t = Math.max(time, 0), way = S.want === 0 && S.v > .02 ? Math.min(S.v * t, S.v * .17) : 0, h = S.h + (Math.abs(S.w) > .3 ? clamp(S.w * t * .9, -Math.abs(S.err), Math.abs(S.err)) + clamp(S.w * .09, -.25, .25) : 0), p = still[f.s].p, c = Math.cos(h), n = Math.sin(h);
      const r = { x: x + Math.sin(S.h) * way + (p.x * c + p.z * n) * k, z: z + Math.cos(S.h) * way + (p.z * c - p.x * n) * k, h }; r.d = Math.hypot(r.x - f.w.x, r.z - f.w.z); r.t = turnTo(h, f.th); r.far = f.on ? r.d : Math.hypot(r.x - f.from.x, r.z - f.from.z); return r;
    }

    /** weight: the whole of him leans about the point he stands on; head and chest look where he is going */
    const spring = (at_, vel, to, w, dt) => { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { vel += (w * w * (to - at_) - 1.7 * w * vel) * h; at_ += vel * h; } return [at_, vel]; };
    const springy = (at_, vel, to, w, dt) => { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { vel += (w * w * (to - at_) - .75 * w * vel) * h; at_ += vel * h; } return [at_, vel]; };
    const tail = [1, 2, 3, 4, 5].map(i => ({ n: 'Tail' + i, x: 0, v: 0, y: 0, w: 0 })).filter(a => lion.bone[a.n]);
    const chainQ = Q();
    function turnBone(name, q) { const b = lion.bone[name]; if (!b) return; chainQ.identity(); for (let n = b.parent; n && n !== lion.root; n = n.parent) chainQ.premultiply(n.quaternion); b.quaternion.premultiply(q3.copy(chainQ).invert().multiply(q).multiply(chainQ)); }
    function body(dt) {
      const v = g.speed, run = g.weight.run * g.mix, H = lion.bone.Hips;
      [lean, leanV] = spring(lean, leanV, clamp(-v * turnRate / 9.8 * .55, -mix(.12, .22, run), mix(.12, .22, run)), 9, dt);
      [pitch, pitchV] = spring(pitch, pitchV, clamp(acc / 9.8 * .26, -.12, .11), 10, dt);
      [look, lookV] = spring(look, lookV, clamp(S.want > .02 ? S.err * .55 + turnRate * .13 : 0, -.75, .75), 9, dt);
      let load = 0; for (const s of SIDES) { const f = foot[s]; if (!f.on && g.state !== 'go') load += (s === 'L' ? -1 : 1) * Math.sin(Math.PI * clamp(f.u, 0, 1)); } sway += (load * .035 - sway) * ease(dt, .05);
      q1.setFromAxisAngle(t1.set(1, 0, 0), pitch); q2.setFromAxisAngle(t1.set(0, 0, 1), lean); q1.multiply(q2);
      H.position.applyQuaternion(q1); H.position.x += sway; H.position.y -= Math.abs(sway) * .35; H.quaternion.premultiply(q1);
      // the trunk gives back a part, so he bends in the side and is no board; the head stays nearly level
      turnBone('Chest', q2.setFromAxisAngle(t1.set(0, 0, 1), -lean * .3)); turnBone('Chest', yaw(q2, look * .22)); turnBone('Neck', yaw(q2, look * .32)); turnBone('Head', yaw(q2, look * .42)); turnBone('Head', q2.setFromAxisAngle(t1.set(0, 0, 1), -lean * .45)); turnBone('Head', q2.setFromAxisAngle(t1.set(1, 0, 0), -pitch * .6));
      // the tail comes after: it hangs back in a turn and swings with the steps, each joint a little later than the one before
      for (let i = 0; i < tail.length; i++) { const a = tail[i], want = clamp(turnRate * .06, -.17, .17) * (1 + i * .15) + g.mix * mix(.045, .06, run) * Math.sin(2 * Math.PI * (g.phase - .1 - i * .07)); [a.x, a.v] = springy(a.x, a.v, want, 8 - i * .7, dt); [a.y, a.w] = springy(a.y, a.w, clamp(acc * .012, -.09, .09), 8 - i * .7, dt); turnBone(a.n, q2.setFromAxisAngle(t1.set(0, -.7071, .7071), clamp(a.x, -.4, .4))); turnBone(a.n, q2.setFromAxisAngle(t1.set(1, 0, 0), clamp(a.y, -.2, .2))); }
    }

    const hipAt = (s, out) => out.copy(leg[s].hip.position).applyQuaternion(lion.bone.Hips.quaternion).add(lion.bone.Hips.position), goal = { L: V(), R: V() }, gq = { L: Q(), R: Q() };
    function legs(dt) {
      const H = lion.bone.Hips, k = size(); let need = 0;
      for (const s of SIDES) { const f = foot[s], L = leg[s], max = (L.l1 + L.l2) * .9975; toRoom(f.w, goal[s]); gq[s].copy(yaw(q1, -S.h)).multiply(f.q); f.was = f.up || 0; f.up = 0; hipAt(s, t1); const flat = Math.hypot(t1.x - goal[s].x, t1.z - goal[s].z), n = t1.y - goal[s].y - Math.sqrt(Math.max(.05, max * max - flat * flat)); if (n > 0) need = Math.max(need, f.on ? n : n * .5); }
      drop += (clamp(need, 0, .11) - drop) * ease(dt, need > drop ? .035 : .12); H.position.y -= drop;
      for (const s of SIDES) { // still too far: the heel of the standing foot comes up over the ball
        const f = foot[s], L = leg[s], max = (L.l1 + L.l2) * .9975; hipAt(s, t1); if (t1.distanceTo(goal[s]) <= max) continue;
        if (f.on) { const b = L.ball, base = t2.copy(b).applyQuaternion(gq[s]).add(goal[s]).clone(), axis = V(1, 0, 0).applyQuaternion(yaw(q1, turnTo(f.th, S.h))), q0 = gq[s].clone(); for (let a = .04; a <= Math.min(.5, f.was + .08 + dt * 5); a += .04) { gq[s].copy(q0).premultiply(q2.setFromAxisAngle(axis, a)); goal[s].copy(base).sub(t2.copy(b).applyQuaternion(gq[s])); f.up = a; if (t1.distanceTo(goal[s]) <= max) break; } }
        const over = t1.distanceTo(goal[s]) - max; if (over > 0) { const low = clamp(over * 1.15, 0, .05); H.position.y -= low; drop += low; }
      }
      const K = V(), A = V(), qh = Q(), ql = Q();
      for (const s of SIDES) {
        const f = foot[s], L = leg[s], hip = hipAt(s, V()); qh.copy(H.quaternion).multiply(L.hip.quaternion); K.copy(L.low.position).applyQuaternion(qh).add(hip); ql.copy(qh).multiply(L.low.quaternion); A.copy(L.foot.position).applyQuaternion(ql).add(K);
        const from = A.clone().sub(hip).normalize(), to = goal[s].clone().sub(hip), far = to.length(), d = clamp(far, Math.abs(L.l1 - L.l2) + .02, (L.l1 + L.l2) * .9995); to.normalize(); f.miss = Math.max(0, far - d);
        const pole = K.clone().sub(hip); pole.addScaledVector(from, -pole.dot(from)); if (pole.length() < .012) pole.add(V(0, 0, .02).applyQuaternion(H.quaternion)); pole.applyQuaternion(q1.setFromUnitVectors(from, to)).applyQuaternion(q2.setFromAxisAngle(to, -clamp(turnTo(f.th, S.h), -.9, .9) * .55)); pole.addScaledVector(to, -pole.dot(to)).normalize();
        const c = (L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * d), knee = hip.clone().addScaledVector(to, c).addScaledVector(pole, Math.sqrt(Math.max(0, L.l1 * L.l1 - c * c))), end = hip.clone().addScaledVector(to, d);
        q1.setFromUnitVectors(t1.subVectors(K, hip).normalize(), t2.subVectors(knee, hip).normalize()); const tw = clamp(turnTo(f.th, S.h), -.9, .9) * .45; qh.premultiply(q1); qh.premultiply(q2.setFromAxisAngle(t2, -tw)); L.hip.quaternion.copy(q3.copy(H.quaternion).invert().multiply(qh));
        ql.copy(qh).multiply(L.low.quaternion); t1.copy(L.foot.position).applyQuaternion(ql).normalize(); ql.premultiply(q1.setFromUnitVectors(t1, t2.subVectors(end, knee).normalize())); L.low.quaternion.copy(q3.copy(qh).invert().multiply(ql));
        L.foot.quaternion.copy(q3.copy(ql).invert().multiply(gq[s])); L.toe.quaternion.copy(f.toe); if (f.up) L.toe.quaternion.premultiply(q3.copy(gq[s]).invert().multiply(q2.setFromAxisAngle(V(1, 0, 0).applyQuaternion(yaw(q1, turnTo(f.th, S.h))), -f.up)).multiply(gq[s]));
      }
    }
    g.paint = dt => {
      if (first) return; feet(dt); pose(g.mix); body(dt); legs(dt);
      if (take) { takeAt += dt; const u = soft(takeAt / .3); if (u >= 1) take = null; else for (const n in take) { const b = lion.bone[n]; q1.copy(b.quaternion); b.quaternion.copy(take[n].q).slerp(q1, u); if (n === 'Hips') b.position.lerpVectors(take[n].p, t1.copy(b.position), u); } }
    };
    const grab = () => { take = {}; takeAt = 0; for (const t of tracked) take[t.name] = { q: lion.bone[t.name].quaternion.clone(), p: lion.bone[t.name].position.clone() }; };
    /** somebody else moves him (a talk, a wave): his clip begins, the gait waits */
    g.release = (clip, fade = .3, opts) => { if (!on) return null; on = false; lion.pose = null; lion.girdle = girdle; return clip ? lion.play(clip, fade, opts) : null; };
    g.resume = () => { if (on) return g; on = true; grab(); if (lion.root) g.reset(lion.root.position.x, lion.root.position.z, S.h, lion.root.position.y); lion.girdle = false; lion.pose = g.paint; return g; };
    g.dispose = () => { if (lion.pose === g.paint) lion.pose = null; lion.girdle = girdle; on = false; };
    const girdle = lion.girdle; lion.girdle = false; lion.clip = clips.stand.name; lion.pose = g.paint;
    /** what a check wants to know: every sole point in the world, whether the foot stands, clip rates */
    g.report = () => { const out = { state: g.state, speed: g.speed, wanted: S.want, heading: S.h, turn: S.w, phase: g.phase, rate: g.rate, mix: g.mix, weight: Object.assign({}, g.weight), drop, lean, pitch, look, feet: {} };
      for (const n of GAITS) out['rate_' + n] = g.rate * clips[n].seconds;
      for (const s of SIDES) { const f = foot[s], B = leg[s]; lion.root.updateMatrixWorld(true); out.feet[s] = { on: f.on, up: f.up, miss: f.miss, heel: B.foot.localToWorld(B.heel.clone()).toArray(), ball: B.foot.localToWorld(B.ball.clone()).toArray(), tip: B.toe.localToWorld(B.tip.clone()).toArray(), ankle: f.w.toArray() }; } return out; };
    return g;
  }
  G.LionGait = { create, pacer, SPEED };
  if (typeof module !== 'undefined' && module.exports) module.exports = G.LionGait;
})(typeof window !== 'undefined' ? window : globalThis);
