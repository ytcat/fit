/* Puppet: moves a modelled body of the cast (CastBody) from recorded human movement and from key poses laid over it.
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
      this.B = body; this.M = moves; this.twist = body.rest['Forearm.L'].p.x > body.rest['Forearm.L'].p.y ? 0 : .5; // bones that lie along x (arms held out, no turn of their own) are not twisted about y
      const b = this.b = body.bone, I = body.inv, m = new T.Matrix4(), s = V();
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
      this.pose = blank(); this.aim = { L: null, R: null }; this.wq = {}; this.wp = {}; this.last = {};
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
        const K = this._two(a, H, this.arm[0], this.arm[1], hint, this.last[S]); this.last[S] = K.p; const du = K.M.clone().sub(a).normalize(), df = K.E.clone().sub(K.M).normalize(), hinge = V().crossVectors(df, du); if (hinge.lengthSq() < 1e-3) hinge.crossVectors(du, K.p).negate(); hinge.normalize();
        this._put('UpperArm.' + S, frame(hinge, du).multiply(this.limb['UpperArm.' + S].i));
        const ext = clamp((K.E.distanceTo(a) / (this.arm[0] + this.arm[1]) - .62) / .33), roll = (aim?.roll ?? 1) * ext; // a punch turns the palm down at the end
        // palm: in the guard it looks inward and a little back at him; thumb up
        const thumb = V(-sx * .25, 1, -.35).applyQuaternion(P.cq).lerp(V(-sx * 1, .25, 0).applyQuaternion(P.cq), clamp(Math.max(roll, aim?.turn || 0))).normalize(); // the way from the little finger to the index finger
        const hd = df.clone(); if (aim?.dir) hd.lerp(aim.dir.clone().normalize(), aim.dw * aim.w).normalize(); const hf = frame(thumb, hd), hw = aim?.q ? aim.q.clone() : hf.clone().multiply(this.limb['Hand.' + S].i), fw = frame(hinge, df).multiply(this.limb['Forearm.' + S].i);
        // half of the turn of the hand happens in the forearm
        const rel = fw.clone().invert().multiply(hw).multiply(B.rest['Hand.' + S].q.clone().invert()), tw = Q(); { const q = rel; const l = Math.hypot(q.w, q.y) || 1; tw.set(0, q.y / l, 0, q.w / l); if (tw.w < 0) tw.set(0, -tw.y, 0, -tw.w); }
        this._put('Forearm.' + S, fw.multiply(Q().slerp(tw, this.twist ?? .5))); this._put('Hand.' + S, hw);
        const F = P['F' + S], h = this._pos('UpLeg.' + S), kd = V(sx * .25, 0, 1).applyQuaternion(P.hq).lerp(V(0, 0, 1).applyQuaternion(F.q), .5), G = this._two(h, F.p, this.leg[0], this.leg[1], kd), lu = G.M.clone().sub(h).normalize(), ll = G.E.clone().sub(G.M).normalize(), hg = V().crossVectors(ll, lu); if (hg.lengthSq() < 1e-3) hg.crossVectors(G.p, lu).negate(); hg.normalize().negate();
        this._put('UpLeg.' + S, frame(hg, lu).multiply(this.limb['UpLeg.' + S].i)); this._put('LowLeg.' + S, frame(hg, ll).multiply(this.limb['LowLeg.' + S].i)); this._put('Foot.' + S, F.q.clone().multiply(R['Foot.' + S]));
      }
    }
    /** Where the middle of a glove is, in the fighter's space, after write(). */
    glove(S, out = V()) { return out.copy(this.wp['Hand.' + S]).add(V(0, .13, 0).applyQuaternion(this.wq['Hand.' + S])); }
  }
  window.ShadowPuppet = Object.assign(Puppet, { Moves, blank, copy, mix, frame });
})();

/* The bodies behind the shadows. Nobody ever sees them: they are drawn as flat dark shapes into a small picture that lies on the wall, so what counts is their outline.
 *   new Shade('lion' | 'champion' | 'coach')     same outside as a CastBody or LionBody (group, bone, inv, rest, rig), so ShadowPuppet can move it. One draw call, about 6000 triangles.
 * Every part hangs on one bone; round joints hide the seams. `arm` marks the parts that must stay readable in front of the chest. */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const PAR = { Hips: null, Spine: 'Hips', Chest: 'Spine', Neck: 'Chest', Head: 'Neck', Robe: 'Chest', Skirt: 'Hips', Tail: 'Hips', Crown: 'Head' }; for (const s of ['L', 'R']) Object.assign(PAR, { ['Shoulder.' + s]: 'Chest', ['UpperArm.' + s]: 'Shoulder.' + s, ['Forearm.' + s]: 'UpperArm.' + s, ['Hand.' + s]: 'Forearm.' + s, ['UpLeg.' + s]: 'Hips', ['LowLeg.' + s]: 'UpLeg.' + s, ['Foot.' + s]: 'LowLeg.' + s, ['Fingers1.' + s]: 'Hand.' + s, ['Index1.' + s]: 'Hand.' + s, ['Little1.' + s]: 'Hand.' + s, ['Ear.' + s]: 'Head' });
  const dep = n => { let d = 0; for (let p = PAR[n]; p; p = PAR[p]) d++; return d; }, NAMES = Object.keys(PAR).sort((a, b) => dep(a) - dep(b));
  /* sh: half the width of the shoulders, hi: of the hips, up/fo: lengths of the arm, th/ca: of the leg */
  const LOOK = {
    lion: { hip: .97, chest: 1.29, neck: 1.54, head: 1.765, sh: .285, hi: .112, up: .305, fo: .285, th: .44, ca: .43, bulk: 1.16, face: 1.26 },
    champion: { hip: 1.06, chest: 1.40, neck: 1.665, head: 1.825, sh: .300, hi: .122, up: .32, fo: .295, th: .48, ca: .47, bulk: 1.24, face: 1.44 },
    coach: { hip: .84, chest: 1.17, neck: 1.42, head: 1.54, sh: .225, hi: .13, up: .27, fo: .25, th: .37, ca: .37, bulk: 1.25, face: 1.16 },
  };
  const CROWN = .120; // half the width of the crown
  class Shade {
    constructor(id = 'lion') {
      const k = this.look = LOOK[id], at = {}; this.id = id; const P = this.at = at;
      Object.assign(at, { Hips: V(0, k.hip, 0), Spine: V(0, k.hip + .12, 0), Chest: V(0, k.chest, 0), Neck: V(0, k.neck, -.01), Head: V(0, k.head, .01), Robe: V(0, k.neck - .04, -.09), Skirt: V(0, k.hip + .1, 0), Tail: V(0, k.hip - .02, -.1), Crown: V(0, k.head + .158, -.005) });
      for (const s of ['L', 'R']) { const x = s === 'L' ? 1 : -1, y = k.neck - .075; at['Shoulder.' + s] = V(x * .05, y - .01, -.01); at['UpperArm.' + s] = V(x * k.sh, y, 0); at['Forearm.' + s] = V(x * (k.sh + k.up), y, 0); at['Hand.' + s] = V(x * (k.sh + k.up + k.fo), y, 0); at['Fingers1.' + s] = at['Hand.' + s].clone().add(V(x * .08, 0, 0)); at['Index1.' + s] = at['Hand.' + s].clone().add(V(x * .08, 0, .03)); at['Little1.' + s] = at['Hand.' + s].clone().add(V(x * .08, 0, -.03));
        at['UpLeg.' + s] = V(x * k.hi, k.hip - .04, 0); at['LowLeg.' + s] = V(x * (k.hi + .012), k.hip - .04 - k.th, .012); at['Foot.' + s] = V(x * (k.hi + .018), k.hip - .04 - k.th - k.ca, 0); at['Ear.' + s] = V(x * .09, k.head + .1, 0); }
      const low = at['Foot.L'].y; for (const n in at) at[n].y += .075 - low; // soles on the floor
      this.group = new T.Group(); this.bone = {}; this.inv = {}; this.rest = {}; this.rig = { bones: [] }; this.hand = {};
      for (const n of NAMES) { const b = new T.Bone(), p = PAR[n]; b.name = n; b.position.copy(at[n]); if (p) b.position.sub(at[p]); (p ? this.bone[p] : this.group).add(b); this.bone[n] = b; this.inv[n] = new T.Matrix4().makeTranslation(-at[n].x, -at[n].y, -at[n].z); this.rest[n] = { q: new T.Quaternion(), p: b.position.clone() }; this.rig.bones.push({ name: n, parent: p }); }
      this.bone.Head.scale.setScalar(k.face);
      this.p = []; this.bi = []; this.am = []; this.ix = []; this.body(k); this[id](k); this.done();
    }
    // ---- parts
    add(bone, pts, ix, arm) { const o = this.p.length / 3, b = NAMES.indexOf(bone); for (const v of pts) { this.p.push(v.x, v.y, v.z); this.bi.push(b, 0, 0, 0); this.am.push(arm); } for (const i of ix) this.ix.push(o + i); }
    ball(bone, c, r, arm = 0, rot = null, n = 12, m = 8) { const g = [], ix = [], q = new T.Quaternion(); if (rot) q.setFromEuler(new T.Euler(...rot)); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, b = j / m * Math.PI; g.push(V(Math.cos(a) * Math.sin(b) * r[0], Math.cos(b) * r[1], Math.sin(a) * Math.sin(b) * r[2]).applyQuaternion(q).add(c)); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } this.add(bone, g, ix, arm); }
    /** A limb from a to b; prof: radii along the way (a muscle is a bump in it). */
    tube(bone, a, b, prof, arm = 0, flat = 1, n = 12) { const d = b.clone().sub(a), u = d.clone().normalize(), x = Math.abs(u.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), s = V().crossVectors(u, x).normalize(), t = V().crossVectors(s, u), g = [], ix = [], m = prof.length - 1; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const q = i / n * TAU; g.push(a.clone().addScaledVector(d, j / m).addScaledVector(s, Math.cos(q) * prof[j] * flat).addScaledVector(t, Math.sin(q) * prof[j])); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; ix.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } this.add(bone, g, ix, arm); }
    /** A flat outline (points x, y relative to c) with a little thickness, so that it never vanishes from the side. */
    plate(bone, c, pts, d = .02, arm = 0) { const sh = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))), g = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 6 }), a = g.attributes.position, v = []; for (let i = 0; i < a.count; i++) v.push(V(a.getX(i), a.getY(i), a.getZ(i) - d / 2).add(c)); this.add(bone, v, v.map((q, i) => i), arm); g.dispose(); }
    body(k) {
      const A = this.at, b = k.bulk, fat = this.id === 'coach' ? 1.35 : 1, box = fat === 1; // a boxer: the wide back that runs into a narrow waist
      // trunk: a wide back that runs into a narrow waist
      const tr = (bone, y0, y1, w) => { const g = [], ix = [], n = 16, m = w.length - 1; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, y = y0 + (y1 - y0) * j / m; g.push(V(Math.cos(a) * w[j][0], y, Math.sin(a) * w[j][1] + (w[j][2] || 0))); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; ix.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } this.add(bone, g, ix, 0); };
      const hp = A.Hips.y, ch = A.Chest.y, nk = A.Neck.y, S = k.sh;
      if (fat > 1) { tr('Hips', hp - .12, hp + .2, [[.17, .15], [.235, .2, .03], [.255, .235, .06], [.25, .23, .06]]); tr('Spine', hp + .04, ch + .04, [[.25, .22, .05], [.262, .24, .07], [.25, .21, .04]]); tr('Chest', ch - .1, nk + .01, [[.255, .21, .04], [.26, .18, .01], [.25, .15], [.2, .12], [.075, .075]]); }
      else { tr('Hips', hp - .1, hp + .12, [[.125 * b, .11], [(box ? .152 : .165) * b, .125], [(box ? .150 : .158) * b, .115], [(box ? .150 : .142) * b, .1]]); tr('Spine', hp + .03, ch + .03, (box ? [[.154 * b, .105], [.162 * b, .1], [.192 * b, .11], [.226 * b, .12]] : [[.145 * b, .105], [.138 * b, .1], [.152 * b, .11], [.172 * b, .12]])); tr('Chest', ch - .09, nk + .015, box ? [[.196 * b, .11], [.232 * b, .13], [S - .004, .13], [S - .012, .11], [.180, .09], [.090, .07]] : [[.158 * b, .11], [.188 * b, .13], [S + .012, .13], [S - .005, .11], [.115, .085], [.066, .066]]); }
      this.tube('Neck', A.Neck.clone().add(V(0, -.05, 0)), A.Head, (this.id === 'champion' ? [.104, .092, .086] : [.075, .068, .066]).map(r => r * b));
      for (const s of ['L', 'R']) { const x = s === 'L' ? 1 : -1, u = A['UpperArm.' + s], f = A['Forearm.' + s], h = A['Hand.' + s];
        this.ball('Shoulder.' + s, u.clone().add(V(-x * .02, 0, 0)), [.075 * b, .072 * b, .078 * b]); this.ball('UpperArm.' + s, u.clone().add(V(x * .015, .004, 0)), [.086 * b, .078 * b, .08 * b], .3); this.tube('UpperArm.' + s, u, f, (this.id === 'coach' ? [.066, .073, .071, .058, .048, .046] : [.066, .080, .090, .082, .056, .044]).map(r => r * b), .3);
        this.ball('Forearm.' + s, f, [.046 * b, .046 * b, .046 * b], .3); this.tube('Forearm.' + s, f, h, (this.id === 'coach' ? [.048, .06, .06, .052, .043, .038] : [.046, .068, .075, .062, .044, .034]).map(r => r * b), 1);
        const ul = A['UpLeg.' + s], ll = A['LowLeg.' + s], ft = A['Foot.' + s], w = fat > 1 ? 1.1 : 1; this.ball('UpLeg.' + s, ul, [.105 * b * w, .1 * b, .11 * b]); this.tube('UpLeg.' + s, ul, ll, [.105 * w, .108 * w, .1, .085, .07, .06].map(r => r * b)); this.ball('LowLeg.' + s, ll, [.062 * b, .062 * b, .066 * b]); this.tube('LowLeg.' + s, ll, ft.clone().add(V(0, -.01, 0)), [.06, .07, .068, .055, .046, .046].map(r => r * b));
        this.ball('Foot.' + s, ft.clone().add(V(0, -.035, .05)), [.052 * b, .042, .13 * (k.foot || 1)]); this.ball('Foot.' + s, ft.clone().add(V(0, -.01, -.02)), [.05 * b, .06, .06]); }
    }
    /** A boxing glove: a full mitt, the thumb apart from it, and the cuff with its small step. Its fist is the bone Hand. */
    gloves(k = 1) { for (const s of ['L', 'R']) { const x = s === 'L' ? 1 : -1, h = this.at['Hand.' + s], n = 'Hand.' + s, at = (a, b, c) => h.clone().add(V(x * a * k, b * k, c * k)); this.ball(n, at(.118, .002, -.006), [.094 * k, .076 * k, .090 * k], 1, null, 18, 12); this.ball(n, at(.080, 0, 0), [.072 * k, .066 * k, .074 * k], 1, null, 14, 10); this.tube(n, at(.022, -.010, .050), at(.094, -.014, .098), [.028, .038, .042, .036].map(r => r * k), 1); this.ball(n, at(.096, -.014, .099), [.039 * k, .036 * k, .036 * k], 1); this.tube(n, at(-.070, 0, 0), at(.034, 0, 0), [.066, .064, .056, .050, .052].map(r => r * k), 1); } }
    /** A bare fist in its wraps. */
    fists(k = 1) { for (const s of ['L', 'R']) { const x = s === 'L' ? 1 : -1, h = this.at['Hand.' + s], n = 'Hand.' + s; this.ball(n, h.clone().add(V(x * .06 * k, 0, 0)), [.062 * k, .052 * k, .058 * k], 1); this.ball(n, h.clone().add(V(x * .05 * k, -.02 * k, .045 * k)), [.04 * k, .022 * k, .022 * k], 1, [0, x * .6, 0]); } }
    trunks(len = .24, w = 1) { const li = this.id !== 'coach', pr = li ? [.108, .118, .123, .131, .135] : [.115, .132, .142, .15]; for (const s of ['L', 'R']) { const u = this.at['UpLeg.' + s], b = this.look.bulk; this.tube('UpLeg.' + s, u.clone().add(V(0, li ? .06 : .03, 0)), u.clone().add(V((s === 'L' ? 1 : -1) * .02, -len, 0)), pr.map(r => r * b * w)); } }
    /** A lock of hair: a flat strip that leaves the head at angle a0 (degrees, 0 = to the right, 90 = up), bends to a1 and ends in a point. Mirrored with x = -1. side: the same strip turned towards the nose (x = 1) or the nape (x = -1), for when the head is seen from the side. */
    lock(bone, c, px, py, a0, a1, L, w, x = 1, z = 0, side = false) { const g = [], ix = [], n = 7, D = Math.PI / 180; let p = V(px * x, py, z); for (let i = 0; i <= n; i++) { const t = i / n, a = (a0 + (a1 - a0) * t * t) * D, d = V(Math.cos(a) * x, Math.sin(a), 0), q = V(-d.y, d.x, 0), r = w * Math.pow(1 - t, .62) * (1 + .35 * Math.sin(t * Math.PI)); g.push(p.clone().addScaledVector(q, r).add(c), p.clone().addScaledVector(q, -r).add(c)); if (side) for (const v of g.slice(-2)) { v.sub(c); v.set(z, v.y, v.x).add(c); } if (i < n) { ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); p = p.clone().addScaledVector(d, L / n); } } this.add(bone, g, ix, .3); }
    lion() {
      const h = this.at.Head; this.gloves(1.17); this.trunks(.27);
      this.ball('Head', h.clone().add(V(0, .055, .03)), [.112, .125, .12], .3); this.ball('Head', h.clone().add(V(0, .005, .125)), [.064, .058, .092], .3); this.ball('Head', h.clone().add(V(0, .030, .205)), [.036, .026, .030], .3); this.ball('Head', h.clone().add(V(0, -.040, .12)), [.048, .034, .065], .3); // skull, muzzle, nose
      this.ball('Head', h.clone().add(V(0, .040, -.03)), [.166, .150, .115], .3, null, 24, 14); this.ball('Head', h.clone().add(V(0, -.040, -.03)), [.184, .150, .115], .3, null, 24, 12); // the mane: a full round form, heavier below
      for (const x of [1, -1]) { const L = (...a) => this.lock('Head', h, ...a.slice(0, 6), x, a[6] || 0);
        L(.105, .110, 20, -52, .130, .046); L(.136, .055, 2, -46, .165, .050); L(.146, -.010, -14, -40, .185, .054); L(.138, -.080, -32, -30, .205, .056); L(.095, -.140, -60, -36, .220, .058); L(.045, -.150, -80, -66, .205, .050); }
      for (const [y, z, a0, a1, L, w] of [[.13, .06, 40, -30, .13, .050], [.07, .11, 14, -50, .16, .056], [-.01, .13, -10, -54, .18, .060], [-.09, .11, -34, -62, .21, .062], [-.14, .05, -62, -74, .21, .058]]) for (const o of [-.05, .05]) this.lock('Head', h, z, y, a0, a1, L, w, -1, o, true); // down the nape
      this.ball('Head', h.clone().add(V(0, .02, -.07)), [.120, .165, .135], .3, null, 16, 12); this.lock('Head', h, .055, -.075, -62, -84, .20, .050, 1, 0, true); this.lock('Head', h, .0, -.10, -84, -92, .22, .056, 1, 0, true); this.lock('Head', h, -.03, .13, 74, 0, .13, .046, 1, 0, true); // chin and forelock from the side
      this.lock('Head', h, 0, -.11, -90, -84, .22, .055, 1, .06); // beard
      this.lock('Head', h, -.050, .140, 88, -12, .150, .056, 1); this.lock('Head', h, .020, .140, 60, -34, .120, .046, 1); // the tuft on top, one wave blown to the side
      for (const s of ['L', 'R']) { const x = s === 'L' ? 1 : -1, e = this.at['Ear.' + s]; this.ball('Ear.' + s, e.clone().add(V(x * .080, .084, 0)), [.056, .062, .03], .3, [0, 0, x * -.6], 18, 10); this.ball('Ear.' + s, e.clone().add(V(x * .048, .045, 0)), [.042, .042, .03], .3, null, 12, 8); }
      // tail with its tuft
      const t = this.at.Tail; let a = t.clone(); const way = [[.10, -.10, -.1], [.15, -.05, -.1], [.12, .05, -.08], [.06, .11, -.04], [.0, .10, 0]]; way.forEach((d, i) => { const b = a.clone().add(V(...d)); this.tube('Tail', a, b, [.026 - i * .002, .024 - i * .002]); this.ball('Tail', b, [.024 - i * .002, .022, .022]); a = b; }); this.ball('Tail', a.clone().add(V(-.004, .035, 0)), [.046, .070, .04]); this.lock('Tail', a, 0, .06, 100, 130, .10, .034, 1);
    }
    /** The crowned one: a heavy boxer with a broad head, round ears, a real muzzle and jaw, and a short wide crown that sits on him. He stands half turned (BASE in boxer.js), so that muzzle and jaw are in the outline. */
    champion() {
      const h = this.at.Head, B = (x, y, z, r, n) => this.ball('Head', h.clone().add(V(x, y, z)), r, .3, null, n || 18, 12); this.gloves(1.22); this.trunks(.29);
      B(0, .046, .0, [.130, .112, .124]); B(0, -.018, .006, [.142, .094, .112]); // skull, broad cheeks
      B(0, -.026, .135, [.074, .052, .120]); B(0, -.008, .250, [.044, .030, .034]); B(0, -.044, .215, [.058, .034, .060]); // blunt muzzle, nose, lip
      B(0, -.082, .070, [.098, .044, .100]); B(0, -.102, .150, [.056, .034, .052]); // jaw and chin
      for (const s of ['L', 'R']) { const x = s === 'L' ? 1 : -1, e = this.at['Ear.' + s]; this.ball('Ear.' + s, e.clone().add(V(x * .101, .026, -.01)), [.056, .058, .050], .3, [0, 0, x * -.5], 20, 10); this.ball('Ear.' + s, e.clone().add(V(x * .054, -.014, -.01)), [.046, .042, .040], .3, null, 12, 8);
        this.ball('Chest', this.at.Neck.clone().add(V(x * .150, -.035, -.01)), [.150, .085, .09], .3, [0, 0, x * -.42], 16, 10); } // the muscle from the neck down to the shoulder
      // the crown always turns its front to the light (bone Crown): a broad band and five points, the middle one highest, a ball on each
      const w = CROWN, tops = [[-1.16, .100], [-.60, .118], [0, .140], [.60, .118], [1.16, .100]], zig = [[-w, -.030]], c = this.at.Crown; tops.forEach(([x, y], i) => { zig.push([x * w, y]); if (i < 4) zig.push([(x + tops[i + 1][0]) / 2 * w, .040]); }); zig.push([w, -.030]);
      this.plate('Crown', c, zig, .05, .3); this.ball('Crown', c.clone().add(V(0, -.012, 0)), [w, .030, .06], .3); for (const [x, y] of tops) this.ball('Crown', c.clone().add(V(x * w, y + .006, 0)), [.0165, .0165, .0165], .3, null, 10, 8);
    }
    coach() {
      const h = this.at.Head; this.fists(1.15); this.ball('Head', h.clone().add(V(0, .045, .02)), [.138, .125, .135]); this.ball('Head', h.clone().add(V(0, -.005, .135)), [.078, .06, .08]); this.ball('Head', h.clone().add(V(0, -.03, .0)), [.142, .085, .11]);
      for (const s of ['L', 'R']) { const x = s === 'L' ? 1 : -1; this.ball('Ear.' + s, this.at['Ear.' + s].clone().add(V(x * .052, .022, -.01)), [.058, .060, .03], 0, null, 16, 8); }
      this.ball('Head', h.clone().add(V(0, .168, .0)), [.098, .050, .13], 0, [.12, 0, 0]); this.ball('Head', h.clone().add(V(0, .150, .02)), [.108, .032, .14], 0, [.12, 0, 0]); this.ball('Head', h.clone().add(V(0, .135, .15)), [.095, .016, .085], 0, [.25, 0, 0]); this.ball('Head', h.clone().add(V(0, .218, 0)), [.017, .012, .017]); // flat cap: crown, band, peak, button
      const u = this.at['UpperArm.R']; this.plate('Chest', u.clone().add(V(.075, .035, .0)), [[-.06, .035], [.06, .045], [.075, -.0], [.075, -.4], [.03, -.42], [-.015, -.4], [-.06, -.41], [-.07, -.0]], .24); // the towel over his shoulder, front and back
      this.trunks(.36, 1.0); for (const s of ['L', 'R']) { const l = this.at['LowLeg.' + s]; this.tube('LowLeg.' + s, l, l.clone().add(V(0, -.31, 0)), [.1, .1, .098, .105]); }
    }
    done() {
      const g = this.geometry = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(this.bi), 4)); const w = new Float32Array(this.bi.length); for (let i = 0; i < w.length; i += 4) w[i] = 1; g.setAttribute('skinWeight', new T.BufferAttribute(w, 4)); g.setAttribute('arm', new T.BufferAttribute(new Float32Array(this.am), 1)); g.setIndex(this.ix);
      // flat colour out: red = body, green = arms, blue = whoever stands in the other light (chosen by `tone`); the largest value wins, so nothing has to be sorted
      this.tone = new T.Vector3(.985, 1, 0); const m = this.material = new T.ShaderMaterial({ uniforms: { tone: { value: this.tone } }, skinning: true, depthTest: false, depthWrite: false, side: T.DoubleSide, transparent: true, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
        vertexShader: 'attribute float arm; varying float a;\n#include <skinning_pars_vertex>\nvoid main(){ a=arm; vec3 transformed=position;\n#include <skinbase_vertex>\n#include <skinning_vertex>\ngl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }', fragmentShader: 'uniform vec3 tone; varying float a; void main(){ gl_FragColor=vec4(tone.x,tone.y*step(.5,a),tone.z,1.); }' });
      const o = this.mesh = new T.SkinnedMesh(g, m); o.bind(new T.Skeleton(NAMES.map(n => this.bone[n]), NAMES.map(n => this.inv[n])), new T.Matrix4()); o.frustumCulled = false; this.group.add(o); this.meshes = [o]; this.p = this.bi = this.am = this.ix = null;
    }
    after() {}
    dispose() { this.geometry.dispose(); this.material.dispose(); this.mesh.skeleton.dispose(); }
  }
  window.Shade = Shade;
})();

