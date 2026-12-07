/* Dock workers: the crew standing round the bare-knuckle fight in the Dockside Hangar (arena-sets.js 'docks', the Docks films
 * and the fight against Rourke). Owner 2026-12-07: "Redesign better some port workers from Fight with alligator. Make them more
 * realistic and less geometric than now. Make different ones."
 *
 * The general crowd (arena-sets.js spectators) is the same small kit of tubes and balls in every venue. The dock crew gets its own
 * people, still built from code, with no textures or extra draw calls, and baked into the same per-sector batches:
 *   - eight working species with their own heads: bear, bull (horns, nose ring), boar (tusks, bristle crest), walrus (tusks,
 *     moustache), hippo, rhino (two horns), bulldog (jowls), wolf; brows, eyelids, cheeks, nostrils, optional beard;
 *   - three builds (lean, broad, heavy with a belly) on a torso with shaped cross sections (chest, shoulder blades, belly), not a tube;
 *   - workwear in layers: hi-vis vests with reflective bands over tees or hoodies, bib overalls on rolled-up flannel sleeves,
 *     canvas work jackets, oilskin rain jackets, a singlet with a tool belt; work gloves, boots with a sole and a toe cap;
 *   - hard hats, beanies with a turned cuff, caps, ear defenders round the neck; a coffee cup in a hand;
 *   - shading carried per vertex ('shade'): creases at hems and joints, dirt toward the boots, darker fur on the crown and back.
 * Three levels of detail, as the general crowd: 0 far (the crews on the containers), 1 middle, 2 the front ring the films shoot
 * from 2-3 m. Each level stays under the per-person cap of tests/arena-crowd.test.cjs (1,500 triangles), and arena-sets.js gives
 * the closest people the finest level that the set's triangle budget allows.
 * API (used by arena-sets.js when a crowd style has workers:true): DockWorkers.plan(sp) -> plan, DockWorkers.parts(tier, plan)
 * -> {body, head, hat} geometries with 'slot' and 'shade' attributes; plan.palette colours the slots (linear RGB). */
