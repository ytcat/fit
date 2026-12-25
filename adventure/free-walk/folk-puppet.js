/* Puppet: moves a modelled body of the cast (CastBody) from recorded human movement (if `moves` is given) and from key poses laid over it. A hand may be given its full turn: aim.q.
 * One pose = hips, chest, head, two hands, two elbows, two feet, in the fighter's own space (metres of this body, y up, he faces +z, his left is +x).
 * Hands and elbows are kept relative to the chest, so a turn of the body carries the arms; a hand may also be sent to a point in the world (aim). */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), D = Math.PI / 180;
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const basis = (x, y, z) => Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
  /** Frame whose y runs along `y` and whose x is as near `x` as it can be. */
  const frame = (x, y) => { const b = y.clone().normalize(), c = V().crossVectors(x, b).normalize(), a = V().crossVectors(b, c); return basis(a, b, c); };
  const SIDES = ['L', 'R'];

  class Moves {
    constructor(j) { this.j = j; const b = atob(j.data), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); this.d = new Int16Array(u.buffer); this.ix = Object.fromEntries(j.joints.map((n, i) => [n, i])); }
    length(n) { return (this.j.clips[n][1] - 1) / this.j.fps; }
    /** Joint positions and head turn at a time (seconds, kept inside the clip). */
    raw(n, t) {
      const [o, c] = this.j.clips[n], S = this.j.stride, f = clamp(t * this.j.fps, 0, c - 1), a = Math.floor(f), b = Math.min(c - 1, a + 1), k = f - a, d = this.d, at = i => (d[(o + a) * S + i] * (1 - k) + d[(o + b) * S + i] * k), P = {};
      for (const j in this.ix) { const i = this.ix[j] * 3; P[j] = V(at(i) / 8000, at(i + 1) / 8000, at(i + 2) / 8000); }
      const hx = V(at(66), at(67), at(68)).normalize(), hy = V(at(69), at(70), at(71)).normalize(); P.H = frame(hx, hy); return P;
    }
  }

  const blank = () => ({ hip: V(), hq: Q(), cq: Q(), nq: Q(), L: { h: V(), e: V(), roll: 0 }, R: { h: V(), e: V(), roll: 0 }, FL: { p: V(), q: Q() }, FR: { p: V(), q: Q() } });
  const copy = (p, o = blank()) => { o.hip.copy(p.hip); o.hq.copy(p.hq); o.cq.copy(p.cq); o.nq.copy(p.nq); for (const s of SIDES) { o[s].h.copy(p[s].h); o[s].e.copy(p[s].e); o[s].roll = p[s].roll; o['F' + s].p.copy(p['F' + s].p); o['F' + s].q.copy(p['F' + s].q); } return o; };
  const mix = (a, b, k) => { a.hip.lerp(b.hip, k); a.hq.slerp(b.hq, k); a.cq.slerp(b.cq, k); a.nq.slerp(b.nq, k); for (const s of SIDES) { a[s].h.lerp(b[s].h, k); a[s].e.lerp(b[s].e, k); a[s].roll += (b[s].roll - a[s].roll) * k; a['F' + s].p.lerp(b['F' + s].p, k); a['F' + s].q.slerp(b['F' + s].q, k); } return a; };

  class Puppet {
    constructor(body, moves, o = {}) {
      this.B = body; this.M = moves; const b = this.b = body.bone, I = body.inv, m = new T.Matrix4(), s = V();
      this.root = new T.Group(); this.root.add(body.group); this.rq = {}; this.rp = {};
      for (const n in I) { const p = V(), q = Q(); m.copy(I[n]).invert().decompose(p, q, s); this.rq[n] = q; this.rp[n] = p; }
      const P = this.rp, len = (a, c) => P[a].distanceTo(P[c]); this.leg = [len('UpLeg.L', 'LowLeg.L'), len('LowLeg.L', 'Foot.L')]; this.arm = [len('UpperArm.L', 'Forearm.L'), len('Forearm.L', 'Hand.L')];
      if (moves) { const r = Object.fromEntries(moves.j.joints.map((n, i) => [n, V(...moves.j.rest[i])])); this.r0 = r; this.kLeg = (this.leg[0] + this.leg[1]) / moves.j.leg; this.kArm = (this.arm[0] + this.arm[1]) / (r.shL.distanceTo(r.elbowL) + r.elbowL.distanceTo(r.wristL));
      const f = p => ({ h: frame(p.hipL.clone().sub(p.hipR), p.waist.clone().sub(p.hips)), c: frame(p.shL.clone().sub(p.shR), p.neck.clone().sub(p.spine)) }); this.fr = f; const r0 = f(r); this.i0 = { h: r0.h.invert(), c: r0.c.invert() }; }
      this.stand = o.stand || 1; this.mid = P['UpperArm.L'].clone().add(P['UpperArm.R']).multiplyScalar(.5);
      // each limb bone: its long direction and the axis its joint bends about, at rest
      this.limb = {}; const L = (n, to, hinge) => { const d = P[to].clone().sub(P[n]).normalize(), h = hinge.clone().addScaledVector(d, -hinge.dot(d)).normalize(); this.limb[n] = { i: frame(h, d).invert().multiply(this.rq[n]) }; };
      for (const S of SIDES) { for (const [a, c] of [['UpperArm.', 'Forearm.'], ['Forearm.', 'Hand.']]) { const d = P[c + S].clone().sub(P[a + S]).normalize(); L(a + S, c + S, Math.abs(d.x) > .92 ? V().crossVectors(d, Z) : V(-1, 0, 0)); } L('UpLeg.' + S, 'LowLeg.' + S, V(1, 0, 0)); L('LowLeg.' + S, 'Foot.' + S, V(1, 0, 0));
        const fd = P['Fingers1.' + S].clone().sub(P['Hand.' + S]).normalize(), ac = P['Index1.' + S].clone().sub(P['Little1.' + S]).normalize(); this.limb['Hand.' + S] = { i: frame(ac, fd).invert().multiply(this.rq['Hand.' + S]) }; } // hand frame: y along the fingers, x from the little finger to the index finger
      this.pose = blank(); this.aim = { L: null, R: null }; this.wq = {}; this.wp = {}; this.last = {}; this.miss = {}; // miss: how far a hand is from where it should be
    }
    /** A recorded movement as a pose of this body. yaw: turns the whole take; the feet stay where the take has them. */
    clip(n, t, o = blank(), yaw = 0) {
      const p = this.M.raw(n, t), F = this.fr(p), k = this.kLeg, y = Q().setFromAxisAngle(Y, yaw), P = this.rp;
      o.hq.copy(y).multiply(F.h).multiply(this.i0.h); o.cq.copy(y).multiply(F.c).multiply(this.i0.c); o.nq.copy(y).multiply(p.H);
      o.hip.set(p.hips.x * k, 0, p.hips.z * k).applyQuaternion(y); o.hip.y = P.Hips.y + (p.hips.y - this.r0.hips.y) * k;
      const mid = p.shL.clone().add(p.shR).multiplyScalar(.5), ci = Q().copy(y.clone().invert().multiply(o.cq)).invert();
      for (const S of SIDES) {
        const u = p['elbow' + S].clone().sub(p['sh' + S]), v = p['wrist' + S].clone().sub(p['sh' + S]); // measured from his own shoulder
        o[S].h.copy(v).multiplyScalar(this.kArm).applyQuaternion(ci); o[S].e.copy(u).multiplyScalar(this.kArm).applyQuaternion(ci); o[S].roll = 0;
        const a = p['ankle' + S], q = p['toe' + S].clone().sub(a), q0 = this.r0['toe' + S].clone().sub(this.r0['ankle' + S]); const f = o['F' + S]; f.p.set(a.x * k, 0, a.z * k).applyQuaternion(y); f.p.y = P['Foot.' + S].y + Math.max(0, a.y - this.M.j.ankle) * k;
        f.q.copy(y).multiply(frame(X, q)).multiply(frame(X, q0).invert());
      }
      return o;
    }
    _set(n, q) { this.wq[n] = q; const b = this.b[n], p = (this.par ||= Object.fromEntries(this.B.rig.bones.map(b => [b.name, b.parent])))[n]; b.quaternion.copy(p ? this.wq[p].clone().invert().multiply(q) : q); }
    _pos(n) { const x = this.par ||= Object.fromEntries(this.B.rig.bones.map(b => [b.name, b.parent])), p = x[n]; return p ? this.wp[p].clone().add(this.b[n].position.clone().applyQuaternion(this.wq[p])) : this.b[n].position.clone(); }
    _put(n, q) { if (!q) { const p = (this._pos(n), this.par[n]); q = this.wq[p].clone().multiply(this.B.rest[n].q); } this._set(n, q); this.wp[n] = this._pos(n); return this.wp[n]; }
    _two(A, H, a, b, hint, last) { // middle joint of a two bone limb
      const d = H.clone().sub(A), L = clamp(d.length(), Math.abs(a - b) + .02, (a + b) * .9985), u = d.normalize(), p = hint.clone().addScaledVector(u, -hint.dot(u)); if (p.lengthSq() < 1e-4) p.copy(last || Y).addScaledVector(u, -(last || Y).dot(u)); p.normalize();
      const c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1); return { M: A.clone().addScaledVector(u, a * c).addScaledVector(p, a * Math.sqrt(1 - c * c)), E: A.clone().addScaledVector(u, L), p };
    }
    /** Writes the pose on the bones. aim[S] = { p: point in the fighter's space, w, roll? } sends a glove there. */
    write(P = this.pose) {
      const R = this.rq, b = this.b, B = this.B; this.wq = {}; this.wp = {};
      b.Hips.position.copy(P.hip); this._put('Hips', P.hq.clone().multiply(R.Hips));
      this._put('Spine', P.hq.clone().slerp(P.cq, .45).multiply(R.Spine)); this._put('Chest', P.cq.clone().multiply(R.Chest));
      this._put('Neck', P.cq.clone().slerp(P.nq, .5).multiply(R.Neck)); this._put('Head', P.nq.clone().multiply(R.Head));
      for (const S of SIDES) {
        const sx = S === 'L' ? 1 : -1, A = P[S], aim = this.aim[S], sh0 = P.cq.clone().multiply(R['Shoulder.' + S]); let u = this._put('Shoulder.' + S, sh0), a = this._pos('UpperArm.' + S), H = a.clone().add(A.h.clone().applyQuaternion(P.cq)); if (aim?.w) H.lerp(aim.p, aim.w);
        // the collar bone goes a little with the arm: forward on a punch, up on a raised hand
        const d0 = a.clone().sub(u).normalize(), d1 = H.clone().sub(u).normalize(), rest = V(sx * .55, -.75, .35).applyQuaternion(P.cq).normalize(), t = Q().setFromUnitVectors(rest, d1), ang = 2 * Math.acos(clamp(Math.abs(t.w))); const kq = Q().slerp(t, clamp(.17 + .2 * (aim?.sh || 0), 0, (24 + 10 * (aim?.sh || 0)) * D / Math.max(ang, 1e-3))); this._set('Shoulder.' + S, kq.multiply(sh0)); a = this._pos('UpperArm.' + S);
        if (aim?.w) { const h2 = a.clone().add(A.h.clone().applyQuaternion(P.cq)).lerp(aim.p, aim.w); H = h2; }
        const hint = A.e.clone().applyQuaternion(P.cq); if (aim?.wpole) hint.normalize().lerp(aim.wpole.clone().normalize(), aim.w); else if (aim?.pole) hint.lerp(aim.pole.clone().applyQuaternion(P.cq), aim.w);
        const K = this._two(a, H, this.arm[0], this.arm[1], hint, this.last[S]); this.last[S] = K.p; this.miss[S] = K.E.distanceTo(H); const du = K.M.clone().sub(a).normalize(), df = K.E.clone().sub(K.M).normalize(), hinge = V().crossVectors(df, du); if (hinge.lengthSq() < 1e-3) hinge.crossVectors(du, K.p).negate(); hinge.normalize();
        this._put('UpperArm.' + S, frame(hinge, du).multiply(this.limb['UpperArm.' + S].i));
        const ext = clamp((K.E.distanceTo(a) / (this.arm[0] + this.arm[1]) - .62) / .33), roll = (aim?.roll ?? 1) * ext; // a punch turns the palm down at the end
        // palm: in the guard it looks inward and a little back at him; thumb up
        const thumb = V(-sx * .25, 1, -.35).applyQuaternion(P.cq).lerp(V(-sx * 1, .25, 0).applyQuaternion(P.cq), clamp(roll)).normalize(); // the way from the little finger to the index finger
        const hd = df.clone(); if (aim?.dir) hd.lerp(aim.dir.clone().normalize(), aim.dw * aim.w).normalize(); const hf = frame(thumb, hd), hw = hf.clone().multiply(this.limb['Hand.' + S].i), fw = frame(hinge, df).multiply(this.limb['Forearm.' + S].i); if (aim?.q) hw.slerp(aim.q, aim.w ?? 1);
        // half of the turn of the hand happens in the forearm
        const rel = fw.clone().invert().multiply(hw).multiply(B.rest['Hand.' + S].q.clone().invert()), tw = Q(); { const q = rel; const ax = df.clone().applyQuaternion(fw.clone().invert()), d = q.x * ax.x + q.y * ax.y + q.z * ax.z, l = (Math.hypot(q.w, d) || 1) * (q.w < 0 ? -1 : 1); tw.set(ax.x * d / l, ax.y * d / l, ax.z * d / l, q.w / l); } // round the bone's own length, however the bone lies in its rest pose
        this._put('Forearm.' + S, fw.multiply(Q().slerp(tw, this.twist ?? .5))); this._put('Hand.' + S, hw);
        const F = P['F' + S], h = this._pos('UpLeg.' + S), kd = V(sx * .25, 0, 1).applyQuaternion(P.hq).lerp(V(0, 0, 1).applyQuaternion(F.q), .5), G = this._two(h, F.p, this.leg[0], this.leg[1], kd), lu = G.M.clone().sub(h).normalize(), ll = G.E.clone().sub(G.M).normalize(), hg = V().crossVectors(ll, lu); if (hg.lengthSq() < 1e-3) hg.crossVectors(G.p, lu).negate(); hg.normalize().negate();
        this._put('UpLeg.' + S, frame(hg, lu).multiply(this.limb['UpLeg.' + S].i)); this._put('LowLeg.' + S, frame(hg, ll).multiply(this.limb['LowLeg.' + S].i)); this._put('Foot.' + S, F.q.clone().multiply(R['Foot.' + S]));
      }
    }
    /** Where the middle of a glove is, in the fighter's space, after write(). */
    glove(S, out = V()) { return out.copy(this.wp['Hand.' + S]).add(V(0, .13, 0).applyQuaternion(this.wq['Hand.' + S])); }
  }
  window.Puppet = Object.assign(Puppet, { Moves, blank, copy, mix, frame });
})();