/* How a shadow boxes: key poses made for the outline (what a wall shows), weight on the feet, hips before shoulder before fist, springs in between.
 *   const b = new ShadowBoxer(body, moves);  b.to.lean = 1; b.to.duck = 1; ...  b.punch = { s: 'L' | 'R', kind: 'hook' | 'over' | 'upper' | 'jab' | 'swing', l: 0..1 wound up, u: 0..1 on its way, back: 0..1 };  b.update(dt)
 * He faces +z (the player); L is on the right of the picture. */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mixf = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), rot = (q, ax, a) => q.premultiply(new T.Quaternion().setFromAxisAngle(ax, a)), path = (K, u) => { u = clamp(u) * (K.length - 1); const i = Math.min(K.length - 2, Math.floor(u)), f = u - i, a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], w = (p, q, r, s) => .5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - s) * f * f + (3 * q - p - 3 * r + s) * f * f * f); return V(w(a.x, b.x, c.x, d.x), w(a.y, b.y, c.y, d.y), w(a.z, b.z, c.z, d.z)); };
  const SPEED = { lean: 15, duck: 15, open: 9, bow: 4, rise: 9, look: 7, tilt: 7, arms: 11, wide: 8, lead: 8, pant: 4 };
  const BASE = .54; // how far the crowned one looks to the side in his guard: enough for muzzle and jaw to stand in the outline
  class ShadowBoxer {
    constructor(body, moves) { this.body = body; this.pup = new ShadowPuppet(body, moves); this.root = this.pup.root; this.t = 0; this.v = {}; this.x = {}; this.to = { lean: 0, duck: 0, open: 0, bow: 0, rise: 0, look: 0, tilt: 0, arms: 1, wide: 0, lead: 0, pant: 0 }; for (const k in this.to) { this.x[k] = this.to[k]; this.v[k] = 0; } this.punch = null; this.rate = 1; this.fist = { L: 1, R: 1 }; this.hold = { L: null, R: null }; this.hit = { w: 0, x: 0 }; this.beat = 1; this.cape = { a: 0, v: 0, b: 0, w: 0 }; this.base = body.id === 'champion' ? BASE : 0; }
    snap() { for (const k in this.to) { this.x[k] = this.to[k]; this.v[k] = 0; } }
    update(dt) {
      const p = this.pup, R = p.rp, P = p.pose, X_ = this.x, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; this.t += dt * this.rate;
      for (const k in this.to) { const w = SPEED[k], z = k === 'lean' || k === 'duck' ? .72 : .95; for (let i = 0; i < n; i++) { this.v[k] += h * (w * w * (this.to[k] - X_[k]) - 2 * z * w * this.v[k]); X_[k] += h * this.v[k]; } }
      const { lean, duck, open, bow, rise, look, tilt, arms, wide, lead, pant } = X_, t = this.t, on = this.beat * (1 - open) * (1 - bow) * (1 - pant), b = Math.sin(t * 5.2) * on, c = Math.sin(t * 2.6 + .5) * on, br = Math.sin(t * (pant > .1 ? 6.2 : 1.7)), k = R.Hips.y / .97, H = this.hit; H.w = Math.max(0, H.w - dt * 1.9);
      const pu = this.punch, s = pu?.s, d = s === 'L' ? 1 : -1, l = pu ? ss(0, 1, pu.l || 0) : 0, u = pu ? pu.u || 0 : 0, go = pu ? ss(0, .55, u) * (1 - ss(0, 1, pu.back || 0)) : 0, ld = l * (1 - ss(0, .4, u)), bk = pu ? ss(0, 1, pu.back || 0) : 0, hk = pu?.kind === 'hook' || pu?.kind === 'swing' ? 1 : 0, jb = pu?.kind === 'jab', ov = pu?.kind === 'over' ? 1 : 0, up = pu?.kind === 'upper' ? 1 : 0, hs = ss(0, .3, 1 - H.w) * H.w;
      // hips: down with the knees, over the foot he leans on; the load goes into the back leg first
      P.hip.set(lean * .15 * k - d * .05 * ld * (hk + ov) - d * .05 * go * hk + H.x * .1 * hs, R.Hips.y - (.05 + .3 * duck + .1 * ld * (1 - ov * 1.3) - .03 * rise + .05 * wide + .012 * b - .04 * go * up) * k, -.02 + .1 * go + .02 * c - .1 * hs);
      P.hq.identity(); rot(P.hq, X, .05 + .22 * duck); rot(P.hq, Y, .14 * (1 - open) * arms * lead + d * (.3 * ld - .5 * go)); rot(P.hq, Z, -lean * .1);
      P.cq.identity(); rot(P.cq, X, .1 + .5 * duck + .28 * bow + .1 * pant + .05 * br * pant - .22 * open + .25 * go * ov - .16 * ld * ov - .3 * hs); rot(P.cq, Y, .17 * (1 - open) * arms * lead + d * (.55 * ld * (hk + up) + .2 * ld * ov - .9 * go * (hk + up) - .35 * go * ov)); rot(P.cq, Z, -lean * .34 + d * (.05 * ld * hk + .17 * ld * ov + .2 * go * hk) - .02 * c + H.x * .22 * hs + Math.sin(t * 3.1) * .07 * open);
      P.nq.identity(); rot(P.nq, X, .06 + .2 * duck + .62 * bow - .3 * open - .1 * rise + .16 * pant); rot(P.nq, Y, look + this.base * (1 - .75 * open)); rot(P.nq, Z, -lean * .2 - tilt - H.x * -.35 * hs + Math.sin(t * 3.1 + .6) * .12 * open - d * .1 * go * hk);
      const fw = (.24 + .05 * duck + .05 * wide) * k; for (const S of ['L', 'R']) { const x = S === 'L' ? 1 : -1, F = P['F' + S]; F.p.set(x * fw, R['Foot.' + S].y + (S === 'R' ? .02 : 0), x * .1 * lead); F.q.identity(); rot(F.q, Y, x * .42); if (go && S === s) { rot(F.q, X, .28 * go); F.p.y += .03 * go; } }
      // where the chest is now; hands are given in its space
      const base = P.hip.clone().add(R.Spine.clone().sub(R.Hips).applyQuaternion(P.hq)).add(R.Chest.clone().sub(R.Spine).applyQuaternion(P.hq.clone().slerp(P.cq, .45))), at = (x, y, z) => V(x * k, y * k, z).sub(V(0, R.Chest.y, 0)).applyQuaternion(P.cq).add(base), wq = v => v.applyQuaternion(P.cq);
      const sy = R['UpperArm.L'].y / k, hy = R.Head.y / k;
      for (const S of ['L', 'R']) {
        const x = S === 'L' ? 1 : -1, A = p.aim[S] = { w: 1, roll: 0, turn: .85, dw: .3, sh: 0 }; // guard: gloves beside the cheeks, so that head and gloves stay three shapes
        A.p = at(x * ((this.base ? .455 + (pu && S !== s ? .10 * ld : 0) : .515) + .02 * lead * -x), hy - .20 + .012 * Math.sin(t * 5.2 - .6) * on, .2); A.wpole = wq(V(x * .75, -1, -.1)); A.dir = V(-x * .12, 1, .25);
        const dn = V(x * (.36 + .012 * br * pant), 0, .06).multiplyScalar(k).add(V(P.hip.x * .6, sy * k - .555 * k + (.012 * br) * pant, 0)), relax = 1 - arms; if (relax > .001) { A.p.lerp(dn, relax); A.wpole.lerp(V(x * 1, -.15, -.5), relax); A.dir.lerp(V(x * .06, -1, .1), relax); A.dw = .3; }
        if (wide > .001) { A.p.lerp(at(x * .56, sy + .1, .1), wide); A.wpole.lerp(wq(V(x * .4, -1, -.2)), wide); A.dir.lerp(V(x * .5, 1, .1), wide); } // arms out: come on then
        if (open > .001) { const q = Math.sin(t * 5.5 + x) * .05; A.p.lerp(at(x * .66, sy + .02 + q * x, -.02), open); A.wpole.lerp(wq(V(x * .2, -1, -.3)), open); A.dir.lerp(V(x * 1, .25, 0), open); }
        if (pu && S === s) {
          const G = A.p.clone(), gp = A.wpole.clone(), K = jb ? [at(x * .46, hy - .24, .04), at(x * .46, hy - .20, .32), at(x * .40, hy - .17, .56), at(x * .33, hy - .16, .72)] : hk ? [at(x * .46, sy + .26, -.12), at(x * .37, sy + .24, .32), at(x * .20, sy + .15, .58), at(-x * .06, sy + .05, .70)] : ov ? [at(x * .27, hy + .44, -.06), at(x * .26, hy + .40, .28), at(x * .15, hy + .08, .56), at(x * .03, sy - .16, .68)] : [at(x * .42, sy - .46, .02), at(x * .44, sy - .24, .30), at(x * .43, hy - .06, .36), at(x * .40, hy + .15, .30)];
          const lp = wq(jb ? V(x * .8, -.9, -.3) : hk ? V(x * 1, -.80, -.12) : ov ? V(x * 1, -.32, -.10) : V(x * .9, -.5, -.6)), sp = wq(jb ? V(x * .9, -.6, 0) : hk ? V(x * 1, .1, -.2) : ov ? V(x * 1, .1, .1) : V(x * .7, -1, -.1)); if (pu.at) K[0] = pu.at(0); A.p.lerp(K[0], l); A.wpole.lerp(lp, l); A.dir.lerp(hk ? V(x * .1, 1, .2) : ov ? V(-x * .3, 1, 0) : V(x * .2, .3, 1), l); A.dw = .3 * (1 - l);
          if (u > 0) { A.p.copy(pu.at ? pu.at(u) : path(K, u)); A.wpole.copy(lp).lerp(sp, ss(0, .5, u)); A.sh = .8 * ss(0, .6, u); A.roll = hk ? .7 : ov ? .8 : 0; }
          if (bk > 0) { A.p.lerp(G, bk); A.wpole.lerp(gp, bk); A.sh *= 1 - bk; A.roll *= 1 - bk; }
        }
        const Hd = this.hold[S]; if (Hd && Hd.w > 0) { A.p.lerp(Hd.p, Hd.w); if (Hd.pole) A.wpole.lerp(Hd.pole, Hd.w); if (Hd.dir) { A.dir.lerp(Hd.dir, Hd.w); A.dw = mixf(A.dw, .8, Hd.w); } A.sh = Math.max(A.sh, Hd.w * (Hd.sh ?? .8)); }
        this.body.bone['Hand.' + S].scale.setScalar(this.fist[S]);
      }
      p.write(P);
      { const C = this.body.bone.Crown, h = p.wq.Head; if (C && h) C.quaternion.set(0, -h.y, 0, h.w).normalize(); }
      // cloth, ears and tail come after the body
      const C = this.cape, B = this.body.bone, vx = this.v.lean * .05 + H.x * hs * -.6, m = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < m; i++) { const e = dt / m; C.v += e * (60 * (-vx * 1.2 - C.a) - 7 * C.v); C.a += e * C.v; C.w += e * (90 * (-vx * .8 - this.v.duck * .02 - C.b) - 9 * C.w); C.b += e * C.w; }
      if (B.Robe) { const inv = P.cq.clone().invert(), up_ = new T.Quaternion().setFromAxisAngle(Z, C.a - lean * .1 + Math.sin(t * 1.3) * .015).premultiply(inv.slerp(new T.Quaternion(), .25)); B.Robe.quaternion.copy(up_); B.Robe.scale.set(1 + .16 * Math.abs(C.v) * .3 + .25 * wide, 1, 1); }
      for (const S of ['L', 'R']) { const x = S === 'L' ? 1 : -1; B['Ear.' + S]?.quaternion.setFromEuler(new T.Euler(0, 0, C.b * 1.5 - x * (.35 * bow + .1 * open) + x * .05 * Math.sin(t * .9))); } B.Tail?.quaternion.setFromEuler(new T.Euler(0, 0, Math.sin(t * 1.6) * .22 + C.b));
    }
    /** A point of the head in the world: eyes and so on. */
    head(x, y, z, o = V()) { return this.body.bone.Head.localToWorld(o.set(x, y, z)); }
    dispose() { this.body.dispose(); }
  }
  window.ShadowBoxer = Object.assign(ShadowBoxer, { path });
})();

