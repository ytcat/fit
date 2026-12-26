/* skirt.js : makes a long skirt hang. For characters whose rig.json has `skirt` (the market woman); three.js r128, no other needs.
 *   const hang = SkirtHang(body);                 once, after CastBody.load(...)
 *   body.after(rig, M, now); if (hang) hang.after(now);     every frame, last, before the picture. now in seconds
 *   hang.reset()                                  after a jump to another clip or place
 * Four bones (Skirt_Front, Skirt_Back, Skirt_Side.L/R) are pendulums from hip height to the hem. Each frame they swing by their own weight, then they are pushed out
 * until the skirt stands clear of thighs, knees, shins and shoes; so the hem stays level, lags a little and swings back. Sitting: the lower part lies with the shins. */
(function (g) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  g.SkirtHang = function (body, opt = {}) {
    const cfg = body.rig.skirt, B = body.bone, N = ['Skirt_Front', 'Skirt_Back', 'Skirt_Side.L', 'Skirt_Side.R']; if (!cfg || N.some(n => !B[n])) return null;
    const LEN = cfg.pivot - cfg.hem, O = { hz: 1.0, damp: .62, air: .45, gap: .024, kick: .16, top: .55, reach: .045, ...opt }, root = B.Hips.parent, HB = B.Hips;
    const bindOf = n => new THREE.Matrix4().copy(body.inv[n]).invert(), bind = {}, inv = {}; for (const n of ['Hips', 'UpLeg.L', 'UpLeg.R', 'LowLeg.L', 'LowLeg.R', ...N]) { bind[n] = bindOf(n); inv[n] = new THREE.Matrix4().copy(body.inv[n]); }
    const piv = N.map(n => V().setFromMatrixPosition(bind[n])), bq = N.map(n => new THREE.Quaternion().setFromRotationMatrix(bind[n]));
    const P = cfg.points.map(q => ({ p: V(...q.p), n: q.n, w: N.map(n => q.w[n] || 0), r: ['Hips', 'UpLeg.L', 'UpLeg.R'].map(n => [n, q.w[n] || 0]).filter(x => x[1]), b: V(), s: [], need: 0, nx: 0, nz: 0 }));
    for (const q of P) { const t = q.w.reduce((a, b) => a + b, 0) + q.r.reduce((a, b) => a + b[1], 0); q.w = q.w.map(x => x / t); q.r.forEach(x => x[1] /= t); q.k = q.w.map((w, i) => w * (piv[i].y - q.p.y) / LEN); q.kk = q.k.reduce((a, b) => a + b * b, 0); q.hold = sm(.22, .62, Math.sqrt(q.kk)); }
    const M = {}, S = {}, mat = n => (M[n] = M[n] || new THREE.Matrix4()), d = new Float64Array(8), v = new Float64Array(8), old = new Float64Array(8); let last = null, hip0 = null;
    const world = n => { const b = B[n]; b.updateMatrix(); const m = mat(n).copy(b.matrix); if (n !== 'Hips') m.premultiply(M[n.startsWith('UpLeg') ? 'Hips' : n.startsWith('LowLeg') ? 'UpLeg' + n.slice(-2) : n.startsWith('Foot') ? 'LowLeg' + n.slice(-2) : 'Foot' + n.slice(-2)]); return m; };
    const t0 = V(), t1 = V(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = V(0, 1, 0), down = V(0, -1, 0), one = V(1, 1, 1), m0 = new THREE.Matrix4();
    const legs = [], pt = (a, b, k, r) => { const c = a.clone().lerp(b, k); legs.push([c.x, c.y, c.z, r]); };
    function solve(dt) {
      for (const n of ['Hips', 'UpLeg.L', 'UpLeg.R', 'LowLeg.L', 'LowLeg.R', 'Foot.L', 'Foot.R']) world(n); for (const n of ['Hips', 'UpLeg.L', 'UpLeg.R', 'LowLeg.L', 'LowLeg.R']) S[n] = (S[n] || new THREE.Matrix4()).multiplyMatrices(M[n], inv[n]);
      // the skirt's own upright: the turn of the hips, a third of their tilt
      q0.setFromRotationMatrix(S.Hips); q1.set(0, q0.y, 0, q0.w).normalize(); const G = q1.clone().slerp(q0, .35); const pw = piv.map(p => p.clone().applyMatrix4(S.Hips));
      legs.length = 0; let sit = 9; for (const s of 'LR') {
        const h = V().setFromMatrixPosition(M['UpLeg.' + s]), k = V().setFromMatrixPosition(M['LowLeg.' + s]), a = V().setFromMatrixPosition(M['Foot.' + s]), f = V(0, 1, 0).transformDirection(M['Foot.' + s]).multiplyScalar(.145).add(a), sh = a.clone().sub(k).normalize(), heel = a.clone().addScaledVector(f.clone().sub(a).normalize(), -.055).addScaledVector(sh, .03);
        sit = Math.min(sit, k.clone().sub(h).angleTo(down)); for (const u of [.35, .55, .75, .9]) pt(h, k, u, .118 - .032 * u); for (const u of [0, .12, .24, .36, .48, .6, .72, .84, 1]) pt(k, a, u, .084 - .022 * sm(.45, .9, u)); pt(a, f, .5, .05); pt(a, f, 1, .045); pt(heel, heel, 0, .045);
      }
      const cy = Math.cos(2 * Math.atan2(q1.y, q1.w)), sy = Math.sin(2 * Math.atan2(q1.y, q1.w));
      for (const q of P) {
        q.b.set(0, 0, 0); for (const [n, w] of q.r) q.b.addScaledVector(t0.copy(q.p).applyMatrix4(S[n]), w); for (let i = 0; i < 4; i++) if (q.w[i]) q.b.addScaledVector(t0.copy(q.p).sub(piv[i]).applyQuaternion(G).add(pw[i]), q.w[i]);
        q.nx = q.n[0] * cy + q.n[1] * sy; q.nz = -q.n[0] * sy + q.n[1] * cy; let need = -9; for (const c of legs) { const dy = Math.abs(c[1] - q.b.y); if (dy > O.reach) continue; const h = (c[0] - q.b.x) * q.nx + (c[2] - q.b.z) * q.nz + c[3] + O.gap; if (h > need) need = h; } q.need = need;
      }
      const hp = V().setFromMatrixPosition(M.Hips); if (hip0 && dt) { const mx = hp.x - hip0.x, mz = hp.z - hip0.z; if (Math.hypot(mx, mz) < .1) for (let i = 0; i < 4; i++) { d[i * 2] -= mx * O.air; d[i * 2 + 1] -= mz * O.air; } } hip0 = hp;
      const w0 = 2 * Math.PI * O.hz, pull = .20 * Math.max(0, (d[1] - d[3]));       // what goes to front and back is missing at the sides
      for (let i = 0; i < 8; i++) { old[i] = d[i]; if (dt) { const tx = i === 4 ? -pull * cy : i === 6 ? pull * cy : i === 5 ? pull * sy : i === 7 ? -pull * sy : 0; v[i] += (w0 * w0 * (tx - d[i]) - 2 * O.damp * w0 * v[i]) * dt; d[i] += v[i] * dt; } }
      for (let it = 0; it < 14; it++) { let bad = 0; for (const q of P) { if (q.kk < 1e-3) continue; let x = q.need; for (let i = 0; i < 4; i++) x -= q.k[i] * (d[i * 2] * q.nx + d[i * 2 + 1] * q.nz); x *= q.hold; if (x > 2e-4) { bad++; x = Math.min(x, .5) / q.kk * .9; for (let i = 0; i < 4; i++) if (q.k[i]) { d[i * 2] += x * q.k[i] * q.nx; d[i * 2 + 1] += x * q.k[i] * q.nz; } } } if (!bad) break; }
      for (let i = 0; i < 4; i++) { const l = Math.hypot(d[i * 2], d[i * 2 + 1]), mx = LEN * .80; if (l > mx) { d[i * 2] *= mx / l; d[i * 2 + 1] *= mx / l; } } if (dt) for (let i = 0; i < 8; i++) v[i] = Math.max(-O.top, Math.min(O.top, (d[i] - old[i] - v[i] * dt) / dt * O.kick + v[i]));
      const k = sm(.75, 1.25, sit), hipInv = m0.copy(M.Hips).invert();
      for (let i = 0; i < 4; i++) {
        t0.set(d[i * 2], 0, d[i * 2 + 1]); t0.y = -Math.sqrt(Math.max(.04, LEN * LEN - t0.lengthSq())); q2.setFromUnitVectors(down, t0.normalize()); const q = q2.clone().multiply(G).multiply(bq[i]), p = pw[i].clone();
        if (k > 0) { const f = ['L', 'R'].map(s => { const m = new THREE.Matrix4().multiplyMatrices(S['LowLeg.' + s], bind[N[i]]), a = V(), b = new THREE.Quaternion(); m.decompose(a, b, V()); return [a, b]; }), u = i === 2 ? 0 : i === 3 ? 1 : .5; p.lerp(f[0][0].lerp(f[1][0], u), k); q.slerp(f[0][1].slerp(f[1][1], u), k); }
        const m = new THREE.Matrix4().compose(p, q, one).premultiply(hipInv); m.decompose(B[N[i]].position, B[N[i]].quaternion, V());
      }
    }
    const api = { values: d, reset() { last = null; hip0 = null; d.fill(0); v.fill(0); }, after(now) { let dt = last === null ? 0 : now - last; if (dt < 0 || dt > .5) { api.reset(); dt = 0; } last = now; if (!dt) { solve(0); return; } const n = Math.max(1, Math.ceil(dt * 60 - 1e-6)); for (let i = 0; i < n; i++) solve(dt / n); } };
    return api;
  };
})(typeof window !== 'undefined' ? window : globalThis);
