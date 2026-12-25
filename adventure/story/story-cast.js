/* Story cast and outfits (GOTR-0078 slice 1, docs/adventure/DREAM_HOOKS.md).
 * New characters on the game's own rig (LionCoach skeleton, skinning and animation): Coach Bruno, an old bear and former
 * champion, and Brick, a bulldog heavyweight. Their heads and bodies are the rig's own smooth skin reshaped by a
 * displacement field (no extra shells: the same 0.24 M-triangle surface, so nothing is faceted and nothing pokes through);
 * small things (ears, cap, towel, whistle, jowls, bare hands, sneakers, the duffel bag) are merged vertex-coloured meshes,
 * one draw call each. Clothes are a second set of vertex streams on the same skin (position, normal, colour, muscle
 * relief off under cloth): switching an outfit swaps streams and visibility flags, nothing is rebuilt and the boxing kit
 * and any Shop gear come back exactly as they were.
 *
 * STABLE API
 *   StoryCast.ids -> ['bruno', 'brick'] ; StoryCast.names[id][lang]
 *   StoryCast.rig(id, engine) -> rig (cached; rig.character === id)
 *   StoryCast.asOpponent(engine, id) -> restore()     the character takes the sparring-partner / fight Opponent slot
 *   StoryCast.outfit(rig, 'kit' | 'street' | <registered>) ; StoryCast.outfitOf(rig) ; StoryCast.outfits
 *   StoryCast.registerOutfit(name, { cloth(v) -> { d, c, wrinkle? } | null, parts?(rig, add), hide?: [...] })
 *   StoryCast.bag(rig, 'shoulder' | 'off') ; StoryCast.duffel() -> a loose duffel-bag mesh for sets (caller disposes)
 *   StoryCast.talk(rig, amount 0..1)                   opens the mouth (lines in conversations)
 * World: metres, y up, the rig faces +z in its rest pose (arms out along x). */
(() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); }, bell = (v, c, r) => Math.exp(-(((v - c) / r) ** 2));
  const band = (v, a, b, e = .02) => smooth((v - a) / e) * (1 - smooth((v - b) / e)); // 1 inside [a, b], soft edges
  const LIN = new Map(), lin = hex => { let c = LIN.get(hex); if (!c) LIN.set(hex, c = new THREE.Color(hex).convertSRGBToLinear()); return c.clone(); }; // some callers ask for the same colour per vertex
  const HEAD_Y = 1.84, HS = .9; // head joint height at rest, head scale

  /* ---------------------------------------------------------------- merged vertex-coloured parts (one draw call) */
  const PROTO = {};
  const proto = k => PROTO[k] || (PROTO[k] = ({ sph: () => new THREE.SphereGeometry(1, 22, 16), box: () => new THREE.BoxGeometry(1, 1, 1), cyl: () => new THREE.CylinderGeometry(1, 1, 1, 20, 1), tor: () => new THREE.TorusGeometry(1, .18, 10, 28), rbox: () => roundBox() })[k]().toNonIndexed());
  function roundBox() { // a box with soft edges: a subdivided cube pushed toward a sphere
    const g = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6), p = g.attributes.position, v = V();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = v.clone().multiplyScalar(2), r = Math.max(Math.abs(q.x), Math.abs(q.y), Math.abs(q.z)), s = q.clone().normalize().multiplyScalar(r); v.copy(q.lerp(s, .34)).multiplyScalar(.5); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  }
  let partMat = null;
  const partMaterial = () => partMat || (partMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0 }));
  class Parts {
    constructor() { this.p = []; this.n = []; this.c = []; }
    add(g, m, hex) {
      const P = g.attributes.position, N = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(m), v = V(), c = hex.isColor ? hex : lin(hex), flip = m.determinant() < 0;
      for (let t = 0; t < P.count; t += 3) for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
        const i = t + k; v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b);
      }
      return this;
    }
    m(pos, scale, rot) { return new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), scale); }
    sph(pos, scale, hex, rot) { return this.add(proto('sph'), this.m(pos, scale, rot), hex); }
    box(pos, scale, hex, rot) { return this.add(proto('rbox'), this.m(pos, scale, rot), hex); }
    cyl(pos, scale, hex, rot) { return this.add(proto('cyl'), this.m(pos, scale, rot), hex); }
    tor(pos, scale, hex, rot) { return this.add(proto('tor'), this.m(pos, scale, rot), hex); }
    /** A flattened tube along a path: width across `side`, thickness across the path normal. width === thickness -> a round cord. */
    ribbon(points, width, thick, hex, side = V(1, 0, 0), seg = 28, ring = 10, out = null) {
      const path = new THREE.CatmullRomCurve3(points), c = hex.isColor ? hex : lin(hex), rows = [];
      for (let i = 0; i <= seg; i++) {
        const u = i / seg, o = path.getPoint(u), t = path.getTangent(u), s = (out ? t.clone().cross(out(o)) : side.clone().addScaledVector(t, -side.dot(t))).normalize(), n = t.clone().cross(s).normalize(), row = [];
        const taper = Math.min(1, Math.min(u, 1 - u) * seg / 1.5 + .35); // rounded ends
        for (let k = 0; k < ring; k++) { const a = k / ring * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); row.push([o.clone().addScaledVector(s, ca * width / 2 * taper).addScaledVector(n, sa * thick / 2 * taper), s.clone().multiplyScalar(ca / width).addScaledVector(n, sa / thick).normalize()]); }
        rows.push(row);
      }
      const put = q => { this.p.push(q[0].x, q[0].y, q[0].z); this.n.push(q[1].x, q[1].y, q[1].z); this.c.push(c.r, c.g, c.b); };
      for (let i = 0; i < seg; i++) for (let k = 0; k < ring; k++) { const a = rows[i][k], b = rows[i][(k + 1) % ring], d = rows[i + 1][k], e = rows[i + 1][(k + 1) % ring]; put(a); put(d); put(b); put(b); put(d); put(e); }
      return this;
    }
    geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; }
    mesh(name, material = partMaterial()) { const m = new THREE.Mesh(this.geometry(), material); m.name = name; m.castShadow = true; m.receiveShadow = false; m.userData.mane = true; m.userData.storyPart = true; return m; }
  }

  /* ---------------------------------------------------------------- the skin as editable streams */
  const drain = steps => { for (;;) { const r = steps.next(); if (r.done) return r.value; } }; // a pausable builder in one go
  /** For every vertex the first vertex at the same place (within 1/20000 m): duplicates along seams move and shade together. */
  function weld(P) {
    const n = P.length / 3, rep = new Int32Array(n), q = new Int32Array(n * 3); let bits = 8; while ((1 << bits) < n * 1.6) bits++;
    const mask = (1 << bits) - 1, slot = new Int32Array(1 << bits);
    for (let i = 0; i < n; i++) {
      const a = Math.round(P[i * 3] * 20000), b = Math.round(P[i * 3 + 1] * 20000), c = Math.round(P[i * 3 + 2] * 20000); q[i * 3] = a; q[i * 3 + 1] = b; q[i * 3 + 2] = c;
      let k = (Math.imul(a, 0x9E3779B1) ^ Math.imul(b, 0x85EBCA6B) ^ Math.imul(c, 0xC2B2AE35)) >>> (32 - bits), r = i;
      for (; slot[k]; k = (k + 1) & mask) { const e = slot[k] - 1; if (q[e * 3] === a && q[e * 3 + 1] === b && q[e * 3 + 2] === c) { r = e; break; } }
      if (r === i) slot[k] = i + 1; rep[i] = r;
    }
    return rep;
  }
  /** Neighbours of every vertex along the triangle edges (each edge once, in the order the triangles bring them): nb[start[i] .. start[i + 1]].
   *  rep (optional): work on the welded vertices. */
  function rings(n, idx, rep = null) {
    const m = idx.length, lo = new Int32Array(m), hi = new Int32Array(m), deg = new Int32Array(n); let bits = 8; while ((1 << bits) < m) bits++;
    const mask = (1 << bits) - 1, slot = new Int32Array(1 << bits), first = new Int32Array(m); let used = 0;
    for (let t = 0; t < m; t += 3) for (let e = 0; e < 3; e++) {
      let a = idx[t + e], b = idx[t + (e + 1) % 3]; if (rep) { a = rep[a]; b = rep[b]; } if (a === b) continue;
      const l = a < b ? a : b, h = a < b ? b : a; let k = (Math.imul(l, 0x9E3779B1) ^ Math.imul(h, 0x85EBCA6B)) >>> (32 - bits), seen = false;
      for (; slot[k]; k = (k + 1) & mask) { const q = slot[k] - 1; if (lo[q] === l && hi[q] === h) { seen = true; break; } }
      if (seen) continue; slot[k] = used + 1; lo[used] = l; hi[used] = h; first[used++] = a; deg[a]++; deg[b]++;
    }
    const start = new Int32Array(n + 1); for (let i = 0; i < n; i++) start[i + 1] = start[i] + deg[i];
    const fill = start.slice(0, n), nb = new Int32Array(start[n]);
    for (let e = 0; e < used; e++) { const a = first[e], b = a === lo[e] ? hi[e] : lo[e]; nb[fill[a]++] = b; nb[fill[b]++] = a; }
    return { start, nb };
  }
  /** Welded topology of the rig's skin (duplicate vertices along seams move and shade together). Cached per geometry. */
  function topology(g) {
    if (g.userData.storyTopo) return g.userData.storyTopo;
    const rep = weld(g.attributes.position.array), idx = g.index.array; let r = null; const ring = () => r || (r = rings(rep.length, idx, rep));
    return (g.userData.storyTopo = { rep, get start() { return ring().start; }, get nb() { return ring().nb; }, rest() { r = null; } });
  }
  /** A finished body keeps the welded vertices only; the neighbours (3.3 MB a character) are worked out again for the next outfit. */
  const restTopology = rig => rig?.skin?.geometry.userData.storyTopo?.rest?.();
  /** Smooth normals for welded vertices (area weighted), written for every duplicate. */
  function normals(g, pos, out) {
    const { rep } = topology(g), idx = g.index.array, n = pos.length / 3, acc = new Float32Array(pos.length);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const i of [idx[t], idx[t + 1], idx[t + 2]]) { const r = rep[i] * 3; acc[r] += nx; acc[r + 1] += ny; acc[r + 2] += nz; }
    }
    for (let i = 0; i < n; i++) { const r = rep[i] * 3, l = Math.hypot(acc[r], acc[r + 1], acc[r + 2]) || 1; out[i * 3] = acc[r] / l; out[i * 3 + 1] = acc[r + 1] / l; out[i * 3 + 2] = acc[r + 2] / l; }
    return out;
  }
  /** Laplacian smoothing of the masked vertices (washes the muscle relief out from under cloth). */
  function relax(g, pos, mask, rounds = 8, amount = .5) {
    if (!(rounds > 0)) return;
    const { rep, start, nb } = topology(g), n = pos.length / 3, act = new Int32Array(n), wt = new Float64Array(n); let na = 0;
    const follow = () => { for (let i = 0; i < n; i++) { const j = rep[i]; if (j !== i) { pos[i * 3] = pos[j * 3]; pos[i * 3 + 1] = pos[j * 3 + 1]; pos[i * 3 + 2] = pos[j * 3 + 2]; } } };
    for (let i = 0; i < n; i++) if (rep[i] === i && start[i + 1] > start[i]) { const w = mask[i] * amount; if (w > 0) { act[na] = i; wt[na++] = w; } }
    // only the masked welded vertices move; their neighbours are welded vertices too, so the duplicates follow once at the end
    const next = new Float32Array(na * 3);
    for (let r = 0; r < rounds; r++) {
      for (let q = 0; q < na; q++) {
        const i = act[q], a = start[i], b = start[i + 1], w = wt[q], o = i * 3; let x = 0, y = 0, z = 0;
        for (let k = a; k < b; k++) { const j = nb[k] * 3; x += pos[j]; y += pos[j + 1]; z += pos[j + 2]; }
        const m = 1 / (b - a), px = pos[o], py = pos[o + 1], pz = pos[o + 2]; next[q * 3] = px + (x * m - px) * w; next[q * 3 + 1] = py + (y * m - py) * w; next[q * 3 + 2] = pz + (z * m - pz) * w;
      }
      for (let q = 0; q < na; q++) { const o = act[q] * 3; pos[o] = next[q * 3]; pos[o + 1] = next[q * 3 + 1]; pos[o + 2] = next[q * 3 + 2]; }
    }
    follow();
  }
  /** Laplacian smoothing (step .5 x w) of the vertices with weight w > 0 over `rounds` rounds: relax() for a small region
   *  (visits only the weighted vertices). It fills concave creases, as cloth bridges them. */
  function fill(g, pos, w, rounds) {
    const { rep, start, nb } = topology(g), n = pos.length / 3, list = []; for (let i = 0; i < n; i++) if (rep[i] === i && w[i] > 0 && start[i + 1] > start[i]) list.push(i);
    if (!list.length) return; const tmp = new Float32Array(list.length * 3);
    for (let r = 0; r < rounds; r++) {
      const lam = .5;
      for (let k = 0; k < list.length; k++) { const i = list[k], a = start[i], b = start[i + 1]; let x = 0, y = 0, z = 0; for (let e = a; e < b; e++) { const j = nb[e] * 3; x += pos[j]; y += pos[j + 1]; z += pos[j + 2]; } const m = 1 / (b - a), t = w[i] * lam; tmp[k * 3] = pos[i * 3] + (x * m - pos[i * 3]) * t; tmp[k * 3 + 1] = pos[i * 3 + 1] + (y * m - pos[i * 3 + 1]) * t; tmp[k * 3 + 2] = pos[i * 3 + 2] + (z * m - pos[i * 3 + 2]) * t; }
      for (let k = 0; k < list.length; k++) { const i = list[k] * 3; pos[i] = tmp[k * 3]; pos[i + 1] = tmp[k * 3 + 1]; pos[i + 2] = tmp[k * 3 + 2]; }
    }
    for (let i = 0; i < n; i++) { const j = rep[i]; if (j !== i && w[j] > 0) { pos[i * 3] = pos[j * 3]; pos[i * 3 + 1] = pos[j * 3 + 1]; pos[i * 3 + 2] = pos[j * 3 + 2]; } }
  }
  /** GOTR-0127 #7: the last safety of dress() round the armpits (rest |x| < .62, y 1.2-1.95): a dressed triangle turned more
   *  than 100 deg from the bare skin's is a fold of the cloth through itself. Its vertices and two rings around them are
   *  smoothed (Laplacian on the positions) until none is left, at most `rounds` times. base: bare positions, pos: dressed
   *  (edited in place). Returns the turned triangles left. g: the skin geometry, or { rep, start, nb, index } of another
   *  surface (the street clothes); opt.pin: vertices that must not move (cut edges). */
  const untangle = (...a) => drain(untangleSteps(...a));
  function* untangleSteps(g, base, pos, rounds = 40, opt = {}) {
    const { rep, start, nb } = g.isBufferGeometry ? topology(g) : g, idx = g.isBufferGeometry ? g.index.array : g.index, n = pos.length / 3, tris = [], bn = [], pin = opt.pin;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ax = Math.abs(base[a]), y = base[a + 1];
      if (ax > .62 || y < 1.2 || y > 1.95) continue;
      const ux = base[b] - base[a], uy = base[b + 1] - base[a + 1], uz = base[b + 2] - base[a + 2], vx = base[c] - base[a], vy = base[c + 1] - base[a + 1], vz = base[c + 2] - base[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-12) continue;
      tris.push(t); bn.push(nx / l, ny / l, nz / l);
    }
    const bad = new Uint8Array(n);
    let left = 0, best = Infinity, stall = 0;
    const N = Float64Array.from(bn), dup = []; for (let i = 0; i < n; i++) if (rep[i] !== i) dup.push(i);
    let hot = [], more = []; // the vertices marked bad this round
    const markBad = i => { if (!bad[i]) { bad[i] = 1; hot.push(i); } };
    // Which of the watched triangles touch a (welded) vertex: after a round only those round the moved vertices are looked at again.
    const nt = tris.length, corner = new Int32Array(nt * 3), first = new Int32Array(n + 1), turned = new Uint8Array(nt), due = new Uint8Array(nt).fill(1); let look = null;
    for (let k = 0; k < nt; k++) for (let e = 0; e < 3; e++) first[(corner[k * 3 + e] = rep[idx[tris[k] + e]]) + 1]++;
    for (let i = 0; i < n; i++) first[i + 1] += first[i]; const touch = new Int32Array(nt * 3), put = first.slice(0, n); for (let k = 0; k < nt * 3; k++) touch[put[corner[k]]++] = k / 3 | 0;
    for (let r = 0; r <= rounds; r++) {
      if (r % 5 === 0) yield;
      for (const i of hot) bad[i] = 0; hot = []; left = 0;
      for (let h = 0, m = look ? look.length : nt; h < m; h++) {
        const k = look ? look[h] : h, t = tris[k], a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; due[k] = 0;
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
        turned[k] = l > 1e-14 && (nx * N[k * 3] + ny * N[k * 3 + 1] + nz * N[k * 3 + 2]) / l > -.17 ? 0 : 1;
      }
      for (let k = 0; k < nt; k++) if (turned[k]) { left++; markBad(corner[k * 3]); markBad(corner[k * 3 + 1]); markBad(corner[k * 3 + 2]); }
      if (!left || r === rounds) break; if (left < best) { best = left; stall = 0; } else if (++stall >= 6) break; // no progress: stop
      for (let ring = 0, from = 0; ring < 2; ring++) { const to = hot.length; for (let h = from; h < to; h++) { const i = hot[h]; for (let e = start[i]; e < start[i + 1]; e++) markBad(nb[e]); } from = to; }
      more.length = 0;
      for (const i of hot) {
        if (rep[i] !== i || start[i] === start[i + 1] || (pin && pin[i])) continue;
        let x = 0, y = 0, z = 0; for (let e = start[i]; e < start[i + 1]; e++) { const j = nb[e] * 3; x += pos[j]; y += pos[j + 1]; z += pos[j + 2]; }
        const m = 1 / (start[i + 1] - start[i]); more.push(i, x * m, y * m, z * m);
      }
      look = [];
      for (let h = 0; h < more.length; h += 4) { const o = more[h] * 3, i = more[h]; for (let e = first[i]; e < first[i + 1]; e++) if (!due[touch[e]]) { due[touch[e]] = 1; look.push(touch[e]); } pos[o] = lerp(pos[o], more[h + 1], .6); pos[o + 1] = lerp(pos[o + 1], more[h + 2], .6); pos[o + 2] = lerp(pos[o + 2], more[h + 3], .6); }
      for (const i of dup) { const j = rep[i]; pos[i * 3] = pos[j * 3]; pos[i * 3 + 1] = pos[j * 3 + 1]; pos[i * 3 + 2] = pos[j * 3 + 2]; }
      if (!r) look = null; // the first copy to the duplicates can move any of them: look at everything once more
    }
    if (g.isBufferGeometry) g.userData.untangled = left;
    return left;
  }
  /** Loose cloth hangs as a tube: these push a rest-pose point OUT to a smooth tube (never in). Returned as a move [dx, dy, dz]. */
  function tube(v, a, bf, bb, k = 1, zc = -.005) { const dz = v.z - zc, r = Math.hypot(v.x, dz); if (r < 1e-4) return null; const b = dz > 0 ? bf : bb, cx = v.x / r, cz = dz / r, R = a * b / Math.hypot(b * cx, a * cz); return R > r ? [cx * (R - r) * k, 0, cz * (R - r) * k] : null; }
  function sleeve(v, R, k = 1) { const dy = v.y - 1.615, r = Math.hypot(dy, v.z); return r > 1e-4 && R > r ? [0, dy / r * (R - r) * k, v.z / r * (R - r) * k] : null; }
  function trouser(v, R, k = 1) { const s = v.x < 0 ? -1 : 1, dx = v.x - s * (.15 + (1 - v.y) * .07), dz = v.z + .02 * smooth((.7 - v.y) / .3), r = Math.hypot(dx, dz); return r > 1e-4 && R > r ? [dx / r * (R - r) * k, 0, dz / r * (R - r) * k] : null; }
  const SWAP = ['position', 'normal', 'color', 'avatarMuscle', 'avatarMuscleNormal', 'avatarDefinition', 'avatarDefinitionNormal', 'avatarMass'];
  /** Dresses a copy of the skin's streams. cloth(v) -> null (bare) or { d: offset along the normal (m), c: THREE.Color (linear),
   *  loose?: 0..1 relief washed out (default 1) }. v = { x, y, z, nx, ny, nz, arm (0..1 arm blend) } in the rest pose. */
  const dress = (g, cloth, opt) => drain(dressSteps(g, cloth, opt));
  /** dress() that may pause between its rounds (Slices.run): the same result. */
  function* dressSteps(g, cloth, opt = {}) {
    const soft = function* (pos, mask, rounds) { for (let r = 0; r < rounds; r += 12) { relax(g, pos, mask, Math.min(12, rounds - r)); yield; } };
    const P = g.attributes.position, N = g.attributes.normal, n = P.count, pos = new Float32Array(P.array), col = new Float32Array(g.attributes.color.array), mask = new Float32Array(n), off = new Float32Array(n);
    const arm = g.attributes.coachArmBlend, v = {};
    for (let i = 0; i < n; i++) {
      v.x = pos[i * 3]; v.y = pos[i * 3 + 1]; v.z = pos[i * 3 + 2]; v.nx = N.getX(i); v.ny = N.getY(i); v.nz = N.getZ(i); v.arm = smooth((Math.abs(v.x) - .29) / .075) * smooth((v.y - 1.34) / .07); // 0 on the trunk and legs, 1 on the arms (rest pose: arms out along x)
      const o = cloth(v); if (!o) continue;
      mask[i] = o.loose ?? 1; off[i] = o.d; if (o.c) { col[i * 3] = o.c.r; col[i * 3 + 1] = o.c.g; col[i * 3 + 2] = o.c.b; }
      if (o.move) { pos[i * 3] += o.move[0]; pos[i * 3 + 1] += o.move[1]; pos[i * 3 + 2] += o.move[2]; }
    }
    yield; topology(g).nb; yield;
    if (opt.relax !== 0) yield* soft(pos, mask, opt.relax ?? 14);
    // GOTR-0127 #7: the armpit folds of the T-pose rest surface are tight concave creases (pectoral / arm root in front, lat /
    // arm root behind). A cloth thickness of 1-3 cm along the normals there crossed itself (Bruno 1,783 crossing triangle
    // pairs at rest, Fang 1,292, Hazel 760, Otto 321): the light cracks along the back and front armpit folds in every pose.
    // Now: the thickness goes out along the normals of a smoothed copy of the surface (they no longer converge in a crease),
    // the two tightest spots (the front fold under the collarbone, the underarm) are filled in a little first, as cloth
    // bridges them (a wider fill bridged the whole front armpit and that sheet then folded when the arm rose forward), and
    // any triangle still turned over is untangled (below).
    { const pit = new Float32Array(n);
      for (let i = 0; i < n; i++) { if (!mask[i]) continue; const ax = Math.abs(pos[i * 3]), y = pos[i * 3 + 1]; pit[i] = mask[i] * Math.max(smooth((ax - .14) / .04) * (1 - smooth((ax - .28) / .04)) * smooth((y - 1.50) / .06) * (1 - smooth((y - 1.74) / .04)) * smooth(pos[i * 3 + 2] / .05), smooth((ax - .25) / .03) * (1 - smooth((ax - .39) / .03)) * smooth((y - 1.35) / .03) * (1 - smooth((y - 1.50) / .03))); }
      fill(g, pos, pit, 150); }
    yield;
    const nor = normals(g, pos, new Float32Array(pos.length));
    { const sm = new Float32Array(pos), m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = off[i] ? 1 : 0; yield* soft(sm, m, 60); normals(g, sm, nor); yield; } // the thickness follows a smoothed surface's normals
    for (let i = 0; i < n; i++) if (off[i]) { pos[i * 3] += nor[i * 3] * off[i]; pos[i * 3 + 1] += nor[i * 3 + 1] * off[i]; pos[i * 3 + 2] += nor[i * 3 + 2] * off[i]; }
    yield* untangleSteps(g, P.array, pos); yield;
    normals(g, pos, nor); yield;
    const out = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), color: new THREE.BufferAttribute(col, 3) };
    // no muscle flex, definition lines or cavity shading under cloth
    for (const k of SWAP.slice(3)) { const a = g.attributes[k]; if (!a) continue; const arr = a.array.slice(), s = a.itemSize; for (let i = 0; i < n; i++) if (mask[i] > 0) { const keep = 1 - Math.min(1, mask[i] * 1.5); for (let j = 0; j < s; j++) arr[i * s + j] = k === 'avatarMuscle' && j === 3 ? arr[i * s + j] : arr[i * s + j] * keep; } out[k] = new THREE.BufferAttribute(arr, s, a.normalized); }
    return out;
  }
  const use = (g, streams) => { for (const k of SWAP) if (streams[k]) g.setAttribute(k, streams[k]); };
  const grab = g => { const s = {}; for (const k of SWAP) if (g.attributes[k]) s[k] = g.attributes[k]; return s; };
  /** Phones: a look nobody wears right now (10 MB of numbers) is kept as its differences from the one that is worn, bit for bit: the
   *  corners that differ and their values. The first read of `array` (use() and an upload, a paw's colour sample) brings it back.
   *  Only for looks whose numbers nobody edits after the build. o.keys: which streams (not those shared by a species). */
  const bitsOf = a => a instanceof Float32Array ? new Uint32Array(a.buffer, a.byteOffset, a.length) : a;
  function shelve(idle, worn, keys = SWAP) {
    if (!idle || !worn || idle === worn || !window.GpuOnly?.small()) return;
    for (const k of keys) {
      const a = idle[k], b = worn[k]; if (!a || !b || a === b || Object.getOwnPropertyDescriptor(a, 'array').get) continue;
      const src = a.array, ref = b.array, s = a.itemSize; if (src === ref || src.length !== ref.length || src.constructor !== ref.constructor) continue;
      const x = bitsOf(src), y = bitsOf(ref), n = src.length / s, marks = new Uint8Array((n + 7) >> 3); let m = 0, zero = true;
      for (let i = 0, o = 0; i < n; i++, o += s) for (let j = 0; j < s; j++) if (x[o + j] !== y[o + j]) { marks[i >> 3] |= 1 << (i & 7); m++; for (let q = 0; q < s; q++) if (x[o + q]) zero = false; break; }
      if (!zero && m > n * .85) continue; // hardly smaller
      let values = null; if (!zero) { values = new src.constructor(m * s); for (let i = 0, o = 0; i < n; i++) if (marks[i >> 3] >> (i & 7) & 1) for (let q = 0; q < s; q++) values[o++] = src[i * s + q]; }
      const put = v => Object.defineProperty(a, 'array', { value: v, writable: true, configurable: true, enumerable: true });
      Object.defineProperty(a, 'array', { configurable: true, enumerable: true, set: put, get() {
        const out = ref.slice(); for (let i = 0, o = 0; i < n; i++) if (marks[i >> 3] >> (i & 7) & 1) for (let q = 0; q < s; q++) out[i * s + q] = values ? values[o++] : 0;
        put(out); return out;
      } });
    }
  }

  /* ---------------------------------------------------------------- body bulk (rest pose, after skinning) */
  /** Moves a rest-pose point for a heavier build. o: { torso, depth, belly, bellyY, chest, arm, leg, neck, hips } (fractions / metres). */
  function bulk(p, o) {
    const ax = Math.abs(p.x), s = p.x < 0 ? -1 : 1;
    const wa = smooth((ax - .30) / .10) * smooth((p.y - 1.34) / .08), wrist = 1 - smooth((ax - .78) / .16);
    if (wa > 0) { const k = 1 + (o.arm || 0) * wa * wrist; p.y = 1.62 + (p.y - 1.62) * k; p.z *= k; }
    if (p.y < 1.02) {
      const wl = smooth((1.02 - p.y) / .14), ankle = smooth((p.y - .14) / .22), cx = s * (.15 + (1 - p.y) * .07), k = 1 + (o.leg || 0) * wl * ankle;
      const inner = smooth((s * (p.x - cx) + .02) / .06); // the outside of the leg grows more than the inside (no thigh clash)
      p.x = cx + (p.x - cx) * (1 + (k - 1) * lerp(.35, 1, inner)); p.z *= k;
    }
    const wt = (1 - wa) * smooth((p.y - .86) / .14) * (1 - smooth((p.y - 1.70) / .10));
    if (wt > 0) {
      const inside = 1 - smooth((ax - .22) / .12), front = smooth((p.z + .02) / .10);
      p.x *= 1 + (o.torso || 0) * wt * inside; p.z *= 1 + (o.depth || 0) * wt;
      const b = (o.belly || 0) * bell(p.y, o.bellyY || 1.22, o.bellyH || .19) * wt;
      p.z += b * front * bell(p.x, 0, .24); p.x += s * b * .45 * bell(ax, .2, .12) * smooth(ax / .06);
      p.z += (o.chest || 0) * bell(p.y, 1.52, .12) * front * bell(ax, .12, .16) * wt;
      p.z -= (o.back || 0) * bell(p.y, 1.5, .2) * (1 - front) * bell(p.x, 0, .26) * wt;
      const hip = (o.hips || 0) * bell(p.y, .98, .12); p.x *= 1 + hip * inside; p.z *= 1 + hip;
    }
    // trapezius: the shoulder line rises toward the neck, so the shoulders flow into the head instead of a flat shelf
    if (o.traps) { const tr = o.traps * bell(ax, .125, .085) * smooth((p.y - 1.60) / .09) * (1 - smooth((p.y - 1.80) / .06)); p.y += tr; p.z -= tr * .35 * smooth((-p.z) / .08); }
    if (o.dewlap) { const dw = o.dewlap * bell(p.y, 1.735, .05) * bell(p.x, 0, .11) * smooth(p.z / .05); p.z += dw; p.y -= dw * .3; } // loose skin under the jaw
    // bull neck: the column between the shoulders and the jaw grows outward by a fixed amount (a scale here makes a ledge on the shoulders)
    const wn = smooth((p.y - 1.63) / .08) * (1 - smooth((p.y - 1.79) / .09)), r = Math.hypot(p.x, p.z + .02);
    if (wn > 0 && r > 1e-4) { const push = (o.neck || 0) * .075 * wn * (1 - smooth((r - .13) / .13)); p.x += p.x / r * push; p.z += (p.z + .02) / r * push; }
    return p;
  }
  function reshape(g, fn) { const P = g.attributes.position, p = V(); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); fn(p); P.setXYZ(i, p.x, p.y, p.z); } P.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); }

  /** Front (or back) surface of the sculpted skin at (x, y): the largest z of nearby vertices. Head coordinates when head = true. */
  function seat(rig, x, y, head = true, r = .014, back = false, rx = r) {
    const P = rig.skin.geometry.attributes.position; let best = back ? 9 : -9;
    const wx = head ? x * HS : x, wy = head ? y * HS + HEAD_Y : y, rr = head ? r * HS : r, rrx = head ? rx * HS : rx;
    for (let i = 0; i < P.count; i++) { if (Math.abs(P.getY(i) - wy) > rr || Math.abs(P.getX(i) - wx) > rrx) continue; const z = P.getZ(i); best = back ? Math.min(best, z) : Math.max(best, z); }
    if (Math.abs(best) > 8) return r > .05 ? (back ? -.1 : .1) : seat(rig, x, y, head, r * 1.8, back, rx * 1.8);
    return head ? best / HS : best;
  }
  /** Top of the body (shoulder line) over (x, z): the largest y below the head. */
  function crest(rig, x, z, rx = .03, rz = .03, below = 1.79) { const P = rig.skin.geometry.attributes.position; let best = 0; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > below || y < best || Math.abs(P.getX(i) - x) > rx || Math.abs(P.getZ(i) - z) > rz) continue; best = y; } return best; }
  /** Largest radius of the skin around the vertical axis at height y, direction th (0 = front, + toward +x). */
  function rim(rig, y, th, ry = .012, ra = .13) { const P = rig.skin.geometry.attributes.position; let best = 0; for (let i = 0; i < P.count; i++) { if (Math.abs(P.getY(i) - y) > ry) continue; const x = P.getX(i), z = P.getZ(i) + .02; let d = Math.atan2(x, z) - th; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > ra) continue; best = Math.max(best, Math.hypot(x, z)); } return best; }
  let tuftMat = null;
  const tuftMaterial = () => tuftMat || (tuftMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }));
  /** Locks of fur rooted on the sculpted skin, like the lion's mane locks: tapered, curved leaves that lie along `flow`.
   *  where(p, n) -> 0..1 (density and length), o: { count, len, width, lift, droop, flow(p, n) -> Vector3, origin (bone rest position), seed, tone? }.
   *  One mesh (one draw call), rigid on the bone it is given to. About 5 triangles a lock. */
  function tufts(rig, where, o) {
    const g = rig.skin.geometry, P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color, pos = [], nor = [], col = [], p = V(), n = V(), c = new THREE.Color(), org = o.origin || V();
    let seed = o.seed || 9173; const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const put = (q, m, k) => { pos.push(q.x - org.x, q.y - org.y, q.z - org.z); nor.push(m.x, m.y, m.z); col.push(c.r * k, c.g * k, c.b * k); };
    for (let made = 0, tries = 0; made < o.count && tries < o.count * 400; tries++) {
      const i = Math.floor(rand() * P.count); p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); const w = where(p, n); if (!(w > 0) || rand() > w) continue; made++;
      const r0 = rand(), r1 = rand(), r2 = rand(), r3 = rand(), tangent = o.flow(p, n).clone(); tangent.addScaledVector(n, -tangent.dot(n)); if (tangent.lengthSq() < 1e-6) tangent.set(0, -n.z, n.y); tangent.normalize().applyAxisAngle(n, (r2 - .5) * .7);
      const angle = (o.lift ?? .3) + .15 * r0, forward = tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(n, Math.sin(angle)), len = o.len * (.7 + .6 * r1) * (.55 + .45 * w), width = o.width * (.75 + .5 * r2), curl = (r3 - .5) * .35 * len;
      const across = forward.clone().cross(n).normalize(), lift = n.clone().addScaledVector(forward, -n.dot(forward)).normalize();
      c.fromBufferAttribute(K, i); if (o.tone) c.lerp(o.tone, .1 * r3); const shade = .96 + .08 * r0, st = [];
      for (let k = 0; k <= 4; k++) { const t = k / 4, half = width * (1 - t) * (.6 + 1.6 * t), q = p.clone().addScaledVector(n, -.01).addScaledVector(forward, len * t).addScaledVector(n, -.3 * len * t * t).addScaledVector(across, curl * t * t); q.y -= (o.droop ?? .2) * len * t * t; st.push([t, [q.clone().addScaledVector(across, -half), q.clone().addScaledVector(lift, .35 * half), q.clone().addScaledVector(across, half)]]); }
      const ridge = [lift.clone().multiplyScalar(.6).addScaledVector(across, -.8).addScaledVector(n, .5).normalize(), lift.clone().addScaledVector(n, .5).normalize(), lift.clone().multiplyScalar(.6).addScaledVector(across, .8).addScaledVector(n, .5).normalize()];
      for (let k = 0; k < 4; k++) { const a = st[k], b = st[k + 1]; for (const [q, e] of [[a, 0], [a, 1], [b, 0], [a, 1], [b, 1], [b, 0], [a, 1], [a, 2], [b, 1], [a, 2], [b, 2], [b, 1]]) put(q[1][e], ridge[e], shade * (.9 + .16 * q[0]) * (e === 1 ? 1.04 : 1)); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, tuftMaterial()); mesh.name = o.name || 'Fur locks'; mesh.castShadow = false; mesh.receiveShadow = true; mesh.userData.mane = true; mesh.userData.storyPart = true; return mesh;
  }
  const HEAD0 = V(0, HEAD_Y, 0), CHEST0 = V(0, 1.36, 0), NECK0 = V(0, 1.72, 0);
  const emptyMane = rig => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([], 3)); rig.mane = new THREE.Mesh(g, partMaterial()); rig.maneRest = []; rig.maneFlex = []; };
  /** An eye that blinks with the rig's face acting: dark ball, coloured iris, pupil and one highlight. */
  function eye(rig, s, x, y, z, size, iris, lid = null) {
    const head = rig.joints.head, wet = rig.castMats.wet, mk = (mat, p, sc, eyePart = true) => { const m = rig.ellipsoid(head, mat, p, sc); m.userData.eye = eyePart; m.userData.mane = true; if (rig.cast.K) grow(m, rig.cast.K); return m; };
    mk(lid?.white ? rig.castMats.white || (rig.castMats.white = new THREE.MeshPhysicalMaterial({ color: 0xe9e2d6, roughness: .35, clearcoat: .4 })) : wet, V(s * x, y, z), V(size, size * .88, size * .62));
    mk(rig.castMats[iris], V(s * x, y - size * .02, z + size * .47), V(size * .74, size * .70, size * .26));
    mk(rig.black, V(s * x, y - size * .01, z + size * .68), V(size * .36, size * .40, size * .10));
    mk(rig.castMats.glint, V(s * x - size * .27, y + size * .26, z + size * .76), V(size * .17, size * .17, size * .05));
    mk(rig.castMats.glint, V(s * x + size * .22, y - size * .2, z + size * .74), V(size * .07, size * .07, size * .03));
    if (lid) { // upper and lower lids in the coat colour: the eye sits in the face instead of on it
      const mat = new THREE.MeshStandardMaterial({ color: lid.color, roughness: .95 }), up = mk(mat, V(s * x, y + size * (.62 + (lid.open || 0)), z - size * .06), V(size * 1.06, size * .38, size * .78), false), low = mk(mat, V(s * x, y - size * .86, z - size * .16), V(size * .98, size * .24, size * .66), false);
      up.rotation.z = s * (lid.tilt || 0); low.rotation.z = s * (lid.tilt || 0) * -.4;
    }
  }
  function castMats(rig) {
    rig.castMats = { wet: new THREE.MeshPhysicalMaterial({ color: 0x1d1714, roughness: .3, clearcoat: .4 }), amber: new THREE.MeshPhysicalMaterial({ color: 0xc08a2e, roughness: .26, clearcoat: .5 }), hazel: new THREE.MeshPhysicalMaterial({ color: 0x9a6a34, roughness: .26, clearcoat: .5 }), glint: new THREE.MeshBasicMaterial({ color: 0xfff5df }) };
  }
  /** Bigger heads: the head field ends with a uniform growth about GC; face parts are authored at lion scale and grown the same way. */
  const GC = V(0, -.045, 0); // growth starts at the jaw line, so the neck stays visible under a bigger head
  const growField = (out, x, y, z, K, fade) => out.set(out.x + (x + out.x - GC.x) * (K - 1) * fade, out.y + (y + out.y - GC.y) * (K - 1) * fade, out.z + (z + out.z - GC.z) * (K - 1) * fade);
  const grow = (part, K) => { part.position.sub(GC).multiplyScalar(K).add(GC); part.scale.multiplyScalar(K); return part; };
  const seatHead = (rig, K) => (x, y) => seat(rig, x * K, GC.y + (y - GC.y) * K) / K;
  const brow = (rig, pts, hex, r) => { const m = rig.curve(rig.joints.head, pts, new THREE.MeshStandardMaterial({ color: hex, roughness: .95 }), r); m.userData.mane = true; if (rig.cast.K) grow(m, rig.cast.K); return m; };

  /* ---------------------------------------------------------------- Coach Bruno: old bear, former champion */
  const BRUNO = {
    id: 'bruno', K: 1.1, fur: '#6f4a31', light: '#b9b1a6', build: { torso: .19, depth: .18, belly: .16, bellyY: 1.19, bellyH: .22, chest: .02, arm: .18, leg: .15, neck: .5, hips: .14, back: .035, traps: .03 },
    cardigan: '#3f5d4a', rib: '#33503f', shirt: '#d8d5cc', pants: '#3b3e46', stripe: '#d9d4c6',
    colour(p, c, tawny, light) {
      // grey of age: the whole muzzle, the chin and a soft ring up the cheeks and brows
      if (p.y > 1.80) {
        const hx = p.x / HS, hy = (p.y - HEAD_Y) / HS, hz = p.z / HS;
        const grey = Math.max(smooth((hz - .19) / .05) * (1 - smooth((hy - .15) / .05)), .75 * bell(hy, .215, .03) * bell(Math.abs(hx), .09, .05) * smooth((hz - .12) / .05), .5 * bell(hy, .03, .07) * smooth((hz - .08) / .1));
        c.copy(tawny).lerp(light, clamp(grey));
      }
    },
    headForm(x, y, z, out) {
      const s = x < 0 ? -1 : 1, ax = Math.abs(x), fade = smooth((y + .09) / .05), front = smooth((z - .10) / .08), muzzle = smooth((z - .19) / .06) * (1 - smooth((y - .125) / .05));
      let dx = 0, dy = 0, dz = 0;
      // broad round skull, full cheeks, a high dome between the ears
      const skull = 1 - smooth((z - .14) / .10);
      dx += x * .17 * skull * smooth((y + .02) / .08); dz += z * .10 * smooth((-z) / .1);
      dy += .034 * smooth((y - .20) / .13) * bell(x, 0, .24);
      const cheek = .034 * bell(y, .055, .085) * bell(z, .09, .13); dx += s * cheek * smooth(ax / .05);
      // the snout: narrower and rounder than the lion's broad pad, with a soft step up to the forehead
      dx -= x * .20 * muzzle; dy -= .012 * muzzle * smooth((y - .07) / .05); dz += .034 * muzzle * bell(x, 0, .11) + .012 * bell(y, .09, .03) * muzzle; // a long bear snout
      const bone = .016 * bell(y, .13, .03) * bell(ax, .16, .045) * front; dx += s * bone; dz += bone * .6; // cheekbones under the eyes
      dz += .030 * bell(y, .215, .06) * bell(ax, .085, .085) * front; // brow and eye plane come forward: small friendly eyes, not deep sockets
      dz -= .022 * bell(y, .155, .03) * bell(x, 0, .05) * front;      // stop between forehead and snout
      const jaw = bell(y, -.03, .05) * smooth((z + .02) / .1); dx += s * .020 * jaw * smooth(ax / .04);
      return growField(out.set(dx * fade, dy * fade, dz * fade), x, y, z, BRUNO.K, smooth((y + .10) / .13));
    },
    *sculptSteps(rig) { reshape(rig.skin.geometry, p => { bulk(p, BRUNO.build); }); yield; rig.castBase = yield* brunoClothes(rig); yield; use(rig.skin.geometry, rig.castBase); },
    face(rig) {
      castMats(rig); emptyMane(rig);
      const head = rig.joints.head, P = new Parts(), fur = lin(BRUNO.fur), Z = seatHead(rig, BRUNO.K);
      for (const s of [-1, 1]) {
        P.sph(V(s * .255, .272, -.04), V(.078, .082, .046), fur, [0, s * .35, s * -.25]); P.sph(V(s * .252, .27, -.008), V(.05, .054, .022), '#a07c66', [0, s * .35, s * -.25]); // round ears, low enough to stay under the cap
        eye(rig, s, .084, .19, Z(.084, .19) - .012, .034, 'hazel', { color: 0x5f3f2a, tilt: -.16 });
        for (const [dy, w] of [[-.052, .034], [-.064, .026]]) P.ribbon([V(s * (.084 - w), .19 + dy + .006, Z(.084 - w, .19 + dy) + .0005), V(s * .084, .19 + dy, Z(.084, .19 + dy) + .002), V(s * (.084 + w), .19 + dy + .008, Z(.084 + w, .19 + dy) + .0005)], .005, .004, '#4a3122', V(0, 1, 0), 10, 6); // bags under the eyes
        brow(rig, [V(s * .036, .224, Z(.04, .224) - .002), V(s * .085, .240, Z(.085, .24) - .001), V(s * .140, .218, Z(.14, .218) - .002)], 0xb8b2a8, .0095); // heavy grey brows that droop at the outside
        P.ribbon([V(s * .012, .048, Z(.012, .05) - .001), V(s * .045, .03, Z(.045, .03) - .001), V(s * .078, .04, Z(.078, .04) - .002)], .0055, .005, '#4a372d', V(0, 1, 0), 12, 6); // mouth line
        for (let k = 0; k < 3; k++) P.sph(V(s * (.05 + k * .02), .075 - k * .008, Z(.05 + k * .02, .075 - k * .008) - .001), V(.0035, .0035, .002), '#8a7a70'); // whisker dots
      }
      const nz = Z(0, .108);
      P.sph(V(0, .114, nz + .002), V(.056, .04, .036), '#211916'); P.sph(V(-.014, .13, nz + .03), V(.014, .008, .006), '#7a706a'); for (const sd of [-1, 1]) P.sph(V(sd * .024, .1, nz + .028), V(.011, .008, .008), '#0d0a09'); // big leathery nose: highlight and nostrils
      for (const [y, w] of [[.292, .07], [.31, .05]]) P.ribbon([V(-w, y - .004, Z(w, y) + .0005), V(0, y + .003, Z(0, y) + .002), V(w, y - .004, Z(w, y) + .0005)], .006, .004, '#5a3b28', V(0, 1, 0), 12, 6); // forehead lines of age
      P.ribbon([V(0, .082, Z(0, .085) + .002), V(0, .05, Z(0, .05) + .002)], .007, .007, '#2a201b', V(1, 0, 0), 6, 6);
      // flat cap: soft crown pulled forward over a short stiff peak
      const cap = '#5b5346', dark = '#454036', top = .355;
      P.sph(V(0, top - .012, -.02), V(.228, .07, .245), cap, [.16, 0, 0]); P.sph(V(0, top - .05, -.03), V(.232, .045, .232), dark, [.1, 0, 0]);
      P.sph(V(0, top - .066, .215), V(.15, .016, .095), dark, [.34, 0, 0]); P.sph(V(0, top + .036, -.03), V(.022, .012, .022), dark);
      { const cq = new THREE.Quaternion().setFromEuler(new THREE.Euler(.16, 0, 0)), cc = V(0, top - .012, -.02), on = (ph, th, k = 1.012) => V(.228 * Math.cos(ph) * Math.sin(th), .07 * Math.cos(th), .245 * Math.sin(ph) * Math.sin(th)).multiplyScalar(k).applyQuaternion(cq).add(cc);
        for (let k = 0; k < 8; k++) { const ph = k / 8 * Math.PI * 2 + .39; P.ribbon([.12, .5, .9, 1.25].map(th => on(ph, th)), .006, .004, '#3f3a31', V(1, 0, 0), 10, 6, q => q.clone().sub(cc).normalize()); } // panel seams on the crown
        P.ribbon([-1.25, -.8, -.4, 0, .4, .8, 1.25].map(a => V(.152 * Math.sin(a), top - .058 - .03 * Math.cos(a), .2 + .096 * Math.cos(a))), .007, .006, '#37322a', V(0, 1, 0), 22, 6); } // stitched edge of the brim
      head.add(grow(P.mesh('Bruno: ears, nose, flat cap'), BRUNO.K));
      BRUNO.mouthZ = Z(0, .03) * BRUNO.K - .012;
    },
    *finishSteps(rig) {
      rig.tail.clear(); rig.ellipsoid(rig.tail, new THREE.MeshStandardMaterial({ color: 0x5f3f2a, roughness: 1 }), V(0, -.06, -.21), V(.06, .055, .05));
      hideKit(rig, ['gloves', 'shorts', 'boots', 'trim']); rig.bodyFurOff = true;
      const j = rig.joints, chest = new Parts(), B = (x, y, back) => seat(rig, x, y, false, .02, back);
      // towel over the left shoulder: down the chest in front, over the trapezius, down the back
      const tx = -.155, T = [], W = (y, back) => seat(rig, tx, y, false, .02, back, .08), sag = k => .012 * Math.sin(k * 2.3);
      for (const [k, y] of [1.33, 1.39, 1.45, 1.51, 1.57, 1.63, 1.68].entries()) T.push(V(tx + sag(k), y, W(y) + .03));
      for (const z of [.11, .04, -.04, -.11]) T.push(V(tx + .012, crest(rig, tx, z, .09, .04) + .03, z));
      for (const [k, y] of [1.68, 1.61, 1.54, 1.47, 1.4].entries()) T.push(V(tx - sag(k), y, W(y, true) - .03));
      const TL = T.map(q => q.clone().sub(V(0, 1.36, 0))), flat = q => V(0, smooth((q.y - .28) / .1), q.z > 0 ? 1 : -1).normalize();
      chest.ribbon(TL, .17, .026, '#f3eee2', V(1, 0, 0), 44, 14); for (const sd of [-1, 1]) chest.ribbon(TL.map(q => q.clone().add(V(sd * .082, 0, 0))), .02, .032, '#e9e3d5', V(1, 0, 0), 44, 8); // terry cloth with thickness and rolled edges
      for (const [a, b] of [[0, 1], [15, 14]]) { const q = T[a].clone().lerp(T[b], .4).sub(V(0, 1.36, 0)); chest.ribbon([q.clone().add(V(-.085, 0, a ? -.009 : .009)), q.clone().add(V(.085, 0, a ? -.009 : .009))], .03, .004, '#4f7fb3', V(0, 1, 0), 4, 6); } // blue stripe at both ends
      // whistle on a cord round the neck
      const wz = B(0, 1.47) + .012, cord = [V(-.105, 1.735, -.02), V(-.09, 1.69, B(.09, 1.69) + .006), V(-.03, 1.52, B(.03, 1.52) + .008), V(0, 1.475, wz), V(.03, 1.52, B(.03, 1.52) + .008), V(.09, 1.69, B(.09, 1.69) + .006), V(.105, 1.735, -.02)];
      chest.ribbon(cord.map(p => p.clone().sub(V(0, 1.36, 0))), .007, .007, '#b3261e', V(0, 0, 1), 30, 6);
      chest.cyl(V(0, 1.445 - 1.36, wz + .012), V(.019, .034, .019), '#c9ccd2', [0, 0, Math.PI / 2]); chest.box(V(.03, 1.452 - 1.36, wz + .012), V(.03, .018, .016), '#c9ccd2'); chest.sph(V(-.006, 1.445 - 1.36, wz + .027), V(.007, .007, .004), '#3b4350');
      j.chest.add(chest.mesh('Bruno: towel and whistle')); yield;
      // cardigan buttons on the spine (belly) and the chest
      const but = new Parts(); for (const y of [1.08, 1.15, 1.22, 1.29]) { but.sph(V(.026, y - 1.13, B(.026, y) + .003), V(.015, .015, .007), '#d9c9a3'); but.sph(V(.026, y - 1.13, B(.026, y) + .009), V(.006, .006, .003), '#8a7a58'); } j.spine.add(but.mesh('Bruno: buttons'));
      bareHands(rig, BRUNO.fur, '#3a2a22'); yield; shoes(rig, { upper: '#4a3a30', toe: '#3c2f27', sole: '#c9c0ae', lace: '#d8d2c4' });
      yield;
      // fur: a ruff round the cheeks and under the jaw, tufts on the back of the head, shaggy grey brows
      const hd = q => [q.x / HS, (q.y - HEAD_Y) / HS, q.z / HS];
      j.head.add(tufts(rig, q => { const [hx, hy, hz] = hd(q), ax = Math.abs(hx); if (q.y < 1.79) return 0; return Math.max(smooth((ax - .17) / .05) * band(hy, -.08, .16, .04) * smooth((hz + .12) / .08), .9 * band(hy, -.11, -.02, .025) * smooth((hz + .1) / .1), .7 * smooth((-hz - .06) / .06) * band(hy, -.06, .24, .05)); },
        { count: 900, len: .075, width: .022, lift: .28, droop: .25, origin: HEAD0, seed: 311, name: 'Bruno: cheek and neck ruff', flow: q => V(q.x * 1.4, -1, q.z * .5 - .15).normalize() }));
      yield;
      j.head.add(tufts(rig, q => { const [hx, hy, hz] = hd(q); return q.y > 1.8 ? bell(hy, .245, .016) * bell(Math.abs(hx), .09, .05) * smooth((hz - .12) / .05) : 0; }, { count: 110, len: .034, width: .011, lift: .4, droop: .05, origin: HEAD0, seed: 77, name: 'Bruno: brows', tone: lin('#d8d2c8'), flow: q => V(q.x * 2.4, .25, .4).normalize() }));
    }
  };
  /** Bruno's clothes are part of him: cardigan over a gym shirt, track pants. Returns the dressed streams. */
  function* brunoClothes(rig) {
    const card = lin(BRUNO.cardigan), rib = lin(BRUNO.rib), shirt = lin(BRUNO.shirt), pants = lin(BRUNO.pants), stripe = lin(BRUNO.stripe), tmp = new THREE.Color(), tmp2 = new THREE.Color();
    return yield* dressSteps(rig.skin.geometry, v => {
      const ax = Math.abs(v.x);
      if (v.y > 1.775 || ax > .915) return null;
      if (v.y < 1.035 && v.arm < .5) { // track pants with a pale side stripe, elastic hem at the ankle
        if (v.y < .115) return null;
        const side = bell(Math.abs(Math.atan2(v.z, ax - (.15 + (1 - v.y) * .07))), 0, .16) * smooth((ax - .2) / .04);
        return { d: .016 + .008 * bell(v.y, .13, .03), c: tmp.copy(pants).lerp(stripe, clamp(side * 1.4)).clone(), move: v.y < .93 ? trouser(v, lerp(.122, .15, smooth((v.y - .5) / .4)), smooth((.93 - v.y) / .1)) : null };
      }
      const front = smooth((v.z - .02) / .06) * (v.arm < .3 ? 1 : 0), open = .016 + .085 * smooth((v.y - 1.30) / .42), k = 1 - front * (1 - smooth((ax - open) / .02)); // k = 0 in the open front (gym shirt), 1 on the cardigan
      const top = 1 - smooth((v.y - 1.735) / .04), hem = bell(v.y, 1.055, .028) * (1 - v.arm), cuff = smooth((ax - .86) / .02), edge = front * bell(ax, open + .03, .016), knit = .5 + .5 * Math.sin((v.arm > .5 ? ax : v.y) * 520);
      const seamC = Math.max(bell(ax, .315, .010) * smooth((v.y - 1.42) / .05), front * Math.max(bell(v.y, 1.2, .005) * band(ax, .1, .24, .008), bell(v.y, 1.09, .005) * band(ax, .1, .24, .008), band(v.y, 1.09, 1.2, .006) * Math.max(bell(ax, .1, .005), bell(ax, .24, .005)))); // shoulder seams and two patch pockets
      const c = tmp.copy(card).lerp(rib, clamp(Math.max(hem, cuff, edge) * (.55 + .45 * knit) + seamC * .9)).multiplyScalar(1 - .07 * Math.sin(v.y * 260 + ax * 90) * Math.sin(ax * 300 + v.z * 200));
      if (k < 1) c.lerp(tmp2.copy(shirt).multiplyScalar(1 - .1 * bell(v.y, 1.75, .02)), 1 - smooth(k / .45));
      const move = v.arm > .5 ? sleeve(v, lerp(.118, .074, smooth((ax - .40) / .48)), smooth((v.arm - .5) / .35)) : v.y < 1.72 ? tube(v, .37, lerp(.37, .23, smooth((v.y - 1.4) / .3)), lerp(.27, .2, smooth((v.y - 1.55) / .17)), (1 - v.arm * 2) * smooth((1.74 - v.y) / .05)) : null;
      return { d: lerp(.006, .022 + .006 * Math.max(hem, cuff) + .007 * edge, k) * lerp(.25, 1, top), c: c.clone(), move };
    }, { relax: 26 });
  }

  /* ---------------------------------------------------------------- Brick: bulldog heavyweight */
  // Upper-body-only fit to the textured bulldog. Keep the inherited rig,
  // joints, waist/shorts closure, wrist cuff and every animation unchanged.
  function brickHeavyweight(p) {
    const x = p.x, ax = Math.abs(x), y = p.y, z = p.z, s = x < 0 ? -1 : 1;
    const top = band(y, 1.28, 1.74, .095), front = smooth((z - .025) / .14), back = smooth((-z - .015) / .12);
    const shoulder = bell(ax, .39, .14) * band(y, 1.45, 1.73, .10);
    const torso = top * (1 - smooth((ax - .27) / .15));
    p.x += x * .095 * torso + s * .039 * shoulder;
    const pec = bell(ax, .155, .105) * bell(y, 1.555 - .031 * smooth(ax / .25), .11) * front * top;
    const lat = bell(ax, .17, .145) * bell(y, 1.49, .19) * back * top;
    p.z += .060 * pec - .046 * lat;
    // A smooth, shallow lower pec fold and separate scapular masses; not a
    // line drawn across the chest. Taper below the ribs and above the collar.
    p.z -= .008 * bell(y, 1.435 + .025 * smooth(ax / .23), .025) * bell(ax, .15, .095) * front;
    p.y += .017 * bell(ax, .16, .11) * bell(y, 1.724, .053) * (1 - front * .6);
    // No horizontal ridge at the top of the traps. The center rear surface
    // ramps inward to the nape, while the wider scapulae retain their mass.
    p.z += .010 * bell(ax, 0, .166) * bell(y, 1.744, .066) * back;
    p.z -= .013 * bell(ax, .086, .11) * band(y, 1.66, 1.79, .066) * back;
    const arm = .18 * bell(ax, .525, .142) * band(y, 1.41, 1.76, .10)
      + .075 * bell(ax, .705, .10) * band(y, 1.46, 1.73, .09);
    p.y += (y - 1.615) * arm; p.z += z * arm;
  }
  let brickCoat = null;
  function brickFur(p, c) {
    const C = brickCoat || (brickCoat = {
      fawn: lin('#a77958'), back: lin('#91684c'), chest: lin('#c7a789'),
      neck: lin('#a67857'), limb: lin('#9f6f50')
    });
    const x = p.x, ax = Math.abs(x), y = p.y, z = p.z;
    const front = smooth((z - .005) / .16), back = smooth((-z - .04) / .16);
    c.copy(C.fawn).lerp(C.back, .73 * back);
    const bib = front * bell(x, -.016, .17) * band(y, 1.11, 1.70, .09);
    c.lerp(C.chest, bib * .51).lerp(C.limb, .47 * smooth((ax - .25) / .39));
    c.lerp(C.neck, .68 * back * bell(x, 0, .19) * smooth((y - 1.58) / .16));
    // Colour breakup is subdued, with small slanting clumps under the existing
    // short-fur bump map. The colour flows with the skinned vertices.
    const grain = Math.sin(x * 291 + y * 61) * Math.sin(z * 182 - y * 73)
      + .56 * Math.sin(x * 197 - y * 42 + z * 129) * Math.sin(z * 188 + y * 104);
    const shade = .042 * front * bell(x, 0, .06) * bell(y, 1.51, .13)
      + .07 * front * bell(ax, .14, .10) * bell(y, 1.45, .027);
    c.multiplyScalar(1 - shade + .019 * grain);
  }
  const BRICK = {
    id: 'brick', K: 1.16, fur: '#dccbb0', light: '#f4ecdf', patch: '#55331f', build: { torso: .17, depth: .2, belly: .03, bellyY: 1.2, chest: .03, arm: .24, leg: .18, neck: 1.0, hips: .08, back: .03, traps: .05, dewlap: .04 },
    trunks: '#b8231d', stripe: '#f4f1ea', gloves: '#1d1f24',
    /** The folds of the face in head coordinates (lion rest surface): each 0..1. Used by the sculpt (grooves and rolls) and by the coat (shade in the folds). */
    folds(x, y, z) {
      const ax = Math.abs(x), front = smooth((z - .08) / .08), mz = smooth((z - .19) / .05), m = mz * (1 - smooth((y - .14) / .04));
      const arc = y - .014 * (1 - Math.min(1, (ax / .11) ** 2));
      return {
        front, m,
        stop: bell(y, .178, .028) * bell(x, 0, .05) * front,                                             // deep stop between the eyes
        rope: bell(arc, .15, .014) * (1 - smooth((ax - .115) / .03)) * smooth((z - .15) / .05),          // rope wrinkle over the nose
        ropeGap: bell(arc, .171, .008) * (1 - smooth((ax - .11) / .03)) * smooth((z - .15) / .05),       // crease above the rope
        furrow: bell(ax, .034, .009) * band(y, .225, .31, .02) * front,                                  // two forehead furrows
        socket: bell(y, .2, .02) * bell(ax, .118, .045) * front,                                         // under the brow
        phil: m * bell(x, 0, .011) * band(y, -.02, .085, .02),                                           // split of the upper lip
        mouth: bell(y, -.024 - .034 * smooth((ax - .05) / .09), .012) * smooth((z - .15) / .05) * (1 - smooth((ax - .17) / .03)), // under the flews
        crease: mz * bell(ax, .172, .012) * band(y, -.04, .1, .025),                                     // flew against the cheek
        flew: m * bell(ax, .1, .052) * band(y, -.04, .085, .03)
      };
    },
    colour(p, c, tawny, light) {
      const patch = lin(BRICK.patch), hx = p.x / HS, hy = (p.y - HEAD_Y) / HS, hz = p.z / HS, ax = Math.abs(p.x);
      if (p.y <= 1.80 || (ax > .25 && p.y < 1.835)) {
        brickFur(p, c); return;
      }
      // The code-built head keeps its previous palette when the authored
      // head is unavailable; the game asset takes over atomically when ready.
      c.lerp(lin('#b08a62'), clamp(.65 * smooth((-p.z + .02) / .14) + .5 * smooth((ax - .5) / .3) + .45 * smooth((.6 - p.y) / .4)));
      {
        const f = BRICK.folds(hx, hy, hz), ahx = Math.abs(hx);
        c.lerp(lin('#c9a67c'), .7 * smooth((hy - .12) / .1) * (1 - bell(hx, 0, .035) * f.front));            // fawn skull, white blaze up the middle
        c.lerp(light, .85 * f.m * (1 - smooth((ahx - .15) / .04)));                                           // white muzzle
        c.lerp(lin('#6b5246'), clamp(.75 * f.m * bell(hy, .1, .045) * bell(hx, 0, .075) + .55 * f.flew * smooth((.02 - hy) / .05))); // dark mask round the nose, darker lip edge
        const k = Math.max(smooth((.125 - Math.hypot(hx - .12, (hy - .2) * .9, (hz - .2) * .4)) / .03), smooth((hx - .14) / .04) * smooth((hy - .17) / .04) * smooth((.12 - hz) / .1));
        if (k > 0) c.lerp(patch, clamp(k));
        const shade = Math.max(f.stop * .8, f.ropeGap, f.furrow * .8, f.socket * .55, f.phil * .9, f.mouth, f.crease * .9); // ambient shade in the folds: they must read on a phone
        c.multiplyScalar(1 - .5 * clamp(shade));
      }
    },
    headForm(x, y, z, out) {
      const s = x < 0 ? -1 : 1, ax = Math.abs(x), fade = smooth((y + .09) / .05), f = BRICK.folds(x, y, z), front = f.front, m = f.m;
      let dx = 0, dy = 0, dz = 0;
      // wide flat skull, heavy cheeks
      const skull = 1 - smooth((z - .13) / .10);
      dx += x * .30 * skull * smooth((y + .04) / .08); dy -= .042 * smooth((y - .22) / .10) * bell(x, 0, .16); dy += .014 * smooth((y - .24) / .09) * bell(ax, .21, .07);
      dx += s * .058 * bell(y, .03, .09) * bell(z, .10, .13) * smooth(ax / .05);
      // flat face: the eye plane comes forward almost to the muzzle; a heavy brow that frowns in the middle
      dz += .082 * bell(y, .2, .085) * (1 - smooth((ax - .2) / .07)) * front;
      const brow = bell(y, .248, .024) * (1 - smooth((ax - .19) / .05)) * front; dz += .03 * brow * (1 - .45 * bell(x, 0, .03)); dy -= .016 * brow * bell(x, 0, .07);
      dz -= .014 * f.socket; dz -= .034 * f.stop; dz -= .015 * f.furrow;
      // short broad muzzle with a rope wrinkle over the nose
      dx += x * .52 * m; dz += .036 * f.rope - .02 * f.ropeGap; dz -= .012 * m * bell(y, .11, .03) * bell(x, 0, .045);
      // heavy flews hang over the corners of the mouth; split lip; crease against the cheek
      dx += s * .046 * f.flew; dz += .036 * f.flew; dy -= .05 * f.flew * smooth((.06 - y) / .09);
      dz -= .032 * f.phil; dz -= .018 * f.crease; dz -= .028 * f.mouth;
      // broad lower jaw pushed forward under them: the underbite
      const jaw = bell(y, -.068, .03) * smooth((z - .08) / .08); dz += .096 * jaw * bell(x, 0, .13); dx += s * .04 * jaw * smooth(ax / .04); dy -= .01 * jaw;
      return growField(out.set(dx * fade, dy * fade, dz * fade), x, y, z, BRICK.K, smooth((y + .10) / .13));
    },
    *sculptSteps(rig) { reshape(rig.skin.geometry, p => { bulk(p, BRICK.build); brickHeavyweight(p); }); yield; normals(rig.skin.geometry, rig.skin.geometry.attributes.position.array, rig.skin.geometry.attributes.normal.array); rig.skin.geometry.attributes.normal.needsUpdate = true; },
    face(rig) {
      castMats(rig); emptyMane(rig);
      const head = rig.joints.head, P = new Parts(), Z = seatHead(rig, BRICK.K), patch = BRICK.patch;
      rig.castMats.dark = new THREE.MeshPhysicalMaterial({ color: 0x4a2a12, roughness: .24, clearcoat: .6 });
      for (const s of [-1, 1]) {
        // rose ears: set high on the corner of the skull, the leaf folded back and down, pink inside
        const ec = s > 0 ? patch : '#c9a67c';
        P.sph(V(s * .225, .315, -.03), V(.05, .045, .03), ec, [.2, s * .6, s * -.5]);
        P.ribbon([V(s * .215, .33, -.03), V(s * .262, .345, -.05), V(s * .305, .318, -.07), V(s * .322, .27, -.068), V(s * .312, .232, -.058)], .09, .02, ec, V(0, .3, 1), 18, 10);
        P.ribbon([V(s * .25, .336, -.036), V(s * .29, .314, -.05), V(s * .304, .276, -.05)], .042, .012, '#d79a92', V(0, .3, 1), 10, 8);
        // wide-set round dark eyes with whites, under lids that frown
        eye(rig, s, .122, .192, Z(.122, .192) - .017, .041, 'dark', { color: s > 0 ? 0x55331f : 0xc9a67c, tilt: .3, open: .14, white: true });
        P.sph(V(s * .052, -.014, Z(.052, -.02) + .012), V(.0125, .026, .012), '#fbf7ee', [-.25, 0, s * .1]); // lower canines of the underbite
      }
      // big dark nose set high between the eyes, with nostrils and a wet highlight
      const nz = Z(0, .128);
      P.sph(V(0, .128, nz + .004), V(.062, .038, .03), '#1c1614'); for (const sd of [-1, 1]) P.sph(V(sd * .027, .116, nz + .026), V(.013, .009, .008), '#060505'); P.sph(V(-.016, .144, nz + .027), V(.014, .007, .005), '#7a716c');
      // the mouth: a dark line in the fold under the flews, lifted at one side (a sneer)
      const lip = x => -.024 - .034 * smooth((Math.abs(x) - .05) / .09) + (x > 0 ? .008 * smooth(x / .1) : 0);
      P.ribbon([-.135, -.1, -.05, 0, .05, .1, .135].map(x => V(x * .86, lip(x * .86), Z(Math.abs(x * .86), lip(x * .86)) - .004)), .008, .007, '#3a2a25', V(0, 1, 0), 26, 6);
      // scar through the brow on the patch side: pale, hairless, two stitch marks
      const sx = .118, scar = [[-.022, .272], [-.008, .25], [.01, .224]].map(([dx, y]) => V(sx + dx, y, Z(sx + dx, y) + .001));
      P.ribbon(scar, .014, .006, '#eaa397', V(1, 0, 0), 12, 6);
      for (const k of [.3, .64]) { const c = scar[0].clone().lerp(scar[2], k); c.z = Z(c.x, c.y) + .002; P.ribbon([c.clone().add(V(-.016, -.006, 0)), c.clone().add(V(.016, .006, 0))], .005, .004, '#d18c80', V(0, 1, 0), 4, 6); }
      head.add(grow(P.mesh('Brick: ears, nose, teeth, scar'), BRICK.K));
      BRICK.mouthZ = Z(0, .03) * BRICK.K - .004;
    },
    *finishSteps(rig) {
      rig.tail.clear(); rig.ellipsoid(rig.tail, new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 1 }), V(0, -.05, -.2), V(.04, .045, .04));
      // red trunks with a white side stripe and a white waistband, on the heavier hips
      const g = rig.shorts.geometry; reshape(g, p => bulk(p, BRICK.build)); yield;
      const P = g.attributes.position, col = new Float32Array(P.count * 3), red = lin(BRICK.trunks), white = lin(BRICK.stripe), c = new THREE.Color();
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), side = smooth((Math.abs(x) - .2) / .02) * bell(z, -.005, .05), hem = 1 - smooth((y - .752) / .012); c.copy(red).lerp(white, clamp(Math.max(side, hem * .0))); col.set([c.r, c.g, c.b], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      rig.shorts.material.vertexColors = true; rig.shorts.material.color.set(0xffffff); // the cloth material belongs to this rig alone
      if (rig.shortsPiping) rig.shortsPiping.visible = false; // his trunks carry their own white side stripe (vertex colours)
      for (const m of kitParts(rig).trim) { if (m.geometry.type === 'CylinderGeometry') { m.material = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: .6 }); m.scale.x *= 1 + BRICK.build.torso * .9 + BRICK.build.hips; m.scale.z *= 1 + BRICK.build.depth * .9 + BRICK.build.hips; } else m.visible = false; }
      rig.gloveMeshes.L.material.color.set(BRICK.gloves);
      rig.skin.material.roughness = .91; rig.skin.material.bumpScale = .0052; // richer existing short-coat texture, not an extra surface
    }
  };
  const DEFS = { bruno: BRUNO, brick: BRICK };
  /** The rabbit gets the same fur care: a cheek ruff, fur behind the ears and a chest tuft (identity unchanged). */
  function groom(rig) {
    if (!rig || rig.cast || rig.species !== 'rabbit' || rig.storyGroomed || !rig.skin?.geometry.attributes.color) return false; rig.storyGroomed = true;
    const j = rig.joints, hd = q => [q.x / HS, (q.y - HEAD_Y) / HS, q.z / HS], white = lin('#f0e9df');
    j.head.add(tufts(rig, q => { if (q.y < 1.8) return 0; const [hx, hy, hz] = hd(q), ax = Math.abs(hx); return smooth((ax - .135) / .04) * band(hy, -.04, .1, .035) * smooth((hz + .06) / .08) * (1 - smooth((hz - .1) / .05)); },
      { count: 520, len: .06, width: .019, lift: .28, droop: .2, origin: HEAD0, seed: 23, name: 'Rabbit: cheek ruff', flow: q => V(q.x * 2.2, -.7, -.35).normalize() }));
    return true;
  }
  function groomAll() { const e = window.app?.engine; if (!e) return; for (const c of [e.coach, ...Object.values(e.roster?.coaches || {}), e.arena?.rabbit, ...Object.values(e.arena?.padTrainers || {})]) groom(c); }
  if (typeof window.addEventListener === 'function') { window.addEventListener('load', () => setTimeout(groomAll, 0)); window.addEventListener('shadowbox-character', () => setTimeout(groomAll, 0)); }

  /* ---------------------------------------------------------------- kit parts, bare hands, shoes */
  /** The boxing kit as lists of objects (for hiding and restoring): gloves (everything on the hand joints), shorts, boots, trim. */
  function kitParts(rig) {
    const j = rig.joints, own = o => !o.userData.storyPart && !o.isBone, list = { gloves: [], shorts: [rig.shorts], boots: [], trim: [], fur: [rig.bodyFur, rig.storyChestFur].filter(Boolean) };
    for (const s of ['L', 'R']) { list.gloves.push(...j['hand' + s].children.filter(own)); list.boots.push(...j['foot' + s].children.filter(own)); list.trim.push(...j['thigh' + s].children.filter(own)); }
    list.trim.push(...j.hips.children.filter(o => own(o) && o.isMesh));
    list.shorts.push(...rig.root.children.filter(o => o.isSkinnedMesh && o !== rig.skin && o !== rig.shorts && o !== rig.bodyFur && own(o))); // Shop gear skinned to the body (trunk waistband)
    return list;
  }
  function hideKit(rig, groups) { const k = kitParts(rig); for (const gname of groups) for (const o of k[gname] || []) o.visible = false; }
  /** Bare hands (GOTR-0100): the character's own animal paws from adventure/story/paws.js (one continuous surface per paw: fingers,
   *  pads, claws; relaxed / open / point / grip / fist by the pose), coat sampled from the forearm (fur is the fallback), species
   *  from the character. o.wraps: white hand wraps over the wrist, palm and knuckles in the same mesh. Returns [L, R]. */
  function bareHands(rig, fur, pad, o = {}) {
    if (window.Paws) return window.Paws.attach(rig, { fur: o.fur, fallback: fur, pad, wraps: !!o.wraps, species: o.species });
    const out = []; // no paw builder loaded: a plain closed hand
    for (const s of ['L', 'R']) {
      const P = new Parts(); P.sph(V(0, -.06, .004), V(.05, .07, .036), fur); P.cyl(V(0, 0, 0), V(.045, .06, .04), fur); const m = P.mesh('Bare hand'); rig.joints['hand' + s].add(m); out.push(m);
      if (o.wraps) { const W = new Parts(); W.cyl(V(0, -.03, 0), V(.054, .09, .044), '#e2dccf'); const w = W.mesh('Hand wraps'); w.userData.wraps = true; rig.joints['hand' + s].add(w); out.push(w); }
    }
    return out;
  }
  /** Street shoes on the foot joints (foot frame: sole at y = -0.08, toes toward +z). */
  function shoes(rig, o) {
    const out = [];
    for (const s of ['L', 'R']) {
      const P = new Parts();
      P.sph(V(0, -.066, .045), V(.066, .022, .168), o.sole); P.sph(V(0, -.062, .045), V(.0685, .012, .171), o.edge || o.sole); // sole with a foxing line
      P.sph(V(0, -.030, .098), V(.059, .042, .108), o.upper); P.sph(V(0, -.012, -.035), V(.056, .058, .078), o.upper); P.sph(V(0, .012, .02), V(.05, .05, .07), o.upper, [-.35, 0, 0]);
      P.sph(V(0, -.040, .168), V(.056, .03, .05), o.toe); // rubber toe cap
      P.tor(V(0, .052, -.02), V(.05, .05, .05), o.collar || o.upper, [Math.PI / 2, 0, 0]);
      for (let k = 0; k < 4; k++) P.ribbon([V(-.028, .0 + k * .011, .112 - k * .024), V(0, .012 + k * .011, .118 - k * .024), V(.028, .0 + k * .011, .112 - k * .024)], .006, .004, o.lace, V(0, 0, 1), 6, 6);
      const m = P.mesh('Street shoe'); rig.joints['foot' + s].add(m); out.push(m);
    }
    return out;
  }

  /* ---------------------------------------------------------------- outfits (the Fighter and anyone else on the rig) */
  const HOODIE = { lion: ['#8f959c', '#787e86'], rabbit: ['#a55a3c', '#8a4630'] }; // grey marl on the lion, faded rust on the grey rabbit
  const FUR = { lion: { fur: '#b98143', pad: '#4a3324' }, rabbit: { fur: '#939ba7', pad: '#c79a9a' } };
  const OUTFITS = {
    kit: null,
    // arrival clothes: a grey marl hoodie, worn jeans, tired canvas sneakers, bare hands
    street: {
      hide: ['gloves', 'shorts', 'boots', 'trim', 'fur'],
      cloth(rig, tint) {
        const tone = HOODIE[rig.species] || HOODIE.lion, hood = tint ? lin(tint).lerp(lin('#8a8f96'), .35) : lin(tone[0]), dark = tint ? hood.clone().multiplyScalar(.72) : lin(tone[1]), denim = lin('#3d5b86'), worn = lin('#7f9cc4'), seam = lin('#c9a36a'), tmp = new THREE.Color();
        return v => {
          const ax = Math.abs(v.x);
          if (v.y > 1.772 || ax > .925 || v.y < .112) return null;
          if (v.y < 1.045 && v.arm < .5) { // jeans: side seam, faded thighs and knees, a turned-up hem
            const cx = .15 + (1 - v.y) * .07, ang = Math.atan2(v.z, ax - cx), seamLine = bell(Math.abs(ang), 0, .05) * smooth((ax - .2) / .03);
            const fade = Math.max(.5 * bell(v.y, .8, .16) * smooth(v.z / .05), .3 * bell(v.y, .55, .09) * smooth(v.z / .04)) * bell(ax, cx, .09);
            const hem = 1 - smooth((v.y - .135) / .02), fold = .0035 * Math.sin(v.y * 95 + ang * 2) * bell(v.y, .3, .16);
            const c = tmp.copy(denim).lerp(worn, clamp(fade)).lerp(seam, clamp(seamLine * .8)).lerp(worn, hem * .6).clone().multiplyScalar(1 - .06 * Math.sin(v.y * 700 + ax * 300));
            return { d: .013 + .009 * hem + fold * .15 + .004 * bell(v.y, .9, .12), c, move: v.y < .93 ? trouser(v, lerp(.112, .124, smooth((v.y - .5) / .4)), smooth((.93 - v.y) / .1)) : null };
          }
          // hoodie: ribbed hem and cuffs, a kangaroo pocket, loose over the waist
          const hem = 1 - smooth((v.y - 1.085) / .02), cuff = smooth((ax - .875) / .02), front = smooth((v.z - .02) / .06) * (1 - v.arm);
          const pocket = front * band(v.y, 1.10, 1.275, .012) * (1 - smooth((ax - (.185 - (v.y - 1.10) * .28)) / .012)), pocketEdge = front * Math.max(bell(v.y, 1.28, .009) * (1 - smooth((ax - .14) / .01)), bell(ax, .185 - (v.y - 1.10) * .28, .008) * band(v.y, 1.10, 1.28, .01));
          const waist = bell(v.y, 1.2, .14) * (1 - v.arm), wr = v.arm > .5 ? .004 * Math.sin(ax * 62) * bell(ax, .66, .11) : 0; // a few soft folds at the elbow only
          const rib = (hem > .2 || cuff > .2) ? .5 + .5 * Math.sin((cuff > .2 ? Math.atan2(v.z, v.y - 1.62) * 26 : Math.atan2(v.z, v.x) * 44)) : 0;
          const seamH = Math.max(bell(ax, .315, .010) * smooth((v.y - 1.42) / .05), bell(v.z, -.005, .005) * smooth((ax - .2) / .04) * (1 - v.arm) * (v.y < 1.4 ? 1 : 0), v.arm > .6 ? bell(Math.atan2(v.z, v.y - 1.615), -1.57, .05) : 0);
          const c = tmp.copy(hood).lerp(dark, clamp(Math.max(hem, cuff) * (.45 + .4 * rib) + pocketEdge * .9 + seamH * .75)).clone().multiplyScalar(1 - .07 * Math.sin(v.y * 900 + v.x * 610) * Math.sin(v.z * 770));
          const gather = .0045 * Math.sin(Math.atan2(v.z, v.x) * 13) * bell(v.y, 1.14, .05) * (1 - v.arm);
          const move = v.arm > .5 ? sleeve(v, lerp(.112, .07, smooth((ax - .40) / .48)), smooth((v.arm - .5) / .35)) : v.y < 1.73 ? tube(v, .30, lerp(.262, .19, smooth((v.y - 1.56) / .17)), lerp(.225, .17, smooth((v.y - 1.6) / .13)), (1 - v.arm * 2) * smooth((1.75 - v.y) / .05)) : null;
          return { d: .022 + .006 * waist + .005 * pocket + wr + gather - .006 * Math.max(hem, cuff) * (1 - rib * .5) - .006 * smooth((v.y - 1.71) / .06), c, move };
        };
      },
      parts(rig, add, tint) {
        const f = FUR[rig.species] || FUR.lion, j = rig.joints, B = (x, y, back) => seat(rig, x, y, false, .02, back);
        for (const m of bareHands(rig, f.fur, f.pad)) add(m);
        for (const m of shoes(rig, { upper: '#d6cfbf', toe: '#bdb5a3', sole: '#a79e8c', edge: '#8c3b33', lace: '#efeadf', collar: '#b9b1a0' })) add(m);
        // the hood lies on the upper back; a collar ring and two drawstrings in front
        const hc = tint ? lin(tint).lerp(lin('#8a8f96'), .35) : lin((HOODIE[rig.species] || HOODIE.lion)[0]), P = new Parts(), hood = hc, dark = hc.clone().multiplyScalar(.72), bz = B(0, 1.66, true), o = V(0, 1.36, 0), L = p => p.clone().sub(o);
        P.sph(L(V(0, 1.63, bz - .02)), V(.2, .17, .07), hood, [.2, 0, 0]); P.sph(L(V(0, 1.675, bz - .068)), V(.13, .09, .03), dark, [.2, 0, 0]); for (const sd of [-1, 1]) P.sph(L(V(sd * .13, 1.72, bz * .5 - .01)), V(.075, .06, .1), hood, [0, sd * .5, 0]);
        P.tor(L(V(0, 1.775, -.012)), V(.118, .135, .11), hood, [Math.PI / 2 - .22, 0, 0]);
        for (const s of [-1, 1]) { const z = B(s * .045, 1.62); P.ribbon([L(V(s * .05, 1.70, B(s * .05, 1.70) + .01)), L(V(s * .045, 1.64, B(s * .045, 1.64) + .01)), L(V(s * .05, 1.575, B(s * .05, 1.575) + .008))], .008, .008, '#e9e4d8', V(1, 0, 0), 10, 6); P.sph(L(V(s * .05, 1.568, B(s * .05, 1.575) + .008)), V(.008, .012, .008), '#e9e4d8'); }
        const m = P.mesh('Hood, collar, drawstrings'); j.chest.add(m); add(m);
      }
    }
  };
  // the docks: long track pants, hand wraps, no gloves, bare chest
  OUTFITS.track_wraps = {
    hide: ['gloves', 'shorts', 'boots', 'trim'],
    cloth(rig, tint) {
      const pants = lin('#2f333b'), stripe = lin(tint || '#d9d4c6'), tmp = new THREE.Color();
      return v => { if (v.y > 1.075 || v.y < .112 || v.arm > .5) return null; const ax = Math.abs(v.x), side = bell(Math.abs(Math.atan2(v.z, ax - (.15 + (1 - v.y) * .07))), 0, .16) * smooth((ax - .2) / .04), band2 = 1 - smooth((1.045 - v.y) / .02);
        return { d: (.015 + .008 * bell(v.y, .13, .03)) * (1 - .4 * smooth((v.y - 1.05) / .025)), c: tmp.copy(pants).lerp(stripe, clamp(side * 1.3)).lerp(lin('#1d2026'), band2).clone(), move: v.y < .93 ? trouser(v, lerp(.112, .126, smooth((v.y - .5) / .4)), smooth((.93 - v.y) / .1)) : null }; };
    },
    parts(rig, add) {
      const f = FUR[rig.species] || FUR.lion;
      for (const m of bareHands(rig, f.fur, f.pad, { wraps: true })) add(m); // the paws in white wraps (wrist, palm, knuckles; fingers free): one mesh per hand
      for (const m of shoes(rig, { upper: '#3b3e46', toe: '#2a2d33', sole: '#c9c0ae', lace: '#d8d2c4' })) add(m);
    }
  };
  const state = rig => rig.storyCast || (rig.storyCast = { outfit: 'kit', built: {}, hidden: [], base: null, bag: null });
  function outfit(rig, name, o = {}) {
    if (!rig?.skin || !(name in OUTFITS)) return false;
    if (rig.cast) return true; // story characters wear their own clothes (Bruno) or their kit (Brick)
    const tint = name !== 'kit' && o.tint ? String(o.tint) : '', key = name + (tint ? '|' + tint : '');
    groom(rig); const st = state(rig), g = rig.skin.geometry; if (st.key === key || (name === 'kit' && st.outfit === 'kit')) return true;
    // back to the kit: streams and every visibility flag exactly as they were
    if (st.outfit !== 'kit') { OUTFITS[st.outfit]?.off?.(rig); use(g, st.base); for (const [o, v] of st.hidden) o.visible = v; st.hidden = []; for (const m of st.built[st.key].parts) m.visible = false; if (st.bag) st.bag.visible = false; st.outfit = 'kit'; st.key = 'kit'; }
    if (name === 'kit') { shelveLooks(st); return true; }
    const def = OUTFITS[name]; if (!st.base || st.base.temp) st.base = grab(g);
    let b = st.built[key];
    if (!b) { b = st.built[key] = { parts: [], streams: null }; if (def.cloth) { b.streams = st.early?.key === key ? st.early.streams : dress(g, def.cloth(rig, tint), { relax: 26 }); st.early = null; use(g, b.streams); } if (def.parts) def.parts(rig, m => b.parts.push(m), tint); } // small parts are seated on the dressed surface
    if (b.streams) use(g, b.streams);
    const kit = kitParts(rig); for (const k of def.hide || []) for (const o of kit[k] || []) { st.hidden.push([o, o.visible]); o.visible = false; }
    for (const m of b.parts) m.visible = true; def.on?.(rig); st.outfit = name; st.key = key; restTopology(rig); shelveLooks(st); return true;
  }
  const OWN = SWAP.slice(0, 3); // the kit's muscle streams are shared by the species
  function shelveLooks(st) {
    const worn = st.outfit === 'kit' ? st.base : st.built[st.key].streams; if (!worn) return;
    if (st.outfit !== 'kit') shelve(st.base, worn, OWN); for (const k in st.built) shelve(st.built[k].streams, worn);
  }
  const outfitOf = rig => rig?.storyCast?.outfit || 'kit';

  /* ---------------------------------------------------------------- duffel bag */
  /** A worn canvas duffel bag along x (0.56 m long), origin at its centre. strap: a carrying loop for the shoulder. */
  function duffelParts(P, at = V(), strap = null) {
    const canvas = '#6b6d4e', dark = '#4f5139', tan = '#b08a55', A = p => p.clone().add(at);
    P.cyl(A(V()), V(.135, .52, .125), canvas, [0, 0, Math.PI / 2]); for (const s of [-1, 1]) { P.sph(A(V(s * .26, 0, 0)), V(.07, .135, .125), dark); P.tor(A(V(s * .2, 0, 0)), V(.132, .122, .12), tan, [0, Math.PI / 2, 0]); }
    P.ribbon([A(V(-.2, .128, 0)), A(V(0, .134, 0)), A(V(.2, .128, 0))], .022, .008, '#2f3026', V(0, 0, 1), 8, 6); // zip
    for (const z of [-1, 1]) P.ribbon([A(V(-.11, .1, z * .085)), A(V(-.07, .19, z * .05)), A(V(.07, .19, z * .05)), A(V(.11, .1, z * .085))], .024, .008, tan, V(0, 0, 1), 14, 6); // two grab handles
    P.box(A(V(.08, -.02, .118)), V(.13, .09, .02), dark); // side pocket
    if (strap) P.ribbon(strap, .042, .009, tan, V(0, 0, 1), 34, 8);
    return P;
  }
  function duffel() { const m = duffelParts(new Parts()).mesh('Duffel bag'); m.userData.mane = false; return m; }
  /** The bag on the Fighter's back, strap over the right shoulder and across the chest. */
  function bag(rig, mode) {
    const st = state(rig);
    if (!st.bag && mode === 'shoulder') {
      const B = (x, y, back) => seat(rig, x, y, false, .03, back), o = V(0, 1.36, 0), L = p => p.clone().sub(o), bz = B(-.12, 1.2, true) - .15;
      const at = V(-.2, 1.16, bz), strap = [V(-.34, 1.2, bz + .11), V(-.3, 1.3, B(-.26, 1.3, true) - .03), V(-.05, 1.6, B(-.05, 1.6, true) - .03), V(.17, 1.765, -.02), V(.19, 1.7, B(.19, 1.66) + .03), V(.06, 1.5, B(.06, 1.5) + .03), V(-.16, 1.3, B(-.16, 1.3) + .035), V(-.3, 1.2, .12), V(-.36, 1.17, bz + .13)].map(L);
      const g = new THREE.Group(); g.name = 'Duffel bag on the shoulder';
      const body = new Parts(); duffelParts(body, V(), null); const bm = body.mesh('Duffel bag'); bm.position.copy(L(at)); bm.rotation.set(.0, .28, -.5); g.add(bm);
      const sp = new Parts(); sp.ribbon(strap, .046, .01, '#b08a55', V(0, 0, 1), 44, 8, q => V(q.x, 0, q.z + .01).normalize().add(V(0, smooth((q.y - .3) / .08) * 1.2, 0)).normalize()); g.add(sp.mesh('Duffel strap'));
      rig.joints.chest.add(g); st.bag = g; st.bagBody = bm;
    }
    if (st.bag) st.bag.visible = mode === 'shoulder';
    return true;
  }

  /* ---------------------------------------------------------------- rigs */
  // A finished rig is 40-70 MB of numbers on the page's side. On a phone the ones nobody plays with are let go (trim), the
  // longest unused first; the next film or bout that needs one builds it again under its own loading cover.
  const CROWD = 5; // the largest cast of a film
  const cache = {}, making = new Map(), used = {}, releasers = new Set(), emptied = new Set(); let turn = 0;
  const TEXTURES = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'emissiveMap', 'alphaMap', 'aoMap'];
  function idle(c) {
    const e = window.app?.engine, a = e?.arena, v = a?.fightView; if (c.root.parent) return false;
    return ![e?.coach, a?.castOpponent, a?.rabbit, a?.lion, ...Object.values(a?.padTrainers || {}), ...Object.values(v?.coaches || {})].includes(c) && !Object.values(a?.models || {}).includes(c.root);
  }
  /** Frees the graphics copies of everything under root, except the pictures the player's own Fighter wears too. */
  function free(root) {
    const kept = new Set(), maps = m => TEXTURES.map(k => m[k]).filter(t => t?.isTexture);
    window.app?.engine?.coach?.root?.traverse(o => { for (const m of [].concat(o.material || [])) for (const t of maps(m)) kept.add(t); });
    root?.traverse(o => { o.geometry?.dispose?.(); o.skeleton?.dispose?.(); for (const m of [].concat(o.material || [])) { for (const t of maps(m)) if (!kept.has(t)) t.dispose(); m.dispose?.(); } });
  }
  /** Lets one rig go: its graphics copies are freed and nothing here holds it. False while it is on a stage. */
  function release(id) {
    const c = cache[id]; if (!c || !idle(c)) return false;
    delete cache[id]; delete used[id]; for (const f of releasers) try { f(c, id); } catch (x) { console.warn('cast release', x); }
    free(c.root);
    return true;
  }
  /** Phones: at most `keep` rigs nobody plays with stay in memory. want: ids a coming scene needs; they stay and are not counted. */
  function trim(keep = 2, want = null) {
    if (!window.GpuOnly?.small()) return 0; let n = 0; if (!keep) for (const f of emptied) f();
    const free = Object.keys(cache).filter(id => !want?.has(id) && idle(cache[id])).sort((p, q) => used[p] - used[q]);
    while (free.length > keep) if (release(free.shift())) n++;
    return n;
  }
  /** The small painted parts (fur locks, chains, shoes, noses) are written three corners a triangle. Corners with the same place,
   *  direction and colour, bit for bit, become one: the same picture from about a fifth of the numbers. */
  function* joinParts(rig) {
    const list = new Set(), held = new Set(); for (const s of ['L', 'R']) rig.joints['hand' + s].traverse(o => held.add(o)); // the films measure what a hand holds by every third corner (dream-pose.js)
    rig.root.traverse(o => { const g = o.geometry; if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.userData.storyPart && !held.has(o) && g && !g.index && g.drawRange.count === Infinity && Object.keys(g.attributes).sort().join() === 'color,normal,position' && o.name !== 'Bruno: towel and whistle') list.add(g); }); // his whistle's cord is found by its place in the list (cast-market.js)
    for (const g of list) {
      const A = ['position', 'normal', 'color'].map(k => g.attributes[k]), n = A[0].count; if (n < 60 || A.some(a => a.isInterleavedBufferAttribute || a.itemSize !== 3 || a.count !== n || !(a.array instanceof Float32Array))) continue;
      const [p, q, c] = A.map(a => bitsOf(a.array)); let bits = 8; while ((1 << bits) < n * 1.6) bits++;
      const mask = (1 << bits) - 1, slot = new Int32Array(1 << bits), first = new Int32Array(n), index = new Uint32Array(n); let m = 0;
      for (let i = 0, o = 0; i < n; i++, o += 3) {
        let h = Math.imul(p[o], 0x9E3779B1) ^ Math.imul(p[o + 1], 0x85EBCA6B) ^ Math.imul(p[o + 2], 0xC2B2AE35) ^ Math.imul(q[o] ^ q[o + 1] << 1 ^ q[o + 2] << 2, 0x27D4EB2F), k = (h ^ h >>> 15) & mask;
        for (; slot[k]; k = (k + 1) & mask) { const f = first[slot[k] - 1] * 3; if (p[f] === p[o] && p[f + 1] === p[o + 1] && p[f + 2] === p[o + 2] && q[f] === q[o] && q[f + 1] === q[o + 1] && q[f + 2] === q[o + 2] && c[f] === c[o] && c[f + 1] === c[o + 1] && c[f + 2] === c[o + 2]) break; }
        if (!slot[k]) { first[m] = i; slot[k] = ++m; } index[i] = slot[k] - 1;
      }
      if (m > n * .8) continue;
      for (const a of A) { const out = new Float32Array(m * 3), src = a.array; for (let i = 0; i < m; i++) { const f = first[i] * 3; out[i * 3] = src[f]; out[i * 3 + 1] = src[f + 1]; out[i * 3 + 2] = src[f + 2]; } a.array = out; a.count = m; }
      g.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(index) : index, 1)); yield;
    }
  }
  // making: characters under construction (prepare), finished on the spot when rig() needs one
  function* rigSteps(id, data) {
    const c = yield* window.LionCoach.grow(data, id === 'pip' ? { species: 'rabbit' } : { species: 'lion', cast: DEFS[id] }); c.root.name = 'Story character ' + id;
    if (c.bodyFurOff && c.bodyFur) { c.bodyFur.visible = false; if (window.GpuOnly?.small()) { const g = c.bodyFur.geometry; for (const k in g.attributes) if (k !== 'position') g.setAttribute(k, new THREE.BufferAttribute(new g.attributes[k].array.constructor(0), g.attributes[k].itemSize)); g.userData = {}; } } // a coat this character never shows: 2.3 MB. The places stay: the trunks' waistband is fitted round them (game-accessories.js)
    yield; yield* joinParts(c); restTopology(c); cache[id] = c; used[id] = ++turn;
  }
  const dataOf = engine => { const e = engine || window.app?.engine, data = e?.roster?.data || e?.arena?.data; return data && window.LionCoach ? data : null; };
  function rig(id, engine) {
    if (!DEFS[id] && id !== 'pip') return null;
    used[id] = ++turn; if (cache[id]) return cache[id];
    const data = dataOf(engine); if (!data) return null;
    const steps = making.get(id) || rigSteps(id, data); making.delete(id); drain(steps); return cache[id] || null;
  }
  /** Builds the characters a coming scene needs before the scene is built, a slice at a time (slices.js): the page goes on drawing.
   *  o: { alive() -> false stops it, ms: work between two pauses (20; less while something is being played), street: a rig whose street clothes are needed too }. */
  async function prepare(ids, engine, o = {}) {
    const data = dataOf(engine), S = window.Slices, alive = o.alive || (() => true); if (!data || !S) return;
    { const want = new Set(ids); trim(Math.max(0, Math.min(2, CROWD - want.size)), want); } // before the next ones are built, not after
    for (const id of new Set(ids)) {
      if (cache[id]) used[id] = ++turn; // wanted soon: the last to be let go
      if (cache[id] || (!DEFS[id] && id !== 'pip') || !alive()) continue;
      const steps = making.get(id) || rigSteps(id, data); making.set(id, steps);
      try { await S.run(steps, { ms: o.ms, alive: () => alive() && making.get(id) === steps }); } finally { if (making.get(id) === steps) making.delete(id); }
      await S.rest();
    }
    if (o.street && alive() && window.StoryCast.streetWear?.prewarmSteps) await S.run(window.StoryCast.streetWear.prewarmSteps(o.street), { alive });
  }
  /** The character becomes the sparring partner / fight Opponent until restore() is called. */
  function asOpponent(engine, id) {
    const c = rig(id, engine), arena = engine?.arena; if (!c || !arena) return () => {};
    const before = arena.castOpponent || null; arena.castOpponent = c;
    return () => { if (arena.castOpponent === c) arena.castOpponent = before; if (arena.rabbit === c && !arena.castOpponent) { c.root.parent?.remove(c.root); arena.rabbit = null; delete arena.models.rabbit; } trim(); };
  }
  /** Opens the mouth for speech (0..1). Uses the face acting parts the rig makes on its first update. */
  function talk(rig, amount) { const f = rig.faceActing; if (!f) return; const a = clamp(amount); f.inner.visible = a > .06; f.inner.scale.y = .001 + .016 * a; f.lip.position.y = -.016 * a; }

  window.StoryCast = {
    ids: Object.keys(DEFS), names: { bruno: { en: 'Bruno', he: 'ברונו', ru: 'Бруно' }, brick: { en: 'Brick', he: 'בריק', ru: 'Брик' } }, defs: DEFS,
    rig, get light() { return !!window.GpuOnly?.small(); }, release, free, trim, onRelease: f => releasers.add(f), onEmpty: f => emptied.add(f), // onEmpty: trim(0), others let their spare rigs go too
     asOpponent, outfit, outfitOf, bag, duffel, talk, groom, groomAll, tufts,
    get outfits() { return Object.keys(OUTFITS); },
    registerOutfit(name, def) { if (name && name !== 'kit' && def) OUTFITS[name] = def; },
    prepare, made: id => !!cache[id], Parts, seat, dress, dressSteps, bulk, kitParts, bareHands, untangle, untangleSteps, weld, rings, shelve
  };
})();