/* Bruno's gym at night: an old brick wall, one lamp on the floor behind the player, moonlight through a window, dust in the light. All of it is lit in its own shaders.
 *   const n = new NightGym(renderer, scene, { small })     n.build() bakes the wall once on the graphics chip (one 2048 picture) ; n.add(root) puts a body into the light ; every frame: n.frame(dt), n.shade() before the scene is drawn ; n.dispose()
 * A shadow here is a real projection: the bodies are drawn from where the lamp stands onto the plane of the wall, softened (more, the higher up), and taken away from the lamp's light only. So the moon stays in it,
 * the joints run through it, the dust in the air goes dark behind him, and when the lamp sways the whole shadow leans.
 * Space: metres, the wall is the plane z = 0, the player looks along -z, the floor is y = 0. */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), U = v => ({ value: v }), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const RECT = [-2, -.6, 2.8, 4.2]; // the part of the wall that the shadow picture covers
  const NOISE = `
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
// the bricks: x,y inside the brick (metres from its middle), z,w its number
const vec2 BR=vec2(.262,.0905);
vec4 brick(vec2 p){ float r=floor(p.y/BR.y); float o=mod(r,2.)*.5+(h1(vec2(r,3.))-.5)*.16; float x=p.x/BR.x+o,c=floor(x); return vec4((fract(x)-.5)*BR.x,(fract(p.y/BR.y)-.5)*BR.y,c,r); }`;
  const LIGHT = `
uniform sampler2D tM,tS; uniform vec3 L,lampC; uniform float lampI,time,dream,armSoft,near,crowdK; uniform vec4 rect;
vec2 onWall(vec3 P){ return L.xy+(P.xy-L.xy)*(L.z/max(.05,L.z-P.z)); }
vec2 muv(vec2 w){ return (w-rect.xy)/(rect.zw-rect.xy); }
float inside(vec2 u){ vec2 a=smoothstep(vec2(0.),vec2(.02),u)*smoothstep(vec2(0.),vec2(.02),1.-u); return a.x*a.y; }
/** How much of the lamp the bodies take away at a spot of the wall. */
float shadeAt(vec2 w){ vec2 u=muv(w); float k=inside(u); float so=clamp(.01+.022*w.y,.01,.10); vec4 a=mix(texture2D(tM,u),texture2D(tS,u),so); vec4 d=texture2D(tM,u+vec2(.0048,-.003)); a=mix(a,d,.12); vec4 b=texture2D(tS,u);
 float body=a.r*(1.-.30*near), arm=mix(a.g,b.g,armSoft); float leak=clamp((b.g-arm)*2.2-.25,0.,1.)*smoothstep(.3,.8,body)*smoothstep(.12,.45,near); // one darkness for the whole figure; only a fist on its way to him stands apart from the body, with a line of light round it
 float one=max(body*(1.-.70*leak),arm);
 if(crowdK>.01){ float c=smoothstep(.18,.82,a.b), r=clamp((b.b-c)*2.6-.10,0.,1.); one=max(one*(1.-.62*r*crowdK),c*crowdK); } // the crowd of the dream stands in front of the figure: a thin line of light runs round every head
 return clamp(one,0.,1.)*k; }`;
  const OUT = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n', DITHER = 'gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;';

  class NightGym {
    constructor(r, scene, o = {}) {
      this.r = r; this.scene = scene; this.o = o; this.trash = []; this.t = 0; this.lampOn = this.lampTo = 1; this.flick = 0; this.lamp = V(-.55, .42, 5.6); this.lamp0 = this.lamp.clone(); this.sway = V(); this.swv = V(); const K = x => this.keep(x);
      const rt = (w, h, x = {}) => K(new T.WebGLRenderTarget(w, h, { depthBuffer: false, stencilBuffer: false, ...x })); this.M0 = rt(640, 640); this.M1 = rt(640, 640); this.M2 = rt(160, 160); this.M3 = rt(160, 160);
      this.u = { tM: U(this.M0.texture), tS: U(this.M2.texture), L: U(this.lamp), lampC: U(new T.Color(1, .62, .3)), lampI: U(1), time: U(0), dream: U(0), armSoft: U(0), near: U(0), crowdK: U(0), rect: U(new T.Vector4(...RECT)) };
      this.w = { ...this.u, tB: U(null), eye: U(V(0, 1.66, 4)), moon: U(1), rip: U(new T.Vector4(0, 2, 9, 0)), shat: U(0), swell: U(new T.Vector4(0, 1.8, 0, 1)), e0: U(new T.Vector4()), e1: U(new T.Vector4()), eyeC: U(new T.Vector4(0, 0, 0, 0)), grinK: U(1), halo: U(new T.Vector4(0, 0, .5, 0)), belt: U(new T.Vector4()), beltA: U(new T.Vector2(1, 0)), crown: U(new T.Vector4()), crownA: U(new T.Vector2(1, 0)), door: U(0), doorX: U(1.5), flash: U(0) };
      // from the lamp onto the wall
      this.ms = new T.Scene(); this.mc = new T.PerspectiveCamera(); this.mc.matrixAutoUpdate = true; this.full = new T.Mesh(K(new T.PlaneGeometry(2, 2)), null); this.fs = new T.Scene(); this.fs.add(this.full); this.fc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.full.frustumCulled = false;
      this.blurM = K(new T.ShaderMaterial({ uniforms: { t: U(null), d: U(new T.Vector2()) }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 u; void main(){ vec4 s=texture2D(t,u)*.1633; s+=(texture2D(t,u+d*1.42)+texture2D(t,u-d*1.42))*.2803; s+=(texture2D(t,u+d*3.32)+texture2D(t,u-d*3.32))*.1103; s+=(texture2D(t,u+d*5.22)+texture2D(t,u-d*5.22))*.0278; gl_FragColor=s; }' }));
    }
    keep(x) { this.trash.push(x); return x; }
    pass(m, target) { this.full.material = m; this.r.setRenderTarget(target); this.r.render(this.fs, this.fc); }
    add(o) { this.ms.add(o); return o; }

    /** Bakes the wall and builds the room. */
    build() { for (const _ of this.steps()) void _; }
    /** The same in small pieces: the wall in 16 tiles, then the room. A page can draw or breathe between them. */
    *steps() {
      const K = x => this.keep(x), S = this.scene, r = this.r, old = r.getRenderTarget(); S.background = new T.Color(0x020308);
      const size = this.o.small ? 1024 : 2048, tb = this.TB = K(new T.WebGLRenderTarget(size, size, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.MirroredRepeatWrapping, wrapT: T.MirroredRepeatWrapping })); tb.texture.anisotropy = 4;
      const bake = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `precision highp float; varying vec2 u; ${NOISE}
        void main(){ vec2 p=(u-.5)*5.12+vec2(.4,1.8); vec2 q=p+(vec2(fbm(p*9.),fbm(p*9.+31.))-.5)*.016; vec4 b=brick(q); float id=h1(b.zw+.5),i2=h1(b.zw*1.7+9.1),i3=h1(b.zw*2.3+4.7);
         float n=fbm(p*34.),n2=fbm(p*11.+5.),fine=vn(p*260.); vec2 hs=BR*.5-vec2(.0062+.003*i2,.0062+.002*i3); vec2 dd=abs(b.xy)-hs; float ed=length(max(dd,0.))+min(max(dd.x,dd.y),0.); ed+=(n-.5)*.010+max(0.,n2-.62)*.05*step(.6,i3); // worn corners, some bitten
         float in_=1.-smoothstep(-.0065,.0035,ed); float h=mix(.26+.22*(n-.5)+.1*(fine-.5), .66+.2*(i2-.5)+(b.x/BR.x*(id-.5)+b.y/BR.y*(i3-.5))*.30+.20*(n-.5)+.07*(fine-.5), in_);
         float gone=step(.965,i2); h-=gone*in_*.36; float pit=smoothstep(.74,.86,vn(p*46.+i2*40.))*smoothstep(.4,.7,vn(p*7.+4.))*in_; h-=pit*.12;
         vec3 c=mix(vec3(.46,.20,.125),vec3(.60,.30,.18),id); c=mix(c,vec3(.33,.13,.10),step(.66,i3)*.8); c=mix(c,vec3(.20,.12,.11),step(.90,id)*.85); c=mix(c,vec3(.66,.42,.27),step(.88,i2)*.6); c*=.74+.52*n; c*=1.-.25*pit; vec3 mo=vec3(.47,.42,.36)*(.6+.6*n)*(.9+.2*fine); c=mix(mo,c,in_); c=mix(c,vec3(.10,.07,.06),gone*in_*.7);
         // what is left of an old coat of whitewash, and of plaster low on the right
         float ww=smoothstep(.50,.66,fbm(p*vec2(1.1,1.6)+3.7)+.12*(n-.5))*smoothstep(.35,.75,n+.35*in_); c=mix(c,vec3(.66,.60,.52)*(.75+.4*n),ww*.42);
         float pd=length((p-vec2(1.35,.25))*vec2(.85,1.05)); float pl=smoothstep(.0,.022,.62-pd+.55*(fbm(p*2.6+11.)-.5)+.10*(n2-.5)+.05*(n-.5)); h=mix(h,.98+.06*(n2-.5)+.05*(n-.5),pl); c=mix(c,vec3(.42,.36,.29)*(.55+.8*n2)*(.9+.2*fine)*(.8+.4*n),pl);
         float so=smoothstep(2.6,4.6,p.y+.5*fbm(p*1.3)); c*=1.-.45*so; float dm=smoothstep(.75,.0,p.y+.5*(fbm(p*1.7+2.)-.5)); c*=1.-.35*dm; c*=.82+.36*fbm(p*.9+1.3);
         gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),clamp(h*.8,0.,1.)); }` });
      tb.texture.generateMipmaps = false; tb.scissorTest = true; const TN = 4, q = size / TN, clear = r.autoClear; for (let i = 0; i < TN * TN; i++) { if (i === TN * TN - 1) tb.texture.generateMipmaps = true; tb.scissor.set((i % TN) * q, Math.floor(i / TN) * q, q, q); r.autoClear = false; this.pass(bake, tb); r.setRenderTarget(old); r.autoClear = clear; yield 'wall ' + i; }
      tb.scissorTest = false; bake.dispose(); this.w.tB.value = tb.texture;
      // ---- the wall
      const wg = K(new T.PlaneGeometry(6.4, 5.4, 40, 34)); wg.translate(.4, 1.9, 0); this.wall = new T.Mesh(wg, K(new T.ShaderMaterial({ uniforms: this.w,
        vertexShader: 'uniform vec4 swell; varying vec3 P; varying vec2 T_; void main(){ vec3 p=position; vec2 d=(p.xy-swell.xy)/swell.w; float g=swell.z*exp(-dot(d,d)); p.z+=g; T_=-2.*d/swell.w*g; P=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
        fragmentShader: `precision highp float; varying vec3 P; varying vec2 T_; ${LIGHT} ${NOISE}
        uniform sampler2D tB; uniform vec3 eye; uniform float moon,shat,door,doorX,flash; uniform vec4 rip,e0,e1,eyeC,halo,belt,crown; uniform vec2 beltA,crownA; uniform float grinK;
        vec2 buv(vec2 p){ return (p-vec2(.4,1.8))/5.12+.5; }
        /** The eyes: two narrow slits through which the lamp comes. e: x, y, half the width, how far it is open; eyeC: slant of the brow, smile, brightness, where it looks. Gives the light itself (x) and the glow round it (y). ax: the way from one eye to the other; h: height of the stone there, which frays the edge. */
        vec2 slit(vec2 p,vec4 e,float s,vec2 ax,float h){ if(e.z<.001) return vec2(0.); vec2 d=p-e.xy; d=vec2(dot(d,ax),dot(d,vec2(-ax.y,ax.x)))/e.z; float g=eyeC.w, a=eyeC.x, sm=eyeC.y; d.x=(d.x-g*.26)*s; float hw=1.-.36*max(0.,g*s)-.06*abs(g); float x=d.x/hw, w=max(0.,1.-x*x);
          float th=e.w*clamp(.385-.17*a,.24,.50), mid=-a*.52*x-.06*x*x+sm*.46*(w-.35)+.05*x; float up=mid+th*pow(w,.75), lo=mid-th*pow(w,.9)*(1.-.75*sm)+sm*.30*th*w; float in_=min(up-d.y,d.y-lo)+(h-.52)*.12; float on=smoothstep(.02,.14,e.w);
          float v=smoothstep(-.05,.12,in_)*smoothstep(0.,.10,w)*on; float pu=smoothstep(.55,.85,e.w)*smoothstep(.27,.36,th)*(1.-smoothstep(.030,.085,abs(x-g*.30))); v*=1.-.72*pu;
          float q=length(vec2(max(0.,abs(d.x)-hw*.55),d.y-mid)*vec2(1.,1.25)); return vec2(v,exp(-q*q*2.2)*on*min(1.,e.w*1.4)); }
        /** A grin: a thin bow of the same light, below the eyes. */
        vec2 grin(vec2 p,vec2 ax,float h){ float k=smoothstep(.36,.60,eyeC.y)*grinK; if(k<=0.||e0.z<.001) return vec2(0.); float u=e0.z; vec2 d=p-(e0.xy+e1.xy)*.5; d=vec2(dot(d,ax),dot(d,vec2(-ax.y,ax.x)))/u; d.x-=eyeC.w*.2; d.y+=2.05; float W=1.55*k, x=d.x/W, w=max(0.,1.-x*x); float mid=.52*x*x*k+.05*x, th=.28*k*pow(w,.8); float in_=min(mid+th*.55-d.y,d.y-mid+th)+(h-.52)*.10; float v=smoothstep(-.03,.07,in_)*smoothstep(0.,.12,w); float t=abs(fract(d.x*2.6+.5)-.5); v*=mix(.45,1.,smoothstep(.02,.10,t)); float q=length(vec2(max(0.,abs(d.x)-W*.7),(d.y-mid)*1.3)); return vec2(v*k,exp(-q*q*5.)*k*.6); }
        /** The champion's belt, cut out of the shadow like the eyes: two edges, a round plate with a star, a small plate on each side. belt: x, y, half its width, how bright. */
        float star(vec2 d,float r){ float a=atan(d.x,d.y), k=1.2566371, m=abs(mod(a+k*.5,k)-k*.5), l=length(d); vec2 q=vec2(sin(m),cos(m))*l; return dot(q-vec2(0.,r),normalize(vec2(r*.62,r*.36))); }
        float beltAt(vec2 p,float h){ if(belt.w<.01) return 0.; vec2 d=p-belt.xy; d=vec2(dot(d,beltA),dot(d,vec2(-beltA.y,beltA.x)))/belt.z; if(abs(d.x)>1.1||abs(d.y)>.8) return 0.; d.y+=.10*(1.-d.x*d.x); float r=length(d), fr=(h-.52)*.030, w=.026+fr, e=.030;
          float pl=1.-smoothstep(.47,.49,r), sd=length(vec2(abs(d.x)-.74,d.y)), sp_=1.-smoothstep(.19,.21,sd); float ln=smoothstep(w+e,w,abs(abs(d.y)-.205))*(1.-pl)*(1.-sp_)*smoothstep(1.,.95,abs(d.x)); float v=max(ln,smoothstep(w+e,w,abs(r-.42))); v=max(v,smoothstep(w+e,w,abs(sd-.145))); v=max(v,smoothstep(.02,-.02,star(d,.29)-fr)); return v*belt.w; }
        /** The band of the crown: one line of light across the brow and three stones above it. crown: x, y, half its width, how bright. */
        float crownAt(vec2 p,float h){ if(crown.w<.01) return 0.; vec2 d=p-crown.xy; d=vec2(dot(d,crownA),dot(d,vec2(-crownA.y,crownA.x)))/crown.z; if(abs(d.x)>1.2||abs(d.y)>.7) return 0.; d.y+=.10*(1.-d.x*d.x); float fr=(h-.52)*.05, e=.045; float v=smoothstep(.028+fr+e,.028+fr,abs(d.y+.10))*smoothstep(.90,.80,abs(d.x)); vec2 g=vec2(abs(d.x),d.y-.17); float s0=abs(g.x)+abs(g.y)*.8, s1=length(g-vec2(.50,.03)); v=max(v,smoothstep(.15+fr+e,.15+fr,s0)); v=max(v,smoothstep(.075+fr+e,.075+fr,s1)); return v*crown.w; }
        float moonAt(vec2 p){ vec2 q=p-vec2(-.92,3.34); q.x-=q.y*-.40; q/=vec2(.40,.56); float pane=1.; vec2 a=abs(q); float f=.05; float box=smoothstep(1.+f,1.-f,a.x)*smoothstep(1.+f,1.-f,a.y); vec2 g=abs(fract((q+1.)*vec2(1.,1.5))-.5); float bar=smoothstep(.5,.43,g.x)*smoothstep(.5,.43,g.y); return box*mix(.04,1.,bar); }
        void main(){
          vec2 p=P.xy; vec4 br=brick(p); vec2 rnd=vec2(h1(br.zw+.3),h1(br.zw+7.7))-.5;
          // relief: look along the eye into the joints
          vec3 vd=normalize(eye-P); vec4 b0=texture2D(tB,buv(p)); vec2 q=p-vd.xy/vd.z*(.8-b0.a)*.022; b0=texture2D(tB,buv(q)); q=p-vd.xy/vd.z*(.8-b0.a)*.022;
          vec4 b=texture2D(tB,buv(q)); float e=.0032; float hx=texture2D(tB,buv(q+vec2(e,0.))).a-b.a, hy=texture2D(tB,buv(q+vec2(0.,e))).a-b.a; vec3 N=normalize(vec3(-vec2(hx,hy)*.030/e*1.9-T_*2.2,1.)); float ao=clamp(1.+(b.a-texture2D(tB,buv(q),4.).a)*1.9,.32,1.18); vec3 al=b.rgb*b.rgb;
          // the lamp, low behind him
          vec3 Lv=L-P; float d2=dot(Lv,Lv); vec3 l=Lv/sqrt(d2); vec2 st=l.xy/l.z*.016; float sh=0.; for(int i=1;i<4;i++){ float f=float(i)/3.; sh=max(sh,(texture2D(tB,buv(q+st*f)).a-b.a-.32*f)*2.6); } sh=1.-clamp(sh,0.,.8);
          float rd=length(p-rip.xy), wv=rip.w*sin((rd-rip.z)*22.)*exp(-abs(rd-rip.z)*9.); vec2 off=(p-rip.xy)/max(rd,.05)*wv*.045+rnd*shat*(1.+2.*rnd.x)*exp(-rd*rd*2.6); vec2 sp=q+off; float s=shadeAt(sp);
          float pr=texture2D(tM,muv(q)).a*.75*inside(muv(q)); s=max(s,pr);
          vec2 ax=e1.xy-e0.xy; ax/=max(length(ax),.001); vec2 ep=sp+N.xy*.006; vec2 E_=(slit(ep,e0,1.,ax,b.a)+slit(ep,e1,-1.,ax,b.a)+grin(ep,ax,b.a))*eyeC.z; float ey=max(clamp(E_.x,0.,1.),max(beltAt(sp+N.xy*.006,b.a),crownAt(sp+N.xy*.006,b.a))*smoothstep(.35,.75,s)), eg=E_.y; s*=1.-min(1.,ey*1.15);
          vec2 hd=(sp-halo.xy)/halo.z; vec4 hb=texture2D(tS,muv(sp)); float ha=halo.w*smoothstep(.02,.55,max(hb.r,hb.g))*(1.-s)*exp(-dot(hd,hd)*.9); // the lamp burns round the outline of its head
          vec2 pc=(p-vec2(.05,2.26-.80*dream))*vec2(1.,.80); float fall=17.5/d2*mix(.022+.10*dream,1.30+.17*dream,exp(-dot(pc,pc)*(.62-.30*dream))); float nl=max(0.,dot(N,l)); nl=mix(nl,nl*nl,.35);
          vec3 lc=mix(lampC,vec3(1.,.74,.40),dream*.7); vec3 light=lc*lampI*fall*nl*sh*(1.-s*.985)*(1.+ha*2.1)*(1.+.7*dream);
          light+=lc*(ey*.85*lampI*(.45+.55*nl)+eg*.55*lampI*(.3+.7*nl)*(.35+.65*smoothstep(.30,.60,b.a)));
          vec3 h_=normalize(l+vd); float sp_=pow(max(0.,dot(N,h_)),22.)*.12*(1.-s)*lampI*fall*sh;
          // the moon through the window, from high on the left: long small shadows
          vec3 ml=normalize(vec3(-.55,.62,.62)); vec2 mt=ml.xy/ml.z*.013; float ms=1.-clamp(max(texture2D(tB,buv(q+mt)).a-b.a-.2,texture2D(tB,buv(q+mt*.5)).a-b.a-.1)*3.,0.,.85); float mnl=max(0.,dot(N,ml)); light+=vec3(.16,.34,.86)*moon*(moonAt(p)*.38*mnl*ms*(1.-.72*s)+.024*mnl*ms);
          // light from the corridor on the right, with whoever stands in it
          { vec2 k=p-vec2(doorX,0.); float dl=smoothstep(-.10,.10,k.x+.03*p.y)*smoothstep(1.35,1.15,k.x+.03*p.y)*smoothstep(3.05,2.75,p.y); vec2 u=muv(q); float who=mix(texture2D(tM,u).b,texture2D(tS,u).b,.25); vec3 cl=normalize(vec3(.35,.25,.9)); light+=vec3(.95,.80,.56)*door*dl*(1.-who*.96)*max(0.,dot(N,cl))*.62; }
          light+=vec3(.012,.020,.050)*ao; light+=vec3(1.,.9,.7)*flash*nl*(1.-s); light+=lc*lampI*nl*rip.w*(1.-.93*s)*(.62*exp(-pow((rd-rip.z*.6)*9.,2.))+.55*exp(-rd*rd*16.))*exp(-rd*rd*2.2);
          vec3 c=al*light*ao*2.05+lc*sp_; c+=vec3(1.,.375,.045)*ey*lampI*(.34+.46*smoothstep(.25,.62,b.a))*(.8+.35*nl); gl_FragColor=vec4(c,1.); ${OUT} ${DITHER} }` }))); this.wall.frustumCulled = false; S.add(this.wall);
      // ---- floor and skirting
      const FV = 'varying vec3 P; varying vec3 N_; void main(){ vec4 p=modelMatrix*vec4(position,1.); P=p.xyz; N_=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }';
      const fl = new T.Mesh(K(new T.PlaneGeometry(6.4, 6)), K(new T.ShaderMaterial({ uniforms: this.w, vertexShader: FV, fragmentShader: `precision highp float; varying vec3 P; ${LIGHT} ${NOISE} uniform vec3 eye; uniform float moon; void main(){ float w=.125,i=floor(P.x/w),f=fract(P.x/w); float g=vn(vec2(P.x*60.,P.z*3.+i*7.)),k=h1(vec2(i,floor(P.z*.7+h1(vec2(i,2.))*3.))); vec3 a=mix(vec3(.17,.085,.045),vec3(.30,.16,.085),k)*(.7+.6*g); float j=smoothstep(0.,.05,f)*smoothstep(1.,.95,f); a*=.25+.75*j; vec3 Lv=L-P; float d2=dot(Lv,Lv); float s=shadeAt(onWall(P)); vec3 l=Lv/sqrt(d2),v=normalize(eye-P),h=normalize(l+v); vec3 li=lampC*lampI*5./(d2+1.)*(.25+l.y)*(1.-s)*exp(-abs(P.x-.05)*.7); vec3 c=a*(li+vec3(.012,.02,.05))+lampC*lampI*(1.-s)*pow(max(0.,h.y),60.)*.10*j*g; c+=a*vec3(.24,.42,.86)*moon*.10; gl_FragColor=vec4(c,1.); ${OUT} ${DITHER} }` }))); fl.rotation.x = -Math.PI / 2; fl.position.set(.4, 0, 3); S.add(fl);
      // everything solid that hangs or stands there: one shader, lit by the same lamp and moon, darkened by the same shadow
      this.solid = (col, o = {}) => K(new T.ShaderMaterial({ uniforms: { ...this.w, col: U(new T.Color(col)), gloss: U(o.gloss ?? .15), dimS: U(o.shade ?? 1) }, vertexColors: !!o.vc, side: o.side ?? T.FrontSide, vertexShader: `varying vec3 P,N_,C_; void main(){ C_=vec3(1.); ${o.vc ? 'C_=color;' : ''} vec4 p=modelMatrix*vec4(position,1.); P=p.xyz; N_=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }`, fragmentShader: `precision highp float; varying vec3 P,N_,C_; ${LIGHT} uniform vec3 eye,col; uniform float moon,gloss,dimS; void main(){ vec3 N=normalize(N_)*(gl_FrontFacing?1.:-1.); vec3 Lv=L-P; float d2=dot(Lv,Lv); vec3 l=Lv/sqrt(d2),v=normalize(eye-P); float s=shadeAt(onWall(P))*dimS; float fall=17.5/(d2+.6)*mix(.03,.80,exp(-dot(P.xy-vec2(.05,1.9),P.xy-vec2(.05,1.9))*.42)); vec3 a=col*C_; vec3 li=lampC*lampI*fall*max(0.,dot(N,l))*(1.-s); vec3 ml=normalize(vec3(-.55,.62,.62)); vec3 c=a*(li*1.5+vec3(.24,.42,.86)*moon*.30*max(0.,dot(N,ml))+vec3(.012,.02,.05)); c+=lampC*gloss*(1.-s)*lampI*fall*pow(max(0.,dot(N,normalize(l+v))),36.); gl_FragColor=vec4(c,1.); ${OUT} }` }));
      const sk = new T.Mesh(K(new T.BoxGeometry(6.4, .16, .05)), this.solid(0x3a2415)); sk.position.set(.4, .08, .02); S.add(sk); this.props();
      // ---- the air: thin sheets of lit haze (dark where he takes the light away) and dust
      const hz = K(new T.PlaneGeometry(7, 6)); this.haze = []; for (const [z, a] of [[.7, .007], [1.5, .007], [2.3, .006]]) { const m = new T.Mesh(hz, K(new T.ShaderMaterial({ uniforms: { ...this.w, a: U(a), z: U(z) }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: FV, fragmentShader: `precision highp float; varying vec3 P; ${LIGHT} ${NOISE} uniform float a,z,moon; void main(){ vec2 w=onWall(P); float s=shadeAt(w); vec2 u=muv(w); s=mix(s,max(texture2D(tS,u).r,texture2D(tS,u).g),.5); float n=.45+1.1*vn(P.xy*1.3+vec2(time*.05,z*7.-time*.03)); vec2 c=P.xy-vec2(.05,1.6); vec3 k=mix(lampC,vec3(1.,.74,.4),dream*.7)*a*lampI*n*(1.-s*.97)*exp(-dot(c,c)*.34)*(1.+.3*dream); vec2 q=P.xy-vec2(-.95,3.2)-vec2(-.42,.46)*z*.55; float b=exp(-pow(dot(q,vec2(.8,.6))*2.4,2.))*smoothstep(-2.6,.5,q.y)*smoothstep(1.2,.2,q.y); k+=vec3(.2,.36,.8)*b*a*moon*.75; gl_FragColor=vec4(k,1.); ${OUT} ${DITHER} }` }))); m.position.set(.3, 1.9, z); m.renderOrder = 3; S.add(m); this.haze.push(m); }
      const N = 170, pg = K(new T.BufferGeometry()), pa = new Float32Array(N * 4), rnd = this.rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77); for (let i = 0; i < N; i++) pa.set([rnd(), rnd(), rnd(), rnd()], i * 4); pg.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); pg.setAttribute('q', new T.BufferAttribute(pa, 4));
      this.dustU = { ...this.w, px: U(1) }; const du = this.dust = new T.Points(pg, K(new T.ShaderMaterial({ uniforms: this.dustU, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec4 q; varying float k; ${LIGHT} uniform float px; void main(){ vec3 p=vec3(mix(-1.5,2.,q.x)+.12*sin(time*.23+q.w*40.),mod(q.y*3.6+time*(.018+.03*q.w),3.6)+.1,mix(.25,3.3,q.z)+.1*sin(time*.31+q.x*30.)); float s=shadeAt(onWall(p)); k=(1.-s)*lampI*(.35+.65*q.w)*(.6+.4*sin(time*(1.+q.x*2.)+q.y*50.)); vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=px*(1.4+3.6*q.w*q.w)*4.2/max(.4,-v.z); }`, fragmentShader: `uniform vec3 lampC; varying float k; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.1,d)*k*.34; gl_FragColor=vec4(mix(lampC,vec3(1.),.25)*a,1.); ${OUT} }` }))); du.frustumCulled = false; du.renderOrder = 4; S.add(du);
      // grit that a punch knocks out of the joints
      const G = this.G = 150, gg = K(new T.BufferGeometry()); this.gp = new Float32Array(G * 3).fill(-9); this.gs = new Float32Array(G * 2); gg.setAttribute('position', new T.BufferAttribute(this.gp, 3).setUsage(T.DynamicDrawUsage)); gg.setAttribute('s', new T.BufferAttribute(this.gs, 2).setUsage(T.DynamicDrawUsage)); this.grit = Array.from({ length: G }, () => ({ p: V(0, -9, 0), v: V(), l: 0, big: 0 })); this.gi = 0; this.gg = gg;
      const gm = new T.Points(gg, K(new T.ShaderMaterial({ uniforms: this.dustU, transparent: true, depthWrite: false, vertexShader: 'attribute vec2 s; uniform float px; varying float a,b; void main(){ a=s.y; b=step(.05,s.x); vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=px*s.x*760./max(.3,-v.z); }', fragmentShader: `uniform float lampI; varying float a,b; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=mix(smoothstep(1.,.75,d),pow(max(0.,1.-d),1.5)*.06,b); gl_FragColor=vec4(mix(vec3(.62,.34,.2),vec3(.92,.50,.26),b)*(.25+.75*lampI),k*a); ${OUT} }` }))); gm.frustumCulled = false; gm.renderOrder = 5; S.add(gm);
      this.crowd(K); this.near(K);
    }
    /** What hangs on the wall and stands against it, each with its own shadow (alpha of the shadow picture). */
    props() {
      const K = x => this.keep(x), S = this.scene, sh = K(new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, side: T.DoubleSide, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(0.,0.,0.,1.);}' }));
      const put = (g, m, o = {}) => { const a = new T.Mesh(g, m); a.position.set(o.x || 0, o.y || 0, o.z || 0); if (o.r) a.rotation.set(...o.r); if (o.s) a.scale.setScalar(o.s); (o.to || S).add(a); if (!o.noShade) { const b = new T.Mesh(g, sh); b.position.copy(a.position); b.rotation.copy(a.rotation); b.scale.copy(a.scale); (o.sto || this.ms).add(b); } return a; };
      // a skipping rope on a nail
      const iron = this.solid(0x3b3a40, { gloss: .5 }), rope = this.solid(0x8d6a43, { gloss: .05 }), grip = this.solid(0x7a2018, { gloss: .3 }), nx = .90, ny = 1.74, pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 4, q = .15 + .012 * Math.sin(a * 1.5) + (i > 30 ? .02 : 0); pts.push(V(nx + Math.sin(a) * q * .62, ny - .25 - Math.cos(a + Math.PI) * .25 * (i > 30 ? 1.06 : 1) - .02, .035 + .012 * (i / 60) + .008 * Math.sin(a))); }
      put(K(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, .0075, 6)), rope); for (const [dx, y0, len] of [[-.035, ny - .02, .56], [.04, ny - .02, .66]]) { put(K(new T.TubeGeometry(new T.CatmullRomCurve3([V(nx + dx * .3, y0, .05), V(nx + dx, y0 - len * .5, .05), V(nx + dx * 1.3, y0 - len, .04)]), 10, .0075, 6)), rope); put(K(new T.CylinderGeometry(.014, .017, .15, 10)), grip, { x: nx + dx * 1.35, y: y0 - len - .07, z: .04 }); }
      put(K(new T.CylinderGeometry(.008, .008, .09, 8)), iron, { x: nx, y: ny, z: .04, r: [1.45, 0, 0] });
      // a bench with his bag on it: all he has
      const wood = this.solid(0x5a3a20, { gloss: .12 }), bag = this.solid(0x32506e, { gloss: .05 }), strap = this.solid(0xb99868, { gloss: .05 }); put(K(new T.BoxGeometry(1.25, .05, .3)), wood, { x: -.98, y: .42, z: .24 }); for (const x of [-1.5, -.46]) put(K(new T.BoxGeometry(.05, .4, .26)), wood, { x, y: .2, z: .24 });
      const g = K(new T.SphereGeometry(.16, 22, 14)), P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const e = Math.pow(Math.abs(x) / .16, 3); x *= 1.75 * (1 + .12 * e); y = Math.max(-.115, y * .92 - .03 * Math.cos(x * 9) + .01 * Math.sin(x * 31 + z * 20)); P.setXYZ(i, x, y, z); } g.computeVertexNormals(); put(g, bag, { x: -.86, y: .565, z: .25, r: [0, .1, 0] });
      for (const x of [-.1, .1]) put(K(new T.TorusGeometry(.135, .009, 6, 20, Math.PI)), strap, { x: -.86 + x, y: .66, z: .25, r: [.35, .25 + x, 0] });
    }
    /** The crowd of the dream: paper-cut animals that rise from the floor. Drawn here, no pictures. */
    crowd(K) {
      const C = 256, cv = document.createElement('canvas'); cv.width = C * 4; cv.height = C * 2; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round';
      const el = (x, y, a, b, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); }, poly = L => { c.beginPath(); L.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill(); };
      const EARS = { bear: () => { el(-25, -36, 13, 13); el(25, -36, 13, 13); }, cat: () => { for (const s of [-1, 1]) poly([[s * 8, -34], [s * 30, -64], [s * 36, -18]]); }, hare: () => { el(-15, -72, 9, 40, -.16); el(17, -70, 9, 38, .3); }, dog: () => { el(-35, -8, 11, 27, .3); el(35, -8, 11, 27, -.3); }, fox: () => { for (const s of [-1, 1]) poly([[s * 6, -30], [s * 27, -72], [s * 40, -12]]); poly([[-40, -4], [-54, 14], [-28, 24]]); poly([[40, -4], [54, 14], [28, 24]]); }, horn: () => { poly([[-20, -34], [-34, -66], [-6, -42]]); poly([[20, -34], [34, -66], [6, -42]]); }, mouse: () => { el(-30, -36, 19, 19); el(30, -36, 19, 19); }, none: () => { } };
      const HAT = { cap: () => { el(-2, -36, 35, 17, -.06); el(30, -27, 30, 6, .10); }, top: () => { c.fillRect(-26, -88, 52, 58); c.fillRect(-42, -36, 84, 9); }, bobble: () => { el(0, -34, 33, 22); el(0, -60, 11, 11); }, bowler: () => { el(0, -40, 28, 24); c.fillRect(-42, -36, 84, 8); } };
      const arm = (s, ex, ey, hx, hy, hand) => { c.lineWidth = 21; c.beginPath(); c.moveTo(s * 40, 62); c.lineTo(ex, ey); c.stroke(); { const l = Math.hypot(hx - ex, hy - ey), nx = -(hy - ey) / l, ny = (hx - ex) / l, mx = ex + (hx - ex) * .35, my = ey + (hy - ey) * .35; el(ex, ey, 11, 11); poly([[ex + nx * 10, ey + ny * 10], [mx + nx * 13, my + ny * 13], [hx + nx * 7, hy + ny * 7], [hx - nx * 7, hy - ny * 7], [mx - nx * 13, my - ny * 13], [ex - nx * 10, ey - ny * 10]]); } if (hand === 'fist') { el(hx, hy - 10, 18, 17); el(hx - 13 * s, hy - 4, 8, 11, .5 * s); c.fillRect(hx - 9, hy - 6, 18, 14); } else if (hand === 'open') { el(hx, hy - 4, 12, 13); c.lineWidth = 7; for (const a of [-.75, -.28, .12, .5]) { c.beginPath(); c.moveTo(hx, hy - 4); c.lineTo(hx + Math.sin(a) * 27, hy - 4 - Math.cos(a) * 27); c.stroke(); } } else if (hand === 'hat') { c.save(); c.translate(hx, hy - 12); c.rotate(.5 * s); el(0, -8, 26, 17); c.fillRect(-38, -6, 76, 8); c.restore(); } else if (hand === 'flag') { c.lineWidth = 5; c.beginPath(); c.moveTo(hx, hy + 8); c.lineTo(hx + 6 * s, hy - 40); c.stroke(); poly([[hx + 6 * s, hy - 42], [hx + 48 * s, hy - 34], [hx + 34 * s, hy - 24], [hx + 46 * s, hy - 10], [hx + 5 * s, hy - 14]]); el(hx, hy, 13, 13); } };
      // one arm of each goes up into the gap to the next head, so that every head and every hand stands alone
      const F = [['bear', null, [70, 24, 66, -52, 'fist']], ['cat', null, [68, 18, 72, -34, 'open']], ['none', 'top', [70, 22, 62, -62, 'fist']], ['hare', null, [72, 26, 74, -46, 'fist']], ['dog', 'cap', [68, 20, 64, -40, 'flag']], ['mouse', null, [74, 26, 76, -50, 'open']], ['fox', null, [72, 24, 72, -58, 'fist']], ['none', 'bobble', [70, 20, 66, -44, 'hat']]];
      F.forEach(([e, h, a], i) => { c.save(); c.beginPath(); c.rect((i % 4) * C, Math.floor(i / 4) * C, C, C); c.clip(); c.translate((i % 4) * C + C / 2, Math.floor(i / 4) * C + C * .50); EARS[e](); el(0, 0, 38, 42); el(0, 16, 29, 24); if (h) HAT[h](); c.fillRect(-23, 20, 46, 32); poly([[-74, 66], [-24, 34], [24, 34], [74, 66], [118, 160], [-118, 160]]); el(-58, 64, 24, 20); el(58, 64, 24, 20); arm(1, ...a); c.fillRect(-128, 84, 256, 56); c.restore(); });
      const t = K(new T.CanvasTexture(cv)), g = K(new T.InstancedBufferGeometry()), q = new T.PlaneGeometry(1, 1); q.translate(0, .5, 0); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; const at = [], ce = [], r = this.rnd; [[1.215, .98, 1., 7, 0]].forEach(([y, s, tone, n, front], ri) => { for (let i = 0; i < n; i++) { at.push((i - (n - 1) / 2) * .53 + .03 + (r() - .5) * .03, y + (r() - .5) * .07, s * (.97 + r() * .06), r() * 6.28); const k = [6, 0, 4, 5, 2, 1, 7][i]; ce.push(k, tone, front, 0); } });
      g.instanceCount = at.length / 4; g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('ce', new T.InstancedBufferAttribute(new Float32Array(ce), 4)); this.cu = { map: U(t), up: U(0), time: this.u.time }; const max = { depthTest: false, depthWrite: false, transparent: true, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor };
      const m = this.crowdM = new T.Mesh(g, K(new T.ShaderMaterial({ ...max, uniforms: this.cu, vertexShader: 'attribute vec4 at,ce; uniform float up,time; varying float row; varying vec2 u; varying vec2 k; void main(){ u=vec2((mod(ce.x,4.)+(ce.w>.5?1.-uv.x:uv.x))*.25,uv.y*2.-1.); row=floor(ce.x/4.); k=ce.yz; float b=abs(sin(time*4.6+at.w)); float w=clamp(up*1.7-.25*fract(at.w*1.7)-.2*(1.-ce.z)*0.,0.,1.); w=1.-pow(1.-w,3.); vec2 p=vec2(position.x,position.y*2.-1.)*at.z; float a=.05*sin(time*2.3+at.w); p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; p+=at.xy+vec2(0.,-2.6*(1.-w)+.05*b*w-.75); gl_Position=projectionMatrix*viewMatrix*vec4(p,0.,1.); }', fragmentShader: 'uniform sampler2D map; varying vec2 u,k; varying float row; void main(){ float a=texture2D(map,vec2(u.x,1.-(row+1.-max(u.y,.02))*.5)).r; gl_FragColor=vec4(0.,0.,a*k.x,0.); }' }))); m.frustumCulled = false; m.visible = false; this.ms.add(m);
      const N = 60, cg = K(new T.InstancedBufferGeometry()); cg.index = q.index; cg.attributes.position = q.attributes.position; const cq = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) cq[i] = r(); cg.setAttribute('q', new T.InstancedBufferAttribute(cq, 4)); cg.instanceCount = N; const cm = this.confM = new T.Mesh(cg, K(new T.ShaderMaterial({ ...max, uniforms: this.cu, vertexShader: 'attribute vec4 q; uniform float up,time; void main(){ float f=fract(q.y+time*(.10+.07*q.z)); vec2 c=vec2(mix(-1.6,1.7,q.x)+.13*sin(time*1.7+q.w*30.),4.3-f*4.6); float a=time*(1.+3.*q.w)+q.x*9.; vec2 p=(position.xy-vec2(0.,.5))*vec2(.085,.05*(.25+abs(cos(time*(3.+4.*q.z)+q.y*20.))))*(1.1+q.z); p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; gl_Position=projectionMatrix*viewMatrix*vec4(c+p,0.,1.); if(up<.55) gl_Position=vec4(9.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(.95,0.,0.,0.); }' }))); cm.frustumCulled = false; cm.visible = false; this.ms.add(cm);
    }
    /** Things close to the eye, out of focus: a ring rope across the corner, a pair of gloves hanging from it. Hung on the camera's own rig by the game. */
    near(K) {
      const cv = document.createElement('canvas'), W = 384, H = 512; cv.width = W; cv.height = H; const c = cv.getContext('2d'), sh = document.createElement('canvas'); sh.width = W; sh.height = H; const x = sh.getContext('2d'); x.lineCap = 'round';
      const rope = (y0, y1, w) => { const g = x.createLinearGradient(0, y0 - w, 0, y0 + w); g.addColorStop(0, '#5b1410'); g.addColorStop(.45, '#a3271c'); g.addColorStop(1, '#2a0807'); x.strokeStyle = g; x.lineWidth = w; x.beginPath(); x.moveTo(-20, y0); x.quadraticCurveTo(W * .5, (y0 + y1) / 2 + 26, W + 20, y1); x.stroke(); };
      rope(70, 34, 30); const glove = (gx, gy, r, s) => { x.save(); x.translate(gx, gy); x.rotate(r); x.scale(s, 1); const g = x.createLinearGradient(-60, 0, 60, 30); g.addColorStop(0, '#2b0706'); g.addColorStop(.55, '#8a1c14'); g.addColorStop(1, '#c8472c'); x.fillStyle = g; x.beginPath(); x.moveTo(-34, -70); x.lineTo(34, -70); x.bezierCurveTo(38, -30, 66, 0, 62, 50); x.bezierCurveTo(58, 104, -40, 112, -56, 60); x.bezierCurveTo(-66, 20, -36, -20, -34, -70); x.fill(); x.beginPath(); x.ellipse(-46, 14, 22, 42, .35, 0, 7); x.fill(); x.fillStyle = '#b7a78c'; x.fillRect(-38, -92, 76, 34); x.restore(); };
      x.strokeStyle = '#a89a80'; x.lineWidth = 7; x.beginPath(); x.moveTo(236, 50); x.lineTo(206, 190); x.moveTo(250, 48); x.lineTo(292, 226); x.stroke(); glove(200, 270, .12, 1); glove(292, 318, -.2, -1);
      for (let i = 0; i < 64; i++) { const a = i * 2.39996, r = 11 * Math.sqrt(i / 64); c.globalAlpha = 1 / 64 * 1.0; c.globalCompositeOperation = 'lighter'; c.drawImage(sh, Math.cos(a) * r, Math.sin(a) * r); }
      const t = K(new T.CanvasTexture(cv)); t.encoding = T.LinearEncoding; this.nearU = { map: U(t), li: this.u.lampI, a: U(1) }; const g = K(new T.PlaneGeometry(1, 1)); g.translate(0, -.5, 0); const m = this.nearM = new T.Mesh(g, K(new T.ShaderMaterial({ uniforms: this.nearU, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D map; uniform float li,a; varying vec2 u; void main(){ vec4 t=texture2D(map,u); vec3 c=t.a>.001?t.rgb/t.a:vec3(0.); c*=c; gl_FragColor=vec4(c*(.012+.05*li)+vec3(.001,.002,.007),t.a*a); ${OUT} gl_FragColor.rgb*=gl_FragColor.a; }` }))); m.material.blending = T.CustomBlending; m.material.blendSrc = T.OneFactor; m.material.blendDst = T.OneMinusSrcAlphaFactor; m.renderOrder = 8; m.frustumCulled = false;
    }
    puff(x, y, n = 40, sp = 1) { const r = this.rnd; for (let i = 0; i < n; i++) { const g = this.grit[this.gi++ % this.G], big = i % 6 === 0, a = r() * 6.28, q = r(); g.p.set(x + Math.cos(a) * q * .3, y + Math.sin(a) * q * .3, .05); g.v.set(Math.cos(a) * (.3 + r()) * (big ? .35 : 1), Math.sin(a) * (.3 + r()) * (big ? .3 : 1) + (big ? .1 : .4), (.4 + r() * 1.5) * (big ? .4 : 1)).multiplyScalar(sp); g.big = big; g.l = g.l0 = big ? 1.3 + r() * .8 : .9 + r() * .5; g.s = big ? .16 + r() * .2 : .008 + r() * .014; } }
    /** The lamp gets a knock: it rocks on its stand and the bulb stutters. */
    knock(x, k = 1) { this.swv.x += x * k; this.flick = Math.max(this.flick || 0, .55 * Math.abs(k)); }
    frame(dt) {
      this.t += dt; this.u.time.value = this.t; const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { this.swv.x += h * (-46 * this.sway.x - 2.1 * this.swv.x); this.sway.x += h * this.swv.x; } this.lamp.set(this.lamp0.x + this.sway.x, this.lamp0.y - this.sway.x * this.sway.x * .3 + .004 * Math.sin(this.t * 1.1), this.lamp0.z);
      this.flick = Math.max(0, (this.flick || 0) - dt); const f = this.flick, z = Math.sin(f * 21); // never more than two dips a second: no strobe
      this.lampOn += (this.lampTo - this.lampOn) * (1 - Math.exp(-dt * 26)); this.u.lampI.value = this.lampOn * (1 - (f > 0 ? clamp(f * 2.4) * (.14 + .46 * clamp(z * 1.6)) : 0)) * (1 + .012 * Math.sin(this.t * 12.7) + .01 * Math.sin(this.t * 31));
      for (let i = 0; i < this.G; i++) { const g = this.grit[i]; if (g.l > 0) { g.l -= dt; g.v.y -= (g.big ? .25 : 5.5) * dt; g.v.multiplyScalar(1 - (g.big ? 1.8 : .6) * dt); g.p.addScaledVector(g.v, dt); if (g.p.y < .02) { g.p.y = .02; g.v.set(g.v.x * .3, 0, g.v.z * .3); } } this.gp.set([g.p.x, g.l > 0 ? g.p.y : -9, g.p.z], i * 3); const k = clamp(g.l / (g.l0 || 1)); this.gs[i * 2] = (g.s || 0) * (g.big ? 1 + 1.6 * (1 - k) : 1); this.gs[i * 2 + 1] = g.big ? k * k : clamp(k * 3); } this.gg.attributes.position.needsUpdate = this.gg.attributes.s.needsUpdate = true;
    }
    /** Draws the bodies from the lamp onto the wall and softens them. Call it before the scene is drawn. */
    shade() {
      const r = this.r, c = this.mc, L = this.lamp, n = .25, k = n / L.z, old = r.getRenderTarget(), col = r.getClearColor(this._c ||= new T.Color()).clone(), al = r.getClearAlpha(), au = r.autoClear;
      c.position.copy(L); c.updateMatrixWorld(true); c.projectionMatrix.makePerspective((RECT[0] - L.x) * k, (RECT[2] - L.x) * k, (RECT[3] - L.y) * k, (RECT[1] - L.y) * k, n, 9); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      r.autoClear = true; r.setClearColor(0x000000, 0); r.setRenderTarget(this.M1); r.render(this.ms, c); const B = this.blurM, p = 1 / 640, s = this.soft ?? .5; const go = (t, x, y, o) => { B.uniforms.t.value = t.texture; B.uniforms.d.value.set(x, y); this.pass(B, o); };
      go(this.M1, 1.25 * s * p, 0, this.M0); go(this.M0, 0, 1.25 * s * p, this.M1); go(this.M1, 2.2 / 160, 0, this.M3); go(this.M3, 0, 2.2 / 160, this.M2); go(this.M2, 1.5 / 160, 0, this.M3); go(this.M3, 0, 1.5 / 160, this.M2); this.u.tM.value = this.M1.texture; this.u.tS.value = this.M2.texture;
      r.setRenderTarget(old); r.setClearColor(col, al); r.autoClear = au;
    }
    /** Where a point in the light throws its shadow (metres on the wall), and how much larger. */
    cast(p, o = {}) { const k = this.lamp.z / Math.max(.05, this.lamp.z - p.z); o.x = this.lamp.x + (p.x - this.lamp.x) * k; o.y = this.lamp.y + (p.y - this.lamp.y) * k; o.k = k; return o; }
    dispose() { for (const x of this.trash) x.dispose?.(); }
  }
  window.NightGym = Object.assign(NightGym, { RECT, LIGHT, NOISE, OUT });
})();