(() => {
  const THREE = typeof window !== 'undefined' && window.THREE || (typeof global !== 'undefined' && global.THREE);
  const PI = Math.PI;
  const lin = hex => { const c = new THREE.Color(hex).convertSRGBToLinear(); return [c.r, c.g, c.b]; };
  const random = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const weighted = (rnd, list) => { let t = 0; for (const [, w] of list) t += w; let x = rnd() * t; for (const [v, w] of list) if ((x -= w) < 0) return v; return list[list.length - 1][0]; };
  const pick = (rnd, list) => list[Math.floor(rnd() * list.length) % list.length];

  // Palette slots (the plan's palette is indexed by these).
  const SL = { fur: 0, fur2: 1, eye: 2, glint: 3, inner: 4, nose: 5, shirt: 6, top: 7, reflect: 8, pants: 9, boot: 10, sole: 11, hat: 12, hat2: 13,
    glove: 14, belt: 15, metal: 16, tusk: 17, cup: 18, phone: 19, horn: 20, beard: 21, white: 22, brow: 23 };
  const SLOTS = 24, CAP = 1500; // triangles per worker at full detail, under tests/arena-crowd.test.cjs PERSON_MAX (1,500)

  // Level of detail: segments of each part.
  const LOD = [
    { torso: 6, rings: 'far', arm: 4, armRings: 'far', hand: [4, 2], fingers: false, leg: 4, boot: [4, 2], sole: false, neck: 4, skull: [7, 4], muzzle: [5, 3], nose: null, eye: [3, 2], pupil: false, glint: false, brow: false, lid: false, ear: [3, 2], cheek: null, small: [4, 2], horn: 3, hat: [6, 2], shell: false, detail: false, shoulder: null, collar: false },
    { torso: 9, rings: 'mid', arm: 6, armRings: 'mid', hand: [5, 3], fingers: false, leg: 6, boot: [6, 3], sole: true, neck: 6, skull: [10, 6], muzzle: [7, 4], nose: [4, 3], eye: [4, 3], pupil: false, glint: false, brow: true, lid: false, ear: [4, 2], cheek: null, small: [4, 2], horn: 4, hat: [8, 3], shell: false, detail: false, shoulder: null, collar: true },
    { torso: 11, rings: 'fine', arm: 6, armRings: 'fine', hand: [5, 3], fingers: true, leg: 6, boot: [6, 3], sole: true, neck: 7, skull: [10, 7], muzzle: [7, 4], nose: [5, 3], eye: [4, 3], pupil: true, glint: true, brow: true, lid: true, ear: [5, 3], cheek: [5, 3], small: [5, 3], horn: 4, hat: [9, 3], shell: true, detail: true, shoulder: [5, 3], collar: true }
  ];

  // ------------------------------------------------------------------ geometry builder
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const M = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
  const Mdir = (p, dir, sx, sy, sz, roll = 0) => { const q = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...dir).normalize()); if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, roll)); return new THREE.Matrix4().compose(_v.set(...p), q, _s.set(sx, sy, sz)); };
  const SPH = new Map(), sph = (w, h, half) => { const k = w + 'x' + h + (half ? 'h' : ''); if (!SPH.has(k)) SPH.set(k, new THREE.SphereGeometry(1, w, h, 0, 2 * PI, 0, half ? PI / 2 : PI)); return SPH.get(k); };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // A far-away work boot in unit space: flat sole on the floor, a tall heel at the back (-z), sloping down over the instep to a blunt toe (+z).
  const BOOT_FAR = (() => {
    const v = { hl: [-1, 0, -.75], hr: [1, 0, -.75], tl: [-.85, 0, 1], tr: [.85, 0, 1], al: [-.85, 1, -.6], ar: [.85, 1, -.6], il: [-.8, .42, .35], ir: [.8, .42, .35] };
    const quads = [['hl', 'hr', 'ar', 'al'], ['al', 'ar', 'ir', 'il'], ['il', 'ir', 'tr', 'tl'], ['hr', 'tr', 'ir', 'ar'], ['tl', 'hl', 'al', 'il']], pos = [], idx = [];
    for (const qd of quads) { const o = pos.length / 3; qd.forEach(k => pos.push(...v[k])); idx.push(o, o + 2, o + 1, o, o + 3, o + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();

  class Part {
    constructor() { this.p = []; this.n = []; this.s = []; this.h = []; this.i = []; this.meta = {}; }
    // An indexed geometry with normals, transformed by m; slot and shade may be functions of the unit-space vertex (x,y,z).
    put(g, m, slot, shade = 1) {
      const P = g.attributes.position, N = g.attributes.normal, I = g.index, o = this.p.length / 3, nm = new THREE.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0, v = new THREE.Vector3(), n = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i); v.set(x, y, z).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.s.push(typeof slot === 'function' ? slot(x, y, z) : slot); this.h.push(typeof shade === 'function' ? shade(x, y, z) : shade);
      }
      for (let i = 0; i < I.count; i += 3) { const a = o + I.getX(i), b = o + I.getX(i + 1), c = o + I.getX(i + 2); if (flip) this.i.push(a, c, b); else this.i.push(a, b, c); }
      return this;
    }
    // A loft through rings {p:[x,y,z], a (radius along the frame's first axis, front for a torso), ab (radius behind, default a),
    // b (side radius), e (superellipse exponent, 2 = ellipse), slot (number or fn(u, ring) with u 0..1 round the ring from the front),
    // shade (number or fn(u, ring))}. Smooth normals; closed rings share their seam; o.arc = [from, to] for an open shell.
    loft(rings, seg, o = {}) {
      const n = rings.length, P = rings.map(r => new THREE.Vector3(...r.p)), arc = o.arc, cols = arc ? seg + 1 : seg, pos = [], sl = [], sh = [], idx = [];
      const t = new THREE.Vector3(), a = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(); let prev = null;
      for (let k = 0; k < n; k++) {
        if (k === 0) t.subVectors(P[1], P[0]); else if (k === n - 1) t.subVectors(P[k], P[k - 1]); else t.subVectors(P[k + 1], P[k]).normalize().add(a.subVectors(P[k], P[k - 1]).normalize());
        t.normalize();
        N.copy(prev || o.front || (Math.abs(t.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1))); N.addScaledVector(t, -N.dot(t)).normalize(); B.crossVectors(t, N); prev = N.clone();
        const r = rings[k], e = 2 / (r.e || 2);
        for (let j = 0; j < cols; j++) {
          const u = j / seg, th = arc ? arc[0] + (arc[1] - arc[0]) * u : 2 * PI * u, c = Math.cos(th), s = Math.sin(th);
          const cc = Math.sign(c) * Math.pow(Math.abs(c), e), ss = Math.sign(s) * Math.pow(Math.abs(s), e), ra = c >= 0 ? r.a : (r.ab ?? r.a);
          const x = P[k].x + N.x * cc * ra + B.x * ss * r.b, y = P[k].y + N.y * cc * ra + B.y * ss * r.b, z = P[k].z + N.z * cc * ra + B.z * ss * r.b;
          const uu = arc ? th / (2 * PI) : u;
          pos.push(x, y, z); sl.push(typeof r.slot === 'function' ? r.slot(uu, r) : r.slot); sh.push(typeof r.shade === 'function' ? r.shade(uu, r) : (r.shade ?? 1));
        }
      }
      for (let k = 0; k < n - 1; k++) for (let j = 0; j < seg; j++) { const A = k * cols + j, b = k * cols + (arc ? j + 1 : (j + 1) % cols), c = A + cols, d = b + cols; idx.push(A, b, c, b, d, c); }
      const cap = (k, dir) => { const r = rings[k], c = pos.length / 3, tt = (k ? P[k].clone().sub(P[k - 1]) : P[0].clone().sub(P[1])).normalize(), ctr = P[k].clone().addScaledVector(tt, Math.min(r.a, r.b) * (o.capBulge ?? .45)); pos.push(ctr.x, ctr.y, ctr.z); sl.push(typeof r.slot === 'function' ? r.slot(.5, r) : r.slot); sh.push(typeof r.shade === 'function' ? r.shade(.5, r) : (r.shade ?? 1)); for (let j = 0; j < seg; j++) { const A = k * cols + j, b = k * cols + (j + 1) % cols; if (dir < 0) idx.push(c, b, A); else idx.push(c, A, b); } };
      if (o.cap0 && !arc) cap(0, -1); if (o.cap1 && !arc) cap(n - 1, 1);
      if (o.flip) for (let i = 0; i < idx.length; i += 3) { const x = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = x; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const base = this.p.length / 3, Pn = g.attributes.normal;
      for (let i = 0; i < pos.length / 3; i++) { this.p.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); this.n.push(Pn.getX(i), Pn.getY(i), Pn.getZ(i)); this.s.push(sl[i]); this.h.push(sh[i]); }
      for (const i of idx) this.i.push(base + i); g.dispose();
      return this;
    }
    geometry() {
      const g = new THREE.BufferGeometry(), count = this.p.length / 3;
      // Fine shading the light bake cannot give a shape this size: cloth and fur grain, and a little darker toward the floor.
      const h = this.h.map((v, i) => { const x = this.p[i * 3], y = this.p[i * 3 + 1], z = this.p[i * 3 + 2], grain = Math.sin(x * 61.3 + y * 17.1) * Math.sin(z * 53.7 - y * 41.9 + x * 9.3); return v * (.95 + .05 * grain) * (this.meta.head ? .84 : .86 + .14 * Math.min(1, y / 1.1)); }); // heads sit right under the work lamp
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2)); g.setAttribute('slot', new THREE.Float32BufferAttribute(this.s, 1)); g.setAttribute('shade', new THREE.Float32BufferAttribute(h, 1));
      g.setIndex(this.i); g.userData = this.meta; return g;
    }
  }

  // ------------------------------------------------------------------ species heads
  // skull [rx,ry,rz]; muzzle [y,z,rx,ry,rz]; nose [rx,ry,rz] at the muzzle tip; eyes [x,y]; ears kind; fur colours; extras.
  const SPECIES = {
    bear: { w: 16, skull: [.112, .106, .106], muzzle: [-.03, .085, .062, .05, .06], nose: [.03, .02, .02], eyes: [.047, .026], ears: 'round', ear: [.04, .038, .02, .086, .078, -.012], fur: ['#5e4635', '#6e5240', '#3f3129', '#7a5a3c'], fur2: ['#a5876a', .55], nosec: '#1a1513', cheeks: .9 },
    bull: { w: 12, skull: [.112, .112, .112], muzzle: [-.045, .098, .074, .056, .056], nose: [.05, .028, .016], eyes: [.06, .022], ears: 'side', ear: [.026, .06, .016, .11, .02, -.02], horns: true, ring: .5, fur: ['#4a3324', '#2b2421', '#7a5236', '#8f6a4e'], fur2: ['#cdb7a5', .55], nosec: '#3a2c2a', cheeks: .6 },
    boar: { w: 12, skull: [.104, .1, .11], muzzle: [-.04, .105, .05, .045, .085], nose: [.042, .034, .012], snout: true, eyes: [.044, .028], ears: 'point', ear: [.04, .085, .02, .06, .08, -.03, .35], tusks: 'up', crest: true, fur: ['#4b3f37', '#5d4a3a', '#3a3330'], fur2: ['#7f6a5b', .35], nosec: '#9a6e66', cheeks: .8 },
    walrus: { w: 9, skull: [.118, .108, .112], muzzle: [-.05, .075, .085, .06, .06], nose: [.03, .016, .014], eyes: [.05, .035], ears: 'none', tusks: 'down', moustache: true, fur: ['#8d6a55', '#7a5c4a', '#a27f68'], fur2: ['#c5a68e', .4], nosec: '#3a2a24', cheeks: 1.2 },
    hippo: { w: 9, skull: [.114, .1, .11], muzzle: [-.04, .095, .092, .068, .072], nose: [.016, .012, .01], nostrilsTop: true, eyes: [.05, .055], ears: 'tiny', ear: [.022, .024, .012, .07, .095, -.02], fur: ['#7a6f78', '#6d6470', '#857a76'], fur2: ['#c8a3a0', .4], nosec: '#3b3034', cheeks: .9 },
    rhino: { w: 9, skull: [.1, .1, .112], muzzle: [-.04, .11, .056, .058, .08], nose: [.02, .012, .01], eyes: [.058, .02], ears: 'tube', ear: [.02, .06, .02, .06, .09, -.03, .25], rhino: true, fur: ['#8a8b88', '#76787a', '#9a9690'], fur2: ['#a9a6a0', .25], nosec: '#3d3c3a', cheeks: .5 },
    bulldog: { w: 12, skull: [.108, .1, .102], muzzle: [-.04, .072, .07, .05, .05], nose: [.032, .02, .018], eyes: [.05, .022], ears: 'flop', ear: [.034, .05, .02, .092, .045, -.02], jowls: true, fur: ['#c9a27a', '#9a7656', '#c8b393', '#6e5444'], fur2: ['#efe4d2', .45], nosec: '#1a1616', cheeks: 1.1 },
    wolf: { w: 10, skull: [.1, .1, .104], muzzle: [-.036, .105, .046, .04, .076], nose: [.022, .016, .016], eyes: [.043, .028], ears: 'point', ear: [.042, .095, .02, .06, .085, -.02, .22], ruff: true, fur: ['#7d7d82', '#5e5e63', '#9a948a'], fur2: ['#e2ddd2', .6], nosec: '#141212', cheeks: 1 }
  };

  function headPart(tier, sp, o) {
    const D = SPECIES[sp], L = LOD[tier], q = new Part(), [a, b, c] = D.skull, [my, mz, ma, mb, mc] = D.muzzle; q.meta.head = true;
    // Skull: darker on the crown and the back of the head, light under the chin; the muzzle in the second fur colour.
    q.put(sph(...L.skull), M(0, 0, 0, 0, 0, 0, a, b, c), (x, y, z) => (z > .55 && y < -.25 ? SL.fur2 : SL.fur), (x, y, z) => .9 + .1 * Math.max(0, z) - .06 * Math.max(0, y) * (z < 0 ? 1.4 : 1));
    if (L.cheek && D.cheeks) for (const s of [-1, 1]) q.put(sph(...L.cheek), M(s * a * .52, -b * .42, c * .48, 0, s * .4, 0, a * .42 * D.cheeks, b * .38, c * .42), SL.fur, .96);
    // Muzzle: lighter fur; a boar's long snout ends in a flat disc.
    if (D.snout) q.loft([{ p: [0, my + .01, mz - mc * .7], a: mb * 1.15, b: ma * 1.1, slot: SL.fur, shade: .95 }, { p: [0, my, mz], a: mb, b: ma, slot: SL.fur2 }, { p: [0, my - .004, mz + mc * .9], a: mb * .85, b: ma * .9, slot: SL.nose, shade: .9 }], L.muzzle[0], { cap1: true, capBulge: .08, front: new THREE.Vector3(0, 1, 0) });
    else q.put(sph(...L.muzzle), M(0, my, mz, 0, 0, 0, ma, mb, mc), (x, y, z) => (y < -.35 && z > .2 && tier ? SL.inner : SL.fur2), (x, y) => .97 + .05 * y);
    // Jowls (bulldog), a walrus's moustache pads, a hippo's wide lips.
    if (D.jowls || D.moustache) for (const s of [-1, 1]) q.put(sph(...(L.cheek || L.small)), M(s * ma * .55, my - mb * .55, mz + mc * .35, 0, 0, s * .25, ma * .62, mb * .7, mc * .7), D.moustache ? SL.beard : SL.fur2, .93);
    // Nose: a pad at the muzzle tip (nostrils on top for the hippo).
    if (L.nose && !D.snout) {
      if (D.nostrilsTop) for (const s of [-1, 1]) q.put(sph(...L.nose), M(s * ma * .45, my + mb * .9, mz + mc * .55, 0, 0, 0, ...D.nose), SL.nose, .8);
      else q.put(sph(...L.nose), M(0, my + mb * .42, mz + mc * .9, -.3, 0, 0, ...D.nose), SL.nose, .85);
    }
    if (L.detail && D.snout) for (const s of [-1, 1]) q.put(sph(3, 2), M(s * ma * .35, my - .004, mz + mc * .96 + .002, 0, 0, 0, .009, .012, .004), SL.eye, .8); // nostrils in the boar's disc
    // Mouth line under the muzzle: a thin dark crease.
    if (L.detail) q.put(sph(5, 2), M(0, my - mb * .78, mz + mc * .35, 0, 0, 0, ma * .7, .006, mc * .55), SL.eye, .7);
    // Eyes: white, iris with a glint, an upper lid and a brow ridge that give the face a mood.
    for (const s of [-1, 1]) {
      const ex = s * D.eyes[0], ey = D.eyes[1], ez = c * Math.sqrt(Math.max(.05, 1 - (ex / a) ** 2 - (ey / b) ** 2)), n = new THREE.Vector3(ex / a / a, ey / b / b, ez / c / c).normalize(), yaw = Math.atan2(n.x, n.z);
      const er = sp === 'walrus' || sp === 'rhino' ? .013 : .017;
      if (L.pupil) {
        q.put(sph(...L.eye), M(ex - n.x * .004, ey, ez - n.z * .006, 0, yaw, 0, er * 1.05, er * 1.1, er * .7), SL.white, .9);
        q.put(sph(4, 3), M(ex + n.x * .003, ey - .001, ez + n.z * .002, 0, yaw, 0, er * .7, er * .78, er * .55), SL.eye);
      } else q.put(sph(...L.eye), M(ex - n.x * .004, ey, ez - n.z * .004, 0, yaw, 0, er, er * 1.1, er * .7), SL.eye);
      if (L.glint) q.put(sph(3, 2), M(ex + n.x * .009 + .004, ey + .006, ez + n.z * .008, 0, yaw, 0, .004, .004, .003), SL.glint);
      if (L.lid) q.put(sph(5, 2, true), M(ex - n.x * .001, ey + .002, ez - n.z * .004, -.35 - o.lid, yaw, s * .1, er * 1.3, er * 1.15, er * 1.0), SL.fur, .88);
      if (L.brow) q.put(sph(4, 2), M(ex * 1.02, ey + er * 1.5, ez - .006, -.2, yaw, s * (.25 + o.brow), er * 1.9, er * .55, er * .9), SL.brow, .85);
    }
    // Ears.
    if (D.ear) {
      const [ew, eh, ed, x, y, z, tilt = 0] = D.ear;
      for (const s of [-1, 1]) {
        if (D.ears === 'round' || D.ears === 'tiny') { q.put(sph(...L.ear), M(s * x, y, z, 0, 0, -s * .3, ew, eh, ed), SL.fur, .9); if (L.detail) q.put(sph(4, 2), M(s * x * .98, y - .002, z + ed * .7, 0, 0, -s * .3, ew * .6, eh * .6, ed * .4), SL.inner, .85); }
        else if ((D.ears === 'point' || D.ears === 'tube') && o.hatLow) q.loft([{ p: [s * a * .86, -.01, z], a: ed, b: ew * .9, slot: SL.fur, shade: .85 }, { p: [s * (a * .86 + eh * .45), .008, z], a: ed * .8, b: ew * (D.ears === 'tube' ? .75 : .55), slot: SL.fur }, { p: [s * (a * .86 + eh * .85), .022, z + .005], a: ed * .3, b: ew * (D.ears === 'tube' ? .45 : .12), slot: SL.fur, shade: .85 }], L.ear[0], { cap1: true, front: new THREE.Vector3(0, 0, 1) }); // under a hard hat or a cap the ears fold out sideways below the brim
        else if (D.ears === 'point' || D.ears === 'tube') q.loft([{ p: [s * x, y - eh * .1, z], a: ed, b: ew, slot: SL.fur, shade: .9 }, { p: [s * (x + eh * Math.sin(tilt) * .5), y + eh * .5, z], a: ed * .8, b: ew * (D.ears === 'tube' ? .8 : .6), slot: SL.fur }, { p: [s * (x + eh * Math.sin(tilt)), y + eh, z + .005], a: ed * .3, b: ew * (D.ears === 'tube' ? .45 : .12), slot: SL.fur, shade: .85 }], L.ear[0], { cap1: true });
        else if (D.ears === 'side') q.put(sph(...L.ear), M(s * x, y, z, 0, s * .4, -s * 1.25, ew, eh, ed), (xx, yy, zz) => (zz > .3 ? SL.inner : SL.fur), .9);
        else q.put(sph(...L.ear), M(s * x, y, z, .15, 0, s * .3, ew, eh, ed), SL.fur2, .8); // flop
      }
    }
    // Horns, tusks, crest, ruff, beard.
    if (D.horns) for (const s of [-1, 1]) q.loft([{ p: [s * a * .82, b * .5, -.01], a: .026, b: .026, slot: SL.horn, shade: .8 }, { p: [s * a * 1.35, b * .62, 0], a: .02, b: .02, slot: SL.horn }, { p: [s * a * 1.62, b * 1.05, .02], a: .012, b: .012, slot: SL.horn }, { p: [s * a * 1.6, b * 1.42, .03], a: .003, b: .003, slot: SL.horn, shade: 1.1 }], L.horn, { cap0: true });
    if (D.ring && L.detail) q.put(new THREE.TorusGeometry(1, .18, 3, 6), M(0, my - mb * .15, mz + mc * .98, PI / 2.3, 0, 0, .022, .022, .022), SL.metal);
    if (D.tusks) for (const s of [-1, 1]) {
      const up = D.tusks === 'up', base = [s * ma * .78, my - mb * .4, mz + mc * .45], tip = up ? [s * ma * 1.05, my + mb * .9, mz + mc * .55] : [s * ma * .55, my - mb * 2.9, mz + mc * .7];
      q.loft([{ p: base, a: up ? .009 : .014, b: up ? .009 : .014, slot: SL.tusk, shade: .9 }, { p: lerp3(base, tip, .6), a: up ? .007 : .011, b: up ? .007 : .011, slot: SL.tusk }, { p: tip, a: .002, b: .002, slot: SL.tusk, shade: 1.05 }], L.horn);
    }
    if (D.rhino) { q.loft([{ p: [0, my + mb * .55, mz + mc * .45], a: .034, b: .026, slot: SL.horn, shade: .85 }, { p: [0, my + mb * 1.6, mz + mc * .62], a: .018, b: .014, slot: SL.horn }, { p: [0, my + mb * 2.7, mz + mc * .55], a: .002, b: .002, slot: SL.horn, shade: 1.1 }], L.horn); q.loft([{ p: [0, my + mb * 1.05, mz - mc * .35], a: .018, b: .015, slot: SL.horn, shade: .85 }, { p: [0, my + mb * 1.75, mz - mc * .3], a: .002, b: .002, slot: SL.horn }], L.horn); }
    if (D.crest && tier) q.loft([-.6, -.2, .2, .55].map((t, i) => ({ p: [0, b * (.92 - .25 * t * t), c * t], a: .02, b: .012 + .006 * (i % 2), slot: SL.beard, shade: .85 })), 5, { cap0: true, cap1: true, front: new THREE.Vector3(0, 1, 0) });
    if (D.ruff && tier) for (const s of [-1, 1]) q.put(sph(...L.small), M(s * a * .72, -b * .35, c * .1, 0, 0, s * .5, a * .45, b * .55, c * .55), SL.fur2, .95);
    if (o.beard && !D.moustache) q.put(sph(...L.small), M(0, my - mb * 1.15, mz - mc * .05, .4, 0, 0, ma * .7, mb * 1.1, mc * .6), SL.beard, .9);
    return q.geometry();
  }

  // Hats sit on the species' own skull (horns and ears poke past a beanie; a hard hat rides high on a bull).
  function hatPart(tier, kind, sp) {
    const [a, b, c] = SPECIES[sp].skull, L = LOD[tier], q = new Part(), lift = SPECIES[sp].horns ? .015 : 0; q.meta.head = true;
    if (kind === 'hard') {
      q.put(sph(L.hat[0], L.hat[1], true), M(0, .035 + lift, -.004, 0, 0, 0, a * 1.15, b * 1.0, c * 1.18), SL.hat, (x, y) => .92 + .14 * y);
      // The brim is a lip: out from the dome's edge and down its rim (wider over the face).
      const lip = tier ? [[.035, 1, 1, 1, 1, .86], [.03, 1.27, 1.1, 1.13, 1.18, 1], [.017, 1.25, 1.08, 1.11, 1.16, .74]] : [[.035, 1, 1, 1, 1, .86], [.025, 1.27, 1.1, 1.13, 1.18, .9]];
      q.loft(lip.map(([y, f, bk, sd, , sh]) => ({ p: [0, y + lift, -.004], a: c * 1.18 * f, ab: c * 1.18 * bk, b: a * 1.15 * sd, slot: SL.hat, shade: sh })), L.hat[0], { front: new THREE.Vector3(0, 0, 1) }); // the ridge over the crown
    } else if (kind === 'beanie') {
      q.put(sph(L.hat[0], L.hat[1], true), M(0, .03, -.006, -.08, 0, 0, a * 1.08, b * 1.02, c * 1.08), SL.hat, (x, y) => .88 + .12 * y);
      q.loft([{ p: [0, .02, -.006], a: c * 1.13, b: a * 1.13, slot: SL.hat2, shade: .85 }, { p: [0, .065, -.012], a: c * 1.12, b: a * 1.12, slot: SL.hat2 }], L.hat[0], { front: new THREE.Vector3(0, 0, 1) });
    } else {
      q.put(sph(L.hat[0], L.hat[1], true), M(0, .04, -.006, 0, 0, 0, a * 1.07, b * .84, c * 1.07), SL.hat, (x, y) => .9 + .1 * y);
      q.put(sph(L.hat[0], 2), M(0, .046, c * .92, -.14, 0, 0, a * .8, .01, c * .66), SL.hat2, .85);
    }
    return q.geometry();
  }

  // ------------------------------------------------------------------ bodies
  // Torso cross section by height [y, centre z, front depth, back depth, half width]; build multiplies width and depth, a belly adds
  // to the front between the belt and the chest.
  const PROFILE = [[.80, 0, .07, .08, .1], [.84, -.004, .1, .118, .165], [.9, -.01, .11, .124, .178], [.96, -.006, .108, .112, .17], [1.03, 0, .106, .104, .166], [1.11, .01, .118, .104, .178], [1.2, .014, .128, .108, .192], [1.28, .012, .128, .11, .2], [1.34, .004, .108, .104, .196], [1.39, -.004, .074, .086, .14], [1.43, 0, .05, .052, .06]];
  const profile = y => { let i = 1; while (i < PROFILE.length - 1 && PROFILE[i][0] < y) i++; const A = PROFILE[i - 1], B = PROFILE[i], t = Math.max(0, Math.min(1, (y - A[0]) / (B[0] - A[0]))), s = t * t * (3 - 2 * t); return A.slice(1).map((v, k) => v + (B[k + 1] - v) * s); }; // [centre z, front depth, back depth, half width]
  const RINGS = { far: [.8, 1.0, 1.25, 1.43], mid: [.8, .88, .98, 1.08, 1.19, 1.29, 1.37, 1.43], fine: [.8, .86, .94, 1.02, 1.12, 1.22, 1.31, 1.375, 1.435] };
  const BUILD = { lean: { w: .93, d: .92, belly: 0, arm: .92 }, broad: { w: 1.1, d: 1.02, belly: .008, arm: 1.12 }, heavy: { w: 1.08, d: 1.08, belly: .055, arm: 1.04 } };

  // Workwear: the top's hem, the sleeve ('short', 'rolled', 'long', 'none'), a vest or jacket shell over it, bands, bib overalls.
  const OUTFIT = {
    vestTee: { hem: .96, sleeve: 'short', shell: 'vest', bands: [1.07, 1.19] },
    vestHoodie: { hem: .9, sleeve: 'long', shell: 'vest', bands: [1.07, 1.19], hood: true },
    overalls: { hem: .96, sleeve: 'rolled', bib: 1.25 },
    jacket: { hem: .86, sleeve: 'long', shell: 'jacket', collar: true },
    hivisJacket: { hem: .86, sleeve: 'long', shell: 'jacket', collar: true, bands: [1.04], armBand: true },
    rain: { hem: .74, sleeve: 'long', shell: 'rain', collar: true, hood: true },
    singlet: { hem: .96, sleeve: 'none', belt: true }
  };
  const WEAR = [['vestTee', 4], ['vestHoodie', 2], ['overalls', 2.5], ['jacket', 2], ['hivisJacket', 1.5], ['rain', 1], ['singlet', 1.2]];
  // Arms: elbow, wrist, hand centre and hand kind for the arm on side s (+1 / -1); standing coordinates, +z faces the fight.
  const ARM = {
    down: s => [[s * .25, 1.07, -.03], [s * .262, .835, .02], [s * .265, .77, .03], 'open'],
    pocket: s => [[s * .255, 1.08, -.05], [s * .185, .89, .065], [s * .176, .87, .07], 'fist'],
    hips: s => [[s * .39, 1.11, -.07], [s * .21, .975, 0], [s * .186, .962, .004], 'fist'],
    crossF: s => [[s * .25, 1.11, .1], [-s * .03, 1.2, .235], [-s * .11, 1.21, .24], 'fist'],
    crossB: s => [[s * .262, 1.12, .085], [-s * .02, 1.24, .195], [-s * .1, 1.25, .18], 'fist'],
    fist: s => [[s * .31, 1.565, 0], [s * .285, 1.8, .045], [s * .28, 1.855, .055], 'fist'],
    up: s => [[s * .34, 1.56, -.01], [s * .37, 1.8, .02], [s * .375, 1.865, .025], 'open'],
    pump: s => [[s * .28, 1.25, .2], [s * .26, 1.47, .26], [s * .26, 1.525, .27], 'fist'],
    point: s => [[s * .24, 1.27, .22], [s * .22, 1.33, .46], [s * .215, 1.335, .515], 'point'],
    clap: s => [[s * .25, 1.1, .1], [s * .07, 1.26, .25], [s * .045, 1.29, .27], 'open'],
    cup: s => [[s * .27, 1.08, .05], [s * .2, 1.17, .27], [s * .19, 1.19, .3], 'cup'],
    phone: s => [[s * .265, 1.15, .12], [s * .13, 1.38, .26], [s * .11, 1.43, .28], 'phone'],
    phoneHigh: s => [[s * .31, 1.55, .1], [s * .23, 1.78, .2], [s * .22, 1.83, .22], 'phone']
  };
  const POSES = { idle: ['down', 'down'], pockets: ['pocket', 'pocket'], hips: ['hips', 'hips'], hip: ['hips', 'down'], crossed: ['crossF', 'crossB'], clap: ['clap', 'clap'], point: ['down', 'point'],
    fist: ['down', 'fist'], fistPocket: ['pocket', 'fist'], up: ['up', 'up'], pump: ['hips', 'pump'], cup: ['down', 'cup'], cupHip: ['hips', 'cup'], phone: ['down', 'phone'], phoneHigh: ['pocket', 'phoneHigh'] };
  const CALM = [['idle', 1.4], ['pockets', 1.6], ['hips', 1.4], ['hip', 1.2], ['crossed', 3], ['clap', 1], ['point', 1], ['cup', 1.2], ['cupHip', .8]];
  const CHEER = [['up', 1], ['fist', 1.2], ['fistPocket', 1], ['pump', 1.2], ['point', .6]];
  const LEG = { stand: s => [[s * .1, .86, 0], [s * .11, .48, .02], [s * .115, .1, -.005]], wide: s => [[s * .105, .86, 0], [s * .15, .48, .015], [s * .19, .1, 0]],
    shift: s => (s > 0 ? [[.1, .86, 0], [.12, .49, .07], [.14, .105, .05]] : LEG.stand(s)) };

  function bodyPart(tier, pl) {
    const L = LOD[tier], O = OUTFIT[pl.outfit], Bd = BUILD[pl.build], q = new Part(), wd = Bd.w, dp = Bd.d;
    const shellOn = O.shell && L.shell, eps = .005;
    // Torso: the shirt or top, with the trousers below the hem; reflective bands where the vest or jacket is drawn into the torso.
    const cuts = [O.hem, O.bib].filter(Boolean), bands = (O.bands || []).filter(() => tier), ys = new Set(RINGS[L.rings].filter(y => !cuts.some(c => Math.abs(c - y) < .02)));
    for (const y of cuts) { ys.add(y - eps); ys.add(y + eps); }
    if (!shellOn) for (const y of bands) { ys.add(y - .024); ys.add(y - .013); ys.add(y + .013); ys.add(y + .024); }
    const topSlot = (y, u) => {
      if (O.bib && y < O.bib) return SL.pants; // bib overalls: denim up to the chest
      if (y < O.hem) return SL.pants;
      if (O.shell && !shellOn) { if (O.shell === 'vest' && y > 1.34) return SL.shirt; if (bands.some(b => Math.abs(y - b) < .015)) return SL.reflect; const front = Math.abs(u - .5) > .47; return front && O.shell !== 'rain' && y > 1.0 ? SL.shirt : SL.top; }
      return O.shell === 'jacket' || O.shell === 'rain' ? SL.shirt : (O.sleeve === 'none' ? SL.shirt : SL.shirt);
    };
    const rings = [...ys].sort((u, v) => u - v).map(y => {
      const [z, df, db, w] = profile(y), belly = Bd.belly * Math.exp(-(((y - 1.06) / .09) ** 2)), hemBump = Math.abs(y - O.hem - eps) < 1e-4 ? .006 : 0;
      return { p: [0, y, z + belly * .5], a: df * dp + belly + hemBump, ab: db * dp + hemBump, b: w * wd + hemBump + belly * .4, e: y > .86 && y < 1.36 ? 2.5 : 2.1, slot: u => topSlot(y, u),
        shade: u => { const back = Math.cos(u * 2 * PI) < -.2 ? .93 : 1, hem = y > O.hem - .03 && y < O.hem ? .8 : 1, belt = y > .89 && y < .95 ? .9 : 1, chestUnder = y > 1.04 && y < 1.12 ? .94 : 1; return back * hem * belt * chestUnder; } };
    });
    q.loft(rings, shellOn ? L.torso - 1 : L.torso, { front: new THREE.Vector3(0, 0, 1), cap1: true, cap0: true, capBulge: .12 }); // under a vest or jacket one segment less
    // Neck, with the shirt collar round it.
    q.loft([{ p: [0, 1.4, -.01], a: .056 * dp, b: .06 * wd, slot: SL.fur, shade: .82 }, ...(tier ? [{ p: [0, 1.47, .006], a: .05, b: .052, slot: SL.fur, shade: .9 }] : []), { p: [0, 1.53, .016], a: .046, b: .048, slot: SL.fur }], L.neck);
    if (L.collar && O.sleeve !== 'none') q.loft([{ p: [0, 1.39, -.008], a: .07 * dp, ab: .08 * dp, b: .088 * wd, slot: SL.shirt, shade: .9 }, { p: [0, 1.435, -.002], a: .062, ab: .068, b: .066, slot: SL.shirt, shade: .82 }], L.neck, { front: new THREE.Vector3(0, 0, 1) });
    // The shell: an open hi-vis vest with two bands, an open canvas jacket, or a long oilskin coat.
    if (shellOn) {
      const kind = O.shell, top = kind === 'vest' ? 1.355 : 1.39, bottom = kind === 'rain' ? O.hem : kind === 'vest' ? .93 : O.hem, open = kind === 'vest' ? .5 : kind === 'rain' ? .12 : .36;
      const sy = [bottom, ...(bands.length ? [.9, 1.3] : [.9, 1.0, 1.12, 1.24, 1.32]).filter(y => y > bottom + .03 && y < top - .03), top]; // band rings shape the middle
      for (const b of bands) sy.push(b - .024, b - .013, b + .013, b + .024); // crisp bands: two rings inside, two just outside
      sy.sort((u, v) => u - v);
      q.loft(sy.map(y => { const [z, df, db, w] = profile(Math.max(y, .86)), belly = Bd.belly * Math.exp(-(((y - 1.06) / .09) ** 2)), flare = y < .9 ? (.9 - y) * .5 : 0, k = kind === 'vest' ? 1.0 : 1.04;
        return { p: [0, y, z + belly * .5], a: (df * dp + belly) * k + .017 + flare, ab: db * dp * k + .017 + flare, b: (w * wd + belly * .4) * k + .017 + flare, e: 2.5,
          slot: bands.some(b => Math.abs(y - b) < .015) ? SL.reflect : SL.top, shade: u => (Math.abs(u - .5) > .44 ? .86 : 1) * (y < bottom + .02 ? .85 : 1) }; }), L.torso - 1, { front: new THREE.Vector3(0, 0, 1), arc: [open, 2 * PI - open] }); // the same segments as the torso under it: no chord cuts inside
      if (O.collar && L.collar) for (const s of [-1, 1]) q.put(sph(4, 2), M(s * .07 * wd, 1.405, .05, -.5, s * .5, s * .5, .05, .012, .04), SL.top, .9);
      if (L.detail && kind !== 'vest') q.put(sph(3, 2), M(0, (top + bottom) / 2 + .1, profile(1.15)[1] * dp + .016, 0, 0, 0, .004, (top - bottom) * .36, .003), SL.metal, .9); // the zip
    }
    if (O.hood && tier) q.put(sph(...L.small), M(0, 1.4, -.12 * dp, -.4, 0, 0, .14 * wd, .085, .085), O.shell === 'rain' ? SL.top : SL.shirt, .86);
    // Bib straps with buckles; a tool belt; ear defenders resting round the neck.
    if (O.bib && tier) for (const s of [-1, 1]) {
      const out = (y, back) => { const [z, df, db] = profile(y); return z + (back ? -(db * dp + .008) : df * dp + .008 + Bd.belly * Math.exp(-(((y - 1.06) / .09) ** 2))); };
      q.loft([{ p: [s * .075 * wd, O.bib - .01, out(O.bib)], a: .005, b: .022, slot: SL.pants }, { p: [s * .085 * wd, 1.33, out(1.33)], a: .005, b: .021, slot: SL.pants }, { p: [s * .1 * wd, 1.428, -.004], a: .01, b: .021, slot: SL.pants }, { p: [s * .075 * wd, 1.32, out(1.32, true)], a: .005, b: .021, slot: SL.pants }, { p: [s * .05 * wd, 1.16, out(1.16, true)], a: .005, b: .022, slot: SL.pants }], 4);
      if (L.detail) q.put(sph(3, 2), M(s * .075 * wd, O.bib + .01, out(O.bib) + .006, 0, 0, 0, .014, .012, .006), SL.metal);
    }
    if ((O.belt || pl.belt) && tier) {
      const [z, df, db, w] = profile(.92); q.loft([{ p: [0, .9, z], a: df * dp + .014 + Bd.belly * .2, ab: db * dp + .014, b: w * wd + .014, slot: SL.belt, e: 2.4, shade: .85 }, { p: [0, .945, z], a: df * dp + .014 + Bd.belly * .3, ab: db * dp + .014, b: w * wd + .014, slot: SL.belt, e: 2.4 }], L.torso, { front: new THREE.Vector3(0, 0, 1) });
      for (const s of [-1, 1]) q.put(sph(...L.small), M(s * w * wd * .95, .86, z + .02, 0, s * .6, 0, .045, .06, .03), SL.belt, .8); // pouches
      if (L.detail) q.put(sph(3, 2), M(0, .925, z + df * dp + .016 + Bd.belly * .25, 0, 0, 0, .022, .018, .006), SL.metal);
    }
    if (pl.defenders && tier) { q.loft([-1, 0, 1].map(t => ({ p: [Math.sin(t * 1.4) * .105, 1.47 + .015 * Math.cos(t * 1.4), -.03 + Math.cos(t * 1.4) * -.02], a: .008, b: .012, slot: SL.hat2 })), 3); for (const s of [-1, 1]) q.put(sph(5, 2), M(s * .1, 1.44, .02, 0, 0, PI / 2, .038, .024, .038), SL.hat, .9); }
    // Arms: a shoulder cap in the sleeve, upper arm, elbow, forearm swelling under the elbow, the wrist; sleeves end where the outfit says.
    const sleeveSlot = O.shell === 'jacket' || O.shell === 'rain' ? SL.top : SL.shirt, arms = POSES[pl.pose], ka = Bd.arm;
    (pl.mirror ? [arms[1], arms[0]] : arms).forEach((kind, k) => {
      const s = k ? -1 : 1, [E, W, H, hk] = ARM[kind](s), Sh = [s * (.17 + .04 * (wd - 1)) * (1 + (wd - 1) * .6), 1.355, -.006], spread = (wd - 1) * .2;
      const Ex = [E[0] + s * spread * .4, E[1], E[2]], Wx = [W[0] + s * spread * .2, W[1], W[2]];
      const ru = .064 * ka, re = .05 * ka, rf = .054 * ka, rw = .035 * Math.sqrt(ka);
      const sleeveEnd = O.sleeve === 'none' ? -1 : O.sleeve === 'short' ? .45 : O.sleeve === 'rolled' ? 1.45 : 1.96; // 0..1 upper arm, 1..2 forearm
      const at = t => (t <= 1 ? lerp3(Sh, Ex, t) : lerp3(Ex, Wx, t - 1)), rad = t => (t <= 1 ? ru + (re - ru) * t * t : t < 1.35 ? re + (rf - re) * Math.sin((t - 1) / .35 * PI / 2) : rf + (rw - rf) * ((t - 1.35) / .65));
      const T = L.armRings === 'far' ? [0, 1, 2] : L.armRings === 'mid' ? [0, 1, 1.35, 2] : [0, .6, 1, 1.35, 2];
      if (sleeveEnd > 0 && tier) { T.push(sleeveEnd - .02, sleeveEnd + .02); }
      const ts = [...new Set(T)].sort((a, b) => a - b);
      q.loft(ts.map(t => { const inS = t <= sleeveEnd, cuff = inS && t > sleeveEnd - .03 ? .012 : 0, roll = O.sleeve === 'rolled' && inS && t > sleeveEnd - .12 ? .01 : 0; return { p: at(t), a: rad(t) + (inS ? .008 : 0) + cuff + roll, b: rad(t) + (inS ? .008 : 0) + cuff + roll, slot: inS ? sleeveSlot : SL.fur, shade: (t > .9 && t < 1.1 ? .86 : 1) * (inS && t > sleeveEnd - .04 ? .85 : 1) }; }), L.arm, { cap0: true });
      if (O.armBand && tier) q.loft([{ p: lerp3(Sh, Ex, .55), a: rad(.55) + .012, b: rad(.55) + .012, slot: SL.reflect }, { p: lerp3(Sh, Ex, .65), a: rad(.65) + .012, b: rad(.65) + .012, slot: SL.reflect }], L.arm);
      if (L.shoulder && (O.shell === 'vest' || O.sleeve === 'none' || O.bib)) q.put(sph(...L.shoulder), M(...lerp3(Sh, Ex, .08), 0, 0, s * .3, ru * 1.15, ru * 1.05, ru * 1.1), O.sleeve === 'none' ? SL.fur : sleeveSlot, .95); // the shoulder
      // Hands: a palm, curled fingers and a thumb; gloved or bare.
      const dir = sub(H, Wx), len = Math.hypot(...dir), hs = Math.sqrt(ka), hand = pl.gloves ? SL.glove : SL.fur, Hc = lerp3(Wx, H, .045 / len), up = new THREE.Vector3(...dir).normalize();
      // A closed hand is a rounded block: back of the hand flat, knuckles square and broad, a soft heel at the wrist.
      if ((hk === 'fist' || hk === 'cup' || hk === 'phone') && tier) { const d = new THREE.Vector3(...dir).normalize(), f = [d.x * .048 * hs, d.y * .048 * hs, d.z * .048 * hs], side = Math.abs(d.y) > .9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
        q.loft([{ p: sub(Hc, f), a: .036 * hs, b: .04 * hs, e: 2.4, slot: hand, shade: .9 }, { p: [Hc[0] + f[0] * .8, Hc[1] + f[1] * .8, Hc[2] + f[2] * .8], a: .043 * hs, b: .048 * hs, e: 3.2, slot: hand, shade: 1 }], L.hand[0], { cap0: true, cap1: true, capBulge: .35, front: side }); }
      else if (hk === 'fist' || hk === 'cup' || hk === 'phone') q.put(sph(...L.hand), Mdir(Hc, dir, .047 * hs, .05 * hs, .043 * hs), hand, .95);
      else q.put(sph(...L.hand), Mdir(Hc, dir, .044 * hs, .056 * hs, .026 * hs, s * .2), hand, .95);
      if (L.fingers && hk !== 'point') { const fp = lerp3(Wx, H, (hk === 'open' ? .095 : .07) / len), side = new THREE.Vector3().crossVectors(up, new THREE.Vector3(0, 1, 0)).normalize(); q.put(sph(4, 3), Mdir([fp[0] + side.x * .012 * s, fp[1], fp[2] + side.z * .012], dir, .04 * hs, hk === 'open' ? .03 : .022, .024 * hs), hand, .9); }
      if (L.fingers) q.put(sph(3, 2), Mdir([Hc[0] - s * .03 * hs, Hc[1] + .004, Hc[2] + .015], [dir[0] - s * .4, dir[1], dir[2] + .3], .014, .03, .014), hand, .92); // thumb
      if (hk === 'point' && tier) q.loft([{ p: lerp3(Wx, H, .06 / len), a: .011, b: .011, slot: hand }, { p: lerp3(Wx, H, 1.6), a: .009, b: .009, slot: hand }], 4, { cap1: true });
      if (hk === 'cup') { const c = [H[0] - s * .005, H[1] + .03, H[2] + .03]; q.loft([{ p: [c[0], c[1] - .05, c[2]], a: .026, b: .026, slot: SL.cup, shade: .85 }, { p: [c[0], c[1] + .055, c[2]], a: .033, b: .033, slot: SL.cup }], L.arm, { cap0: true, cap1: true }); if (tier) q.loft([{ p: [c[0], c[1] + .04, c[2]], a: .034, b: .034, slot: SL.sole }, { p: [c[0], c[1] + .062, c[2]], a: .033, b: .033, slot: SL.sole }], L.arm, { cap1: true }); }
      if (hk === 'phone') { const ph = [H[0] - s * .004, H[1] + .03, H[2] + .022]; q.meta.phone = ph; if (tier) q.put(new THREE.BoxGeometry(1, 1, 1), M(...ph, -.22, 0, 0, .048, .09, .01), SL.phone); }
    });
    // Legs: work trousers with a crease at the knee and a cuff over the boot; boots with a shaft, a toe cap and a sole.
    for (const s of [-1, 1]) {
      const [hip, knee, ankle] = pl.legPose === 'shiftL' ? LEG.shift(-s).map(p => [-p[0], p[1], p[2]]) : LEG[pl.legPose](s), kw = Math.sqrt(wd);
      // Trouser leg: full at the seat, slimmer at the knee, hanging straight over the calf, a slight break over the boot.
      // Ring = [point, front radius, back radius, side radius, shade]; the inner leg is in shadow, the front crease catches light.
      const hem = [ankle[0], .15, ankle[2] + .004], seat = [hip[0] * .97, hip[1] + .01, hip[2] - .004];
      const lr = L.rings === 'far' ? [[seat, .098, .1, .096, 1], [knee, .074, .07, .07, .9], [hem, .074, .074, .071, .8]]
        : L.rings === 'mid' ? [[seat, .098, .102, .097, 1], [knee, .074, .07, .07, .88], [lerp3(knee, hem, .42), .071, .078, .07, .96], [hem, .075, .076, .072, .8]]
        : [[seat, .098, .104, .098, 1], [lerp3(hip, knee, .5), .085, .09, .086, .97], [knee, .074, .07, .071, .88], [lerp3(knee, hem, .42), .071, .079, .07, .96], [hem, .076, .077, .073, .8]];
      q.loft(lr.map(([p, a, ab, b, sh]) => ({ p: [p[0] * (1 + (wd - 1) * .7), p[1], p[2]], a: a * kw, ab: ab * kw, b: b * kw, e: 2.2, slot: SL.pants,
        shade: u => sh * (1 - .13 * Math.max(0, s * Math.sin(2 * PI * u))) * (Math.cos(2 * PI * u) > .9 ? 1.05 : 1) })), L.leg, { front: new THREE.Vector3(0, 0, 1) });
      const toe = s * (pl.legPose === 'wide' ? .25 : .12), bx = ankle[0] * (1 + (wd - 1) * .7), fz = ankle[2], fwd = [Math.sin(toe), 0, Math.cos(toe)];
      if (!L.sole) { q.put(BOOT_FAR, M(bx + Math.sin(toe) * .035, 0, fz + Math.cos(toe) * .035, 0, toe, 0, .058, .13, .125), SL.boot, (x, y) => .78 + .22 * y); continue; } // far away: a flat-soled wedge, ten triangles
      // Work boot: a shaft hidden in the trouser hem, the heel, a laced instep, and a broad rounded steel toe; the sole is the dark lower edge.
      const at = (d, y) => [bx + fwd[0] * d, y, fz + fwd[2] * d], bs = u => (Math.cos(2 * PI * u) < -.55 ? SL.sole : SL.boot), bsh = k => u => (Math.cos(2 * PI * u) < -.55 ? .8 : k * (.9 + .1 * Math.max(0, Math.cos(2 * PI * u))));
      q.loft([{ p: at(-.05, .072), a: .07, b: .053, e: 2.4, slot: bs, shade: bsh(.9) },
        { p: at(.075, .046), a: .044, b: .058, e: 2.6, slot: bs, shade: bsh(1) }, { p: at(.14, .036), a: .034, b: .05, e: 2.4, slot: bs, shade: bsh(1.08) }], L.boot[0], { cap0: true, cap1: true, capBulge: .7, front: new THREE.Vector3(0, 1, 0) });
    }
    return q.geometry();
  }

  // ------------------------------------------------------------------ plans and palettes
  const SHIRT = ['#3b4a5c', '#6b2f2a', '#46553e', '#5d5a52', '#2a2c30', '#7d6a4e', '#8b3b2e', '#3c3f46', '#a39a88'].map(lin);
  const PANTS = ['#2e3742', '#3a3a3c', '#4a3f33', '#2b3a52', '#3d4a3a', '#26282c'].map(lin);
  const DENIM = ['#33445e', '#2a3a55', '#6a5a3a', '#c06a22'].map(lin);
  const HIVIS = ['#d6dc3a', '#e07a1e', '#e3c12a', '#ef8a2a'].map(lin);
  const JACKET = ['#7a5a36', '#2e3a4a', '#4a4a3a', '#6b3a2a', '#3a4c42'].map(lin);
  const RAIN = ['#d9b01e', '#d48a1a', '#2e4a5c'].map(lin);
  const BOOT = ['#4a3424', '#2a2422', '#5e4430', '#1e1e20'].map(lin);
  const HATS = { hard: ['#e8c21e', '#f0ede4', '#e0701c', '#2f6fb0'].map(lin), beanie: ['#2a3442', '#c0581e', '#4a4c50', '#6b2a2a', '#3d4a3a'].map(lin), cap: ['#2a3442', '#6b2a2a', '#4a4c50', '#3d4a3a'].map(lin) };
  const GLOVE = ['#c9a46a', '#d8c25a', '#7a7d80', '#a0703a'].map(lin);
  const WHITE = lin('#e9e3d6'), INK = lin('#120e0c'), GLINT = lin('#f8f6f0'), REFLECT = lin('#c9cfd2'), SOLE = lin('#151515'), METAL = lin('#b0b2ae'), TUSK = lin('#e6dcc4'), PHONE = lin('#16171a'), CUP = lin('#e9e4d8');

  function plan(sp) {
    const rnd = random(sp.seed || 1), st = sp.st || {};
    const species = weighted(rnd, Object.entries(SPECIES).map(([k, v]) => [k, v.w])), D = SPECIES[species];
    const outfit = weighted(rnd, WEAR), O = OUTFIT[outfit], cheer = rnd() < (st.cheer ?? .3);
    let pose = sp.glow ? (sp.high ? 'phoneHigh' : 'phone') : weighted(rnd, cheer ? CHEER : CALM);
    const build = weighted(rnd, [['lean', 1], ['broad', 1.5], ['heavy', 1.2]]), legPose = weighted(rnd, [['stand', 3], ['wide', 1.6], ['shift', 1], ['shiftL', 1]]), mirror = rnd() < .5;
    const hat = weighted(rnd, [['hard', 4], ['beanie', 2.2], ['cap', 1.2], [null, 2.2]]);
    const fur = lin(pick(rnd, D.fur)), fur2 = mix(fur, lin(D.fur2[0]), D.fur2[1] * .85);
    const P = new Array(SLOTS).fill(null).map(() => [0, 0, 0]);
    P[SL.fur] = fur; P[SL.fur2] = fur2; P[SL.eye] = INK; P[SL.glint] = GLINT; P[SL.inner] = mix(fur, lin('#c58a84'), .45); P[SL.nose] = lin(D.nosec); P[SL.white] = WHITE;
    P[SL.brow] = mix(fur, [0, 0, 0], .28); P[SL.beard] = mix(fur, rnd() < .5 ? [0, 0, 0] : lin('#cfc6b8'), .28); P[SL.horn] = lin(species === 'rhino' ? '#6e6a62' : '#d8cdb4'); P[SL.tusk] = TUSK;
    P[SL.shirt] = pick(rnd, SHIRT); P[SL.pants] = O.bib ? pick(rnd, DENIM) : pick(rnd, PANTS); P[SL.boot] = pick(rnd, BOOT); P[SL.sole] = SOLE; P[SL.reflect] = REFLECT; P[SL.metal] = METAL;
    P[SL.top] = O.shell === 'vest' || outfit === 'hivisJacket' ? pick(rnd, HIVIS) : O.shell === 'rain' ? pick(rnd, RAIN) : pick(rnd, JACKET);
    P[SL.belt] = lin('#3a2a1e'); P[SL.glove] = pick(rnd, GLOVE); P[SL.cup] = CUP; P[SL.phone] = PHONE;
    const hatC = hat ? pick(rnd, HATS[hat]) : P[SL.shirt]; P[SL.hat] = hatC; P[SL.hat2] = mix(hatC, [0, 0, 0], .3);
    // Grime: a working night shows on the clothes (slightly greyer and darker, never clean colours).
    for (const k of [SL.shirt, SL.top, SL.pants, SL.hat]) P[k] = mix(P[k], [.05, .045, .04], .12 + rnd() * .1);
    const sc = (1.58 + rnd() * .3) / 1.7, mood = rnd();
    return { dock: true, species, outfit, pose, build, legPose, mirror, hat, palette: P, seated: false, sc, bw: 1, bz: 1, hs: (1.08 + rnd() * .1) * Math.sqrt(sc),
      lean: -.02 + rnd() * .07, headYaw: (rnd() - .5) * .6, headPitch: -.04 + rnd() * .1 + (sp.up > .5 ? .28 : 0), headTilt: (rnd() - .5) * .14,
      gloves: rnd() < .45, belt: outfit === 'singlet' || rnd() < .15, defenders: !hat && rnd() < .3, beard: rnd() < .3,
      lid: mood * .35, brow: cheer ? -.25 : (mood - .5) * .4, headAt: [0, 1.565 + (build === 'heavy' ? -.005 : 0), .02] };
  }

  const CACHE = new Map(), cached = (k, f) => { if (!CACHE.has(k)) CACHE.set(k, f()); return CACHE.get(k); };
  const cost = (tier, pl) => { const q = parts(tier, pl); return [q.body, q.head, q.hat].reduce((n, g) => n + (g ? g.index.count / 3 : 0), 0) + 12; };
  // Every worker fits the per-person cap at full detail: the optional extras go first (ear defenders, a beard, a tool belt), then the hat.
  const fit = pl => { for (const drop of ['defenders', 'beard', 'belt', 'gloves', 'hat']) { if (cost(2, pl) <= CAP) break; pl[drop] = drop === 'hat' ? null : false; } return pl; };
  function parts(tier, pl) {
    const body = cached(`b${tier}|${pl.outfit}|${pl.build}|${pl.pose}|${pl.mirror ? 1 : 0}|${pl.legPose}|${pl.gloves ? 1 : 0}|${pl.belt ? 1 : 0}|${pl.defenders ? 1 : 0}`, () => bodyPart(tier, pl));
    const lid = Math.round(pl.lid * 4) / 4, brow = Math.round(pl.brow * 4) / 4;
    const hatLow = pl.hat === 'hard' || pl.hat === 'cap', head = cached(`h${tier}|${pl.species}|${lid}|${brow}|${pl.beard ? 1 : 0}|${hatLow ? 1 : 0}`, () => headPart(tier, pl.species, { lid, brow, beard: pl.beard, hatLow }));
    const hat = pl.hat ? cached(`t${tier}|${pl.hat}|${pl.species}`, () => hatPart(tier, pl.hat, pl.species)) : null;
    return { body, head, hat };
  }

  const api = Object.freeze({ plan: sp => fit(plan(sp)), parts, cap: CAP, species: Object.keys(SPECIES), outfits: Object.keys(OUTFIT), poses: Object.keys(POSES), levels: LOD.length, slots: SLOTS });
  if (typeof window !== 'undefined') window.DockWorkers = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