/* The player's own two arms for games seen through the lion's eyes: shoulder, arm, forearm and league glove, muscles that tighten (boxarm.json, made by bake.py; own work on a MakeHuman CC0 body).
 * It answers to what Puppet asks of a body (bone, inv, rest, rig, group, after), so the finished new lion can take its place: give the game that body instead of this one.
 *   const A = new BoxArms(json); new Puppet(A) ; A.tight.R = 0..1 ; every frame after puppet.write(): A.after(null, null, seconds) */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const { LionHelpers } = (() => {
const I4=[1,0,0,0], D=180/Math.PI;
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
const inv=a=>[a[0],-a[1],-a[2],-a[3]];
const pow=(q,t)=>{ if(q[0]<0) q=q.map(x=>-x); const s=Math.hypot(q[1],q[2],q[3]); if(s<1e-9) return I4.slice(); const a=Math.atan2(s,q[0])*t,k=Math.sin(a)/s; return [Math.cos(a),q[1]*k,q[2]*k,q[3]*k]; };
const axis=(v,deg)=>{ const l=Math.hypot(...v),a=deg/D/2,k=Math.sin(a)/l; return [Math.cos(a),v[0]*k,v[1]*k,v[2]*k]; };
const rot=(q,v)=>mul(mul(q,[0,...v]),inv(q)).slice(1);
const split=q=>{ if(q[0]<0) q=q.map(x=>-x); const n=Math.hypot(q[0],q[2]),t=n>1e-6?[q[0]/n,0,q[2]/n,0]:I4.slice(); return [mul(q,inv(t)),t]; };
const deg=q=>2*D*Math.atan2(Math.hypot(q[1],q[2],q[3]),Math.abs(q[0]));
const mod=(a,b)=>((a%b)+b)%b, twist=t=>mod(2*D*Math.atan2(t[2],t[0])+180,360)-180;
const ramp=(x,a,b)=>{ const u=Math.min(1,Math.max(0,(x-a)/(b-a))); return u*u*(3-2*u); };
const q2m=q=>{ const [w,x,y,z]=q; return [[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]; };
const m2q=m=>{ const t=[1+m[0][0]+m[1][1]+m[2][2],1+m[0][0]-m[1][1]-m[2][2],1-m[0][0]+m[1][1]-m[2][2],1-m[0][0]-m[1][1]+m[2][2]],k=t.indexOf(Math.max(...t)),s=Math.sqrt(t[k])*2; const q=[[s/4,(m[2][1]-m[1][2])/s,(m[0][2]-m[2][0])/s,(m[1][0]-m[0][1])/s],[(m[2][1]-m[1][2])/s,s/4,(m[0][1]+m[1][0])/s,(m[0][2]+m[2][0])/s],[(m[0][2]-m[2][0])/s,(m[0][1]+m[1][0])/s,s/4,(m[1][2]+m[2][1])/s],[(m[1][0]-m[0][1])/s,(m[0][2]+m[2][0])/s,(m[1][2]+m[2][1])/s,s/4]][k],l=Math.hypot(...q); return q.map(x=>x/l); };
const mm=(a,b)=>a.map(r=>[0,1,2].map(j=>r[0]*b[0][j]+r[1]*b[1][j]+r[2]*b[2][j])), mv=(a,v)=>a.map(r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2]), tr=a=>[0,1,2].map(i=>[a[0][i],a[1][i],a[2][i]]);
const m3=r=>r.map(x=>x.slice(0,3)), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], Yv=[0,1,0];
class LionHelpers{
  constructor(json,root){
    this.J=json; this.R={}; this.b={}; const by={}; root&&root.traverse(o=>{ if(o.name&&!(o.name in by)) by[o.name]=o; });
    for(const b of json.bones){ const m=m3(b.rest); this.R[b.name]={m,p:b.rest.map(r=>r[3]),q:m2q(m),isNew:b.new}; const o=by[b.name]||by[b.name.replace('.','')]; if(o) this.b[b.name]=o; }   // GLTFLoader takes the dots out of names
    this.need=new Set(); for(const r of json.rules) for(const k of ['of','next','clav','arm']) if(r[k]) [].concat(r[k]).forEach(n=>this.need.add(n)); for(const r of json.shapes||[]) (r.kind==='arm'?[r.clav,r.arm]:r.of).forEach(n=>this.need.add(n));
    this.old={};
  }
  read(){ for(const n of this.need){ const o=this.b[n]; if(o){ const q=o.quaternion; this.old[n]=mul(inv(this.R[n].q),[q.w,q.x,q.y,q.z]); } } return this.old; }
  solve(old,breath=0){          // old: {name:[w,x,y,z] measured from rest}; gives {name:[quaternion,location]} measured from rest
    const q=n=>old[n]||I4, out={};
    for(const r of this.J.rules){ const n=r.bone;
      if(r.kind==='share'){ const [sw,tw]=split(q(r.of)),Q=mul(pow(sw,r.swing),pow(tw,r.twist)),a=deg(sw); let L=[0,0,0]; for(const p of r.push||[]){ const b=p.axis==='a'?a:2*D*Math.atan2(sw['wxyz'.indexOf(p.axis)],sw[0]); L=add(L,p.by,ramp(b*p.sign,p.from,p.to)); } out[n]=[Q,r.turned?rot(Q,L):L]; }
      else if(r.kind==='untwist'){ const T=twist(split(q(r.of))[1]),U=r.next?twist(split(q(r.next))[1]):0; out[n]=[axis(Yv,r.share*(T+U)-T),[0,0,0]]; }
      else if(r.kind==='scapula'){ const Rc=this.R[r.clav].m,S=this.R[n],M=mm(Rc,q2m(q(r.clav))),d0=mv(Rc,mv(r.arm0,Yv)),d=mv(M,mv(r.arm0,mv(q2m(q(r.arm)),Yv))),c=mv(M,Yv),c0=mv(Rc,Yv),F=r.fwd,U=r.up,dd=add(d,d0,-1),dc=add(c,c0,-1),up=dot(dd,U),fw=dot(dd,F),lift=dot(dc,U),prot=dot(dc,F);
        const yaw=r.yaw_arm*fw+r.yaw_clav*prot,tip=r.tip_arm*Math.max(-.3,up)+r.tip_clav*lift,rise=r.rise_arm*Math.max(0,up)+r.rise_clav*lift,Y=q2m(axis(U,r.side*yaw)),p=add(add(r.centre,mv(Y,add(S.p,r.centre,-1))),U,rise),R=mm(mm(Y,q2m(axis(r.normal,r.side*tip))),S.m),Si=tr(S.m);
        out[n]=[m2q(mm(Si,R)),mv(Si,add(p,S.p,-1))]; }
      else if(r.kind==='breath') out[n]=[axis([1,0,0],r.turn*breath),r.by.map(x=>x*breath)];
      else if(r.kind==='palm'){ let f=0; for(const b of r.of) f+=2*D*Math.atan2(q(b)[1],q(b)[0]); out[n]=[axis(r.axis,r.turn*ramp(f/r.of.length,20,85)),[0,0,0]]; }
    } return out; }
  update(breath=0){ const out=this.solve(this.read(),breath);
    for(const n in out){ const o=this.b[n]; if(!o) continue; const R=this.R[n],[q,l]=out[n],Q=mul(R.q,q),t=add(R.p,mv(R.m,l)); o.quaternion.set(Q[1],Q[2],Q[3],Q[0]); o.position.set(t[0],t[1],t[2]); } }
  shapes(old=this.read()){ const o={}; for(const r of this.J.shapes||[]){ if(r.kind==='arm'){ const d=mv(this.R[r.clav].m,mv(q2m(old[r.clav]||I4),mv(r.arm0,mv(q2m(old[r.arm]||I4),Yv)))); o[r.name]=ramp(dot(d,r.way),r.from,r.to); continue; } let f=0; for(const b of r.of){ const q=old[b]||I4; f+=2*D*Math.atan2(q[1],q[0]); } o[r.name]=ramp(f/r.of.length,r.from,r.to); } return o; }
  updateShapes(mesh){ const s=this.shapes(); for(const n in s){ const i=mesh.morphTargetDictionary?.[n]; if(i!==undefined) mesh.morphTargetInfluences[i]=s[n]; } }
}

return { LionHelpers }; })();
  class BoxArms {
    constructor(j) {
      this.json = j; this.group = new T.Group(); this.group.name = 'own arms'; this.bone = {}; this.inv = {}; this.rest = {}; this.meshes = []; this.hand = {}; this.fill = { value: 0 }; this.lit = { value: .5 }; // lit: how much light the arms take; a hard lamp close by needs less
      this.tight = { L: .25, R: .25 }; this.heat = { value: 0 }; this.trash = []; const M = {}, list = j.bones.map(([n, p, m]) => [n, p, new T.Matrix4().fromArray(m)]);
      for (const s of 'LR') { const h = V().setFromMatrixPosition(list.find(b => b[0] === 'Hand.' + s)[2]), f = V().setFromMatrixPosition(list.find(b => b[0] === 'Fingers1.' + s)[2]), t = V().setFromMatrixPosition(list.find(b => b[0] === 'Thumb1.' + s)[2]), d = f.clone().sub(h).normalize(), w = t.sub(h); w.addScaledVector(d, -w.dot(d)).normalize(); for (const [n, k] of [['Index1.', .035], ['Little1.', -.04]]) list.push([n + s, 'Hand.' + s, new T.Matrix4().setPosition(f.clone().addScaledVector(w, k))]); }
      const has = new Set(list.map(b => b[0])); this.rig = { bones: [] }; for (const [n, p0, m] of list) { const p = has.has(p0) ? p0 : /^(Neck|Shoulder)/.test(n) ? 'Chest' : /^UpLeg/.test(n) ? 'Hips' : null; M[n] = m; const b = this.bone[n] = new T.Bone(); b.name = n.replace('.', ''); const l = p ? M[p].clone().invert().multiply(m) : m; l.decompose(b.position, b.quaternion, b.scale); b.scale.set(1, 1, 1); (p ? this.bone[p] : this.group).add(b); this.inv[n] = m.clone().invert(); this.rest[n] = { q: b.quaternion.clone(), p: b.position.clone() }; this.rig.bones.push({ name: n, parent: p || '' }); }
      for (const [n, q] of [['Fingers1', [.6428, 0, 0, .766]], ['Fingers2', [.766, 0, 0, .6428]], ['Thumb1', [.1626, .6294, .2635, .7127]], ['Thumb2', [.1493, .012, -.0764, .9858]]]) for (const s of 'LR') this.bone[n + '.' + s].quaternion.set(q[0], s === 'L' ? q[1] : -q[1], s === 'L' ? q[2] : -q[2], q[3]); // the closed hand inside the glove
      this.help = new LionHelpers(j.helpers, null); for (const b of j.helpers.bones) if (this.bone[b.name]) this.help.b[b.name] = this.bone[b.name];
      const n = this.n = raw(j.pos).byteLength / 6, S = j.scale / 32767, P = new Int16Array(raw(j.pos)), N = new Int8Array(raw(j.nor)), dT = new Int8Array(raw(j.tight)), dN = new Int8Array(raw(j.tightN)), dF = new Int8Array(raw(j.fwd)), nb = this.nb = j.n, C = j.centre, col = new T.BufferAttribute(new Uint8Array(raw(j.col)), 3, true), uv = new T.BufferAttribute(new Uint16Array(raw(j.uv)), 2, true), ji = new T.BufferAttribute(new Uint8Array(raw(j.ji)), 4), jw = new T.BufferAttribute(new Uint8Array(raw(j.jw)), 4, true), ix = new Uint16Array(raw(j.ix)); this.dT = dT; this.dN = dN; this.dF = dF;
      const pic = (s, srgb) => { const t = new T.Texture(); t.flipY = false; if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = 4; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = 'data:image/webp;base64,' + s; this.trash.push(t); return t; }, map = pic(j.map, true), rel = pic(j.rel, false); this.arm = {};
      for (const s of 'RL') {
        const k = s === 'R' ? 1 : -1, g = new T.BufferGeometry(), b = new Float32Array(n * 3), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { b[i * 3] = k * (P[i * 3] * S + C[0]); b[i * 3 + 1] = P[i * 3 + 1] * S + C[1]; b[i * 3 + 2] = P[i * 3 + 2] * S + C[2]; q[i * 3] = k * N[i * 3] / 127; q[i * 3 + 1] = N[i * 3 + 1] / 127; q[i * 3 + 2] = N[i * 3 + 2] / 127; }
        const pos = new T.BufferAttribute(b.slice(), 3).setUsage(T.DynamicDrawUsage), nor = new T.BufferAttribute(q.slice(), 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('rest', new T.BufferAttribute(b, 3)); g.setAttribute('uv', uv); g.setAttribute('info', col); g.setAttribute('skinIndex', ji); g.setAttribute('skinWeight', jw); let I = ix; if (k < 0) { I = ix.slice(); for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } } g.setIndex(new T.BufferAttribute(I, 1));
        const ax = j.axis.map(a => V(a[0] * k, a[1], a[2])), E = V().setFromMatrixPosition(M['Forearm.' + s]); const m = new T.MeshStandardMaterial({ map, normalMap: rel, roughness: 1, skinning: true }); const heat = s === 'R' ? this.heat : { value: 0 };
        m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { heat, own: this.fill, lit: this.lit, axU: { value: ax[0] }, axF: { value: ax[1] }, elb: { value: E } });
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest,info; varying vec3 vRest,vInfo;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest=rest; vInfo=info;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
            varying vec3 vRest,vInfo; uniform vec3 axU,axF,elb; uniform float heat,own,lit; float furH; float isGl;
            float h3(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
            float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
            float coat(vec3 p){ vec3 d=p-elb; vec3 a=normalize(mix(axU,axF,smoothstep(-.03,.05,dot(d,axF)))); float s=dot(d,a); vec3 o=d-a*s; o+=.006*sin(s*31.+o.yzx*40.); return n3(o*330.+a*s*26.)*.6+n3(o*760.+a*s*60.+7.)*.4; }`)
            .replace('#include <map_fragment>', `#include <map_fragment>
              isGl=step(.5,vInfo.g); float sh=vInfo.r*2.; furH=coat(vRest); vec3 fu=diffuseColor.rgb; float lum=dot(fu,vec3(.35,.5,.15)); fu=mix(fu,vec3(.66,.245,.040)*(.52+1.0*lum),.80); fu*=mix(vec3(.26,.16,.12),vec3(1.),smoothstep(.25,1.,sh))*(1.+.5*max(0.,sh-1.)); fu*=.78+.46*furH; vec3 gl=diffuseColor.rgb; float rd=clamp((gl.r-max(gl.g,gl.b))*2.2,0.,1.); gl=mix(gl*.92,vec3(.50,.010,.014)*(.45+1.1*gl.r),rd); diffuseColor.rgb=mix(fu*lit,gl*.8,isGl);`)
            .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', '{ float L=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)), top=mix(.62,1.05,isGl); outgoingLight*=top*(1.-exp(-L/top))/max(L,1e-4); } gl_FragColor = vec4( outgoingLight, diffuseColor.a );') // close to the lamp the fur keeps its gold and does not go white
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.62+.25*furH, clamp(texture2D(normalMap,vUv).b*.75,.26,.8), isGl);')
            .replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace(/vec3 mapN = texture2D\(\s*normalMap,\s*vUv\s*\)\.xyz \* 2\.0 - 1\.0;/, 'vec2 bn = texture2D(normalMap,vUv).xy*2.-1.; vec3 mapN = vec3(bn*mix(.55,1.,isGl), sqrt(max(.02,1.-dot(bn,bn))));') + `
              if(isGl<.5){ vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); float hx=dFdx(furH),hy=dFdy(furH); vec3 r1=cross(dy,normal),r2=cross(normal,dx); float dt=dot(dx,r1); vec3 gr=sign(dt)*(hx*r1+hy*r2); normal=normalize(abs(dt)*normal-gr*.0006); }`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
              { float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.); totalEmissiveRadiance+=diffuseColor.rgb*(own+(1.-isGl)*(.10+fr*.16))+heat*isGl*(vec3(1.,.36,.06)*fr*.55+vec3(.35,.03,.0)*.16); }`); };
        m.customProgramCacheKey = () => 'own arms 1'; m.extensions = { derivatives: true }; const o = new T.SkinnedMesh(g, m); o.name = 'own arm ' + s; o.bind(new T.Skeleton(j.keep.map(a => this.bone[a.replace('.R', '.' + s)]), j.keep.map(a => this.inv[a.replace('.R', '.' + s)].clone())), new T.Matrix4()); o.frustumCulled = false; o.receiveShadow = false; o.userData.part = 'Body'; this.group.add(o); this.meshes.push(o); this.trash.push(g, m); this.arm[s] = { o, pos, nor, b, q, k, t: -1, f: -1 };
      }
    }
    dress(s, t, f) { const a = this.arm[s]; if (Math.abs(a.t - t) < .008 && Math.abs(a.f - f) < .008) return; a.t = t; a.f = f; const { b, q, k } = a, P = a.pos.array, N = a.nor.array, A = this.dT, B = this.dN, F = this.dF, u = .03 / 127, m = this.nb * 3; for (let i = 0; i < m; i += 3) { P[i] = b[i] + k * u * (A[i] * t + F[i] * f); P[i + 1] = b[i + 1] + u * (A[i + 1] * t + F[i + 1] * f); P[i + 2] = b[i + 2] + u * (A[i + 2] * t + F[i + 2] * f); N[i] = q[i] + k * B[i] * t / 63; N[i + 1] = q[i + 1] + B[i + 1] * t / 63; N[i + 2] = q[i + 2] + B[i + 2] * t / 63; } for (const x of [a.pos, a.nor]) { x.updateRange.offset = 0; x.updateRange.count = m; x.needsUpdate = true; } }
    after() { this.help.update(0); const S = this.help.shapes(); for (const s of 'LR') this.dress(s, this.tight[s], S['Fix_ArmFwd.' + s] || 0); }
    dispose() { for (const x of this.trash) x.dispose(); for (const m of this.meshes) m.skeleton.dispose?.(); }
  }
  window.ShadowArms = BoxArms;
})();

/* The shadow. Alone in the gym at night the hero boxes the shadow that a lamp throws on the old wall. First it copies him, then it leads, then it hits; at last it wears the outline he dreams of.
 *   const g = new ShadowGame({ renderer, canvas2d, Lion, moves, arm, sound, lang, onEnd }); each frame: g.frame(realSeconds); g.draw(); g.press('jab'); g.release('jab'); g.tap(); g.resize(w, h); g.dispose()
 *   Lion     the body whose shadow it is; anything ShadowPuppet can move (a CastBody, a LionBody or, left out, the light one of shade.js)
 *   moves    moves.json ; arm: arm.json ; sound(name, x): see sound.js
 * Played with the fight buttons (pad.js), in the meaning they have in a fight: g.press(control), g.release(control). Left and Right get away from a hook, Duck goes under the big one, High is the guard (it holds twice), Jab, Cross, Hook and Uppercut are his punches. One rule: go with the shadow; when it stands open, the lit buttons are the combination.
 * state: 'intro' | 'run' | 'floor' | 'won' ; stats { hit, clean, close, downs } */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mixf = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, TAU = Math.PI * 2;
  const TEXT = { en: { go: 'Tap to play', won: 'One day, for real', again: 'Play again' }, he: { go: 'הקישו כדי לשחק', won: 'יום אחד, באמת', again: 'עוד פעם' }, ru: { go: 'Нажми, чтобы играть', won: 'Однажды — по-настоящему', again: 'Ещё раз' } };
  /* One exchange: blows, then the shadow stands open. k: hook (go away from the glove) or over (get down); s: whose side of the picture it comes from; load: seconds it winds up; win: seconds to answer once time is slow. */
  const FIGHT = [
    { size: .97, blows: [{ k: 'hook', s: 'l', load: .95, win: 1.35 }], open: 2.6, combo: ['jab', 'cross'] },
    { size: 1.02, blows: [{ k: 'hook', s: 'r', load: .8, win: 1.1 }, { k: 'over', s: 'l', load: .9, win: 1.3 }], open: 2.0, combo: ['jab', 'cross', 'hook'] },
    { size: 1.07, blows: [{ k: 'hook', s: 'l', load: .62, win: .92 }, { k: 'hook', s: 'r', load: .56, win: .86 }, { k: 'over', s: 'r', load: .7, win: .95 }], open: 1.7, combo: ['jab', 'hook', 'uppercut'] },
    { size: .88, king: true, blows: [{ k: 'hook', s: 'r', load: .66, win: .84 }, { k: 'hook', s: 'l', load: .5, win: .76 }, { k: 'over', s: 'l', load: .62, win: .84 }, { k: 'hook', s: 'l', load: .46, win: .72 }, { k: 'over', s: 'r', load: 1.05, win: 1.0, last: true }], open: 1.9, combo: ['jab', 'cross', 'hook', 'uppercut'] },
  ];
  const PUNCH = { jab: 'L', cross: 'R', hook: 'L', uppercut: 'R' }, KIND = { jab: 'jab', cross: 'jab', hook: 'swing', uppercut: 'upper' }, isP = c => c in PUNCH;
  const LEAD = [['right', 1.6], ['down', 1.45], ['hook', 1.5], ['left', 1.2], ['uppercut', 1.35]], EYE = V(0, 1.66, 4.0), LOOK = V(.02, 1.78, 0), BACK = 2.1;
  /* His gloves. S: size of the body the arms belong to; y, z: how far under and in front of the eye its shoulders are; home: wrists at rest; up: the arm the champion lifts; the rest: strength of the four lights */
  const ARM = { S: .7, y: -.40, z: -.10, home: [.186, -.268, -.97], up: [.155, -.030, -.74], lamp: 1.5, moon: 1.3, wall: .5, air: .35 };
  /* A blow: where the wrist ends (x: to his own side), the way of the fist, the way of the elbow, what the path swings out by, how far the palm turns down */
  /* Where the glove lands on the wall: on the face of the shadow (metres from its head on the wall), the uppercut under the chin; GL: from the wrist to the middle of the glove */
  const HITS = { jab: [0, 0], cross: [0, 0], hook: [.03, 0], uppercut: [0, -.17] }, GL = .082;
  const BLOW = { jab: { p: [.035, .010, -.93], d: [-.55, .42, -1], e: [1, -.32, 0], by: [.01, -.01, 0], roll: 1, w: .5 }, cross: { p: [.03, .015, -.96], d: [-.55, .42, -1], e: [1, -.32, 0], by: [.01, -.01, 0], roll: 1, w: .5 }, hook: { p: [.075, .045, -.95], d: [-1, .06, -.42], e: [1, .05, .3], by: [.17, .02, .08], roll: .8, w: .1 }, uppercut: { p: [.045, .04, -.88], d: [-.42, 1, -.42], e: [1, -.30, 0], by: [.02, -.10, .02], roll: 1, w: .1 } };
  const lerpC = (a, b, k) => { const o = {}; for (const n of ['F', 'I', 'T']) o[n] = [mixf(a[n][0], b[n][0], k), mixf(a[n][1], b[n][1], k)]; return o; };

  class ShadowGame {
    constructor(o) {
      this.o = o; this.r = o.renderer; this.lang = TEXT[o.lang] ? o.lang : 'en'; this.tx = TEXT[this.lang]; this.snd = o.sound || (() => { }); this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(58, 390 / 844, .05, 20); this.real = this.t = this.st = 0; this.trash = []; this.state = 'intro';
      this.n = new NightGym(this.r, this.scene, { small: o.small }); if (!o.later) for (const _ of this.steps()) void _;
    }
    /** Everything that takes time, in pieces. ShadowGame.make(o, breathe) awaits breathe() between them. */
    *steps() {
      const o = this.o, M = o.moves ? new ShadowPuppet.Moves(o.moves) : null, n = this.n; yield* n.steps();
      this.him = new ShadowBoxer(o.Lion || new Shade('lion'), M); yield 1; this.king = new ShadowBoxer(new Shade('champion'), M); yield 1; this.man = new ShadowBoxer(new Shade('coach'), M); for (const b of [this.him, this.king, this.man]) { n.add(b.root); b.size = 1; b.x0 = 0; b.dark = 1; }
      this.man.body.tone?.set(0, 0, 1); this.mat(this.him); this.rig = new T.Group(); this.rig.add(this.cam); this.scene.add(this.rig); this.arms(); this.reset();
    }
    /** A body that is not one of shade.js gets the flat colour of a shadow. */
    mat(b) { const B = b.body; if (B.tone) return; const src = this.king.body.material; for (const m of B.meshes) { const g = m.geometry, N = m.skeleton.bones.map(x => /^(UpperArm|Forearm|Hand|Fingers|Index|Little|Thumb)/.test(x.name)), J = g.attributes.skinIndex, W = g.attributes.skinWeight, a = new Float32Array(J.count); for (let i = 0; i < J.count; i++) a[i] = [[J.getX(i), W.getX(i)], [J.getY(i), W.getY(i)], [J.getZ(i), W.getZ(i)], [J.getW(i), W.getW(i)]].reduce((s, q) => s + (N[q[0]] ? q[1] : 0), 0) > .5 ? 1 : 0; g.setAttribute('arm', new T.BufferAttribute(a, 1)); const c = src.clone(); c.uniforms.tone.value = B.tone = new T.Vector3(.985, 1, 0); m.material = c; this.trash.push(c); } }
    /** His own two arms in league gloves (BoxArms), moved by a puppet that hangs on the camera. Only their material hears the lights made here: everything else in the room has its own shaders. */
    arms() {
      const B = this.own = this.o.Arms || new ShadowArms(this.o.arm), me = this.me_ = new ShadowPuppet(B), R = me.root; R.rotation.y = Math.PI; R.scale.setScalar(ARM.S); R.visible = !window.__noarms; this.cam.add(R); if (B.lit) B.lit.value = .74; if (B.fill) B.fill.value = 0;
      for (const m of B.meshes) this.worn(m.material);
      const l = this.lights = { lamp: new T.PointLight(0xffa050, 1, 0, 0), moon: new T.DirectionalLight(0x86a8ff, 1), wall: new T.DirectionalLight(0xff7d3c, 1), air: new T.HemisphereLight(0x2a3a66, 0x5a2a12, .3) }; l.lamp.color.copy(this.n.u.lampC.value); this.scene.add(l.lamp, l.air); for (const [k, p] of [['moon', [-1.1, 1.5, -.25]], ['wall', [.25, .35, -1]]]) { l[k].position.set(...p); this.cam.add(l[k], l[k].target); }
      const nr = this.n.nearM; nr.position.set(-.205, .535, -.75); nr.scale.set(.17, .226, 1); this.cam.add(nr);
    }
    /** Old leather instead of new: darker, rubbed on the knuckles, with a broad weak shine. */
    worn(m) {
      const f = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { f?.(sh, r); const put = (a, b) => { sh.fragmentShader = sh.fragmentShader.replace(a, b); };
        put('diffuseColor.rgb=mix(fu*lit,gl*.8,isGl);', `{ float w1=n3(vRest*30.),w2=n3(vRest*220.+7.),rub=smoothstep(.40,.9,w1*.7+w2*.3); gl*=mix(vec3(.36,.27,.27),vec3(.55,.56,.52),rub)*(.90+.20*w2); gl=mix(gl,vec3(dot(gl,vec3(.6,.3,.1)))*vec3(1.15,.62,.45),.16*rub*rd); } diffuseColor.rgb=mix(fu*lit,gl,isGl);`); put('vec3(.66,.245,.040)*(.52+1.0*lum)', 'vec3(.70,.335,.095)*(.52+1.0*lum)'); put('fu*=.78+.46*furH;', '{ float m1=n3(vRest*17.),m2=n3(vRest*46.+3.); fu*=.74+.42*furH; fu=mix(fu,fu*vec3(.62,.52,.44),smoothstep(.35,.8,m1)*.55); fu*=.86+.28*m2; }'); put('(.10+fr*.16)', '(.012+fr*.20)'); put('gr*.0006', 'gr*.0013');
        put('clamp(texture2D(normalMap,vUv).b*.75,.26,.8)', 'clamp(.50+.30*texture2D(normalMap,vUv).b+.16*(n3(vRest*60.)-.5),.44,.86)'); }; m.customProgramCacheKey = () => 'own arms, worn'; m.needsUpdate = true;
    }
    reset() {
      Object.assign(this, { lives: 3, scale: 1, scaleTo: 1, stats: { hit: 0, clean: 0, close: 0, downs: 0, blocked: 0, punches: 0 }, stage: 0, me: { x: 0, y: 0, vx: 0, vy: 0, to: null, at: -9, hold: 0 }, fist: { L: null, R: null }, next: null, guard: 0, guardAt: -9, guards: 0, gd: 0, bump: 0, lit: null, combo: null, want: null, hint: null, seen: {}, down: 0, black: 0, white: 0, shake: 0, kick: { p: 0, r: 0, x: 0, vp: 0, vr: 0, vx: 0 }, stop: 0, fade: 1, pan: 0, panTo: 0, panK: 1.2, tired: 0, up: 0, upTo: 0, eyesOn: 0, eyesTo: 0, back: 0, brow: 0, browTo: 0, smile: 0, smileTo: 0, wink: 0, gaze: 0, gazeTo: 0, near_: 0, gloveS: .74, gloveTo: .74, forks: [], zoomTo: 0, slow: 0, blinkAt: 3, glow: 0 });
      const n = this.n; for (const b of [this.him, this.king, this.man]) { Object.assign(b.to, { lean: 0, duck: 0, open: 0, bow: 0, rise: 0, look: 0, tilt: 0, arms: 1, wide: 0, lead: 1, pant: 0 }); b.snap(); b.punch = null; b.x0 = b.xTo = 0; b.size = b.sizeTo = 1; b.dark = b.darkTo = b === this.him ? 1 : 0; b.beat = 1; b.hold.L = b.hold.R = null; b.root.rotation.y = 0; b.walk = 0; b.sink = 0; }
      n.lampTo = n.lampOn = 1; n.w.door.value = 0; n.w.halo.value.w = 0; n.w.rip.value.w = 0; n.w.shat.value = 0; n.u.dream.value = 0; this.dreamTo = 0; this.belt = this.beltTo = 0; n.cu.up.value = 0; this.crowdTo = 0; n.crowdM.visible = n.confM.visible = false; n.w.swell.value.z = 0; this.doorTo = 0; this.co = null; this.foe = this.him;
    }
    go(s) { this.state = s; this.st = 0; }
    // ---------------------------------------------------------------- what the player does
    tap() {
      if (this.state === 'intro') { this.start(); } else if (this.state === 'won' && this.st > 1.3) { this.reset(); this.start(); }
      else if (this.state === 'floor' && this.st > .7) { this.lives = 3; this.go('run'); this.hint = null; this.call(null); this.snd('up'); this.co = this.play(this.stage); }
    }
    start() { this.go('run'); this.lit = true; this.n.lampTo = 1; this.snd('start'); this.co = this.play(0); }
    press(c) {
      if (c === 'up') this.guard = 1; if (this.state !== 'run') return this.tap(); if (this.ended) return; const m = this.me, w = this.want;
      if (c === 'up') { this.guardAt = this.real; m.to = null; this.snd('slip', 0); } else if (isP(c)) { m.to = null; this.throws(c); } else { m.to = c; m.at = this.real; m.hold = w && w.fight ? .9 : .42; this.guard = 0; this.snd(c === 'down' ? 'duck' : 'slip', c === 'left' ? -1 : 1); }
      if (w && w.on) { w.reply = c; w.at = this.real; } this.last = c;
    }
    release(c) { if (c === 'up') this.guard = 0; }
    /** One hand after the other; a press that comes too early waits for its turn. */
    throws(c) { const s = PUNCH[c], f = this.fist[s], o = this.fist[s === 'L' ? 'R' : 'L']; if (f && f.t < .30 || o && o.t < .13) { this.next = c; return; } this.next = null; this.fist[s] = { t: 0, k: c, s, real: this.real, meet: this.stage === 2 && this.want && this.want.dir === c }; this.fist[s].w = this.mark(this.fist[s]); this.stats.punches++; this.snd('jab'); }
    /** The spot of the wall this blow goes for: the face of the shadow, or, when both box the same blow, its glove. */
    mark(f) { const b = this.foe, h = HITS[f.k], x = f.s === 'L' ? -1 : 1; if (f.meet) return V(x * .10, 2.08, .02); const p = this.at(b, 'head'); return V(p.x + x * h[0], p.y + h[1], .02); }
    // ---------------------------------------------------------------- helpers for the script
    *wait(s, real) { let t = 0; while (t < s) { t += real ? this.dt : this.g; yield; } }
    *till(f, max = 1e9) { let t = 0; while (!f() && t < max) { t += this.dt; yield; } return f(); }
    fork(g) { this.forks.push(g); return g; }
    show(k) { this.hint = { k, t: 0 }; }
    /** The button that is called for glows on the pad. */
    call(k) { this.lit = k; }
    place(b, x) { b.xTo = x; }
    *over(d, f, real) { let t = 0; while (t < d) { t += real ? this.dt : this.g; f(clamp(t / d)); yield; } }

    // ---------------------------------------------------------------- the story
    *play(from) {
      this.want = null; this.hint = null; this.lit = null; this.combo = null; this.guards = 0; this.zoomTo = 0; this.scaleTo = 1; this.smileTo = from ? .25 : 0; for (const b of [this.him, this.king]) { b.punch = null; Object.assign(b.to, { lean: 0, duck: 0, open: 0, wide: 0 }); } this.n.w.halo.value.w = 0; this.near_ = 0;
      const S = [() => this.copy(), () => this.wakes(), () => this.leads(), () => this.fight(0), () => this.fight(1), () => this.fight(2), () => this.turn(), () => this.fight(3), () => this.dream()];
      if (from === 7) { this.foe = this.king; this.king.to.arms = 1; this.beltTo = .75; } for (let i = from; i < S.length; i++) { this.stage = i; yield* S[i](); }
    }
    /** It is only a shadow: it does what he does. */
    *copy() {
      yield* this.wait(.3); for (const d of ['jab', 'cross', 'left', 'right', 'down']) { this.want = { dir: d, on: true, copy: true }; let t = 0; this.call(d); while (this.want.reply !== d) { t += this.dt; if (t > .2 && !this.hint) this.show(d); if (this.want.reply) { this.mimic(this.want.reply); this.want.reply = null; } yield; } this.seen[d] = true; this.hint = null; this.want = null; this.call(null); this.mimic(d); this.stats.clean++; yield* this.wait(isP(d) ? .42 : .48); }
      yield* this.wait(.1);
    }
    mimic(d) { if (d !== 'up') this.fork(this.copyMove(this.him, d, .035)); }
    *copyMove(b, d, late = 0, hold = .36) { yield* this.wait(late); if (isP(d)) yield* this.punches(b, d); else { const k = d === 'down' ? 'duck' : 'lean', v = d === 'left' ? -1 : 1; b.to[k] = v; yield* this.wait(hold); b.to[k] = 0; } }
    /** The same punch on the wall: his left is its left, as with every shadow. */
    *punches(b, c) { const p = b.punch = this.mirror(c); yield* this.over(.09, k => { p.l = k; }); yield* this.over(.13, k => { p.u = k * k * (3 - 2 * k); }); yield* this.wait(.10); yield* this.over(.26, k => { p.back = k; }); if (b.punch === p) b.punch = null; }
    mirror(c) { return { s: PUNCH[c] === 'L' ? 'R' : 'L', kind: KIND[c], l: 0, u: 0, back: 0 }; }
    /** He lowers his fists. The shadow does not. */
    *wakes() {
      const b = this.him; this.tired = 1; this.snd('still'); yield* this.wait(.75); b.beat = .25; this.n.knock(.0, .5); yield* this.wait(.35); this.snd('eyes'); this.blinkAt = 9; this.zoomTo = 1; this.eyesTo = 1; this.browTo = 0; this.gloveTo = 1; yield* this.wait(.5); this.gazeTo = -.5; b.to.look = -.3; yield* this.wait(.36); this.gazeTo = .5; b.to.look = .3; yield* this.wait(.36); this.gazeTo = 0; b.to.look = 0; b.to.tilt = .22; yield* this.wait(.34); this.smileTo = .5; this.snd('wink'); yield* this.over(.10, k => { this.wink = k; }); yield* this.wait(.34); yield* this.over(.14, k => { this.wink = 1 - k; }); this.smileTo = 1; yield* this.wait(.28); this.zoomTo = 0; this.blinkAt = 2.5; this.tired = 0; b.to.tilt = 0; b.to.wide = 1; b.sizeTo = 1.03; this.snd('comeon'); yield* this.wait(.42); b.to.wide = 0; b.beat = 1.3; b.rate = 1.15; this.smileTo = .35; this.browTo = .35; yield* this.wait(.25);
    }
    /** Now it goes first. */
    *leads() {
      const b = this.him; for (let i = 0; i < LEAD.length; i++) {
        const d = LEAD[i][0], win = LEAD[i][1] * (1 + .25 * this.stats.hit), k = d === 'down' ? 'duck' : 'lean', v = d === 'left' ? -1 : 1; this.want = { dir: d, on: true, win }; this.call(d); let t = 0, ok = false; if (isP(d)) { b.punch = this.mirror(d); { const x = PUNCH[d] === 'L' ? -1 : 1; b.punch.at = this.places(b, d === 'hook' ? [V(x * .86, 2.36, .02), V(x * .74, 2.34, .30), V(x * .40, 2.18, .44), V(x * .10, 2.08, .50)] : [V(x * .66, 1.42, .02), V(x * .56, 1.44, .28), V(x * .30, 1.66, .42), V(x * .10, 2.08, .46)]); } this.snd('wind', .5); } else { b.to[k] = v * (k === 'lean' ? .95 : 1.1); this.snd('lead', v); }
        while (t < win) { t += this.dt; if (isP(d) && b.punch) { b.punch.l = ss(0, .3, t); b.punch.u = ss(.3, .5, t); } if (!this.seen[d] && t > .2 && !this.hint) this.show(d); if (this.want.reply === d) { ok = true; break; } if (this.want.reply && this.real - this.want.at > .3) break; yield; }
        this.hint = null; this.want = null; this.call(null); if (ok) { this.seen[d] = true; this.stats.clean++; if (t > win * .72) this.stats.close++; this.glow = 1; this.snd('match', i); if (isP(d)) { yield* this.wait(.13); this.clash(d); } yield* this.wait(isP(d) ? .42 : .26); b.to[k] = 0; if (b.punch) { const p = b.punch; this.fork(this.over(.3, k => { p.back = k; if (k >= 1 && b.punch === p) b.punch = null; })); } yield* this.wait(.30 - i * .02); }
        else { b.to[k] = 0; b.punch = null; yield* this.wait(.05); yield* this.flick(d === 'right' ? 'L' : 'R'); i--; if (this.state !== 'run') return; yield* this.wait(.3); }
      }
    }
    /** Its blow and mine meet in the middle of the wall. */
    clash(d) { const s = PUNCH[d], p = (this.fist[s] || { w: this.mark({ k: d, s, meet: true }) }).w; this.ripple(p.x, p.y, .8, .012); this.n.puff(p.x, p.y - .05, 26, .8); this.shake = .4; this.stop = .05; this.snd('meet'); }
    *flick(s) { const b = this.foe; b.punch = { s, kind: 'hook', l: 0, u: 0, back: 0, at: this.track(b, 'hook', s === 'R' ? -1 : 1) }; const p = b.punch; this.snd('wind', .3); yield* this.over(.22, k => { p.l = k; }); this.snd('throw'); yield* this.over(.16, k => { p.u = k * .9; this.near_ = k * k; }); this.struck(s === 'L' ? 1 : -1); yield* this.wait(.2); this.fork(this.over(.3, k => { p.back = k; if (k >= 1 && b.punch === p) b.punch = null; })); }

    *fight(i) {
      const F = FIGHT[i], b = this.foe; b.sizeTo = F.size; this.browTo = F.king ? .75 : .45 + i * .2; this.smileTo = F.king ? 0 : .25; b.rate = 1.1 + i * .1; this.doorTo = Math.max(this.doorTo, i >= 2 ? .4 : 0); if (this.tired) this.tired = 0; yield* this.wait(i === 3 ? .25 : .35);
      this.got = 0; for (let go = 0; ; go++) { // a combination that broke off goes on where it stopped, after a shorter exchange
        for (let q = go ? Math.max(0, F.blows.length - 2) : 0; q < F.blows.length; q++) { yield* this.blow(F.blows[q], F, q); if (this.state !== 'run') return; yield* this.wait(Math.max(.05, .26 - i * .05)); }
        if (yield* this.opened(F, i)) return; // he did not hit back: it only grins and comes again
        this.smileTo = 1; this.snd('comeon'); yield* this.wait(.35); this.smileTo = .2;
      }
    }
    *blow(a, F) {
      const b = this.foe, more = a.win * this.ease, s = a.s === 'l' ? 'R' : 'L', dir = a.k === 'over' ? 'down' : a.s === 'l' ? 'right' : 'left', w = this.want = { dir, on: false, fight: true }, p = b.punch = { s, kind: a.k, l: 0, u: 0, back: 0, at: this.track(b, a.k, a.s === 'l' ? -1 : 1) }, first = !this.seen['a' + a.k + (a.k === 'hook' ? a.s : '')] && !F.king; this.snd('wind', a.load); this.side = a.s === 'l' ? -1 : 1; this.browTo = Math.max(this.brow, .7); this.smileTo = F.king ? 0 : .15;
      yield* this.over(a.load, k => { p.l = ss(0, .8, k); this.near_ = .10 * k; if (k > .3) w.on = true; if (k > .55) this.slowly(.55); });
      this.snd('throw'); this.scaleTo = this.scale = 1; yield* this.over(.10, k => { p.u = .40 * k * k; this.near_ = .1 + .25 * k; });
      let t = 0, ok = w.reply === dir, held = !ok && this.guard > 0 && w.reply === 'up' && this.real - this.guardAt > .3; if (held) yield* this.wait(.05); else if (!ok) { this.snd('slow'); this.slowly(.12); if (first || this.again) { this.show(dir); this.call(dir); } while (t < more) { t += this.dt; const k = t / more; p.u = .40 + .26 * k; this.near_ = .35 + .50 * k; w.left = 1 - k; if (w.reply === dir) { ok = true; break; } if (this.guard && this.real - this.guardAt > .10 && k > .22) { held = true; break; } if (w.reply && w.reply !== 'up' && this.real - w.at > .34) break; yield; } }
      this.hint = null; this.want = null; this.call(null); this.seen['a' + a.k + (a.k === 'hook' ? a.s : '')] = ok || !first; if (ok) { this.again = false; this.guards = 0; }
      if (held && ++this.guards <= 2) { // the guard takes it, but it pushes him back
        const u0 = p.u, n0 = this.near_; this.scaleTo = this.scale = 1; yield* this.over(.06, k => { p.u = mixf(u0, .78, k); this.near_ = mixf(n0, .95, k); }, true); this.stats.blocked++; this.bump = 1; this.stop = .05; this.shake = .75; this.kick.vp -= 2.6; this.kick.vr += this.side * 1.4; this.snd('block'); this.n.knock(this.side * .3, .5); this.n.puff(this.side * -.06, 1.95, 22, .6); navigator.vibrate?.(20); yield* this.wait(.12); this.fork(this.over(.28, k => { p.back = k; this.near_ = .95 * (1 - k) * (1 - k); if (k >= 1 && b.punch === p) b.punch = null; })); yield* this.wait(.42); return;
      }
      if (ok) { // it goes past the ear
        this.stats.clean++; const close = t > more * .68; if (close) { this.stats.close++; this.snd('close'); } this.me.hold = .42; this.me.at = this.real; const u0 = p.u, n0 = this.near_; this.snd('past', this.side); this.slowly(close ? .3 : .45); yield* this.over(.16, k => { p.u = mixf(u0, 1, k); this.near_ = n0 + .35 * Math.sin(k * 2.4); }, true); this.scaleTo = 1; b.hit.x = 0; this.n.knock(-this.side * .16, .3); this.shake = Math.max(this.shake, .22); if (a.last) return; yield* this.over(.10, () => { this.near_ *= .8; }); this.fork(this.over(.26, k => { p.back = k; if (k >= 1 && b.punch === p) b.punch = null; })); this.fork(this.over(.2, k => { this.near_ *= 1 - k; }));
      } else { this.scaleTo = this.scale = 1; const u0 = p.u, n0 = this.near_; yield* this.over(.07, k => { p.u = mixf(u0, .8, k); this.near_ = mixf(n0, 1.25, k); }, true); this.struck(this.side); yield* this.wait(.28); this.fork(this.over(.3, k => { p.back = k; this.near_ = 1.2 * (1 - k) * (1 - k); if (k >= 1 && b.punch === p) b.punch = null; })); yield* this.wait(.45); }
    }
    /** The way of its fist, given as places on the wall: from beside the head towards the player's face, larger and larger. Turned back through the lamp into the fighter's own space. */
    track(b, k, x) { const K = b === this.king, W = k === 'hook' ? [V(x * .84, 2.42, .02), V(x * .70, 2.34, .50), V(x * .36, 2.12, .66), V(x * .20, 2.02, .72)] : [V(x * (K ? .62 : .70 + .9 * Math.max(0, b.size - 1)), K ? 2.66 : 2.90, .02), V(x * (K ? .46 : .48), K ? 2.74 : 2.88, .40), V(x * .13, 2.42, .60), V(0, 1.95, .68)]; return this.places(b, W); }
    places(b, W) { return u => { const w = ShadowBoxer.path(W, u), R = b.root, L = this.n.lamp, z = R.position.z + w.z * R.scale.x, q = (L.z - z) / L.z; return V(L.x + (w.x - L.x) * q, L.y + (w.y - L.y) * q, z).sub(R.position).divideScalar(R.scale.x); }; }
    slowly(v) { this.scaleTo = v; }
    struck(side) {
      this.again = true; this.guards = 0;       this.stats.hit++; if (this.stage > 2 || this.lives > 1) this.lives--; this.black = 1; this.shake = 1; this.lostT = 0; const K = this.kick; K.vr += side * 5; K.vp -= 5; K.vx += -side * 3.4; this.n.knock(side * 1.1, 1.2); this.n.puff(side * -.1, 2.3, 24, .7); this.me.to = null; this.snd('struck'); this.smileTo = 1; this.stop = .06; navigator.vibrate?.(45);
      if (this.lives <= 0) { this.stats.downs++; this.go('floor'); this.snd('fall'); this.want = null; this.co = this.stands(); }
    }
    /** He is on one knee; it stands over him and waits. */
    *stands() { const b = this.foe; this.call(null); this.combo = null; yield* this.wait(.7); this.call('up');  if (b.punch) b.punch = null; this.near_ = 0; this.scaleTo = 1; b.to.wide = .75; b.to.lean = 0; this.browTo = .1; for (; ;) { this.smileTo = 1; yield* this.wait(1.1); b.to.tilt = .14; yield* this.wait(1.1); b.to.tilt = -.1; } }

    /** It has thrown itself off balance: the light runs round its head. Time for my own. */
    *opened(F, i) {
      const b = this.foe, last = !!F.king, C = F.combo, w = this.want = { dir: C[this.got], on: true, combo: true }; this.near_ = 0; this.guards = 0; b.punch = null; b.to.open = 1; b.to.lean = 0; this.browTo = -.25; this.smileTo = 0; this.n.w.halo.value.w = 0; this.snd('open'); this.combo = { list: C, at: this.got, t0: this.real, end: 0 }; const kind = (this.missed ? 1.3 : 1) * this.ease;
      for (let q = this.got; q < C.length; q++) {
        const c = C[q], end = q === C.length - 1, win = (q ? F.open * .72 : F.open) * kind; w.dir = c; w.reply = null; this.call(c); this.slowly(last ? .24 : .34); let t = 0, ok = this.next === c; while (!ok && t < win) { t += this.dt; if (!q) this.n.w.halo.value.w = ss(0, .25, t); this.combo.left = 1 - t / win; if (t > .3 && !this.hint && !this.seen['c' + c]) this.show(c); if (w.reply === c) { ok = true; break; } if (isP(w.reply)) { const s = PUNCH[w.reply]; w.reply = null; yield* this.till(() => !this.fist[s] || this.fist[s].t > .12, .3); this.softly(b, s); } yield; }
        this.hint = null; if (!ok) { this.want = null; this.call(null); this.combo.lost = true; this.combo.end = this.real; b.to.open = 0; this.scaleTo = 1; this.missed = true; yield* this.over(.2, k => { this.n.w.halo.value.w = Math.min(this.n.w.halo.value.w, 1 - k); }, true); return false; }
        this.seen['c' + c] = true; this.combo.at = this.got = q + 1; if (end) this.call(null); else this.call(C[q + 1]); this.slowly(last && end ? .35 : .7); const f = () => this.fist[PUNCH[c]]; yield* this.till(() => f() && f().k === c && f().t > .115, .6); if (f()) f().big = end ? last ? 2 : 1 : .5; this.lands(b, c, end, last, q); if (!end) { yield* this.wait(.10, true); b.to.tilt = 0; }
      }
      this.want = null; this.missed = false; this.combo.end = this.real; this.n.w.halo.value.w = 0; this.wink = 0; this.eyesTo = .16; this.slowly(last ? .16 : .3); yield* this.wait(last ? .95 : .4, true); this.scaleTo = 1; yield* this.wait(last ? .3 : .34); b.to.tilt = 0; b.to.open = 0; if (!last) { this.eyesTo = 1; b.beat = 1.4; yield* this.wait(.3); } return true;
    }
    /** A punch of his goes through the shadow into the wall: the last one of a combination as hard as all the others together. */
    lands(b, c, end, last, q) {
      const p = (this.fist[PUNCH[c]] || { w: this.mark({ k: c, s: PUNCH[c] }) }).w, k = end ? last ? 1.5 : 1 : .55, d = PUNCH[c] === 'L' ? 1 : -1; this.stats.clean++; this.snd(end ? last ? 'final' : 'hit' : 'touch', q); b.hit.w = end ? 1 : .7; b.hit.x = d; this.ripple(p.x, p.y, k, end ? last ? .10 : .05 : .022); this.n.puff(p.x, p.y - .05, end ? last ? 90 : 55 : 20, end ? last ? 1.4 : 1.05 : .7); this.stop = end ? last ? .16 : .08 : .035; this.shake = end ? last ? 1 : .6 : .28; this.flash = end ? last ? 1 : .6 : .16; this.n.knock(.5 * d, end ? last ? 1 : .5 : .25); b.to.tilt = c === 'uppercut' ? -.1 : -.25 * d; navigator.vibrate?.(end ? last ? 60 : 25 : 12);
    }
    softly(b, s) { const p = this.fist[s] ? this.fist[s].w : this.at(b, 'head'); this.ripple(p.x, p.y, .3, .008); this.shake = Math.max(this.shake, .12); this.snd('soft'); }
    ripple(x, y, k, sh) { const R = this.n.w.rip.value; R.set(x, y, .02, k); this.shat = sh; }

    /** It stops, sinks into the bricks, and somebody else stands up out of them. */
    *turn() {
      const b = this.him, K = this.king, n = this.n; b.to.open = 0; b.to.arms = 0; b.to.pant = 1; b.to.bow = .35; this.eyesTo = .3; this.browTo = 0; this.tired = .6; this.snd('stops'); yield* this.wait(.55); this.eyesTo = 0; this.snd('grow'); this.n.knock(.25, 1.1); this.fork(this.over(1.5, k => { this.shat = Math.max(this.shat, .035 * Math.sin(Math.PI * k)); n.w.swell.value.z = .16 * Math.sin(Math.PI * k); }));
      b.sizeTo = .62; yield* this.over(.8, k => { b.sink = 2.3 * k * k; }); b.darkTo = b.dark = 0; b.sink = 0; b.size = b.sizeTo = 1; Object.assign(b.to, { arms: 1, pant: 0, bow: 0 }); this.foe = K; K.dark = 0; K.darkTo = 1; K.size = .86; K.sizeTo = FIGHT[3].size; K.to.arms = 0; K.to.look = .5; K.to.bow = .5; K.to.lead = 0; K.snap(); K.sink = 2.9; n.lampTo = 1; this.dreamTo = .22; this.snd('roarFar'); yield* this.over(1.55, k => { K.sink = 2.9 * Math.pow(1 - k, 2.2); }); K.sink = 0; K.to.bow = 0; K.to.rise = 1; this.beltTo = .75; this.snd('king'); yield* this.wait(.62); K.to.look = 0; yield* this.wait(.2); this.zoomTo = .6; this.blinkAt = 9; this.eyesTo = 1; this.browTo = .3; K.to.arms = 1; yield* this.wait(.75); this.zoomTo = 0; K.to.rise = 0; K.to.lead = 1; this.browTo = .8; this.tired = 0; this.snd('ready'); yield* this.wait(.45);
    }

    /** The champion lowers his gloves, bows, and lifts the hero's arm. The wall is full of shadows. Then the lamp clicks. */
    *dream() {
      const K = this.king, b = this.him, n = this.n; this.ended = true; this.tired = .5; Object.assign(K.to, { open: 0, tilt: 0, arms: 0, lead: 0, rise: .6 }); this.eyesTo = 1; this.browTo = -.12; this.smileTo = .0; this.snd('calm'); this.dreamTo = .45; yield* this.wait(.85); this.eyesTo = .0; K.to.bow = 1; this.snd('bow'); yield* this.wait(1.0); K.to.bow = 0; this.eyesTo = 1; this.smileTo = .55;
      // the crowned one goes back into the bricks, and where he stood stands the lion, tall, with the belt round his waist: nobody else on the wall
      this.foe = b; b.x0 = b.xTo = .10; b.size = 1.02; b.sizeTo = 1.15; this.back = 1; b.dark = 0; b.darkTo = 0; K.darkTo = 0; b.sink = 0; Object.assign(b.to, { arms: 0, lead: 0, bow: .2, pant: 0, lean: 0, duck: 0, open: 0, wide: 0, tilt: 0, look: 0 }); b.snap(); b.punch = null; b.beat = 0; this.gloveS = this.gloveTo = 1; yield* this.wait(.2); b.darkTo = 1; yield* this.wait(.55);
      // one hand on the hip, the other glove goes up, and his own real one with it
      let up = 0; const sh = b.pup.rp['UpperArm.L'], hold = () => { const q = ss(0, 1, up), a = mixf(2.75, .22, q); b.hold.L.p.set(sh.x + .02 + Math.sin(a) * .555, sh.y + .05 + Math.cos(a) * .555, .10 + .16 * Math.sin(Math.PI * q)); }; b.hold.L = { w: 0, p: V(), pole: V(1, -.1, -.1), dir: V(-.10, 1, 0), sh: 1 }; b.hold.R = { w: 0, p: V(-.300, b.pup.rp.Hips.y + .05, .13), pole: V(-1, .15, -.25), dir: V(.45, -1, .1), sh: 0 };
      this.fork((function* () { for (; ;) { if (b.hold.L) hold(); yield; } })()); b.to.bow = 0; yield* this.over(.5, k => { b.hold.L.w = b.hold.R.w = ss(0, 1, k); }); this.snd('raise'); this.upTo = 1; this.tired = 1; this.fork(this.over(.95, k => { up = k; })); yield* this.wait(.38); n.crowdM.visible = n.confM.visible = true; this.crowdTo = 1; this.dreamTo = 1; this.snd('crowd'); b.to.rise = 1; this.shake = .3; yield* this.wait(1.2); for (let i = 0; i < 5; i++) { this.flash = .35 + .3 * n.rnd(); this.snd('camera'); yield* this.wait(.2 + .42 * n.rnd()); } yield* this.wait(.45);
      // click
      this.snd('clickOff'); n.lampTo = 0; n.lampOn = .0; this.eyesTo = this.eyesOn = 0; yield* this.wait(.1); n.crowdM.visible = n.confM.visible = false; this.crowdTo = 0; n.cu.up.value = 0; this.dreamTo = 0; n.u.dream.value = 0; this.upTo = 0; this.back = 0; this.forks.length = 0; K.dark = K.darkTo = 0; b.hold.L = b.hold.R = null; this.beltTo = 0; n.w.belt.value.w = 0; Object.assign(b.to, { arms: 0, pant: 1, bow: .22, rise: 0, lead: 0, look: 0 }); b.x0 = b.xTo = 0; b.size = b.sizeTo = .74; b.beat = 0; this.gloveS = this.gloveTo = .7; this.foe = b; this.tired = 1; b.snap(); this.doorTo = .85; this.n.w.door.value = .5; yield* this.wait(.95); this.snd('clickOn'); n.lampTo = .82; n.flick = .3; yield* this.wait(1.45);
      // somebody has been standing there
      this.panTo = 1; this.panK = 1.15; yield* this.wait(.5); b.to.look = 1.25; yield* this.wait(1.1); const m = this.man; m.to.bow = .32; yield* this.wait(.5); m.to.bow = 0; yield* this.wait(.45); this.snd('steps'); yield* this.over(.5, k => { m.root.rotation.y = 1.42 * ss(0, 1, k); }); m.walk = 1; this.fork(this.over(2.6, k => { m.xTo = m.x0 = this.manX + 1.75 * k * (.5 + .5 * k) * 1.25; })); yield* this.wait(1.35); this.snd('door'); this.doorTo = 0; this.snd('end'); this.panTo = .16; this.panK = .8; b.to.look = 0; yield* this.wait(.9); this.fadeTo = .42; this.go('won'); this.ended = false; this.o.onEnd?.({ lives: this.lives, stats: this.stats }); for (; ;) yield;
    }

    // ---------------------------------------------------------------- each frame, dt = real seconds
    frame(dt) {
      dt = Math.min(dt, .05); this.real += dt; this.dt = dt; let g = dt; if (this.stop > 0) { this.stop -= dt; g *= .04; } this.scale += (this.scaleTo - this.scale) * (1 - Math.exp(-dt * (this.scaleTo < this.scale ? 16 : 9))); g *= this.scale; this.g = g; this.t += g; this.st += dt; if (this.hint) this.hint.t += dt;
      if (this.state === 'intro') { const n = this.n; if (this.real < .55) n.lampTo = n.lampOn = 0; else if (!this.lit) { this.lit = true; n.lampTo = 1; n.flick = .25; this.snd('clickOn'); } } else { if (this.co) this.co.next(); this.forks = this.forks.filter(f => !f.next().done); }
      this.shadows(dt, g); this.self(dt, g); this.air(dt, g);
    }
    /** A place on the wall (metres): the head or a fist of a shadow. */
    at(b, what, s) { const p = what === 'head' ? b.head(0, .06, .05) : b.body.bone['Hand.' + s].getWorldPosition(V()); return this.n.cast(p, {}); }
    /** A point given in the rest pose, carried by a bone, in the world. */
    on(b, bone, x, y, z) { const P = b.pup.rp[bone]; return b.body.bone[bone].localToWorld(V(x - P.x, y - P.y, z - P.z)); }
    shadows(dt, g) {
      const n = this.n, e = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)), L = n.lamp0; this.gloveS = e(this.gloveS, this.gloveTo, 5);
      for (const b of [this.him, this.king, this.man]) {
        b.size = e(b.size, b.sizeTo, 3.2); b.x0 = b === this.man ? b.x0 : e(b.x0, b.xTo, 2.6); b.dark = e(b.dark, b.darkTo, 5); const man = b === this.man; if (man) b.dark = n.w.door.value > .01 ? 1 : 0; b.root.visible = b.dark > .01; if (!b.root.visible) continue;
        const near = b === this.foe ? this.near_ : 0, z = man ? .7 : BACK + near * .34, k = L.z / (L.z - z), wx = man ? b.x0 : b.x0; b.root.position.set(L.x + (wx - L.x) / k, -(b.sink || 0), z); b.root.scale.setScalar(b.size * (man ? 1.12 : 1) * (1 + near * .10)); if (b.body.tone) b.body.tone.set(man ? 0 : .985 * b.dark, man ? 0 : b.dark, man ? 1 : 0);
        const P = b.punch; for (const s of ['L', 'R']) { const on = P && P.s === s && (P.kind === 'hook' || P.kind === 'over') && !man; b.fist[s] = (b === this.him ? this.gloveS : 1) * (1 + (on ? .22 * (P.l || 0) * (1 - (P.back || 0)) + near * 2.3 : P && P.s === s && P.kind === 'jab' ? .5 * (P.u || 0) * (1 - (P.back || 0)) : 0)); }
        if (b.walk) this.walkPose(b, g); b.update(g); b.root.updateMatrixWorld(true);
      }
      n.u.armSoft.value = clamp(this.near_ * .45); n.u.near.value = clamp(this.near_ * 1.5);
      // the eyes
      const f = this.foe, K = f === this.king, w = n.w; for (const k of ['eyesOn', 'brow', 'smile', 'gaze']) { const to = { eyesOn: this.eyesTo, brow: this.browTo, smile: this.smileTo, gaze: this.gazeTo }[k]; this[k] = e(this[k], to, k === 'eyesOn' ? 9 : 10); }
      this.blinkAt -= g; let bl = 1; if (this.blinkAt < .16) bl = Math.abs(this.blinkAt - .08) / .08; if (this.blinkAt < 0) this.blinkAt = 1.8 + n.rnd() * 2.6; const op = this.eyesOn * clamp(bl), hx = K ? .056 : .066, hy = K ? .058 : .034; [['e0', -1], ['e1', 1]].forEach(([q, x]) => { const p = n.cast(f.head(x * hx, hy, K ? .06 : .11), {}), wk = x < 0 ? 1 : 1 - this.wink; w[q].value.set(p.x, p.y, op > .02 && f.dark > .3 ? .062 * p.k * f.size * (K ? .94 : 1) : 0, .92 * op * wk * (1 - .12 * this.smile)); }); w.grinK.value = K ? 0 : 1; w.eyeC.value.set(this.brow, this.smile * .62, clamp(this.eyesOn * 1.6) * clamp(n.lampOn * 1.3), this.gaze);
      { const p = this.at(f, 'head'), h = w.halo.value; h.x = p.x; h.y = p.y; h.z = .62 + .05 * Math.sin(this.real * 6.5); }
      { const B = f.root, W = f.pup.rp, hy = W.Hips.y + .085, a = n.cast(this.on(f, 'Spine', -.1, hy, .12), {}), c = n.cast(this.on(f, 'Spine', .1, hy, .12), {}), x = c.x - a.x, y = c.y - a.y, l = Math.hypot(x, y) || 1; this.belt = e(this.belt || 0, this.beltTo || 0, 5); w.belt.value.set((a.x + c.x) / 2, (a.y + c.y) / 2, Math.max(l / .2, .84 * a.k * B.scale.x) * (K ? .185 : .172), this.belt * (K ? .8 : 1) * clamp(f.dark * 1.6 - .6) * clamp(n.lampOn)); w.beltA.value.set(x / l, y / l); }
      { const K = this.king, k = K.dark; if (k > .01) { const y = K.pup.rp.Crown.y + .012, a = n.cast(this.on(K, 'Crown', -.1, y, .06), {}), c = n.cast(this.on(K, 'Crown', .1, y, .06), {}), x = c.x - a.x, q = c.y - a.y, l = Math.hypot(x, q) || 1; w.crown.value.set((a.x + c.x) / 2, (a.y + c.y) / 2, l / .2 * .120, .8 * clamp(k * 1.6 - .6) * clamp(n.lampOn)); w.crownA.value.set(x / l, q / l); } else w.crown.value.w = 0; } n.u.crowdK.value = clamp(n.cu.up.value * 3);
      const R = w.rip.value; if (R.w > .002) { R.z += g * 1.9 + dt * .25; R.w *= Math.exp(-(g * 2.6 + dt * 1.5)); } this.shat = (this.shat || 0) * Math.exp(-(g * 4.2 + dt * .6)); w.shat.value = this.shat; const S = w.swell.value; S.x = .05; S.y = 2; S.w = 1.15; if (this.state === 'run' && this.stage > 2 && !this.ended) S.z += ((.018 + .02 * (this.stage === 7)) * Math.sin(this.t * 1.7) - S.z) * (1 - Math.exp(-dt * 3));
    }
    walkPose(b, g) { b.wp_ = (b.wp_ || 0) + g * 5.6; const a = b.wp_, P = b.pup, W = P.write; if (!b.walks) { b.walks = true; P.write = p => { if (b.walk) { const c = b.wp_; for (const [s, o] of [['L', 0], ['R', Math.PI]]) { const F = p['F' + s], q = c + o; F.p.x *= .45; F.p.z = Math.sin(q) * .25; F.p.y = P.rp['Foot.' + s].y + Math.max(0, Math.cos(q)) * .09; F.q.setFromAxisAngle(V(1, 0, 0), .35 * Math.max(0, -Math.sin(q)) * 1 - .2 * Math.max(0, Math.sin(q))); P.aim[s].p.z += -Math.sin(q) * .2; P.aim[s].p.y += .03; } p.hip.y -= .02 + .015 * Math.cos(c * 2); } W.call(P, p); }; } }

    /** His own head and arms. */
    self(dt, g) {
      const m = this.me, L = this.n, to = m.to, tx = to === 'left' ? -.40 : to === 'right' ? .40 : 0, ty = to === 'down' ? -.52 : to ? -.07 : 0, w = to ? 17 : 8.5, z = to ? .8 : .95, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, K = this.kick; for (let i = 0; i < n; i++) { m.vx += h * (w * w * (tx - m.x) - 2 * z * w * m.vx); m.vy += h * (w * w * (ty - m.y) - 2 * z * w * m.vy); m.x += h * m.vx; m.y += h * m.vy; for (const q of 'prx') { K['v' + q] += h * (-150 * K[q] - 11 * K['v' + q]); K[q] += h * K['v' + q]; } }
      if (to && this.real - m.at > m.hold) m.to = null; const e = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)), R = this.real; this.down = e(this.down, this.state === 'floor' ? 1 : 0, this.state === 'floor' ? 4.5 : 5); this.shake *= Math.exp(-dt * 6); this.pan = e(this.pan, this.panTo, this.panK); this.tiredV = e(this.tiredV || 0, this.tired, 5); this.up = e(this.up, this.upTo, this.upTo ? 3.2 : 9); const D = this.down, sh = this.shake * .018, br = Math.sin(R * (this.tired ? 5.2 : 2.1)) * (.005 + .006 * this.tiredV), A = {}; let go = 0; for (const s of ['L', 'R']) { const J = this.fist[s]; if (J) { J.t += dt * (this.scale < .3 && J.t > .12 && (J.big || 0) >= 1 ? .4 : 1); if (J.t > .62) this.fist[s] = null; } A[s] = J ? J.t < .115 ? Math.pow(J.t / .115, 1.7) : 1 - ss(.19, .54, J.t) : 0; go = Math.max(go, A[s]); } if (this.next) this.throws(this.next); this.gd = e(this.gd, this.guard && this.state === 'run' && !this.ended ? 1 : 0, 20); this.bump *= Math.exp(-dt * 7);
      const pn = ss(0, 1, this.pan); this.push = e(this.push || 0, (this.want && this.want.combo ? .14 : 0) + (this.stage >= 7 && !this.ended ? -.05 : 0), 4);
      this.rig.position.set(EYE.x + m.x + K.x * .05 + Math.sin(R * .8) * .01 + Math.sin(R * 71) * sh + pn * .72 + .17 * (this.bk || 0), EYE.y + m.y + br + Math.sin(R * 83) * sh - D * .78, EYE.z + .95 * (this.bk = e(this.bk || 0, this.back, 2)) - this.push - go * .20 + this.near_ * .07 + D * .1 - pn * .12); const look = LOOK.clone().add(V(m.x * .35 + pn * 1.30 + .17 * this.bk, m.y * .12 + D * .55 - pn * .22 + .62 * (this.zm = e(this.zm || 0, this.zoomTo, 5)), 0)); this.rig.lookAt(look); this.rig.rotateY(Math.PI); this.rig.rotateZ(-m.x * .16 + K.r * .05 + D * .07); this.rig.rotateX(K.p * .035);
      const fov = 58 - 19 * this.zm - 3 * clamp(1 - this.scale) + go * 2; this.cam.fov = this.fv = e(this.fv || 58, fov, 10); this.cam.updateProjectionMatrix(); this.rig.updateMatrixWorld(true);
      this.gloves(dt, A, D, br, m.vx * .010);
    }
    /** Where his gloves are, in the camera's space (metres; x to the right, y up, -z into the picture): wrist, way of the hand, way of the elbow. The shoulders stay under the picture and follow when a fist goes far. */
    gloves(dt, A, D, br, lag) {
      const m = this.me, R = this.real, T_ = this.tiredV, me = this.me_, B = this.own, P = me.pose, S = ARM.S, O = V(.13 * (A.R - A.L), ARM.y + .10 * Math.max(A.L, A.R), ARM.z), W = {}, bob = Math.sin(this.t * 5.2) * .005 * (1 - T_), up = ss(0, 1, this.up); let pull = V();
      for (const s of ['L', 'R']) {
        const x = s === 'L' ? -1 : 1, k = A[s], o = A[s === 'L' ? 'R' : 'L'], f = this.fist[s], G = this.gd * (1 - k), H = ARM.home, p = V(x * H[0] - lag * .9, H[1] + bob * (s === 'L' ? 1 : .7) + br * .6 + Math.abs(m.x) * .05 * (m.x * x > 0 ? 1 : -.3) - m.y * .05 + .004 * Math.sin(R * 1.7 + x), H[2] + (s === 'L' ? -.03 : 0)), d = V(-x * .20, .86, -.50), e = V(x * 1.4, -.55, .05); let roll = 1 - .55 * G;
        p.y -= .115 * T_ + .30 * D * (s === 'R' ? .30 : 1); d.lerp(V(-x * .10, .62, -.78), T_ * .7); p.y -= .03 * o; p.z += .03 * o; p.x += x * .02 * o;
        if (G > .001) { p.lerp(V(x * .108, -.185 - .03 * this.bump + .006 * x, -.80 + .08 * this.bump - .012 * x), G); d.lerp(V(-x * .10, 1, -.10), G); e.lerp(V(x * .5, -1, 0), G); }
        if (k > 0) {
          const F = BLOW[f ? f.k : 'jab'], q = k * (1 - k) * 4, b = F.by; if (f && f.t < .115) f.w.copy(this.mark(f)); const c = this.cam.worldToLocal((f ? f.w : this.mark({ k: 'jab', s })).clone()); c.multiplyScalar((F.p[2] - .07) / c.z); const fd = V(x * F.d[0], F.d[1], F.d[2]).normalize(), way = c.clone().sub(O).sub(V(x * me.rp['UpperArm.L'].x * S * .9, 0, 0)).normalize(); fd.lerp(way, F.w).normalize(); // the middle of the glove stands on the spot he looks at, seen from his eye
          p.lerp(c.addScaledVector(fd, -GL), k); p.x += x * b[0] * q; p.y += b[1] * q; p.z += b[2] * q; d.normalize().lerp(fd, ss(0, .8, k)); e.lerp(V(x * F.e[0], F.e[1], F.e[2]), ss(0, .8, k)); roll = mixf(roll, F.roll, k);
        }
        if (s === 'R' && up > 0) { p.lerp(V(...ARM.up), up); d.normalize().lerp(V(-.05, 1, -.04), up); e.lerp(V(1, 0, .3), up); } if (s === 'L' && up > 0) { p.lerp(V(-.26, -1.9, -.80), Math.min(1, up * 1.3)); d.normalize().lerp(V(0, -1, -.2), up); e.lerp(V(-1, 0, .6), up); } // the other one hangs
        { const f2 = this.fist[s === 'L' ? 'R' : 'L']; if (f && f2) { const c = clamp(o * 3) * clamp(k * 2.6) * (f.t > f2.t ? 1 : .25); p.add(V(x * .115, -.165, .08).multiplyScalar(c)); } } // both on their way: the one that comes home goes under and outside
        d.normalize(); { const H = (this.was ||= {})[s] ||= { f: null, w: 0 }; if (f && f !== H.f && H.p) { H.p0 = H.p.clone(); H.d0 = H.d.clone(); H.b = f; } H.f = f; if (f && H.b === f && f.t < .08) { const q = 1 - ss(0, .08, f.t); p.lerp(H.p0, q); d.lerp(H.d0, q).normalize(); } H.p = p; H.d = d; } // a new blow starts where the hand is, not from home
        W[s] = { p, d, e, roll };
      }
      if (up > 0) O.lerp(V(ARM.up[0] - me.rp['UpperArm.L'].x * S * .9 + .07, ARM.up[1] - 1.0, ARM.up[2] + .06), up); // stands under the raised glove
      // a far fist takes the shoulders along
      const len = (me.arm[0] + me.arm[1]) * S * .965, sx = me.rp['UpperArm.L'].x * S; for (const s of ['L', 'R']) { const x = s === 'L' ? -1 : 1, a = O.clone().add(V(x * sx * .92, 0, 0)), v = W[s].p.clone().sub(a), far = v.length() - len * (s === 'R' && up > 0 ? mixf(1, .985, up) : 1); if (far > 0) { v.setLength(far * (1 - up)); if (v.lengthSq() > pull.lengthSq()) pull = v; } } pull.y *= .15; O.add(pull);
      const M = me.rp['UpperArm.L'], root = me.root; root.position.set(O.x, O.y - M.y * S, O.z + M.z * S); const tw = .30 * (A.R - A.L); P.hip.copy(me.rp.Hips); P.hq.identity(); P.nq.identity(); P.cq.setFromAxisAngle(V(0, 1, 0), tw);
      for (const s of ['L', 'R']) { const w = W[s], q = w.p.clone().sub(root.position).divideScalar(S); me.aim[s === 'L' ? 'L' : 'R'] = { p: V(-q.x, q.y, -q.z), w: 1, wpole: V(-w.e.x, w.e.y, -w.e.z), roll: w.roll, dir: V(-w.d.x, w.d.y, -w.d.z), dw: 1, sh: .5 * A[s] }; const t = B.tight; if (t) t[s] += (clamp(.30 + .7 * A[s] + .4 * this.gd + (s === 'R' ? .5 * up : 0) - .2 * T_) - t[s]) * (1 - Math.exp(-dt * 26)); }
      me.write(P); B.after(null, null, this.real); root.updateMatrixWorld(true);
    }
    air(dt, g) {
      const n = this.n, u = n.w, e = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)); n.frame(g * .85 + dt * .15); u.door.value = e(u.door.value, this.doorTo, 2.2); u.doorX.value = 1.28; n.u.dream.value = e(n.u.dream.value, this.dreamTo || 0, 2.4); n.cu.up.value = e(n.cu.up.value, this.crowdTo, 2.4); this.flash = Math.max(0, (this.flash || 0) - dt * 3.4); this.glow = Math.max(0, this.glow - dt * 2.2); u.flash.value = this.flash * .9 + this.glow * .22; u.eye.value.copy(this.cam.getWorldPosition(this._e ||= V())); n.w.moon.value = e(n.w.moon.value, 1 + .9 * (1 - n.lampOn), 4);
      const m = this.man; this.manX = 1.72; if (!m.walk) m.x0 = m.xTo = this.manX; m.to.arms = 0; m.to.lead = 0; m.beat = 0;
      const li = n.u.lampI.value, sd = 1 - .72 * clamp(this.near_), l = this.lights; l.lamp.position.copy(n.lamp); l.lamp.intensity = ARM.lamp * li * sd; l.wall.intensity = ARM.wall * li * (1 - .5 * clamp(this.near_)); l.moon.intensity = ARM.moon * (.75 + .25 * u.moon.value); l.air.intensity = ARM.air * (.35 + .65 * li); this.black = Math.max(0, this.black - dt * 2.1); this.lostT = (this.lostT ?? 9) + dt; this.fade = e(this.fade, this.state === 'won' ? .45 : 0, 2.2); n.nearM.rotation.z = Math.sin(this.t * .9) * .02 + n.sway.x * .05 + this.me.x * .1; n.nearM.position.x = -.205 - this.me.x * .16 - ss(0, 1, this.pan) * .3; n.nearU.a.value = .96;
    }
    draw() { const n = this.n; n.dustU.px.value = this.r.getPixelRatio() * (this.r.getSize(this._s ||= new T.Vector2()).y / 844); n.shade(); this.r.render(this.scene, this.cam); this.hud(); }

    // ---------------------------------------------------------------- over the picture: marks, not words
    hud() {
      const C = this.o.canvas2d; if (!C) return; const c = C.getContext('2d'), W = C.width, H = C.height, u = W / 390; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); const slow = clamp((1 - this.scale) * 1.2);
      const vg = c.createRadialGradient(W / 2, H * .42, W * .45, W / 2, H * .46, H * .66); vg.addColorStop(0, 'rgba(1,2,8,0)'); vg.addColorStop(1, `rgba(1,2,8,${.62 + .22 * slow})`); c.fillStyle = vg; c.fillRect(0, 0, W, H);
      if (this.near_ > .25 && this.side) { const k = ss(.25, 1.1, this.near_), x = W / 2 + this.side * W * .62, g = c.createRadialGradient(x, H * .40, W * .1, x, H * .40, H * .52); g.addColorStop(0, `rgba(2,3,10,${.62 * k})`); g.addColorStop(1, 'rgba(2,3,10,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
      if (this.black > 0) { c.fillStyle = `rgba(1,1,5,${clamp(this.black * 1.5 - .3) * .9})`; c.fillRect(0, 0, W, H); } if (this.down > .02) { c.fillStyle = `rgba(0,1,8,${this.down * .22})`; c.fillRect(0, 0, W, H); } if (this.fade > .01 && this.state === 'won') { c.fillStyle = `rgba(1,2,8,${this.fade})`; c.fillRect(0, 0, W, H); }
      if ((this.state === 'run' && !this.ended) || this.state === 'floor') { const a = this.state === 'run' && this.stage < 2 ? (this.stage === 1 ? ss(3.2, 4, 3.2) : 0) : 1; this.gl_ = (this.gl_ || 0) + (a - (this.gl_ || 0)) * (1 - Math.exp(-Math.min(.2, this.real - (this.gt_ || 0)) * 5)); this.gt_ = this.real; if (this.gl_ > .02) for (let i = 0; i < 3; i++) this.drawGlove(c, W / 2 + (i - 1) * 50 * u, (this.o.top || 0) * u + 40 * u, 19 * u, i < this.lives, i === this.lives ? this.lostT : 9, this.gl_); } else this.gl_ = 0;
      if (this.combo) this.drawCombo(c, W, H, u); if (this.lit && this.padOn) this.drawCall(c, W, H, u); if (this.hint) this.drawHint(c, W, H, u); const line = (s, y, z, o = 1, col = '#fff') => { c.save(); c.globalAlpha = o; c.font = `800 ${z * u}px system-ui, "Segoe UI", Arial, sans-serif`; c.textAlign = 'center'; const wd = c.measureText(s).width; if (wd > W * .88) c.font = `800 ${z * u * W * .88 / wd}px system-ui, "Segoe UI", Arial, sans-serif`; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 14 * u; c.fillStyle = col; c.fillText(s, W / 2, y); c.restore(); }, pulse = .72 + .28 * Math.sin(this.real * 4.2);
      if (this.state === 'intro') line(this.tx.go, H * .885, 22, pulse);  else if (this.state === 'won') { line(this.tx.won, H * .30, 29, ss(.35, 1.1, this.st), '#ffd9a0'); if (this.st > 1.6) line(this.tx.again, H * .885, 21, pulse * ss(1.6, 2.1, this.st)); }
    }
    drawGlove(c, x, y, s, on, lost, al = 1) {
      c.save(); c.translate(x, y); if (lost < .7) { const t = lost; c.save(); c.globalAlpha = al * (1 - t / .7); c.translate(t * 26 * s / 19, -t * 60 * s / 19 + t * t * 190 * s / 19); c.rotate(t * 2.6); this.glove(c, s, true); c.restore(); } c.globalAlpha = al * (on ? 1 : .34); if (on && lost > 8) c.scale(1 + .02 * Math.sin(this.real * 3 + x), 1 + .02 * Math.sin(this.real * 3 + x)); this.glove(c, s, on); c.restore();
    }
    glove(c, s, on) {
      const g = c.createLinearGradient(-s, -s, s * .8, s); if (on) { g.addColorStop(0, '#ff6a4d'); g.addColorStop(.4, '#d3202a'); g.addColorStop(1, '#7d0c14'); } else { g.addColorStop(0, '#39415a'); g.addColorStop(1, '#1c2233'); } c.shadowColor = 'rgba(0,0,0,.65)'; c.shadowBlur = s * .4; c.lineJoin = 'round'; c.lineWidth = s * .13; c.strokeStyle = on ? 'rgba(30,2,4,.85)' : 'rgba(150,165,200,.55)'; c.fillStyle = g;
      c.beginPath(); c.moveTo(-s * .5, s * .62); c.lineTo(-s * .56, s * .22); c.bezierCurveTo(-s * 1.06, -s * .08, -s * .92, -s * 1.12, -s * .02, -s * 1.12); c.bezierCurveTo(s * .98, -s * 1.12, s * .98, -s * .1, s * .5, s * .26); c.lineTo(s * .46, s * .62); c.closePath(); c.fill(); c.shadowBlur = 0; c.stroke(); c.beginPath(); c.moveTo(-s * .60, -s * .30); c.bezierCurveTo(-s * .1, -s * .34, s * .14, -s * .02, -s * .12, s * .16); c.bezierCurveTo(-s * .3, s * .28, -s * .5, s * .2, -s * .60, s * .10); c.stroke();
      if (on) { c.fillStyle = 'rgba(255,255,255,.34)'; c.beginPath(); c.ellipse(s * .12, -s * .78, s * .42, s * .15, .15, 0, 7); c.fill(); } c.fillStyle = on ? '#f3eee4' : '#4a536c'; c.beginPath(); c.rect(-s * .54, s * .60, s * 1.06, s * .40); c.fill(); c.lineWidth = s * .1; c.stroke();
    }
    /** The way out, shown in the picture: arrows that run ahead. The button for it glows on the pad. */
    drawHint(c, W, H, u) {
      const { k, t } = this.hint, D = { left: [-1, 0], right: [1, 0], down: [0, 1] }[k]; if (!D) return; const cy = H * .60, inn = ss(0, .14, t);
      c.save(); for (let i = 0; i < 3; i++) { const p = clamp(1 - Math.abs(((t * 2.2 - i * .28) % 1.2) - .35) * 2.2), q = (i - .4) * 38 * u; c.save(); c.translate(W / 2 + D[0] * (q + 14 * u), cy + D[1] * (q - 6 * u)); c.rotate(Math.atan2(D[1], D[0])); c.globalAlpha = inn * (.3 + .7 * p); c.strokeStyle = '#fff'; c.shadowColor = '#ff8a1e'; c.shadowBlur = 16 * u; c.lineWidth = 12 * u; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-11 * u, -32 * u); c.lineTo(15 * u, 0); c.lineTo(-11 * u, 32 * u); c.stroke(); c.restore(); } c.restore();
    }
    /** Rings of light run out from the button that is called for. */
    drawCall(c, W, H, u) { const S = (this.o.spots?.() || FightPad.spots(W / u, H / u)), p = S[this.lit]; if (!p || !FightPad.COLOUR[this.lit]) return; const col = FightPad.COLOUR[this.lit][0]; c.save(); for (let i = 0; i < 2; i++) { const q = (this.real * 1.15 + i * .5) % 1; c.globalAlpha = (1 - q) * .85; c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 10 * u; c.lineWidth = (4.5 - 3 * q) * u; c.beginPath(); c.arc(p.x * u, p.y * u, (p.r + 3 + 24 * q) * u, 0, 7); c.stroke(); } c.restore(); }
    /** The combination, one small fist after the other, in the colours of the buttons. */
    drawCombo(c, W, H, u) {
      const B = this.combo, n = B.list.length, out = B.end ? (this.real - B.end) / (B.lost ? .45 : .7) : 0; B.t = this.real - B.t0; if (out >= 1) { this.combo = null; return; } const y = H - 196 * u, gap = 41 * u, x0 = W / 2 - (n - 1) * gap / 2;
      for (let i = 0; i < n; i++) { const id = B.list[i], [a, b] = FightPad.COLOUR[id], done = i < B.at, now = i === B.at && !B.end, inn = ss(0, .16, B.t - i * .04), r = (now ? 20 + 1.2 * Math.sin(this.real * 9) : 15.5) * u * (.6 + .4 * inn) * (B.end && !B.lost ? 1 + .35 * out : 1); c.save(); c.globalAlpha = inn * (1 - out) * (done || now ? 1 : .62); c.translate(x0 + i * gap, y + (B.lost && !done ? 30 * u * out * out : 0)); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = done ? a : 'rgba(10,14,22,.86)'; c.shadowColor = done || now ? a : 'rgba(0,0,0,.8)'; c.shadowBlur = (done || now ? 14 : 6) * u; c.fill(); c.shadowBlur = 0; c.lineWidth = (now ? 2.6 : 1.8) * u; c.strokeStyle = a; c.stroke(); if (now) { c.lineWidth = 3.4 * u; c.strokeStyle = '#fff'; c.beginPath(); c.arc(0, 0, r + 3.6 * u, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(B.left ?? 1)); c.stroke(); } FightPad.glyph(c, id, 0, 0, r * 1.62, done ? '#0c1018' : a, u); c.restore(); }
    }
    /** Everybody gets there: after each fall there is more time. */
    get ease() { return Math.min(1.75, 1 + .25 * this.stats.downs); }
    get padOn() { return this.state === 'run' && !this.ended || this.state === 'floor'; }
    get key() { return null; }
    resize(w, h) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    dispose() { for (const b of [this.him, this.king, this.man]) b.dispose(); this.own.dispose(); for (const x of this.trash) x.dispose?.(); this.n.dispose(); this.scene.clear?.(); }
  }
  const make = async (o, breathe = () => new Promise(k => requestAnimationFrame(k))) => { const g = new ShadowGame({ ...o, later: true }); for (const _ of g.steps()) { void _; await breathe(); } return g; };
  window.ShadowGame = Object.assign(ShadowGame, { TEXT, FIGHT, LEAD, make });
})();

/* Sounds of the shadow game: a gym at night. Lamp hum, breath, heart, cloth, gloves in the air, brick; a drum that wakes with the shadow; far away a hall full of people; and a click after which there is nothing.
 * All worked out here, sample by sample; body, head, bell and clap are the game's own CC0 files.
 * ShadowSound.make(rate) -> { name: Float32Array } ; await ShadowSound.prepare() works them out in small pieces ; new ShadowSound(files, made) : unlock() on the first touch, play(cue, x), tick(game) every frame, mute(on), dispose().
 * ShadowSound.Score is what sounds by itself (heart, drum, beds): the page and mix.js use the same one. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, ex = (t, d) => Math.exp(-t / d), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, RATE = 24000;
  /** Works them out one after another, so that a page can breathe in between. */
  function* parts(R = RATE) {
    let s = 177; const rnd = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1, buf = (d, f) => { const a = new Float32Array(Math.ceil(d * R)), n = a.length; for (let i = 0; i < n; i++) a[i] = f(i / R, i / n, i); return a; }, noise = d => buf(d, rnd), env = (a, f) => { const n = a.length; for (let i = 0; i < n; i++) a[i] *= f(i / R, i / n); return a; };
    const sum = (...L) => { const o = new Float32Array(Math.max(...L.map(a => a.length))); for (const a of L) for (let i = 0; i < a.length; i++) o[i] += a[i]; return o; }, gain = (a, g) => { for (let i = 0; i < a.length; i++) a[i] *= g; return a; }, late = (a, d) => { const k = Math.round(d * R), o = new Float32Array(a.length + k); o.set(a, k); return o; }, norm = (a, p = 1) => { let m = 1e-9; for (const x of a) m = Math.max(m, Math.abs(x)); return gain(a, p / m); }, tidy = (a, t = .015) => { const n = Math.min(a.length, Math.round(t * R)); for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; return a; };
    const band = (a, f, q = 1) => { let u = 0, w = 0, A = 0, B = 0, C = 0; const n = a.length, o = new Float32Array(n), z = 1 / q, F = typeof f === 'function' ? f : () => f; for (let i = 0; i < n; i++) { if (i % 24 === 0) { const g = Math.tan(Math.PI * Math.min(.46, F(i / R, i / n) / R)); A = 1 / (1 + g * (g + z)); B = g * A; C = g * B; } const x = a[i] - w, y = A * u + B * x, v = w + B * u + C * x; u = 2 * y - u; w = 2 * v - w; o[i] = y * z; } return o; };
    const low = (a, f) => { const k = 1 - Math.exp(-TAU * f / R), o = new Float32Array(a.length); let y = 0; for (let i = 0; i < a.length; i++) o[i] = y += k * (a[i] - y); return o; }, high = (a, f) => { const y = low(a, f); for (let i = 0; i < a.length; i++) y[i] = a[i] - y[i]; return y; };
    const sub = (d, f0, f1, k, sw = .05, at = 400) => { let p = 0; return buf(d, t => { p += TAU * (f1 + (f0 - f1) * ex(t, sw)) / R; return Math.sin(p) * ex(t, k) * Math.min(1, t * at) * Math.min(1, (d - t) * 60); }); }, tone = (d, f, k, at = 500) => buf(d, t => Math.sin(TAU * f * t) * ex(t, k) * Math.min(1, t * at) * Math.min(1, (d - t) * 40)), strike = (d, L) => buf(d, t => L.reduce((q, [f, g, k]) => q + g * Math.sin(TAU * f * t) * ex(t, k), 0) * Math.min(1, t * 3000));
    /** Air pushed aside by something large (low) or quick (high). */
    const whoosh = (d, f0, f1, p = .55, q = 1.1) => { const a = noise(d), f = (t, u) => f0 + (f1 - f0) * Math.sin(Math.PI * Math.pow(u, p)); return env(sum(band(a, f, q), gain(band(a, (t, u) => f(t, u) * 2.2, .9), .35)), (t, u) => Math.sin(Math.PI * Math.pow(u, p)) ** 2); };
    const cloth = (d, n, f = 1000) => { const h = Array.from({ length: n }, (x, i) => (i + .3 + .3 * rnd()) / n * d), w = h.map(() => .75 + .25 * rnd()); return env(band(noise(d), f, .8), t => { let a = 0; for (let i = 0; i < n; i++) if (t > h[i]) a += w[i] * ex(t - h[i], .016) * Math.min(1, (t - h[i]) * 600); return a; }); };
    // a bare room with brick walls: a few hard early returns, a short dark tail
    const room = (a, wet = .35, tail = .7, dark = 2200) => { const L = [.0113, .0187, .0271, .0353, .0437, .0529].map(x => Math.round(x * R)), n = a.length + Math.round(tail * 1.4 * R), o = new Float32Array(n), D = L.map(m => new Float32Array(m)), G = L.map(m => Math.pow(10, -3 * m / R / tail)), z = new Float32Array(6), kd = 1 - Math.exp(-TAU * dark / R); for (let i = 0; i < n; i++) { const x = i < a.length ? a[i] : 0; let y = 0; for (let j = 0; j < 6; j++) y += D[j][i % L[j]]; y /= 3; let w = 0; for (let j = 0; j < 6; j++) { const v = D[j][i % L[j]]; z[j] += kd * (v - z[j]); w += v; D[j][i % L[j]] = x * .5 + (z[j] - y * .5) * G[j]; } o[i] = x + w * wet * .5; } return tidy(o, .08); };
    const grit = (d, n, f = 2600) => { const o = new Float32Array(Math.ceil(d * R)); for (let k = 0; k < n; k++) { const at = Math.floor(Math.pow((rnd() + 1) / 2, 1.7) * d * .92 * R), g = (.25 + .75 * Math.abs(rnd())) * (1 - at / o.length), q = f * (.6 + .8 * Math.abs(rnd())), m = Math.round(.018 * R); for (let i = 0; i < m && at + i < o.length; i++) o[at + i] += g * Math.sin(TAU * q * i / R) * ex(i / R, .0022) + g * .4 * rnd() * ex(i / R, .0015); } return o; };
    const loop = (a, x = .5) => { const n = Math.floor(R * x), m = a.length - n, o = a.slice(0, m); for (let i = 0; i < n; i++) { const k = i / n; o[i] = a[i] * Math.sqrt(k) + a[m + i] * Math.sqrt(1 - k); } return o; };
    const people = (d, bright = 1) => { const a = noise(d), b = noise(d), x = band(a, 560, .9), y = band(b, 1150, 1.1), z = band(a, 300, 1), w = high(b, 2600), m = low(noise(d), 5), m2 = low(noise(d), 9); return buf(d, (t, u, i) => (x[i] * .8 * (1 + 9 * m[i]) + y[i] * .55 * bright * (1 + 12 * m2[i]) + z[i] * .7 + w[i] * .10 * bright)); };
    const oneBreath = (o, i, g, f) => { const k = f || 1; return sum(gain(env(band(noise(o + i + .3), 1500 * k, .8), t => t < i ? Math.sin(Math.PI * t / i) ** 1.4 * .75 : 0), g), gain(env(band(noise(o + i + .3), (t) => (900 - 260 * cl((t - i) / o)) * k, .7), t => t > i + .1 ? Math.sin(Math.PI * Math.min(1, Math.pow((t - i - .1) / o, .6))) ** 1.3 : 0), g)); };
    const clack = (f = 1) => strike(.09, [[2150 * f, .5, .006], [3320 * f, .4, .004], [1240 * f, .6, .009], [410 * f, .5, .018]]), M = {};
    // ---- beds
    yield M; M.hum = loop(buf(3.5, t => { const w = 1 + .05 * Math.sin(TAU * .7 * t) + .03 * Math.sin(TAU * 1.9 * t); return (.55 * Math.sin(TAU * 100 * t) + .28 * Math.sin(TAU * 200 * t + 1) + .12 * Math.sin(TAU * 300 * t) + .10 * Math.sin(TAU * 500 * t + 2) + .05 * Math.sin(TAU * 700 * t)) * w; }), .5);
    yield M; M.night = loop(norm(sum(low(low(noise(5), 180), 260), gain(band(noise(5), 420, .7), .05))), 1); yield M; M.breath = norm(tidy(oneBreath(1.15, .75, 1), .05)); yield M; M.pant = norm(tidy(oneBreath(.52, .36, 1, 1.15), .04)); yield M; M.roar = loop(norm(low(people(6, .8), 1500)), 1.2); yield M; M.cheer = loop(norm(people(5, 1.3)), 1);
    // ---- the heart and the drum
    yield M; M.heart = norm(sum(sub(.34, 74, 44, .07, .03, 160), late(gain(sub(.3, 88, 52, .05, .025, 180), .62), .19))); yield M; M.tom = norm(sum(sub(.42, 142, 78, .13, .03), gain(env(band(noise(.05), 700, .8), t => ex(t, .009)), .5))); yield M; M.brush = norm(env(high(band(noise(.11), 3300, .7), 1200), (t, u) => Math.min(1, t * 160) * ex(t, .026))); yield M; M.thud = norm(room(sum(sub(.4, 96, 46, .12, .035), gain(env(band(noise(.05), 340, .8), t => ex(t, .012)), .7)), .3, .5, 900));
    // ---- mine
    yield M; M.jab = norm(sum(whoosh(.2, 420, 1700, .75), gain(late(env(high(band(noise(.13), 2400, .8), 900), (t, u) => Math.min(1, t * 120) * (1 - u) ** 2), .03), .7), gain(cloth(.18, 3), .25))); yield M; M.slip = norm(sum(gain(norm(cloth(.26, 5, 850)), .8), gain(whoosh(.26, 260, 700, .6), .8))); yield M; M.duck = norm(sum(gain(norm(cloth(.32, 6, 620)), .9), gain(whoosh(.34, 170, 460, .6), .9), late(gain(sub(.18, 90, 60, .05), .35), .13)));
    // ---- the shadow: no body, only air and stone
    yield M; M.lead = norm(room(whoosh(.34, 110, 420, .55, 1.3), .5, .6, 1200)); yield M; M.throw = norm(room(sum(whoosh(.36, 90, 520, .8, 1.0), sub(.4, 40, 74, .16, .1, 30)), .35, .5, 1500)); yield M; M.wind = (() => { let p = 0; const a = noise(1.3), b = band(a, (t, u) => 130 + 420 * u * u, 2.2); return norm(buf(1.3, (t, u, i) => { p += TAU * (38 + 46 * u * u) / R; return (Math.sin(p) * .8 + b[i] * 1.1) * u * u * (u > .96 ? (1 - u) / .04 : 1); })); })();
    yield M; M.slow = norm(sum(sub(1.2, 132, 33, .4, .28, 60), gain(env(whoosh(.8, 1500, 170, .4), () => 1), .5))); yield M; M.past = norm(room(sum(whoosh(.5, 120, 1150, .62, .8), gain(whoosh(.6, 60, 200, .5), 1.1)), .3, .6, 2600)); yield M; M.close = norm(sum(whoosh(.24, 2600, 5200, .5), gain(tone(.5, 1244.5, .09), .25), gain(tone(.5, 1866, .07), .15)));
    yield M; M.struckLow = norm(room(sum(sub(.9, 120, 32, .26, .05), gain(env(band(noise(.1), 260, .8), t => ex(t, .02)), 1.1)), .4, .8, 800)); yield M; M.ring = norm(env(sum(tone(1.5, 2960, .55), gain(tone(1.5, 2977, .5), .6)), t => Math.min(1, t * 8))); yield M; M.buzz = norm(env(buf(.5, t => Math.sign(Math.sin(TAU * 100 * t)) * .5 + .3 * Math.sin(TAU * 1700 * t) * Math.sign(Math.sin(TAU * 100 * t))), (t, u) => (Math.sin(t * 61) * Math.sin(t * 37.3) > .05 ? 1 : .06) * (1 - u)));
    yield M; M.hitLow = norm(room(sum(sub(.7, 150, 40, .18, .045), gain(env(band(noise(.09), 900, .7), t => ex(t, .012)), 1.0)), .4, .8, 1800)); yield M; M.grit = norm(room(high(grit(.9, 90), 700), .4, .5, 3500)); yield M; M.brick = norm(room(sum(grit(1.8, 200, 1700), gain(low(noise(1.8), 120), .4)), .4, .7, 2400)); env(M.brick, (t, u) => (1 - u) ** 1.2);
    yield M; M.final = norm(room(sum(sub(2.2, 190, 27, .7, .07), gain(env(band(noise(.16), 700, .7), t => ex(t, .028)), 1.2), gain(tone(1.8, 55, .8, 60), .3)), .5, 1.6, 1500)); yield M; M.open = norm(env(sum(tone(1.6, 311.1, .9, 6), gain(tone(1.6, 466.2, .8, 5), .6), gain(tone(1.6, 622.3, .6, 4), .3), gain(band(noise(1.6), 3100, 3), .10)), (t, u) => Math.min(1, t * 3) * (1 - u)));
    yield M; M.eyes = norm(room(sum(late(norm(strike(.12, [[720, .7, .012], [1090, .4, .008]]), .8), 0), late(norm(strike(.12, [[790, .7, .012], [1190, .4, .008]]), .7), .09), gain(sub(.9, 62, 47, .4, .2, 8), .8)), .55, .9, 1800)); yield M; M.wink = norm(room(strike(.4, [[987.8, .7, .09], [1975.5, .25, .05], [2963, .1, .03]]), .5, .8, 3000)); yield M; M.tapG = norm(sum(sub(.13, 210, 120, .03, .012), gain(env(band(noise(.05), 800, .7), t => ex(t, .008)), 1.2)));
    yield M; M.grow = (() => { const d = 2.5, a = low(noise(d), 90), g = grit(d, 330, 1500); let p = 0; return norm(buf(d, (t, u, i) => { p += TAU * (29 + 17 * u) / R; const e = Math.sin(Math.PI * Math.pow(u, 1.3)) ** 1.1; return (a[i] * 5 + Math.sin(p) * .9 + g[i] * .5) * e; })); })(); yield M; M.king = norm(room(sum(...[[55, 1, .9], [82.4, .7, .9], [110, .6, .7], [164.8, .4, .6], [220, .25, .5], [277.2, .16, .4]].map(([f, g, k]) => gain(tone(2.6, f, k, 26), g)), gain(sub(1, 90, 40, .3, .05), .8)), .55, 1.8, 1600));
    yield M; M.raise = norm(sum(...[[110, .0], [164.8, .12], [220, .26], [277.2, .42], [329.6, .58], [440, .74]].map(([f, d], i) => late(env(sum(tone(3.4 - d, f, 1.5, 5), gain(tone(3.4 - d, f * 1.004, 1.5, 5), .7), gain(tone(3.4 - d, f * 2, .9, 5), .22)), (t, u) => (1 - u)), d)))); yield M; M.whistle = norm(sum(...[.1, .72, 1.5].map((d, i) => late(buf(.42, (t, u) => Math.sin(TAU * (1900 + 160 * i) * t + 9 * Math.sin(Math.PI * u * (1 + i % 2))) * Math.sin(Math.PI * u) ** .6 * .6), d))));
    yield M; M.pop = norm(sum(env(high(noise(.07), 1800), t => ex(t, .007)), gain(tone(.35, 5200, .05), .10))); yield M; M.clack = norm(room(sum(clack(1), late(gain(clack(.8), .6), .034)), .35, .55, 3500)); yield M; M.step = norm(room(sum(sub(.2, 88, 52, .045, .02), gain(env(band(noise(.09), 520, .8), t => ex(t, .016)), .8), late(gain(env(band(noise(.05), 900, .8), t => ex(t, .01)), .3), .07)), .5, .9, 1100)); yield M; M.creak = norm(env(buf(.6, (t, u) => { const f = 210 + 90 * Math.sin(u * 5) + 40 * u; return Math.sign(Math.sin(TAU * f * t)) * .3 + Math.sin(TAU * f * 2.01 * t) * .4; }), (t, u) => Math.sin(Math.PI * u) ** 2 * (.6 + .4 * Math.sin(t * 90)))); M.creak = norm(low(M.creak, 1300)); yield M; M.latch = norm(room(sum(gain(sub(.2, 120, 70, .05, .02), .8), gain(clack(.55), .7)), .5, .8, 1500));
    yield M; M.last = norm(room(sum(...[[220, 0, 1], [329.6, .02, .7], [440, .5, .7], [554.4, .52, .45]].map(([f, d, g]) => late(gain(env(sum(tone(3.2, f, 1.0, 60), gain(tone(3.2, f * 2, .5, 60), .2)), (t, u) => 1 - u), g), d))), .5, 1.6, 1800));
    return M;
  }
  const make = R => { let m; const g = parts(R); for (let x = g.next(); ; x = g.next()) { m = x.value; if (x.done) return m; } }, prepare = async (breathe = () => new Promise(k => setTimeout(k, 0))) => { const g = parts(RATE); let t = Date.now(); for (let x = g.next(); ; x = g.next()) { if (x.done) return x.value; if (Date.now() - t > 24) { await breathe(); t = Date.now(); } } };
  /** [name, loudness, seconds later, speed] ; dry sounds are heard even in slow time as they are */
  const CUES = {
    start: () => [['clack', .5], ['slip', .3, .1]], slip: () => [['slip', .42]], duck: () => [['duck', .5]], jab: () => [['jab', .6]], block: () => [['tapG', .9], ['thud', .95], ['hitLow', .35, .01], ['breath', .22, .12, 1.3]], touch: x => [['tapG', .8, 0, [1, 1.1, 1.2][x] || 1], ['hitLow', .5], ['grit', .22, .02]], soft: () => [['tapG', .45, 0, .85]], still: () => [['breath', .30, .1, .9]], eyes: () => [['eyes', .75]], wink: () => [['wink', .5]], comeon: () => [['tapG', .55], ['tapG', .7, .17, .92]], lead: () => [['lead', .8]], match: x => [['tom', .75, 0, [1, 1.122, 1.335, 1.498, 1.782][x] || 1], ['thud', .45]], wind: x => [['wind', .75, 0, 1.3 / Math.max(.3, x || 1)]], throw: () => [['throw', .8]], slow: () => [['slow', .55]], past: () => [['past', .85]], close: () => [['close', .35]], struck: () => [['body', .9], ['struckLow', 1], ['ring', .16, .05], ['buzz', .20, .08], ['grit', .35, .1]], meet: () => [['hitLow', .8], ['grit', .4, .03]],
    open: () => [['open', .34]], hit: () => [['head', .8], ['hitLow', 1], ['grit', .55, .04]], final: () => [['head', 1.1], ['body', 1, .01], ['final', 1.3], ['brick', .7, .08]], stops: () => [['breath', .4, .1, 1.1]], grow: () => [['grow', .62]], king: () => [['king', .8]], roarFar: () => [], ready: () => [['bell', .20]], calm: () => [['breath', .3, .2]], bow: () => [['slip', .35, .1, .7]], raise: () => [['raise', .62], ['slip', .3]], crowd: () => [['final', .5], ['clap', .75, .1], ['whistle', .10, .5], ['clap', .6, 1.7, .95], ['whistle', .08, 2.1, 1.12]], camera: () => [['pop', .22]], clickOff: () => [['clack', .8]], clickOn: () => [['clack', .7], ['buzz', .10, .03]], steps: () => [['step', .55, .15], ['step', .50, .67], ['step', .42, 1.19], ['creak', .10, 1.3], ['step', .33, 1.71], ['step', .24, 2.2], ['step', .15, 2.7]], door: () => [['latch', .28, 1.0]], end: () => [['last', .34, .5]], fall: () => [['struckLow', .8, .15], ['thud', .8, .35], ['duck', .5, .2]], up: () => [['slip', .4], ['breath', .3, 0, 1.3], ['clack', .1]],
  };
  const MIX = { mine: ['jab', 'slip', 'duck', 'breath', 'pant', 'clack', 'ring'] };
  /** What sounds by itself. frame(t, g) -> { one: [[name, gain, delay, rate]], bed: { name: gain }, cut } ; g: { stage, state, scale, lamp, dream, crowd, ended, dark } */
  const BPM = [66, 72, 84, 92, 98, 106, 60, 116, 64];
  class Score {
    constructor() { this.next = .3; this.k = 0; this.br = .6; }
    frame(t, g) {
      const one = [], play = g.state === 'run', st = g.stage, calm = g.state === 'intro' || g.state === 'won', silent = g.lamp < .3; while (t >= this.br) { const tired = play && (st === 6 || st === 8 && g.dream < .3) || g.state === 'floor'; if (!(g.dream > .5)) one.push([tired ? 'pant' : 'breath', (tired ? .30 : .13) * (silent ? 1.25 : 1), 0, 1]); this.br = t + (tired ? 1.02 : 2.75); }
      while (t >= this.next) {
        const beat = this.k % 4, bpm = calm ? 58 : g.state === 'floor' ? 54 : BPM[st] || 70, slow = g.scale < .7, half = 30 / bpm * (slow ? 1.9 : 1), fight = play && !g.ended && st >= 3 && st !== 6, lead = play && st === 2; if (beat === 0 && !(g.dream > .6)) one.push(['heart', fight ? .75 : .46, 0, 1]);
        if (!slow) { if (fight) { if (this.k % 2 === 1) one.push(['brush', .10 + .03 * (st - 3), 0, 1]); if (beat === 2) one.push(['tom', .30 + .04 * (st - 3), 0, .75]); if (st >= 5 && beat === 3) one.push(['tom', .20, half * .5, .9]); if (st === 7) { if (beat === 1) one.push(['tom', .24, 0, .62]); if (this.k % 8 === 6) one.push(['tom', .26, half * .5, 1.05]); } } else if (lead && this.k % 2 === 1) one.push(['brush', .06, 0, 1]); }
        this.k++; this.next = Math.max(this.next + half, t - .05);
      }
      const L = g.lamp, dull = g.scale < .6 ? 1 : 0; return { one, bed: { hum: .030 * L * (1 + .5 * dull), night: .10, roar: silent ? 0 : cl(g.dream) * (st >= 6 || st === undefined ? 1 : 0) * .42, cheer: silent ? 0 : cl(g.crowd) * 1.0 }, dull: dull ? 420 + 900 * cl(g.scale) : 11500 };
    }
  }
  const state = G => ({ stage: G.stage, state: G.state, scale: G.scale, lamp: G.n.u.lampI.value, dream: G.n.u.dream.value, crowd: G.n.cu.up.value, ended: G.ended });
  class ShadowSound {
    constructor(files, made) { this.files = files || {}; this.made = made; this.on = true; this.score = new Score(); this.t = 0; }
    async unlock() {
      if (this.c) { if (this.c.state !== 'running') this.c.resume?.(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      try { const c = this.c = new A(), out = this.out = c.createGain(), lp = this.lp = c.createBiquadFilter(), k = c.createDynamicsCompressor(); lp.type = 'lowpass'; lp.frequency.value = 11500; k.threshold.value = -12; k.ratio.value = 5; out.gain.value = this.on ? .92 : 0; out.connect(k); k.connect(c.destination); lp.connect(out); c.resume?.(); this.b = {}; const m = this.made || make(RATE); this.made = null; for (const n in m) { const b = c.createBuffer(1, m[n].length, RATE); b.getChannelData(0).set(m[n]); this.b[n] = b; }
        this.bed = {}; for (const n of ['hum', 'night', 'roar', 'cheer']) { const s = c.createBufferSource(), g = this.bed[n] = c.createGain(); s.buffer = this.b[n]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(lp); s.start(); }
        for (const n in this.files) { const r = atob(this.files[n]), u = new Uint8Array(r.length); for (let i = 0; i < u.length; i++) u[i] = r.charCodeAt(i); c.decodeAudioData(u.buffer, b => { this.b[n] = b; }, () => { }); } } catch (x) { console.warn('sound', x); }
    }
    one(n, g, d = 0, r = 1, bus) { const c = this.c, b = this.b?.[n]; if (!c || !b || !this.on) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = r; a.gain.value = g; s.connect(a); a.connect(bus || this.out); s.start(c.currentTime + d); }
    play(cue, x) { for (const [n, g, d, r] of CUES[cue]?.(x) || []) this.one(n, g, d, r); }
    tick(G) { const c = this.c; if (!c) return; if (this.last && G.real < this.last) this.score = new Score(); this.last = G.real; const o = this.score.frame(G.real, state(G)); for (const [n, g, d, r] of o.one) this.one(n, g, d, r, n === 'tom' || n === 'brush' ? this.lp : this.out); for (const n in o.bed) this.bed?.[n]?.gain.setTargetAtTime(o.bed[n], c.currentTime, o.bed[n] ? .12 : .012); this.lp.frequency.setTargetAtTime(o.dull, c.currentTime, .06); }
    mute(v) { this.on = !v; if (this.out) this.out.gain.value = v ? 0 : .92; }
    dispose() { this.c?.close?.(); this.c = null; }
  }
  const root = typeof window !== 'undefined' ? window : globalThis; root.ShadowSound = Object.assign(ShadowSound, { make, parts, prepare, CUES, Score, RATE, state }); if (typeof module !== 'undefined') module.exports = root.ShadowSound;
})();
