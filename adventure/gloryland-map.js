/*
 * Gloryland city map (GOTR-0008): a stylised 3D diorama of an original sunny coastal city with
 * neon nights. Everything is generated at load time from the layout below (no external assets).
 * three.js r128 (global THREE). Not wired into the game yet.
 *
 *   const map = GlorylandMap.build(scene, { time: 'day' | 'night', renderer, shadowSize: 2048, seed, environment: true });
 *   map.places   -> [{ id, name, sub, chapter, kind: 'chapter'|'place'|'side', state, anchor: Vector3 (pin tip),
 *                      focus: { x, z, dist } (where a "travel" tap should move the map camera) }]
 *   map.bounds   -> { x0, x1, z0, z1 } pan limits for the map camera target
 *   map.update(dt, camera, renderer)  animates water, Ferris wheel, lighthouse; keeps glow sprite sizes right
 *   map.focusShadows(x, z, radius)    fits the sun's shadow box to the visible area (call when the view changes;
 *                                      with renderer.shadowMap.autoUpdate = false the shadow pass runs only then)
 *   map.stats()  -> { meshes, instances, triangles }
 *   map.dispose()
 * environment: false leaves scene.fog / scene.background alone. Day and night are separate builds (about 1 s).
 *
 * World axes: x east, z south (towards the default camera), y up. 1 unit is about 4 m.
 * Sea level y = 0, flat land y = LAND_Y.
 */
(function (root) {
'use strict';
const THREE = root.THREE;
const dockPilotWood = typeof document !== 'undefined' && document.currentScript?.src
  ? new URL('../assets/adventure/dock-weathered-pine.webp', document.currentScript.src).href
  : null;

/* ------------------------------------------------------------------ small math */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function mulberry(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let R = mulberry(1);
const rnd = (a = 0, b = 1) => a + (b - a) * R();
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(R() * arr.length) % arr.length];
const chance = p => R() < p;
const C = hex => new THREE.Color(hex).convertSRGBToLinear();
const CS = hex => new THREE.Color(hex); // sRGB, for canvas / unlit use
function hash2(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
const fbm = (x, z) => vnoise(x, z) * .55 + vnoise(x * 2.13, z * 2.13) * .3 + vnoise(x * 4.37, z * 4.37) * .15;
function inPoly(x, z, P) {
  let ins = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const xi = P[i][0], zi = P[i][1], xj = P[j][0], zj = P[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) ins = !ins;
  }
  return ins;
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
function polyDist(x, z, P, closed = true) {
  let d = 1e9; const n = closed ? P.length : P.length - 1;
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % P.length]; d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1])); }
  return d;
}

/* ------------------------------------------------------------------ constants and palette */
const LAND_Y = 0.4, FLOOR = 0.95;
// The curb is 0.14 on the map (reads at map distance); the free walk builds the same town with a walkable curb (opts.curb).
let CURB = 0.14, BLOCK_Y = LAND_Y + CURB;
const GROUND = { x0: -116, z0: -90, w: 232, h: 160 };   // painted ground texture covers this rectangle

const PAL = {
  grass: '#8cc35b', grass2: '#7db752', grass3: '#9dcd69', park: '#74b951', lawn: '#90cb63', fairDirt: '#d4b98f',
  sand: '#f3e0b2', sandDry: '#f7e8c4', sandWet: '#d8bb86', pave: '#e4dccd', pave2: '#d6ccb9', plaza: '#ebe2d2',
  curb: '#f3eee4', curbSide: '#d2cabb', asphalt: '#596171', asphalt2: '#636b7a', line: '#f4f1e6', lineY: '#f2c24f',
  concrete: '#c7c1b5', quayTop: '#d3cab9', quayWall: '#ada392', quayWallDark: '#7c7468',
  rock: '#b59d7f', rock2: '#9c856b', rockDark: '#7c6856', cliffTop: '#95bf63',
  terracotta: ['#c9653d', '#bd5a34', '#d27448', '#b55d3b', '#c97250', '#a95238'],
  slateRoof: '#5d6878', roofFlat: '#c3bcaf', roofFlat2: '#aca597', roofDark: '#6c7380',
  trunk: '#8a6446', palmTrunk: '#a07a55', leaf: ['#5fae4e', '#4f9e45', '#6fbb55', '#4a9a52', '#7cc05a'],
  pine: ['#3f8a52', '#367d4b', '#4b9658'], palmLeaf: '#5fab3f',
  oldTown: ['#f4e4c4', '#f6d3b6', '#eaf0db', '#f7e9ad', '#dbe9ee', '#f3cdaa', '#f0e8dc', '#f5dccd', '#e4ecd0'],
  market: ['#f4d27c', '#ef9f78', '#a2d5c9', '#f3e2c8', '#e8aaa5', '#f6c58e', '#c9dcae'],
  hotel: ['#ffb4c8', '#93e0cf', '#ffe08c', '#c9b4ff', '#ffc597', '#9fd2ff', '#ff9fb0'],
  office: ['#9fc7e8', '#7fd1d6', '#c8d3de', '#e8c9a0', '#b6c2ff', '#e9eef3', '#8fb5d9', '#d8c3a8'],
  apartment: ['#efe6d6', '#e6d2bd', '#d9e2e6', '#f2ddc8', '#e1e6d3', '#f0e9dd'],
  industrial: ['#b6573e', '#3f7f8d', '#8f9ba4', '#c9a15c', '#6d8460', '#a4483a', '#56708a'],
  awning: [['#e8473b', '#ffffff'], ['#f2b632', '#ffffff'], ['#2fa59a', '#ffffff'], ['#f07f3c', '#fff4e0'], ['#3c7fc0', '#ffffff'], ['#d63d6d', '#fff1f4']],
  car: ['#e84a3d', '#f4f1ea', '#3b7dd8', '#f2c14e', '#2f3a4a', '#9aa5b1', '#45b39d', '#f08a3c', '#ffffff', '#c23b5a'],
  neon: ['#ff3fa4', '#3ff0ff', '#b56bff', '#ffe14a', '#ff5a3c', '#5cff8a']
};

/* ------------------------------------------------------------------ geometry batching */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _nm = new THREE.Matrix3();
function M(x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); return _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
}
/** Collects triangle soup (positions, normals, colours, optional uv and tint) and turns it into one mesh. */
class Batch {
  constructor(o = {}) { this.p = []; this.n = []; this.c = []; this.uv = o.uv ? [] : null; this.t = o.tint ? [] : null; }
  get tris() { return this.p.length / 9 + (this.done || 0); }
  /** Append a prepared non-indexed geometry transformed by matrix m. ao: darken toward local y0. */
  add(geo, m, color, o = {}) {
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, U = geo.attributes.uv && geo.attributes.uv.array;
    const e = m.elements, nm = _nm.getNormalMatrix(m).elements, ao = o.ao || 0, top = o.top, tint = o.tint;
    for (let i = 0, k = 0; i < P.length; i += 3, k += 2) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const a = N[i], b = N[i + 1], cc = N[i + 2];
      let nx = nm[0] * a + nm[3] * b + nm[6] * cc, ny = nm[1] * a + nm[4] * b + nm[7] * cc, nz = nm[2] * a + nm[5] * b + nm[8] * cc;
      const l = Math.hypot(nx, ny, nz) || 1; this.n.push(nx / l, ny / l, nz / l);
      let col = color;
      if (top && ny / l > 0.7) col = top;
      const k2 = ao ? 1 - ao * (1 - sstep(0, 0.55, y)) : 1;
      this.c.push(col.r * k2, col.g * k2, col.b * k2);
      if (this.uv) this.uv.push(U ? U[k] : 0, U ? U[k + 1] : 0);
      if (this.t) { const tc = tint || col; this.t.push(tc.r, tc.g, tc.b); }
    }
  }
  /** One triangle with explicit vertex colours (c1, c2 default to c0). */
  tri(a, b, c, c0, c1, c2, uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    c1 = c1 || c0; c2 = c2 || c0;
    this.c.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
    if (this.uv) { if (uv) this.uv.push(uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]); else this.uv.push(0, 0, 0, 0, 0, 0); }
    if (this.t) this.t.push(1, 1, 1, 1, 1, 1, 1, 1, 1);
  }
  /** Quad a-b-c-d counter-clockwise seen from the front. cb colours the a/b edge (bottom). */
  quad(a, b, c, d, ct, cb, uv, tint) {
    cb = cb || ct;
    this.tri(a, b, c, cb, cb, ct, uv && [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]);
    this.tri(a, c, d, cb, ct, ct, uv && [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]);
    if (tint && this.t) { const t = this.t, n = t.length; for (let i = n - 18; i < n; i += 3) { t[i] = tint.r; t[i + 1] = tint.g; t[i + 2] = tint.b; } }
  }
  /** Quad whose winding is chosen so the face normal points along dir. ct colours c/d, cb colours a/b. */
  quadF(a, b, c, d, ct, cb, dir, uv, tint) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * dir[0] + ny * dir[1] + nz * dir[2] >= 0) this.quad(a, b, c, d, ct, cb, uv, tint);
    else this.quad(b, a, d, c, ct, cb, uv && [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], tint);
  }
  /** The mesh geometry, once per batch: the number lists are handed over and dropped (they cost twice the finished mesh and
   * the map's scope kept every one of them, about 215 MB, for as long as the town stood). `tris` keeps its count. */
  geometry() {
    const g = new THREE.BufferGeometry(), take = (name, key, size) => { g.setAttribute(name, new THREE.Float32BufferAttribute(this[key], size)); this[key] = []; };
    this.done = this.tris;
    g.userData.oneBuild = true; // made for this one scene, never shared with a cached model (free-walk-town.js handOver)
    take('position', 'p', 3); take('normal', 'n', 3); take('color', 'c', 3);
    if (this.uv) take('uv', 'uv', 2);
    if (this.t) take('tint', 't', 3);
    g.computeBoundingSphere();
    return g;
  }
  /** The meshes exist: the lists they were made from are not needed again (a whole town holds some 250 MB of them). */
  free() { this.p = []; this.n = []; this.c = []; if (this.uv) this.uv = []; if (this.t) this.t = []; }
}
const P = {};
function proto(geo, flat) { const g = geo.index ? geo.toNonIndexed() : geo; if (flat) g.computeVertexNormals(); return g; }
function initProtos() {
  if (P.box) return;
  P.box = proto(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0));
  P.cyl5 = proto(new THREE.CylinderGeometry(1, 1, 1, 5, 1).translate(0, .5, 0), true);
  P.cyl5o = proto(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, .5, 0), true);
  P.cone6o = proto(new THREE.ConeGeometry(1, 1, 6, 1, true).translate(0, .5, 0), true);
  P.cyl6 = proto(new THREE.CylinderGeometry(1, 1, 1, 6, 1).translate(0, .5, 0), true);
  P.cyl8 = proto(new THREE.CylinderGeometry(1, 1, 1, 8, 1).translate(0, .5, 0), true);
  P.cyl12 = proto(new THREE.CylinderGeometry(1, 1, 1, 12, 1).translate(0, .5, 0));
  P.cyl20 = proto(new THREE.CylinderGeometry(1, 1, 1, 20, 1).translate(0, .5, 0));
  P.cone4 = proto(new THREE.ConeGeometry(1, 1, 4, 1).translate(0, .5, 0), true);
  P.cone6 = proto(new THREE.ConeGeometry(1, 1, 6, 1).translate(0, .5, 0), true);
  P.cone8 = proto(new THREE.ConeGeometry(1, 1, 8, 1).translate(0, .5, 0), true);
  P.cone12 = proto(new THREE.ConeGeometry(1, 1, 12, 1).translate(0, .5, 0), true);
  P.ico = proto(new THREE.IcosahedronGeometry(1, 0), true);
  P.ico1 = proto(new THREE.IcosahedronGeometry(1, 1), true);
  P.sph = proto(new THREE.SphereGeometry(1, 14, 10));
  P.hemi = proto(new THREE.SphereGeometry(1, 28, 9, 0, TAU, 0, Math.PI / 2));
  P.hemiLow = proto(new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, Math.PI / 2), true);
  P.plane = proto(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
}
/** Local frame for an object rotated by ry around Y and placed at (x, z): three.js rotation convention. */
function frame(x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  return { x, z, ry, p: (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c] };
}

/* ------------------------------------------------------------------ canvas helpers */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texture(cv, o = {}) {
  const t = new THREE.CanvasTexture(cv);
  t.encoding = o.linear ? THREE.LinearEncoding : THREE.sRGBEncoding;
  t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.anisotropy = o.aniso || 1;
  if (o.nomip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}

/* ------------------------------------------------------------------ facade textures
 * Each style is a 4 x 4 tile of (bay x storey) cells. Alpha marks what the per-building tint colours
 * (walls, 255) and what keeps its own colour (glass, frames, 128). The emissive map lights windows at night. */
const FACADE = {
  plaster: { bay: 1.55, floor: FLOOR }, brick: { bay: 1.6, floor: FLOOR }, apartment: { bay: 2.1, floor: FLOOR },
  office: { bay: 1.5, floor: 0.9 }, deco: { bay: 1.9, floor: 1.0 }, industrial: { bay: 2.4, floor: 1.3 }, shop: { bay: 2.0, floor: 1.3 }
};
function paintFacades(night, aniso, scaleOf) { // scaleOf(style) -> texture scale (story sets paint the styles they use sharper); 0 skips a style
  const out = {};
  for (const style of Object.keys(FACADE)) {
    const k = scaleOf ? scaleOf(style) : 1; if (!k) continue;
    const key = [style, k, !!night].join('|'); let e = facadeLive.get(key);
    if (!e) {
      const p = paintFacade(style, k), map = texture(p.cv, { aniso }), emissive = night ? texture(p.em, { aniso }) : null;
      facadeLive.set(key, e = { map, emissive, users: 0 });
      // the houses of a set and the town's houses share one painting; it goes with its last user
      for (const t of [map, emissive]) if (t) { t.users = 0; t.dispose = () => { if (--t.users > 0) return; t.users = 0; if (facadeLive.get(key) === e) facadeLive.delete(key); THREE.Texture.prototype.dispose.call(t); }; }
      if (window.GpuOnly?.small()) { window.GpuOnly.picture(map, () => paintFacade(style, k).cv); if (emissive) window.GpuOnly.picture(emissive, () => paintFacade(style, k).em); }
    }
    for (const t of [e.map, e.emissive]) if (t) { t.users++; t.anisotropy = Math.max(t.anisotropy, aniso); }
    out[style] = { map: e.map, emissive: e.emissive };
  }
  return out;
}
const facadeLive = new Map(); // style | scale | lit -> { map, emissive } in use now
function paintFacade(style, k) { // always the same picture for the same style and scale
    const CELL = 128, N = 4, SZ = CELL * N, EC = 32;
    const cv = canvas(SZ * k, SZ * k), mk = canvas(SZ * k, SZ * k), em = canvas(EC * N, EC * N);
    const c = cv.getContext('2d'), m = mk.getContext('2d'), e = em.getContext('2d');
    c.scale(k, k); m.scale(k, k);
    e.fillStyle = '#000'; e.fillRect(0, 0, em.width, em.height);
    const r = mulberry(style.length * 977 + 13);
    const rr = (a, b) => a + (b - a) * r();
    let ox = 0, oy = 0;
    const rect = (x, y, w, h, col, tinted) => { c.fillStyle = col; c.fillRect(ox + x, oy + y, w, h); m.fillStyle = tinted ? '#fff' : '#000'; m.fillRect(ox + x, oy + y, w, h); };
    const glassGrad = (x, y, w, h, top, bot) => { const g = c.createLinearGradient(0, oy + y, 0, oy + y + h); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(ox + x, oy + y, w, h); m.fillStyle = '#000'; m.fillRect(ox + x, oy + y, w, h); };
    const lit = (x, y, w, h, p, cols) => {
      if (r() > p) return;
      const k = EC / CELL, col = pick2(r, cols || ['#ffd18a', '#ffe2ae', '#ffc977', '#ffe9c9', '#cfe2ff', '#ffb867']);
      e.globalAlpha = rr(0.55, 1); e.fillStyle = col; e.fillRect((ox + x) * k, (oy + y) * k, Math.max(1, w * k), Math.max(1, h * k)); e.globalAlpha = 1;
    };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      ox = i * CELL; oy = j * CELL;
      if (style === 'plaster') {
        rect(0, 0, CELL, CELL, '#ffffff', true);
        for (let k = 0; k < 40; k++) rect(rr(0, CELL), rr(0, CELL), rr(2, 6), rr(2, 6), r() < .5 ? '#f3f3f3' : '#fafafa', true);
        rect(0, CELL - 7, CELL, 7, '#e2e2e2', true); rect(0, CELL - 8, CELL, 1, '#c9c9c9', true);
        const ww = 40, wh = 62, wx = (CELL - ww) / 2, wy = 26;
        rect(wx - 22, wy, 18, wh, '#5f8574', false); rect(wx + ww + 4, wy, 18, wh, '#5f8574', false);
        for (let s = 0; s < 6; s++) { rect(wx - 22, wy + 4 + s * 10, 18, 2, '#4d6e60', false); rect(wx + ww + 4, wy + 4 + s * 10, 18, 2, '#4d6e60', false); }
        rect(wx - 3, wy - 3, ww + 6, wh + 6, '#f8f6f0', false);
        glassGrad(wx, wy, ww, wh, '#7f9fb7', '#3f5870');
        rect(wx + ww / 2 - 1.5, wy, 3, wh, '#f8f6f0', false); rect(wx, wy + 22, ww, 3, '#f8f6f0', false);
        rect(wx - 6, wy + wh + 3, ww + 12, 5, '#d9d9d9', true);
        if (r() < .3) { rect(wx - 12, wy + wh - 16, ww + 24, 3, '#30343a', false); for (let b = 0; b < 9; b++) rect(wx - 12 + b * 8, wy + wh - 16, 2, 16, '#30343a', false); rect(wx - 14, wy + wh, ww + 28, 4, '#cfcfcf', true); }
        lit(wx, wy, ww, wh, 0.5);
      } else if (style === 'brick') {
        rect(0, 0, CELL, CELL, '#f2f2f2', true);
        for (let row = 0; row < 16; row++) for (let b = -1; b < 5; b++) { const bx = b * 32 + (row % 2) * 16; rect(bx + 1, row * 8 + 1, 30, 6, `rgb(${rr(196, 226) | 0},${rr(196, 226) | 0},${rr(196, 226) | 0})`, true); }
        const ww = 44, wh = 60, wx = (CELL - ww) / 2, wy = 30;
        rect(wx - 4, wy - 10, ww + 8, 10, '#ece6da', false); rect(wx + ww / 2 - 5, wy - 12, 10, 12, '#f4efe6', false);
        rect(wx - 3, wy - 2, ww + 6, wh + 4, '#f5f3ee', false);
        glassGrad(wx, wy, ww, wh, '#86a5bc', '#3c556c');
        rect(wx + ww / 2 - 1.5, wy, 3, wh, '#f5f3ee', false); rect(wx, wy + wh / 2, ww, 3, '#f5f3ee', false);
        rect(wx - 6, wy + wh + 2, ww + 12, 6, '#e3ddd1', false);
        lit(wx, wy, ww, wh, 0.55);
      } else if (style === 'apartment') {
        rect(0, 0, CELL, CELL, '#ffffff', true);
        rect(0, CELL - 5, CELL, 5, '#dedede', true);
        const ww = 84, wh = 56, wx = (CELL - ww) / 2, wy = 30;
        rect(wx - 3, wy - 3, ww + 6, wh + 6, '#f4f4f4', false);
        glassGrad(wx, wy, ww, wh, '#8aaac0', '#41596f');
        rect(wx + ww / 3, wy, 3, wh, '#f4f4f4', false); rect(wx + ww * 2 / 3, wy, 3, wh, '#f4f4f4', false);
        if ((i + j) % 2 === 0) { rect(4, wy + wh - 18, CELL - 8, 18, '#b9d3df', false); rect(4, wy + wh - 20, CELL - 8, 3, '#e9e9e9', false); rect(0, wy + wh, CELL, 8, '#ececec', false); if (r() < .5) rect(rr(10, 90), wy + wh - 26, 14, 10, '#5c9e4c', false); }
        lit(wx, wy, ww, wh, 0.5);
      } else if (style === 'office') {
        rect(0, 0, CELL, CELL, '#ffffff', true);
        const tone = rr(-12, 12);
        const g1 = `rgb(${172 + tone | 0},${190 + tone | 0},${206 + tone | 0})`, g2 = `rgb(${78 + tone | 0},${94 + tone | 0},${112 + tone | 0})`;
        glassGrad(5, 4, CELL - 10, CELL - 34, g1, g2);
        c.globalAlpha = .18; c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(ox + 20 + j * 10, oy + 4); c.lineTo(ox + 44 + j * 10, oy + 4); c.lineTo(ox + 14 + j * 10, oy + CELL - 30); c.lineTo(ox - 10 + j * 10, oy + CELL - 30); c.fill(); c.globalAlpha = 1;
        rect(CELL / 2 - 1, 4, 2, CELL - 34, '#dfe5ea', true);
        rect(0, CELL - 30, CELL, 30, '#d4d4d4', true); rect(0, CELL - 30, CELL, 3, '#ececec', true);
        lit(5, 4, CELL - 10, CELL - 34, 0.62, ['#e8f1ff', '#fff2d6', '#d6e8ff', '#ffe7b5']);
      } else if (style === 'deco') {
        rect(0, 0, CELL, CELL, '#f4f4f4', true);
        if (i % 2 === 0) rect(0, 0, 14, CELL, '#ffffff', true);
        const ww = 74, wh = 46, wx = 30, wy = 38;
        rect(wx - 6, wy - 9, ww + 12, 6, '#ffffff', false); rect(wx - 6, wy - 3, ww + 12, 3, '#c9c9c9', true);
        glassGrad(wx, wy, ww, wh, '#8fb4c8', '#3f6178');
        rect(wx + ww / 2 - 1, wy, 2, wh, '#f2f2f2', false);
        rect(0, CELL - 10, CELL, 4, '#e2e2e2', true);
        lit(wx, wy, ww, wh, 0.6, ['#ffd0e6', '#ffe0a6', '#c9f7ff', '#ffd18a']);
      } else if (style === 'industrial') {
        for (let k = 0; k < 16; k++) rect(k * 8, 0, 8, CELL, k % 2 ? '#dcdcdc' : '#f4f4f4', true);
        const g = c.createLinearGradient(0, oy + CELL - 40, 0, oy + CELL); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,50,40,.22)'); c.fillStyle = g; c.fillRect(ox, oy + CELL - 40, CELL, 40);
        if (j % 2 === 0) { rect(6, 14, CELL - 12, 24, '#e6e6e6', false); glassGrad(10, 17, CELL - 20, 18, '#9ab7c8', '#5a7890'); for (let k = 1; k < 4; k++) rect(10 + k * (CELL - 20) / 4, 17, 2, 18, '#e6e6e6', false); lit(10, 17, CELL - 20, 18, 0.35, ['#ffd9a0', '#d8ecff']); }
      } else if (style === 'shop') {
        // At street distance these are fully illustrated distinct display rooms, not colored floating
        // rectangles on boards. Retain the 128 px atlas cell, recess bounds, tint mask and one draw.
        const q = (i + j * 3) % 8;
        const mood = [
          ['#f2dfbd','#8c765e','#524139','#3c5554'], ['#e5cf9f','#9f7d55','#443c36','#664b4c'],
          ['#d9ddc5','#6a796c','#384843','#465c4e'], ['#e1d3ba','#827f75','#454443','#53546b'],
          ['#dbd6c3','#938275','#59433b','#705847'], ['#ded5c1','#937560','#51423c','#3e575c'],
          ['#ddd4bd','#776c64','#413d43','#655464'], ['#e0d2b4','#8a7864','#4c3f3c','#604941']
        ][q];
        const [bright, mid, dark, frame] = mood, door = i % 2 === 1;
        const rx = door ? 87 : 116;
        rect(0,0,CELL,CELL,'#ffffff',true);
        rect(0,0,CELL,27,'#cecbc0',true); rect(0,26,CELL,4,'#9f9687',true);
        rect(4,33,120,94,'#584f44',false); rect(6,36,116,91,frame,false);
        rect(10,39,108,87,'#c7bda5',false); rect(12,42,104,84,'#3d3834',false);
        glassGrad(13,44,102,72,dark,mid); rect(13,113,102,13,dark,false);
        rect(14,44,rx-13,4,bright,false); rect(15,48,rx-15,1,'#8d806c',false);
        rect(13,46,3,76,'#3d3834',false); rect(rx-2,45,2,78,'#343639',false);
        // Pale ceiling strip behind the glazing plus round pendants.
        for (const x of (door ? [28,62] : [31,68,98])) {
          rect(x,45,1,10,'#544946',false); rect(x-4,54,9,3,bright,false);
          rect(x-2,58,5,1,'#f7e3b4',false);
        }
        const shelf = (x,y,w) => {
          rect(x,y-1,w,1,'#baa282',false);rect(x,y,w,2,'#5f4d40',false);rect(x,y+2,w,2,'#463c37',false);
        };
        const oval = (x,y,xx,yy,col) => {
          c.fillStyle=col;c.beginPath();c.ellipse(ox+x,oy+y,xx,yy,0,0,Math.PI*2);c.fill();
        };
        const pack = (x,y,w,h,a,b) => {
          rect(x+1,y+2,w,h,'#54483f',false);rect(x,y,w,h,a,false);
          rect(x,y,w,1,b,false);rect(x+w-1,y,1,h,'#796658',false);
          if(h>=8)rect(x+1,y+3,Math.max(1,w-2),2,b,false);
        };
        if (q===0 || q===4) { // bookshop and record shop: uneven spines and a front display table
          for(const yy of [79,101]){
            for(let x=19,s=0;x<rx-7;s++){
              const w=3+(s*7+q)%5,h=7+(s*5+yy+q)%13;
              const tones=q===0?['#a86052','#c9a56c','#617c78','#ece0c6','#586070']:['#837080','#c6a25b','#5c7b89','#b16c61','#a29b87'];
              pack(x,yy-h,w,h,tones[(s+yy)%5],'#d2c8ad');x+=w+1+(s%3===0?1:0);
            }
            shelf(17,yy,rx-20);
          }
          rect(20,109,rx-27,4,mid,false); rect(20,113,rx-28,11,dark,false);
        } else if(q===1 || q===5) { // bakery / coffee: counters with individual bread forms, cups, handle and base
          for(let x=21,k=0;x<rx-8;x+=11,k++){
            oval(x,89+k%2,4.6,3.0,'#5a4335'); oval(x,87+k%2,4.1,2.6,k%2?'#c99a55':'#a76f42');
            oval(x-1,86+k%2,2.4,1.0,'#ebc57f');
            if(q===5){rect(x-3,69+k%2,6,10,'#d7cbb2',false);rect(x+3,70+k%2,2,4,'#b9aa93',false);oval(x,79+k%2,4,1.3,bright);}
          }
          shelf(18,94,rx-20);rect(18,98,rx-20,21,frame,false);rect(19,100,rx-22,1,'#aca18a',false);
          for(let x=23;x<rx-4;x+=9) rect(x,103,1,14,mid,false);
        } else if(q===2 || q===6) { // florist / produce, enough recognizable form from the sidewalk
          for(let x=20,k=0;x<rx-8;x+=11,k++){
            const y=85+k%3*2; rect(x-3,y,7,17,k%2?'#a36e55':'#958468',false);
            rect(x-4,y,9,3,'#b09172',false);
            for(let n=0;n<5;n++){
              const u=x+(n*3%7)-3,v=y-n*2;
              rect(u,v,1,y-v,'#55704b',false);oval(u,v,2.2,1.7,['#e4ce97','#bc706a','#aa9abe','#d6957c'][(k+n+q)%4]);
            }
          }
          shelf(17,105,rx-20);rect(17,108,rx-20,11,dark,false);
        } else { // independent clothes shops: garments hanging in a glass bay, lower folded stacks
          shelf(18,63,rx-20);
          for(let x=22,k=0;x<rx-9;x+=13,k++){
            const dy=k%2*3, base=['#8999a0','#956d65','#b4a282','#657779'][k%4];
            rect(x,64,1,6,'#d6c2a0',false);rect(x-3,68+dy,8,3,base,false);
            rect(x-4,71+dy,2,10,base,false);rect(x+3,71+dy,2,10,base,false);
            rect(x-2,71+dy,6,18,base,false);rect(x-1,73+dy,1,10,bright,false);rect(x-2,88+dy,6,1,mid,false);
            pack(x-4,102,9,5,base,bright);
          }
          shelf(18,108,rx-20);
        }
        if(door){
          rect(88,43,26,82,frame,false); rect(91,48,20,58,'#293a45',false);
          glassGrad(92,49,18,54,'#63777e','#364953'); rect(109,78,2,9,'#d8b97d',false);
          rect(91,109,20,13,'#5c5147',false); rect(88,49,1,74,'#beb09a',false);
        } else {
          rect(63,45,2,79,frame,false); rect(65,45,1,79,'#b4a991',false);
        }
        rect(12,123,103,3,'#bfb196',false);rect(9,126,111,2,'#877765',false);
        // Same random draw count as the previous generic labels: preserve neighboring lit choices.
        for (let s=0;s<10;s++) { rr(12,CELL-22);rr(50,108);rr(4,9);rr(4,8);r(); }
        lit(16,48,rx-18,8,.95,['#edc998','#ead6b5','#e5c59b']);
      }
    }
    // alpha := 255 for tinted walls, 128 for own-colour parts
    const id = c.getImageData(0, 0, SZ * k, SZ * k), md = m.getImageData(0, 0, SZ * k, SZ * k).data;
    for (let k = 0; k < id.data.length; k += 4) id.data[k + 3] = md[k] > 127 ? 255 : 128;
    c.putImageData(id, 0, 0); mk.width = mk.height = 0;
    return { cv, em };
}
function pick2(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }

/* ------------------------------------------------------------------ materials */
function facadeMaterial(tex, night, rough, glassK = .18) {
  const mat = new THREE.MeshStandardMaterial({ map: tex.map, vertexColors: true, roughness: rough, metalness: 0 });
  if (night) { mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveMap = tex.emissive; mat.emissiveIntensity = 1.9; }
  mat.onBeforeCompile = sh => {
    sh.uniforms.glassK = { value: glassK };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint;\nvarying vec3 vTint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;\nuniform float glassK;')
      .replace('#include <map_fragment>', 'vec4 texelColor = mapTexelToLinear( texture2D( map, vUv ) );\nfloat tintM = smoothstep( 0.62, 0.9, texelColor.a );\ndiffuseColor.rgb *= mix( texelColor.rgb * mix( vec3( 1.0 ), vTint, glassK ), texelColor.rgb * vTint, tintM );');
  };
  mat.customProgramCacheKey = () => 'gl-facade';
  return mat;
}
/** Ground material: samples the painted ground texture from world position (no per-vertex uv needed). */
function groundMaterial(tex, k = 1) {
  const mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.gRect = { value: new THREE.Vector4(GROUND.x0 * k, GROUND.z0 * k, GROUND.w * k, GROUND.h * k) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGW;\nuniform vec4 gRect;')
      .replace('#include <map_fragment>', 'vec2 gUv = clamp( ( vGW - gRect.xy ) / gRect.zw, vec2( 0.0005 ), vec2( 0.9995 ) );\ndiffuseColor *= mapTexelToLinear( texture2D( map, vec2( gUv.x, 1.0 - gUv.y ) ) );');
  };
  mat.customProgramCacheKey = () => 'gl-ground';
  return mat;
}
const coastShader = `
float coastDistance(vec2 field) { return (field.x / max(field.y, 0.00392)) * 14.0 - 2.0; }
vec3 coastWave(vec2 pos, vec2 field, float t) {
  float d = coastDistance(field);
  float sway = .065 * sin(pos.x * .47 + pos.y * .23) + .026 * sin(pos.x * 1.39 - pos.y * .93);
  // Increased time reduces the signed distance of the same phase.
  float q = fract(d * .37 + t * .27 + sway);
  float front = smoothstep(.36, .62, q) * (1.0 - smoothstep(.66, .93, q));
  float lip = smoothstep(.57, .65, q) * (1.0 - smoothstep(.68, .77, q));
  float grain = .76 + .24 * sin(pos.x * 8.2 + pos.y * 5.8 + 1.2 * sin(pos.y * 4.7 - t * .9));
  return vec3(front, lip * grain, d);
}`;
function withCoastWash(mat, u) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, renderer) => {
    prev(sh, renderer);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurf; uniform float wScale;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = (modelMatrix * vec4(transformed, 1.0)).xyz / wScale;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vSurf; uniform sampler2D wDist; uniform vec4 wRect; uniform float wTime; uniform vec3 wShallow, wFoam;
${coastShader}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float surfWet = 0.0;
// The only candidates are the bottom of the real beach slopes within the existing field.
if(vSurf.y >= -.005 && vSurf.y <= .147) {
  vec2 uv = (vSurf.xz - wRect.xy) / wRect.zw;
  if(all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)))) {
    vec2 field = texture2D(wDist, vec2(uv.x, 1.0 - uv.y)).ba;
    if(field.y > .01) {
      vec3 wave = coastWave(vSurf.xz, field, wTime);
      float edge = smoothstep(-1.22, -.27, wave.z) * (1.0 - smoothstep(.10, .68, wave.z));
      edge *= (1.0 - smoothstep(.067, .147, vSurf.y)) * field.y;
      surfWet = edge * wave.x;
      // Optical coverage, not draw-order alpha: preserve sand colour through the blue film.
      diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - edge * .12), wShallow, surfWet * .58);
      diffuseColor.rgb = mix(diffuseColor.rgb, wFoam, wave.y * edge * .95);
    }
  }
}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .38, surfWet);');
  };
  mat.customProgramCacheKey = () => key + '|gl-walk-coast-wash';
}
function waterMaterial(distTex, rect, night, scale = 1, surf = false) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: night ? 0.32 : 0.38, metalness: 0.0 });
  const u = {
    wDist: { value: distTex }, wRect: { value: new THREE.Vector4(...rect) }, wTime: { value: 0 }, wScale: { value: scale },
    wShallow: { value: C(night ? '#1f6f86' : '#63d8d0') }, wMid: { value: C(night ? '#12466a' : '#22a0c0') },
    wDeep: { value: C(night ? '#0b2c4f' : '#1a78ae') }, wAbyss: { value: C(night ? '#08203d' : '#15558c') },
    wFoam: { value: C(night ? '#9fc4d8' : '#ffffff') }
  };
  mat.userData.u = u;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWW; uniform float wScale;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWW = ( modelMatrix * vec4( transformed, 1.0 ) ).xz / wScale;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vWW; uniform sampler2D wDist; uniform vec4 wRect; uniform float wTime;
uniform vec3 wShallow, wMid, wDeep, wAbyss, wFoam;
${surf ? coastShader : ''}
${surf ? `float dockPilotMask(vec2 p) {
  return smoothstep(22.75,23.07,p.x) * (1.0-smoothstep(33.0,39.0,p.x))
    * smoothstep(38.0,41.0,p.y) * (1.0-smoothstep(52.0,58.0,p.y));
}` : ''}
float wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wNoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(wHash(i), wHash(i+vec2(1,0)), u.x), mix(wHash(i+vec2(0,1)), wHash(i+vec2(1,1)), u.x), u.y); }`)
      .replace('#include <color_fragment>', `
vec2 dUv = (vWW - wRect.xy) / wRect.zw;
float inside = step(0.0, dUv.x) * step(0.0, dUv.y) * step(dUv.x, 1.0) * step(dUv.y, 1.0);
vec4 dTex = texture2D(wDist, vec2(dUv.x, 1.0 - dUv.y));
float dist = mix(40.0, dTex.r * 40.0, inside), dNat = mix(40.0, dTex.g * 40.0, inside);
float n1 = wNoise(vWW * 0.18 + vec2(wTime * 0.05, wTime * 0.03));
float n2 = wNoise(vWW * 0.07 - vec2(wTime * 0.02, -wTime * 0.015));
vec3 wc = mix(wMid, wDeep, smoothstep(1.5, 11.0, dist + (n1 - 0.5) * 3.0));
wc = mix(wc, wAbyss, smoothstep(15.0, 34.0, dist));
wc = mix(wc, wShallow, 1.0 - smoothstep(0.3, 5.0, dNat + (n1 - 0.5) * 1.4));
{ float ca = sin(vWW.x * 1.3 + wTime * 1.1) + sin(vWW.y * 1.7 - wTime * 1.3) + sin((vWW.x + vWW.y) * 1.1 + wTime * 0.7) + sin((vWW.x - vWW.y) * 1.9 - wTime * 0.9);
  wc += wFoam * (1.0 - smoothstep(0.0, 0.55, abs(ca))) * 0.2 * (1.0 - smoothstep(1.0, 8.0, dNat)) * smoothstep(0.5, 1.2, dNat); }
wc *= 0.95 + 0.1 * n2;
float band = sin(dNat * 2.4 - wTime * 1.6 + n1 * 5.0);
float foam = smoothstep(0.62, 0.0, dist) * mix(0.45, 0.9, 1.0 - smoothstep(0.0, 2.0, dNat)) + smoothstep(0.82, 0.98, band) * (1.0 - smoothstep(0.4, 3.4, dNat)) * 0.55;
diffuseColor.rgb = mix(wc, wFoam, clamp(foam, 0.0, 1.0));
${surf ? `float dm = dockPilotMask(vWW);
if (dm > .001) {
  float t = wTime;
  vec2 p = vWW;
  float run = sin(p.y * 2.7 + p.x * .6 - .82*t + 1.3*sin(p.x*.74 + p.y*.44));
  float chop = sin(p.x * 2.1 - p.y * 1.56 + .63*t + run*.28);
  float high = sin(p.y*7.8 - p.x*1.7 + t*.78 + 1.3*chop);
  vec3 blue = wAbyss * mix(.92, 1.25, smoothstep(0.7, 6.4, dist));
  vec3 green = mix(wMid, wShallow, .25) * (.65 + .14*n1);
  vec3 sea = mix(blue, green, .52*(1.0-smoothstep(1.2,7.5,dist)));
  sea *= .93 + .10*run + .075*chop + .045*high;
  float crest = sin(p.y*13.5 - p.x*2.6 + .84*t + 1.8*chop + .6*run);
  float glint = smoothstep(.80,.99,crest) * smoothstep(.06,.72,.58*run+.42*chop);
  sea += mix(wShallow,wFoam,.30) * glint * (1.0-smoothstep(4.0,14.0,dist)) * .17;
  float wall = (1.0-smoothstep(.10,.58,p.x-23.12))*smoothstep(22.97,23.20,p.x);
  wall *= smoothstep(.29,.92,.50+.28*run+.15*chop+.07*high);
  float eddy = pow(max(0.0,sin((p.x-23.0)*11.5 + .8*sin(p.y*3.3) - .95*t)),5.0);
  eddy *= (1.0-smoothstep(.22,1.06,p.x-23.0)) * smoothstep(.25,.88,n1+.20*chop);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(sea,wFoam,wall*.52+eddy*.10),dm);
}` : ''}
${surf ? `if (inside > .5 && dTex.a > .01 && dist < 16.0) {
  vec3 wave = coastWave(vWW, dTex.ba, wTime);
  float d = max(0.0, wave.z);
  float coverage = dTex.a * (1.0 - smoothstep(6.5, 10.3, d));
  float roller = wave.x * coverage;
  // In the true beach band, the rollers replace the old crossed caustic lines.
  // The darker water shows through the cyan face; open sea keeps its old grade.
  vec3 base = mix(wShallow * .67, wMid, .48 * smoothstep(.2, 8.0, d));
  base *= .90 + .18 * n1 + .10 * n2;
  vec3 sea = mix(base, wShallow * 1.33, roller * .72);
  float sheet = (1.0 - smoothstep(0.0, 1.2, d)) * .19;
  sea = mix(sea, wShallow, sheet);
  float crest = wave.y * mix(.99, .45, smoothstep(1.2, 8.5, d));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(sea, wFoam, crest), coverage);
}` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
${surf ? 'roughnessFactor = mix(roughnessFactor, .58, dockPilotMask(vWW));' : ''}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
{ vec2 q = vWW; float t = wTime;
  vec3 wn = vec3(0.0, 1.0, 0.0);
  wn.x += 0.05 * sin(q.x * 0.33 + q.y * 0.19 + t * 1.1) + 0.03 * sin(q.x * 0.71 - q.y * 0.41 + t * 1.7);
  wn.z += 0.05 * sin(q.y * 0.29 - q.x * 0.17 + t * 0.9) + 0.03 * sin(q.y * 0.79 + q.x * 0.27 - t * 1.3);
  ${surf ? `float dm = dockPilotMask(q);
  if (dm > .001) {
    float swell = sin(q.y*2.7 + .6*q.x - .82*t + 1.3*sin(q.x*.74 + q.y*.44));
    float chop = sin(q.x*2.1 - q.y*1.56 + .63*t);
    wn.x += dm*(.083*chop + .026*swell);
    wn.z += dm*(.094*swell - .051*chop);
  }` : ''}
  normal = normalize((viewMatrix * vec4(normalize(wn), 0.0)).xyz); }`);
  };
  mat.customProgramCacheKey = () => 'gl-water' + (night ? 'n' : 'd') + (surf ? '|walk-coast' : '');
  return mat;
}
function glowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 600 }, uTime: { value: 0 } },
    vertexShader: `attribute float size; attribute vec3 gcolor; attribute float phase; varying vec3 vC; uniform float uScale; uniform float uTime;
      void main(){ vC = gcolor * (0.85 + 0.15 * sin(uTime * 3.0 + phase * 6.2831)); vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = clamp(size * uScale / -mv.z, 1.0, 256.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0;
      float a = exp(-r * r * 5.0) * 0.9 + exp(-r * r * 40.0) * 0.6; a *= 1.0 - smoothstep(0.85, 1.0, r);
      gl_FragColor = vec4(vC * a, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
}
function radialTexture(stops) {
  const cv = canvas(128, 128), c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) g.addColorStop(o, col);
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  return texture(cv, { clamp: true });
}

/* ------------------------------------------------------------------ the layout
 * Coast points run from the north-west round to the east; sea lies to the south-west/south.
 * Segment type applies from a point to the next one. */
const COAST = [
  [-140, -110, 'rock'], [-112, -76, 'rock'], [-104, -63, 'cliff'], [-107, -51, 'cliff'], [-103, -40, 'cliff'],
  [-94, -33, 'rock'], [-86, -29, 'beach'], [-77, -20, 'rock'], [-70, -12, 'quay'],
  [-21, 39, 'quay'], [-21, 53, 'quay'], [23, 53, 'quay'], [23, 40, 'quay'],
  [31, 37.5, 'beach'], [50, 36, 'beach'], [72, 36, 'beach'], [92, 36.5, 'beach'], [116, 37, 'beach'],
  [170, 37.5, 'beach'], [420, 38, 'none'], [420, -420, 'none'], [-300, -420, 'none']
];
const LAND = COAST.map(p => [p[0], p[1]]);
const Q0 = [-70, -12], Q1 = [-21, 39];
const QU = (() => { const dx = Q1[0] - Q0[0], dz = Q1[1] - Q0[1], l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();
const QW = [QU[1], -QU[0]];          // inland (north-east) from the downtown quay
const QL = Math.hypot(Q1[0] - Q0[0], Q1[1] - Q0[1]);
const qpt = (u, w) => [Q0[0] + QU[0] * u + QW[0] * w, Q0[1] + QU[1] * u + QW[1] * w];
const HILL = { x: -8, z: -54, r: 24.5, top: 12.6, h: 9.5 };
const BACKDROP_HILLS = [[152, 14, 34, 12], [130, -52, 30, 11], [-78, -104, 34, 12], [-30, -112, 40, 17], [22, -106, 34, 12], [72, -104, 38, 15], [124, -84, 38, 14], [142, -32, 34, 11], [-58, -88, 22, 7], [100, -76, 24, 8]];
const FORT = { x: -94, z: -50, poly: [[-110, -64], [-112, -50], [-107, -37], [-96, -35], [-86, -40], [-84, -52], [-90, -62], [-100, -67]], h: 5.2 };
const ISLAND = { x: -90, z: 52, poly: [] };
const DOME = (() => { const b = qpt(27, 0); return { x: b[0] - QW[0] * 22, z: b[1] - QW[1] * 22, r: 9.5, bx: b[0], bz: b[1] }; })();
const TECH = { x: 99, z: 57 };

/* ------------------------------------------------------------------ build */
/* Time-of-day grades (GOTR-0061): sun direction/colour, sky fill and haze. 'day' stays the neutral default. */
const GRADES = {
  day: { dir: [-.62, .72, .32], sun: 0xfff0d6, sunI: 1.55, sky: 0xd9eeff, gnd: 0xcdb88c, hemiI: .62, amb: 0xffffff, ambI: .05, fog: 0xcfe4ee, bg: 0xbfdcec },
  morning: { dir: [.48, .52, .7], sun: 0xffe0b4, sunI: 1.7, sky: 0xcfe4ff, gnd: 0xdcb88c, hemiI: .5, amb: 0xfff0e0, ambI: .04, fog: 0xd6dcda, bg: 0xdfd9cc },
  evening: { dir: [-.78, .4, .3], sun: 0xffa868, sunI: 1.55, sky: 0xb7a6ea, gnd: 0xdc9a70, hemiI: .56, amb: 0xffd0c0, ambI: .06, fog: 0xf1bfa2, bg: 0xeeb596 },
  night: { dir: [.45, .8, -.4], sun: 0x8fa8ff, sunI: .22, sky: 0x3a4f9a, gnd: 0x15142a, hemiI: .2, amb: 0x232a5c, ambI: .1, fog: 0x161b38, bg: 0x0d1128 }
};
/** Drifting cloud shadows: one shared time uniform, a few sines per fragment, added to any lit material. */
function withClouds(mat, u) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey && prev ? mat.customProgramCacheKey() : '', k = 0.021 / u.scale;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.cTime = u; sh.uniforms.cScale = { value: k };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCl;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec4 cw = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\n cw = instanceMatrix * cw;\n#endif\n vCl = ( modelMatrix * cw ).xz; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCl; uniform float cTime; uniform float cScale;')
      .replace('#include <dithering_fragment>', '{ vec2 q = vCl * cScale + vec2( cTime * 0.016, cTime * 0.009 ); float c = sin( q.x * 1.9 + sin( q.y * 1.3 ) ) * sin( q.y * 2.3 + sin( q.x * 1.1 ) ) + 0.45 * sin( q.x * 4.1 - q.y * 3.3 ); gl_FragColor.rgb *= 1.0 - 0.17 * smoothstep( 0.3, 0.85, c ); }\n#include <dithering_fragment>');
  };
  mat.customProgramCacheKey = () => 'cl|' + key;
  return mat;
}
// One tiny placeholder keeps the textured program warm without decoding or
// uploading the actual paintings during a walk that may never reach the fair.
function deferredChampionArt(THREE, material, entrance, scale, aniso) {
  if (!entrance || typeof document.createElementNS !== 'function') return null;
  const anchorX = entrance.x * scale, anchorZ = entrance.frontZ * scale;
  const preloadRadius2 = 30 * 30;  // starts well before the doorway, outside the art sightline
  let disposed = false, requested = false, imageReady = null, art = null, applied = false;
  const backing = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  backing.encoding = THREE.sRGBEncoding;
  backing.needsUpdate = true;
  material.map = backing;
  return {
    prepare(player, renderer) {
      if (disposed || applied || !player) return;
      const dx = player.x - anchorX, dz = player.z - anchorZ;
      if (!Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz > preloadRadius2) return;
      if (!requested) {
        requested = true;
        art = new THREE.TextureLoader().load('./assets/adventure/champion-gallery.webp?v=20261201ChampionGallery1', texture => {
          if (!disposed) imageReady = texture;
        });
        art.encoding = THREE.sRGBEncoding;
        art.anisotropy = aniso;
      }
      if (!imageReady || renderer?.getContext?.()?.isContextLost?.()) return;
      // Only warm on a subsequent active town update. The network callback
      // can run while the town is parked and a film owns the shared renderer.
      try { renderer?.initTexture?.(imageReady); } catch { /* normal draw can upload it */ }
      material.map = imageReady;
      material.color.set(0xffffff);
      backing.dispose();
      applied = true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (!applied) backing.dispose();
      art?.dispose();
      art = imageReady = null;
    }
  };
}

// Built in slices (slices.js): the town takes seconds on a phone, so the builder pauses between its pieces and the page can draw
// its loading cover and answer. The dice and the curb height belong to this build: another map or story set made during a
// pause (each seeds them for itself) does not change what comes next. build() is the same work in one go.
const drain = steps => { for (;;) { const r = steps.next(); if (r.done) return r.value; } };
function* pause() { const r = R, c = CURB, b = BLOCK_Y; yield; R = r; CURB = c; BLOCK_Y = b; }
function build(scene, opts = {}) { return drain(buildSteps(scene, opts)); }
function* buildSteps(scene, opts = {}) {
  const made = []; let map = null; // given up half way: what exists already is released
  try { return map = yield* mapSteps(scene, opts, made); } finally { if (!map) for (const x of made) x?.dispose?.(); }
}
function* mapSteps(scene, opts, disposables) {
  const TIME = GRADES[opts.time] ? opts.time : 'day', GR = GRADES[TIME], LOW = opts.quality === 'low';
  const NIGHT = TIME === 'night';
  R = mulberry(opts.seed || 20261111);
  CURB = opts.curb > 0 && opts.curb < .14 ? opts.curb : .14; BLOCK_Y = LAND_Y + CURB;
  initProtos();
  const aniso = opts.renderer ? Math.min(8, opts.renderer.capabilities.getMaxAnisotropy()) : 4;
  const group = new THREE.Group(); group.name = 'Gloryland map (' + (NIGHT ? 'night' : 'day') + ')';
  const curbTop=BLOCK_Y;
  const SCALE = opts.scale > 0 ? opts.scale : 1; // the free walk shows the same town in metres (3 m per map unit)
  const W = { disposables, scale: SCALE, walk: !!opts.walk, art: opts.walk ? opts.art : null,
    NIGHT, group, debugGrid: !!opts.debugGrid, anySize: !!opts.renderer?.capabilities?.isWebGL2,
    solid: new Batch(), overhead: new Batch(), parkTrim: new Batch(), marketPaving: new Batch(), sidewalkRamps: new Batch(), sidewalkTrim: new Batch(), ground: new Batch(), marks: new Batch(), glowSolid: new Batch(), beams: new Batch(), upperGlass: new Map(), upperWindows: [],
    lang: ['he', 'ru'].includes(opts.lang) ? opts.lang : 'en', facade: {}, inst: {}, glow: { p: [], c: [], s: [], ph: [] }, pools: [], signs: [], places: [], blocks: [], roads: [], streets: [], cars: [],
    reserve: [], animated: [], paint: [], occ: [], beamList: [], ao: new Batch(), movers: [], low: LOW, time: TIME,
    cloudU: !NIGHT && !LOW ? { value: 0, scale: SCALE } : null,
    skip: typeof opts.skip === 'function' ? opts.skip : null // free walk: (x, z, kind, o, W) -> true leaves a piece out (a detailed set stands there)
  };
  if (W.walk) W.roofSeams = W.overhead; // visible seams, excluded from the walk heightfield
  for (const s of Object.keys(FACADE)) W.facade[s] = new Batch({ uv: true, tint: true });

  W.harbor = opts.harbor?.(group, SCALE, LAND_Y);
  if (W.harbor) disposables.push(W.harbor);
  layoutWorld(W);
  yield* pause();
  buildLand(W);
  yield* pause();
  yield* districtSteps(W);
  yield* landmarkSteps(W);
  buildVegetation(W);
  yield* pause();
  civicPlanting(W);
  yield* pause();
  buildTraffic(W);
  yield* pause();
  W.sink = null;

  /* ---- materials and meshes */
  const groundTex = paintGround(W);
  yield* pause();
  // free walk: windows lit at dusk too (opts.litWindows) and the facades painted sharper (opts.facadeScale, the films' scale)
  const LIT = NIGHT || !!opts.litWindows, FS = opts.facadeScale > 1 ? opts.facadeScale : 0;
  const facadeTex = {};
  for (const style of Object.keys(FACADE)) { Object.assign(facadeTex, paintFacades(LIT, aniso, s => s !== style ? 0 : !FS ? 1 : s === 'shop' ? FS * 1.5 : FS)); yield* pause(); }
  const add = (mesh, cast = true, recv = true) => { mesh.castShadow = cast; mesh.receiveShadow = recv; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); group.add(mesh); disposables.push(mesh.geometry, mesh.material); if(mesh.isInstancedMesh)disposables.push(mesh); if (W.cloudU && mesh.material.isMeshStandardMaterial && recv) withClouds(mesh.material, W.cloudU); return mesh; };
  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  add(new THREE.Mesh(W.solid.geometry(), solidMat)).name = 'solid';
  yield* pause();
  if (W.overhead.tris) add(new THREE.Mesh(W.overhead.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }))).name = 'overhead'; // own material: add() decorates each material once // free walk: things people walk under (left out of the ground read from above)
  yield* pause();
  if(W.fairTentRoof?.tris){
    const roof=add(new THREE.Mesh(W.fairTentRoof.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82})));
    roof.name='Crimson Big Top cutaway roof';roof.userData.fwSolid=false;
  }
  if(W.kaiCampaign?.tris&&window.KaiCampaign){
    const mat=window.KaiCampaign.material(THREE,W.lang,W.NIGHT);
    const m=add(new THREE.Mesh(W.kaiCampaign.geometry(),mat),false,false);
    m.name='Kai campaign: city print atlas';m.userData.fwSolid=false;
    m.userData.locations=W.kaiLocations;disposables.push(mat.map);
  }
  let galleryArt = null;
  yield* pause();
  if(W.championArt?.tris){
    const mat=new THREE.MeshBasicMaterial({color:0x281d23,side:THREE.DoubleSide,toneMapped:false});
    const art=add(new THREE.Mesh(W.championArt.geometry(),mat),false,false);
    art.name='Champion gallery: four originals';art.userData.fwSolid=false;
    galleryArt = deferredChampionArt(THREE, mat, W.fairTentEntrance, SCALE, aniso);
    if (galleryArt) disposables.push(galleryArt);
  }
  if(W.parkTrim.tris){
    const trim=add(new THREE.Mesh(W.parkTrim.geometry(),new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:.94,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    })),false,true);
    trim.name='Park paving edging';trim.userData.fwSolid=false;
  }
  yield* pause();
  if(W.fairPaving?.tris){
    const paving=add(new THREE.Mesh(W.fairPaving.geometry(),new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:.95,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    })),false,true);
    paving.name='Fair continuous pedestrian pavers';paving.userData.fwSolid=false;
  }
  if(W.marketPaving.tris){
    const paving=add(new THREE.Mesh(W.marketPaving.geometry(),new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:.97,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    })),false,true);
    paving.name='Market limestone and terracotta paving';paving.userData.fwSolid=false;
  }
  yield* pause();
  if (W.sidewalkRamps.tris) {
    const ramps=add(new THREE.Mesh(W.sidewalkRamps.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94})),false,true);
    ramps.name='Sidewalk crossing ramps'; ramps.userData.fwSolid=true;
  }
  yield* pause();
  if (W.sidewalkTrim.tris) {
    const trim=add(new THREE.Mesh(W.sidewalkTrim.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})),false,true);
    trim.name='Sidewalk joints and repair marks'; trim.userData.fwSolid=false;
  }
  yield* pause();
  const gm = groundMaterial(groundTex, SCALE); disposables.push(groundTex);
  if (NIGHT) gm.color.setRGB(.62, .7, .95);
  add(new THREE.Mesh(W.ground.geometry(), gm), false, true).name = 'ground';
  yield* pause();
  const marksMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  add(new THREE.Mesh(W.marks.geometry(), marksMat), false, true).name = 'road marks';
  yield* pause();
  const facadeMats={};
  for (const s of Object.keys(FACADE)) {
    if (!W.facade[s].tris) continue;
    const mat = facadeMaterial(facadeTex[s], LIT, s === 'office' ? 0.45 : s === 'deco' ? 0.7 : 0.85, s === 'office' ? .75 : s === 'deco' ? .3 : .12);
    if (LIT && !NIGHT) mat.emissiveIntensity = 1.5; // dusk (the story sets' lit windows)
    disposables.push(facadeTex[s].map); if (facadeTex[s].emissive) disposables.push(facadeTex[s].emissive);
    facadeMats[s]=mat;
    add(new THREE.Mesh(W.facade[s].geometry(), mat)).name = 'facade ' + s; yield* pause();
  }
  yield* pause();
  if (W.glowSolid.tris) add(new THREE.Mesh(W.glowSolid.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })), false, false).name = 'lit';
  if (W.ao.tris) { const m = add(new THREE.Mesh(W.ao.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), false, false); m.name = 'contact shadows'; m.renderOrder = 2; }
  yield* pause();
  buildWater(W, add, disposables);
  if (W.walk) withCoastWash(solidMat, W.waterMat.userData.u);
  if (W.marina?.deck?.tris && typeof document.createElementNS === 'function') {
    // Finish the original floating finger; never change its colliders or height.
    const wood = new THREE.TextureLoader().load(dockPilotWood);
    wood.encoding = THREE.sRGBEncoding;
    wood.anisotropy = aniso;
    wood.name = 'East Quay baked pine';
    const deck = add(new THREE.Mesh(W.marina.deck.geometry(), new THREE.MeshStandardMaterial({ map: wood, vertexColors: true, roughness: .91 })), false, true);
    delete W.marina.deck;
    deck.name = 'East Quay pier finish';
    deck.userData.fwSolid = false;
    disposables.push(wood);
  }
  yield* pause();
  if (W.marina?.art.tris) {
    const m = add(new THREE.Mesh(marinaGeometry(W.marina.art), new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .63
    })), false, true);
    m.name = 'East Quay marina boats'; m.userData.fwSolid = false;
    delete W.marina.art; // no second retained triangle soup after geometry upload
  }
  yield* instanceSteps(W, add);
  yield* pause();
  buildSigns(W, add, disposables);
  yield* pause();
  if (NIGHT) buildNightFx(W, add, disposables);
  yield* pause();
  buildWheel(W, solidMat, disposables, opts.onArtReady);
  yield* pause();
  const glaze=yield* upperGlazing(W,facadeMats);
  yield* pause();
  buildCarousel(W, disposables);
  yield* pause();
  buildHarborArt(W);
  if (W.clouds && W.clouds.tris) add(new THREE.Mesh(W.clouds.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: new THREE.Color(.16, .17, .19) })), false, false).name = 'clouds';

  yield* pause();
  /* ---- lights and atmosphere */
  const sunDir = new THREE.Vector3(...GR.dir).normalize();
  const hemi = new THREE.HemisphereLight(GR.sky, GR.gnd, GR.hemiI);
  const sun = new THREE.DirectionalLight(GR.sun, GR.sunI);
  const shadowSize = opts.shadowSize || (LOW ? 1024 : 2048);
  sun.castShadow = true; sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.045; sun.shadow.radius = LOW ? 1.5 : 2.5;
  const sc = sun.shadow.camera; sc.near = 1; sc.far = 600;
  const amb = new THREE.AmbientLight(GR.amb, GR.ambI);
  group.add(hemi, sun, sun.target, amb);
  const fogColor = new THREE.Color(GR.fog);
  if (opts.environment !== false) {
    scene.fog = new THREE.Fog(fogColor, 260, 700);
    scene.background = new THREE.Color(GR.bg);
  }
  function focusShadows(x, z, radius) {
    sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld();
    sun.position.set(x + sunDir.x * 300, sunDir.y * 300, z + sunDir.z * 300); sun.updateMatrixWorld();
    sc.left = -radius; sc.right = radius; sc.top = radius; sc.bottom = -radius; sc.updateProjectionMatrix();
  }
  focusShadows(0, -5, 130);
  group.scale.setScalar(SCALE);
  scene.add(group);

  let t = 0;
  function update(dt, camera, renderer) {
    t += dt;
    if (W.cloudU) W.cloudU.value = t;
    if (W.waterMat) W.waterMat.userData.u.wTime.value = t;
    if (W.glowMat) {
      W.glowMat.uniforms.uTime.value = t;
      if (camera && renderer) { const h = renderer.domElement.height; W.glowMat.uniforms.uScale.value = SCALE * h / (2 * Math.tan(camera.fov * Math.PI / 360)); }
    }
    glaze?.update(camera);
    for (const a of W.animated) a(t, dt, camera);
  }
  function stats() {
    let tris = 0, inst = 0, meshes = 0;
    group.traverse(o => {
      if (!o.isMesh && !o.isPoints) return; meshes++;
      const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count;
      if (o.isInstancedMesh) { inst += o.count; tris += n / 3 * o.count; } else if (o.isMesh) tris += n / 3;
    });
    return { meshes, instances: inst, triangles: Math.round(tris) };
  }
  buildMovers(W);
  // The overview beacon is a translucent column; at street level the walk has its own ground cue.
  const halo = W.walk ? null : buildHalo(W, disposables);
  const setCurrent = id => halo?.set(W.places.find(q => q.id === id) || null);
  setCurrent((W.places.find(q => q.state === 'current') || {}).id);
  (function release(o, depth) { for (const v of o instanceof Map ? o.values() : Object.values(o)) if (v instanceof Batch) v.free(); else if (depth && v && (v.constructor === Object || v instanceof Map)) release(v, depth - 1); })(W, 2);
  return {
    time: TIME, quality: LOW ? 'low' : 'high', setCurrent,
    group, harbor: W.harbor, upperGlazing:glaze, places: W.places, route: (a, b) => streetRoute(W, a, b), sun, hemi, fogColor, night: NIGHT, focusShadows, update, stats,
    // Film overlays and furniture are mounted after this shared map is built.
    // Mark only the two-ended walk transfer sites the actual town grid verifies.
    resolveSidewalkCrossings(grid, keepOut) {
      if(!W.walk||W.sidewalkResolved||!grid)return;
      W.sidewalkResolved=true;
      const B=new Batch(),S=W.scale,minY=(LAND_Y-.015)*S,maxY=(curbTop+.024)*S,col=C(PAL.line);
      for(const cross of W.sidewalkCrossings||[]){
        const [a,b]=cross.ends.map(e=>e.walk),length=Math.hypot(a[0]-b[0],a[1]-b[1]);
        const nx=(b[1]-a[1])/length,nz=(a[0]-b[0])/length;
        const count=Math.ceil(length*S/.14);
        let clear=true;
        for(let j=0;j<=count&&clear;j++)for(const side of [-.35,0,.35]){
          const x=lerp(a[0],b[0],j/count)*S+nx*side,z=lerp(a[1],b[1],j/count)*S+nz*side;
          const y=grid.height(x,z);
          if(!grid.allowed(x,z)||!Number.isFinite(y)||y<minY||y>maxY){clear=false;break;}
          if(keepOut?.some(r=>{
            const d=x-r.x,e=z-r.z,c=Math.cos(r.ry||0),s=Math.sin(r.ry||0);
            return Math.abs(d*c-e*s)<r.hw&&Math.abs(d*s+e*c)<r.hd;
          })){clear=false;break;}
        }
        cross.marked=clear;
        if(clear)for(const {x,z,ux,uz} of cross.bars){
          const y=LAND_Y+.012,hx=ux*.375,hz=uz*.375,nx=-uz*.11,nz=ux*.11;
          B.quadF([x-hx-nx,y,z-hz-nz],[x+hx-nx,y,z+hz-nz],[x+hx+nx,y,z+hz+nz],[x-hx+nx,y,z-hz+nz],col,col,[0,1,0]);
        }
        if(clear) for(const warning of cross.warnings) paintTactileWarning(B,warning);
        delete cross.bars; delete cross.warnings;
      }
      if(B.tris){
        const stripes=add(new THREE.Mesh(B.geometry(),new THREE.MeshStandardMaterial({
          vertexColors:true,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
        })),false,true);
        stripes.name='Verified sidewalk crossing paint';stripes.userData.fwSolid=false;
      }
    },
    bounds: { x0: -108, x1: 108, z0: -74, z1: 66 },
    // The town plan for street level (adventure/free-walk): blocks, road ribbons, street segments between blocks, the
    // instanced props (trees, lamps, ...: { mesh, list }), the coast and the named landmarks. Map units, y up.
    layout: { blocks: W.blocks, roads: W.roads, streets: W.streets, land: LAND, landY: LAND_Y, blockY: BLOCK_Y, scale: SCALE,
      marina: W.marina && { boats: W.marina.boats, sailboats: W.marina.sailboats },
      sidewalkCrossings: W.sidewalkCrossings || [], inst: W.instMeshes || {}, marketFrame: W.marketFrame, fairCirculation: W.fairCirculation, fairTentEntrance: W.fairTentEntrance, fairTentWallSamples: W.fairTentWallSamples, fairMaze: W.fairMaze, fairAttractions: W.fairAttractions, fairAttendants: W.fairAttendants, fairOperatingHours: W.fairOperatingHours, landmarks: { homeGym: W.homeGym, marketHall: W.marketHall, hangar: W.hangar, boxingClub: W.boxingClub, dome: W.dome, arena: W.arena, fort: W.fort, cove: W.cove, tech: W.tech, fair: W.fair, neonSign: W.neonSign } },
    meshes: Object.fromEntries(group.children.filter(o => o.name).map(o => [o.name, o])),
    prepareGalleryArt(player, renderer) { galleryArt?.prepare(player, renderer); },
    animate: step => W.animated.push(step),
    dispose() {
      scene.remove(group);
      // This map owns the directional light; an explicitly opened map must
      // not leave its offscreen target resident when the next scene enters.
      if(typeof sun.shadow.dispose==='function')sun.shadow.dispose();
      else {
        sun.shadow.map?.dispose?.();
        if(sun.shadow.mapPass!==sun.shadow.map)sun.shadow.mapPass?.dispose?.();
      }
      sun.shadow.map = sun.shadow.mapPass = null;
      for (const d of disposables) d && d.dispose && d.dispose();
    }
  };
}


/**
 * Street route (GOTR-0058): a path from one place to another along the street network, for the Adventure route dots.
 * Walkable cells (1 unit grid) = the asphalt around every block (its expanded rectangle minus the block itself) plus the
 * main road ribbons; A* with 8 moves (no corner cutting) and a cost for hugging buildings so the line follows the street centre.
 * Returns [[x,z],...] or null when the places are not connected by streets.
 */
function streetRoute(W, a, b) {
  const X0 = -110, Z0 = -76, NX = 220, NZ = 144, ok = new Uint8Array(NX * NZ), idx = (x, z) => (z - Z0) * NX + (x - X0);
  const inRect = (bl, px, pz, ex) => { const c = Math.cos(bl.ang), s = Math.sin(bl.ang), dx = px - bl.x, dz = pz - bl.z, lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) <= bl.w / 2 + ex && Math.abs(lz) <= bl.d / 2 + ex; };
  const box = (bl, ex) => { const r = Math.hypot(bl.w, bl.d) / 2 + ex; return [Math.max(X0, Math.floor(bl.x - r)), Math.min(X0 + NX - 1, Math.ceil(bl.x + r)), Math.max(Z0, Math.floor(bl.z - r)), Math.min(Z0 + NZ - 1, Math.ceil(bl.z + r))]; };
  for (const bl of W.blocks) { const [x0, x1, z0, z1] = box(bl, bl.street); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inRect(bl, x + .5, z + .5, bl.street)) ok[idx(x, z)] = 1; }
  for (const r of W.roads) for (let i = 0; i < r.pts.length - 1; i++) {
    const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], len = Math.hypot(bx - ax, bz - az), hw = r.w / 2;
    for (let t = 0; t <= len; t += .5) { const px = ax + (bx - ax) * t / len, pz = az + (bz - az) * t / len; for (let dz = -Math.ceil(hw); dz <= Math.ceil(hw); dz++) for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) { const x = Math.floor(px) + dx, z = Math.floor(pz) + dz; if (x >= X0 && x < X0 + NX && z >= Z0 && z < Z0 + NZ && Math.hypot(x + .5 - px, z + .5 - pz) <= hw) ok[idx(x, z)] = 1; } }
  }
  const blocked = new Uint8Array(NX * NZ);
  for (const bl of W.blocks) { const [x0, x1, z0, z1] = box(bl, 0); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inRect(bl, x + .5, z + .5, -.3)) blocked[idx(x, z)] = 1; }
  // Streets first; where two places are not joined by streets (the Docks), open ground between the buildings is allowed at a high cost.
  const landMemo = new Int8Array(NX * NZ), land = (x, z) => { const i = idx(x, z); return landMemo[i] ? landMemo[i] > 0 : (landMemo[i] = landOK(x + .5, z + .5, 1) ? 1 : -1) > 0; };
  const inGrid = (x, z) => x >= X0 && x < X0 + NX && z >= Z0 && z < Z0 + NZ;
  const walk = (x, z) => inGrid(x, z) && !blocked[idx(x, z)] && (ok[idx(x, z)] || land(x, z));
  const near = p => { const cx = Math.floor(p.x), cz = Math.floor(p.z); for (let r = 0; r < 14; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r && walk(cx + dx, cz + dz)) return [cx + dx, cz + dz]; return null; };
  const s0 = near(a), g0 = near(b); if (!s0 || !g0) return null;
  const gi = idx(g0[0], g0[1]), dist = new Float32Array(NX * NZ).fill(1e9), prev = new Int32Array(NX * NZ).fill(-1), done = new Uint8Array(NX * NZ);
  const heap = [[0, idx(s0[0], s0[1])]]; dist[heap[0][1]] = 0;
  const push = it => { heap.push(it); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; const l = 2 * i + 1, r = l + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  // Cells a tall block hides from the default chapter camera (yaw .24, pitch .9: looking north-north-west from the south) cost extra,
  // so the dots prefer streets the player can see. A block of about 6 units hides what lies within 6 / tan(pitch) behind it.
  const hid = new Int8Array(NX * NZ), hidden = (x, z) => { const i = idx(x, z); if (hid[i]) return hid[i] > 0; let h = false; for (let d = 1; d <= 5 && !h; d++) { const bx = Math.round(x + Math.sin(.24) * d), bz = Math.round(z + Math.cos(.24) * d); if (inGrid(bx, bz) && blocked[idx(bx, bz)]) h = true; } hid[i] = h ? 1 : -1; return h; };
  const edge = (x, z) => { let n = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!walk(x + dx, z + dz)) n++; return n ? 1.6 : 0; };
  while (heap.length) {
    const [d, cur] = pop(); if (done[cur]) continue; done[cur] = 1; if (cur === gi) break;
    const cx = cur % NX + X0, cz = Math.floor(cur / NX) + Z0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const nx = cx + dx, nz = cz + dz; if (!walk(nx, nz)) continue; if (dx && dz && (!walk(cx + dx, cz) || !walk(cx, cz + dz))) continue;
      const ni = idx(nx, nz), nd = d + (dx && dz ? 1.414 : 1) + edge(nx, nz); if (nd < dist[ni]) { dist[ni] = nd; prev[ni] = cur; push([nd, ni]); }
    }
  }
  if (prev[gi] < 0 && gi !== idx(s0[0], s0[1])) return null;
  const pts = []; for (let c = gi; c >= 0; c = prev[c]) pts.push([c % NX + X0 + .5, Math.floor(c / NX) + Z0 + .5]);
  return pts.reverse();
}

/* ------------------------------------------------------------------ layout pass: districts, roads, reserved areas */
function layoutWorld(W) {
  W.reserve.push({ x: HILL.x, z: HILL.z, r: HILL.r + 1.5 }, { x: FORT.x, z: FORT.z, r: 15 });
}
function landOK(x, z, margin) { return inPoly(x, z, LAND) && polyDist(x, z, LAND) > margin; }
function reserved(W, x, z, pad = 0) { for (const r of W.reserve) if (Math.hypot(x - r.x, z - r.z) < r.r + pad) return true; return false; }

/* ------------------------------------------------------------------ land, coast, beaches */
function buildLand(W) {
  // flat land top (ground material)
  const shape = new THREE.Shape(LAND.map(p => new THREE.Vector2(p[0], -p[1])));
  const sg = new THREE.ShapeGeometry(shape); sg.rotateX(-Math.PI / 2); sg.translate(0, LAND_Y, 0);
  W.ground.add(proto(sg), M(0, 0, 0), C('#ffffff'));
  // coast edges
  const wallTop = C(PAL.quayTop), wall = C(PAL.quayWall), wallDark = C(PAL.quayWallDark);
  for (let i = 0; i < COAST.length - 1; i++) {
    const [ax, az, type] = COAST[i], [bx, bz] = COAST[i + 1];
    if (type === 'none') continue;
    const len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len; // seaward normal: land lies to the left of the walk
    if (type === 'quay') {
      W.solid.quadF([ax, -1.2, az], [bx, -1.2, bz], [bx, LAND_Y, bz], [ax, LAND_Y, az], wall, wallDark, [nx, 0, nz]);
      // coping stones
      W.solid.quadF([ax + nx * .25, LAND_Y + .1, az + nz * .25], [bx + nx * .25, LAND_Y + .1, bz + nz * .25], [bx - nx * .5, LAND_Y + .1, bz - nz * .5], [ax - nx * .5, LAND_Y + .1, az - nz * .5], wallTop, wallTop, [0, 1, 0]);
      W.solid.quadF([ax + nx * .25, LAND_Y - .05, az + nz * .25], [bx + nx * .25, LAND_Y - .05, bz + nz * .25], [bx + nx * .25, LAND_Y + .1, bz + nz * .25], [ax + nx * .25, LAND_Y + .1, az + nz * .25], wallTop, wallTop, [nx, 0, nz]);
      // fenders / ladders
      for (let s = 3; s < len - 2; s += rnd(5, 8)) {
        const x = ax + (bx - ax) * s / len + nx * .3, z = az + (bz - az) * s / len + nz * .3;
        W.solid.add(P.box, M(x, -0.8, z, .35, 1.1, .35, Math.atan2(nx, nz)), C('#2e3238'));
      }
    } else if (type === 'rock' || type === 'cliff') {
      W.solid.quadF([ax, -1.2, az], [bx, -1.2, bz], [bx, LAND_Y, bz], [ax, LAND_Y, az], C(PAL.rock2), C(PAL.rockDark), [nx, 0, nz]);
      const steps = Math.ceil(len / 2.2);
      for (let s = 0; s <= steps; s++) {
        const f = s / steps, x = ax + (bx - ax) * f + nx * rnd(-.4, .9), z = az + (bz - az) * f + nz * rnd(-.4, .9);
        const sz = rnd(1.2, 2.6), hh = rnd(.8, 1.8);
        W.solid.add(P.ico, M(x, LAND_Y - .5, z, sz, hh, sz * rnd(.8, 1.2), rnd(0, TAU), rnd(-.2, .2)), C(pick([PAL.rock, PAL.rock2, '#c2ab8c'])));
      }
    } else if (type === 'beach') {
      W.solid.quadF([ax, -1.2, az], [bx, -1.2, bz], [bx, LAND_Y, bz], [ax, LAND_Y, az], C(PAL.sandWet), C(PAL.sandWet), [nx, 0, nz]);
    }
  }
  // beach ribbons along consecutive beach segments
  const runs = []; let run = null;
  for (let i = 0; i < COAST.length - 1; i++) {
    if (COAST[i][2] === 'beach') { if (!run) { run = [COAST[i]]; runs.push(run); } run.push(COAST[i + 1]); } else run = null;
  }
  for (const r of runs) beachRibbon(W, r.map(p => [p[0], p[1]]), false);
}
/** A sloping sand strip seaward of a polyline (land to the right when walking along it). */
function beachRibbon(W, pts, closed, sc = 1) {
  const prof = [[0, LAND_Y], [3.2 * sc, 0.33], [6.2 * sc, 0.16], [7.6 * sc, 0.0], [10.5 * sc, -0.75]];
  const cols = [C(PAL.sandDry), C(PAL.sand), C(PAL.sand), C(PAL.sandWet), C('#bfa676')];
  const n = pts.length, rows = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], next = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let dx = next[0] - prev[0], dz = next[1] - prev[1]; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const nx = -dz, nz = dx;
    rows.push(prof.map(([o, y]) => [pts[i][0] + nx * o * (1 + 0.12 * Math.sin(i * 1.7)), y, pts[i][1] + nz * o * (1 + 0.12 * Math.sin(i * 1.7))]));
  }
  const segs = closed ? n : n - 1;
  if (W.walk) (W.surfRibbons ||= []).push({closed, points: rows.map(r => r[3])});
  for (let i = 0; i < segs; i++) {
    const A = rows[i], B = rows[(i + 1) % n];
    for (let k = 0; k < prof.length - 1; k++) W.solid.quadF(A[k + 1], B[k + 1], B[k], A[k], cols[k], cols[k + 1], [0, 1, 0]);
  }
}

/* ------------------------------------------------------------------ water and distance field */
// For walking only: write signed distance from the *mesh* wet line (not the
// broader natural-shore mask). Encode premultiplied distance plus coverage in
// spare B/A of the existing water texture, keeping bilinear edge samples valid.
function paintCoastField(data, width, height, rect, res, ribbons) {
  const best = new Float32Array(width * height).fill(Infinity);
  for (const {closed, points} of ribbons) {
    const count = points.length - (closed ? 0 : 1), lengths = [], lengthsBefore = [];
    let total = 0;
    for (let i=0; i<count; i++) {
      const a=points[i], b=points[(i+1)%points.length];
      lengthsBefore.push(total); lengths.push(Math.hypot(b[0]-a[0],b[2]-a[2])); total+=lengths[i];
    }
    for (let i=0; i<count; i++) {
      const a=points[i], b=points[(i+1)%points.length], len=lengths[i];
      if(len<1e-3) continue;
      const ux=(b[0]-a[0])/len, uz=(b[2]-a[2])/len;
      const pos=(v,origin,lim)=>clamp(Math.floor((v-origin)/res),0,lim-1);
      const x0=pos(Math.min(a[0],b[0])-12,rect[0],width), x1=pos(Math.max(a[0],b[0])+12,rect[0],width);
      const z0=pos(Math.min(a[2],b[2])-12,rect[1],height), z1=pos(Math.max(a[2],b[2])+12,rect[1],height);
      for(let z=z0;z<=z1;z++) for(let x=x0;x<=x1;x++){
        const dx=rect[0]+(x+.5)*res-a[0], dz=rect[1]+(z+.5)*res-a[2];
        const offset=dx*ux+dz*uz, t=clamp(offset,0,len), along=lengthsBefore[i]+t;
        const d=dz*ux-dx*uz, dist=Math.hypot(d,offset-t), j=z*width+x;
        const tip=closed?1:sstep(.4,4.5,Math.min(along,total-along));
        const coverage=tip*sstep(-1.9,-1.08,d)*(1-sstep(9.3,11.6,dist));
        if(d<-2 || d>12 || coverage<.005 || dist>=best[j])continue;
        best[j]=dist; const mask=Math.round(coverage*255);
        data[j*4+2]=Math.round((d+2)/14*mask);
        data[j*4+3]=mask;
      }
    }
  }
}
function buildWater(W, add, disposables) {
  // rasterise everything above water, then an exact Euclidean distance transform (Felzenszwalb)
  const rect = [-150, -130, 330, 240], RES = 0.6;
  const w = Math.round(rect[2] / RES), h = Math.round(rect[3] / RES);
  const cv = canvas(w, h), c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff';
  const X = x => (x - rect[0]) / RES, Y = z => (z - rect[1]) / RES;
  const poly = pts => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.closePath(); c.fill(); };
  poly(LAND);
  for (const s of W.waterLand || []) poly(s);
  const beachW = 7.6;
  c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.lineCap = 'round';
  for (let i = 0; i < COAST.length - 1; i++) if (COAST[i][2] === 'beach') { c.lineWidth = beachW * 2 / RES; c.beginPath(); c.moveTo(X(COAST[i][0]), Y(COAST[i][1])); c.lineTo(X(COAST[i + 1][0]), Y(COAST[i + 1][1])); c.stroke(); }
  for (const [b, bw] of W.waterBeaches || []) { c.lineWidth = bw * 2 / RES; c.beginPath(); b.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.closePath(); c.stroke(); }
  for (const d of W.waterDiscs || []) { c.beginPath(); c.arc(X(d[0]), Y(d[1]), d[2] / RES, 0, TAU); c.fill(); }
  // natural shores only (beaches, rocks, islands): the shallow turquoise hugs these, not the quays
  const cn = canvas(w, h), n = cn.getContext('2d');
  n.fillStyle = '#000'; n.fillRect(0, 0, w, h); n.fillStyle = '#fff'; n.strokeStyle = '#fff'; n.lineJoin = 'round'; n.lineCap = 'round';
  for (let i = 0; i < COAST.length - 1; i++) { const t = COAST[i][2]; if (t === 'quay' || t === 'none') continue; n.lineWidth = (t === 'beach' ? beachW * 2 : 2.4) / RES; n.beginPath(); n.moveTo(X(COAST[i][0]), Y(COAST[i][1])); n.lineTo(X(COAST[i + 1][0]), Y(COAST[i + 1][1])); n.stroke(); }
  for (const [b, bw] of W.waterBeaches || []) { n.beginPath(); b.forEach((p, i) => i ? n.lineTo(X(p[0]), Y(p[1])) : n.moveTo(X(p[0]), Y(p[1]))); n.closePath(); n.fill(); n.lineWidth = bw * 2 / RES; n.stroke(); }
  n.beginPath(); FORT.poly.forEach((p, i) => i ? n.lineTo(X(p[0]), Y(p[1])) : n.moveTo(X(p[0]), Y(p[1]))); n.closePath(); n.fill();
  const img = c.getImageData(0, 0, w, h).data, imn = n.getImageData(0, 0, w, h).data, INF = 1e20, f = new Float64Array(w * h), g = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) { f[i] = img[i * 4] > 127 ? 0 : INF; g[i] = imn[i * 4] > 127 ? 0 : INF; }
  edt(f, w, h); edt(g, w, h);
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { data[i * 4] = Math.min(255, Math.round(Math.sqrt(f[i]) * RES / 40 * 255)); data[i * 4 + 1] = Math.min(255, Math.round(Math.sqrt(g[i]) * RES / 40 * 255)); data[i * 4 + 2] = 0; data[i * 4 + 3] = W.walk ? 0 : 255; }
  if (W.walk) paintCoastField(data, w, h, rect, RES, W.surfRibbons || []);
  // DataTexture rows: row 0 = first row of data = z = rect.z0; shader samples (u, 1 - v) so flip here
  const flipped = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) flipped.set(data.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
  const tex = new THREE.DataTexture(flipped, w, h, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; disposables.push(tex);
  const mat = waterMaterial(tex, rect, W.NIGHT, W.scale, W.walk); W.waterMat = mat;
  const geo = new THREE.PlaneGeometry(1400, 1400, 1, 1).rotateX(-Math.PI / 2);
  const mesh = add(new THREE.Mesh(geo, mat), false, true); mesh.name = 'sea';
}
function edt(f, w, h) {
  const n = Math.max(w, h), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n);
  const pass = (len) => {
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < len; q++) {
      let s; do { const r = v[k]; s = ((g[q] + q * q) - (g[r] + r * r)) / (2 * q - 2 * r); } while (s <= z[k] && --k >= 0);
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
    }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + g[r]; }
  };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) g[y] = f[y * w + x]; pass(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) g[x] = f[y * w + x]; pass(w); for (let x = 0; x < w; x++) f[y * w + x] = d[x]; }
}

/* ------------------------------------------------------------------ blocks (raised pavement plates) */
function roundRect(cx, cz, w, d, ang, rad, seg = 3) {
  const pts = [], fr = frame(cx, cz, ang), hw = w / 2, hd = d / 2; rad = Math.min(rad, hw * .9, hd * .9);
  const corners = [[hw - rad, hd - rad, 0], [-hw + rad, hd - rad, Math.PI / 2], [-hw + rad, -hd + rad, Math.PI], [hw - rad, -hd + rad, Math.PI * 1.5]];
  for (const [x, z, a0] of corners) for (let k = 0; k <= seg; k++) { const a = a0 + k / seg * Math.PI / 2; pts.push(fr.p(x + Math.cos(a) * rad, z + Math.sin(a) * rad)); }
  return pts;
}
/** Raised plate: textured top (ground material) and light curb sides. */
function plate(W, pts, y0 = LAND_Y, y1 = BLOCK_Y, side) {
  let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
  const white = C('#ffffff'), sc = side || C(PAL.curbSide), st = C(PAL.curb);
  const n = pts.length;
  // determine winding so the top faces up
  let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const ccw = area < 0; // in x/z with z south, a negative shoelace is counter-clockwise seen from above
  for (let i = 0; i < n; i++) {
    let a = pts[i], b = pts[(i + 1) % n]; if (!ccw) [a, b] = [b, a];
    W.ground.tri([cx, y1, cz], [b[0], y1, b[1]], [a[0], y1, a[1]], white);
    W.solid.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], st, sc);
  }
}

/* ------------------------------------------------------------------ buildings */
const roofCol = () => C(pick(PAL.terracotta));
/** Box building with textured walls. o: {x,z,ry,w,d,y0,floors,style,tint,shop:[sides],shopTint,roof,roofColor,roofH,parapet,ao} */
/** Where a left-out piece goes (opts.skip): a throwaway copy of W's batches and lists. The piece is still generated, so the
 * random sequence (and with it the rest of the town) is exactly the same as without the option. */
function sinkOf(W) {
  if (W.sinking) return W;
  if (W.sink) return W.sink;
  const s = Object.create(W); s.sinking = true;
  for (const k of Object.keys(W)) { const v = W[k]; if (v instanceof Batch) s[k] = new Batch({ uv: !!v.uv, tint: !!v.t }); else if (Array.isArray(v)) s[k] = []; }
  s.facade = {}; for (const st of Object.keys(W.facade)) s.facade[st] = new Batch({ uv: true, tint: true });
  s.inst = {}; s.glow = { p: [], c: [], s: [], ph: [] };
  W.sink = s; return s;
}
const left = (W, x, z, kind, o) => !!(W.skip && !W.sinking && W.skip(x, z, kind, o, W));
const outFor = (W, x, z, kind, o) => left(W, x, z, kind, o) ? sinkOf(W) : W;
// The exact normalized glass apertures within each facade atlas cell.
const UPPER_APERTURES=Object.freeze({
  brick:[42,30,86,90], plaster:[44,26,84,88], apartment:[22,30,106,86],
  deco:[30,38,104,84], office:[5,4,123,98], industrial:[10,17,118,35]
});
function building(W, o) {
  W = outFor(W, o.x, o.z, 'building', o);
  const st = FACADE[o.style], fr = frame(o.x, o.z, o.ry || 0), hw = o.w / 2, hd = o.d / 2, y0 = o.y0 ?? BLOCK_Y;
  const shopH = o.shop ? FACADE.shop.floor : 0;
  const top = y0 + shopH + o.floors * st.floor;
  const corners = [fr.p(-hw, hd), fr.p(hw, hd), fr.p(hw, -hd), fr.p(-hw, -hd)]; // front-left, front-right, back-right, back-left
  if (W.ao && y0 <= BLOCK_Y + .02) contactShadow(W, corners, y0 + .012, Math.min(1.1, .5 + o.floors * .08));
  const uOff = rint(0, 3) / 4, vOff = o.style === 'industrial' ? 0 : rint(0, 3) / 4;
  const wallBand = (style, yA, yB, tint, sidesMask, aoA, aoB) => {
    const s = FACADE[style], B = W.facade[style];
    for (let k = 0; k < 4; k++) {
      if (sidesMask && !sidesMask.includes(k)) continue;
      const a = corners[k], b = corners[(k + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const bays = Math.max(1, Math.round(len / s.bay)), u1 = bays / 4, v0 = (yA - y0 - (style === 'shop' ? 0 : shopH)) / s.floor / 4 + vOff, v1 = v0 + (yB - yA) / s.floor / 4;
      const cA = C('#ffffff').multiplyScalar(aoA), cB = C('#ffffff').multiplyScalar(aoB);
      const opening=UPPER_APERTURES[style];
      if(W.walk&&!W.sinking&&opening&&o.floors>=2&&len>=2.3){
        // Preserve the exact atlas UV on the remaining masonry and on the
        // far-only inserts. Only replace openings on floors above street level.
        const yBase=y0+shopH;
        const start=Math.round((yA-yBase)/s.floor),count=Math.round((yB-yA)/s.floor);
        for(let row=0;row<count;row++){
          const lo=yA+row*s.floor, hi=lo+s.floor;
          const low=cA.clone().lerp(cB,row/count),high=cA.clone().lerp(cB,(row+1)/count);
          const va=v0+row/4;
          const face=(l,r,d,u,batch=B)=>{
            const aa=[lerp(a[0],b[0],l),lerp(lo,hi,d),lerp(a[1],b[1],l)];
            const bb=[lerp(a[0],b[0],r),aa[1],lerp(a[1],b[1],r)];
            const ct=low.clone().lerp(high,u),cb=low.clone().lerp(high,d);
            const lu=uOff+l*u1,ru=uOff+r*u1,dv=va+d/4,uv=va+u/4;
            batch.quad(aa,bb,[bb[0],lerp(lo,hi,u),bb[2]],[aa[0],lerp(lo,hi,u),aa[2]],ct,cb,[lu,dv,ru,dv,ru,uv,lu,uv],tint);
          };
          const level=start+row,col0=Math.round(uOff*4),atlasRow=((3-Math.round(va*4))%4+4)%4;
          // Leave the high tower (too far above a walking camera) and
          // industrial no-window atlas cells exactly as originally painted.
          if(level<1 || level>3 || (style==='industrial' && atlasRow%2)){face(0,1,0,1);continue;}
          for(let j=0;j<bays;j++){
            const left=(j+opening[0]/128)/bays,right=(j+opening[2]/128)/bays,lb=j/bays,rb=(j+1)/bays;
            const sill=(128-opening[3])/128,head=(128-opening[1])/128;
            face(lb,rb,0,sill);face(lb,rb,head,1);face(lb,left,sill,head);face(right,rb,sill,head);
            const dx=b[0]-a[0],dz=b[1]-a[1],nx=-dz/len,nz=dx/len;
            const center=(left+right)/2,xx=lerp(a[0],b[0],center),zz=lerp(a[1],b[1],center);
            const base=Math.floor(xx/12)+':'+Math.floor(zz/12);
            let id=base,n=0,D=W.upperGlass.get(id);
            while(D?.points.length>=48){id=base+'.'+(++n);D=W.upperGlass.get(id);}
            if(!D){D={near:new Batch(),pane:new Batch(),far:new Map(),lit:new Batch(),points:[]};W.upperGlass.set(id,D);}
            if(!D.far.has(style))D.far.set(style,new Batch({uv:true,tint:true}));
            face(left,right,sill,head,D.far.get(style));
            const w=(right-left)*len,h=(head-sill)*s.floor,y=lo+sill*s.floor;
            const balcony=style==='apartment'&&((atlasRow+col0+j)%2===0);
            upperRoom(W,D,{x:xx,z:zz,y,w,h,nx,nz,dx:dx/len,dz:dz/len,side:k,floor:level,cell:j+level*13,style,balcony,ry:Math.atan2(-dz,dx)});
          }
        }
      }else B.quad([a[0], yA, a[1]], [b[0], yA, b[1]], [b[0], yB, b[1]], [a[0], yB, a[1]], cB, cA, [uOff, v0, uOff + u1, v0, uOff + u1, v1, uOff, v1], tint);
    }
  };
  const aoAt = y => 0.74 + 0.26 * sstep(0, 2.6, y - y0);
  if (o.shop) {
    wallBand('shop', y0, y0 + shopH, o.shopTint || o.tint, null, aoAt(y0), aoAt(y0 + shopH));
  }
  const ys = y0 + shopH;
  if (top - ys > 4) { // split tall walls so the soft ground shade stays near the ground
    wallBand(o.style, ys, ys + 2 * st.floor, o.tint, null, aoAt(ys), aoAt(ys + 2 * st.floor));
    wallBand(o.style, ys + 2 * st.floor, top, o.tint, null, 1, 1);
  } else wallBand(o.style, ys, top, o.tint, null, aoAt(ys), aoAt(top));
  // roof
  const rc = o.roofColor || C(PAL.roofFlat);
  const roof = o.roof || 'flat';
  if (roof === 'flat') flatRoof(W, fr, o.w, o.d, top, rc, o.parapetColor || shade(o.tint, 0.92), o.rooftop !== false);
  else if (roof === 'hip') hipRoof(W, fr, o.w + .3, o.d + .3, top, o.roofH || Math.min(o.w, o.d) * .42, rc);
  else if (roof === 'gable') gableRoof(W, fr, o.w + .3, o.d + .3, top, o.roofH || Math.min(o.w, o.d) * .45, rc, o.tint);
  if (o.shop && o.awning) awnings(W, fr, o.w, o.d, y0 + shopH - 0.15, o.awning, o.awningSides || [0]);
  return top;
}
// True upper windows for generated facade families. Rooms
// are real local recesses: masonry surrounds an empty hole at the wall plane.
function upperRoom(W,D,a){
  const {x,z,y,w,h,nx,nz,dx,dz,ry,cell,style,balcony}=a;
  const q=(u,v,f)=>[x+dx*u+nx*f,y+v,z+dz*u+nz*f];
  const L=-w/2,R=w/2,wall=style==='office'?.051:.095,dep=style==='industrial'?.44:.72,glass=wall+.045,fac=[nx,0,nz];
  const B=D.near;
  const face=(b,p,e,r,s,c,dir)=>b.quadF(q(...p),q(...e),q(...r),q(...s),c,c,dir);
  const stone=C(style==='office'?'#b6c5cc':'#cabda6');
  const frame=C(style==='industrial'?'#9eacaa':style==='office'?'#b9c9d3':'#eee1c8'),wood=C('#8e6249');
  const decor=cell%3===0?'#526977':cell%3===1?'#80785e':'#78667e';
  const rear=C(W.NIGHT?'#514438':decor),carpet=C(W.NIGHT?'#3e332c':'#5b5856');
  // Reveals and bounded interior extend behind the transparent plane.
  for(const [l,dir] of [[L,[dx,0,dz]],[R,[-dx,0,-dz]]])
    face(B,[l,0,.005],[l,0,-dep],[l,h,-dep],[l,h,.005],stone,dir);
  face(B,[L,0,.006],[R,0,.006],[R,0,-dep],[L,0,-dep],stone,[0,1,0]);
  face(B,[L,h,.006],[R,h,.006],[R,h,-dep],[L,h,-dep],stone,[0,-1,0]);
  face(B,[L,0,-dep],[R,0,-dep],[R,h,-dep],[L,h,-dep],rear,fac);
  face(B,[L,.012,-dep],[R,.012,-dep],[R,.012,-wall],[L,.012,-wall],carpet,[0,1,0]);
  const box=(u,v,f,ww,hh,dd,col)=>B.add(P.box,M(...q(u,v,f),ww,hh,dd,ry),col);
  const bar=.018;
  const mullions=style==='apartment'?[-w/6,w/6]:style==='industrial'?[-w/4,0,w/4]:[0];
  for(const u of [L+bar*.5,R-bar*.5,...mullions])box(u,0,-wall,bar,h,.028,frame);
  const transom=style==='brick'?[h*.49]:style==='plaster'?[h*40/62]:[];
  for(const v of [0,...transom,h-bar])box(0,v,-wall,w,bar,.027,frame);
  if(balcony){
    const rail=C('#637a83');
    box(0,-.021,.105,w+.083,.036,.22,stone);
    for(const u of [L+.015,-w*.24,0,w*.24,R-.015])box(u,0,.18,.015,h*.34,.016,rail);
    box(0,h*.34,.18,w,.022,.023,rail);
  }
  // A lit room: a small table with actual legs and a shade; other bays show
  // a shelf and ceramic objects. The painted far atlas is not in this draw.
  if(style==='industrial'){
    box(0,.027,-.26,w*.70,h*.40,.09,C('#786957'));
  }else if(cell%2===0){
    box(-w*.11,.142,-.50,w*.66,.03,.185,wood);
    for(const u of [-w*.39,w*.17])box(u,.018,-.49,.031,.13,.032,wood);
    box(w*.12,.17,-.52,.018,.094,.018,frame);
    B.add(P.cyl8,M(...q(w*.12,.244,-.52),.07,.081,.07,ry),C('#fcdda4'));
    if(W.NIGHT)D.lit.add(P.cyl8,M(...q(w*.12,.247,-.52),.0705,.075,.0705,ry),C('#f6bc6e'));
  }else{
    for(const v of [.12,.24])box(0,v,-.54,w*.79,.024,.18,wood);
    for(const [u,v,c] of [[-.23,.142,'#c88c71'],[0,.263,'#dfc49f'],[.23,.263,'#9bb6a8']])
      B.add(P.cyl8,M(...q(u*w,v,-.51),.031,.066,.036,ry),C(c));
  }
  const tint=C(W.NIGHT?'#a6b0cc':'#c3e1ed');
  face(D.pane,[L+bar,bar,-glass],[R-bar,bar,-glass],[R-bar,h-bar,-glass],[L+bar,h-bar,-glass],tint,fac);
  const pos=q(0,h/2,0);
  D.points.push({x:pos[0],z:pos[2]});
  W.upperWindows.push({...a, paneDepth:glass, roomDepth:dep});
}
function* upperGlazing(W,atlases){
  if(!W.upperGlass.size)return null;
  const T=THREE, nearMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
  const glass=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:W.NIGHT?.19:.25,roughness:.18,
    metalness:.05,depthWrite:false,side:T.FrontSide});
  const amber=new T.MeshBasicMaterial({vertexColors:true});
  const tiles=[];
  const mesh=(G,B,mat,name)=>{const m=new T.Mesh(B.geometry(),mat);m.name=name;G.add(m);W.disposables.push(m.geometry);return m;};
  for(const [id,D] of W.upperGlass){
    yield* pause();
    const far=new T.Group(),close=new T.Group();
    far.name='Upper glass atlas '+id;close.name='Upper open rooms '+id;
    for(const [style,geo] of D.far)mesh(far,geo,atlases[style],'Painted '+style+' upper windows far only');
    yield* pause();
    const interior=mesh(close,D.near,nearMat,'Upper room interiors');
    interior.receiveShadow=false;
    yield* pause();
    const pane=mesh(close,D.pane,glass,'Actual upper glass panes');pane.renderOrder=2;
    if(D.lit.tris)mesh(close,D.lit,amber,'Upper room warm lamps');
    close.visible=false; W.group.add(far,close);
    tiles.push({far,close,points:D.points,detailTris:close.children.reduce((s,m)=>s+m.geometry.attributes.position.count/3,0)});
  }
  W.disposables.push(nearMat,glass,amber);
  const update=c=>{
    if(!c)return;
    const x=c.position.x/W.scale,z=c.position.z/W.scale;
    const near=[];
    for(const t of tiles){
      let d2=Infinity;
      for(const p of t.points)d2=Math.min(d2,(p.x-x)**2+(p.z-z)**2);
      const lim=(t.close.visible?55:48)/W.scale;
      if(d2<=lim*lim)near.push({t,d2});
    }
    const selected=new Set();
    const limit=W.low?2:4,maxTris=W.low?15000:32000;
    let numTris=0;
    for(const {t} of near.sort((a,b)=>a.d2-b.d2)){
      if(selected.size===limit)break;
      if(numTris+t.detailTris>maxTris)continue;
      numTris+=t.detailTris;selected.add(t);
    }
    for(const t of tiles){t.close.visible=selected.has(t);t.far.visible=!t.close.visible;}
  };
  return {update,tiles,windows:W.upperWindows};
}
function shade(c, k) { return c.clone().multiplyScalar(k); }
/** Baked-look ambient occlusion: a soft dark skirt on the ground around a convex footprint (multiply blended). */
function contactShadow(W, pts, y, wd, k = .6) {
  let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
  const n = pts.length, dark = new THREE.Color(k, k, k + .04), white = new THREE.Color(1, 1, 1), out = [];
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; let ox = (a[0] + b[0]) / 2 - cx, oz = (a[1] + b[1]) / 2 - cz; const ex = b[0] - a[0], ez = b[1] - a[1], el = Math.hypot(ex, ez) || 1; let nx = -ez / el, nz = ex / el; if (nx * ox + nz * oz < 0) { nx = -nx; nz = -nz; } out.push([nx * wd, nz * wd]); }
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], o = out[i], pv = out[(i + n - 1) % n];
    W.ao.quadF([a[0], y, a[1]], [b[0], y, b[1]], [b[0] + o[0], y, b[1] + o[1]], [a[0] + o[0], y, a[1] + o[1]], white, dark, [0, 1, 0]);
    const t = [[a[0], y, a[1]], [a[0] + pv[0], y, a[1] + pv[1]], [a[0] + o[0], y, a[1] + o[1]]];
    const ux = t[1][0] - t[0][0], uz = t[1][2] - t[0][2], vx = t[2][0] - t[0][0], vz = t[2][2] - t[0][2];
    if (uz * vx - ux * vz >= 0) W.ao.tri(t[0], t[1], t[2], dark, white, white); else W.ao.tri(t[0], t[2], t[1], dark, white, white);
  }
}
function flatRoof(W, fr, w, d, y, roofC, parC, details) {
  const hw = w / 2, hd = d / 2, t = 0.16, ph = 0.28;
  W.solid.add(P.box, M(...xyz(fr, 0, y, 0), w - .02, .06, d - .02, fr.ry), roofC);
  for (const [lx, lz, sw, sd] of [[0, hd - t / 2, w, t], [0, -hd + t / 2, w, t], [hw - t / 2, 0, t, d], [-hw + t / 2, 0, t, d]])
    W.solid.add(P.box, M(...xyz(fr, lx, y, lz), sw + .04, ph, sd + .04, fr.ry), parC);
  if (!details) return;
  const n = w * d > 30 ? rint(1, 3) : rint(0, 2);
  for (let k = 0; k < n; k++) {
    const bw = rnd(.6, Math.min(2.2, w * .35)), bd = rnd(.6, Math.min(2, d * .35)), lx = rnd(-hw + bw / 2 + .4, hw - bw / 2 - .4), lz = rnd(-hd + bd / 2 + .4, hd - bd / 2 - .4);
    W.solid.add(P.box, M(...xyz(fr, lx, y, lz), bw, rnd(.3, .6), bd, fr.ry), C(pick(['#d9d6cf', '#c8c4bc', '#b4b9bf'])));
  }
  if (w * d > 24 && chance(.35)) { const lx = rnd(-hw + 1, hw - 1), lz = rnd(-hd + 1, hd - 1); W.solid.add(P.cyl8, M(...xyz(fr, lx, y + .5, lz), .45, .7, .45), C('#9a7b5b')); W.solid.add(P.cone8, M(...xyz(fr, lx, y + 1.2, lz), .5, .3, .5), C('#6e5944')); for (const [a, b] of [[-.3, -.3], [.3, .3], [-.3, .3], [.3, -.3]]) W.solid.add(P.box, M(...xyz(fr, lx + a, y, lz + b), .06, .5, .06), C('#555')); }
}
function xyz(fr, lx, y, lz) { const p = fr.p(lx, lz); return [p[0], y, p[1]]; }
// Shared generated roofs are single-sided on purpose. Close only the
// street-facing eaves, without making the roof double-sided, changing its
// silhouette or adding anything to the scene's collision/height batch.
function roofSoffits(W, p, hw, hd, col, edges) {
  const B=W.roofSeams;
  if (!B || W.sinking) return;
  const x=Math.max(.001,hw-.154), z=Math.max(.001,hd-.154);
  const q=(a,b,c,d)=>B.quadF(p(...a),p(...b),p(...c),p(...d),col,col,[0,-1,0]);
  if(edges!=='z'){
    q([-hw,0,-hd],[-x,0,-hd],[-x,0,hd],[-hw,0,hd]);
    q([x,0,-hd],[hw,0,-hd],[hw,0,hd],[x,0,hd]);
  }
  if(edges!=='x'){
    const m=edges==='z'?hw:x;
    q([-m,0,-hd],[m,0,-hd],[m,0,-z],[-m,0,-z]);
    q([-m,0,z],[m,0,z],[m,0,hd],[-m,0,hd]);
  }
}
function closeWalkGables(W,p,hw,hd,h,along,roofTint,wallTint) {
  const B=W.roofSeams;
  if (!B || W.sinking) return;
  const across=along?hd:hw, span=along?hw:hd;
  const r=Math.max(.001,across-.15), q=Math.max(.001,span-.148), rise=h*(1-r/across);
  const vertex=(u,v,y)=>along?p(u,y,v):p(v,y,u);
  for(const sign of [-1,1]){
    const u=sign*q, E=sign*span;
    const a=vertex(u,-r,rise), b=vertex(u,r,rise), c=vertex(u,0,h);
    const o=p(0,0,0),n=vertex(sign,0,0),dir=[n[0]-o[0],0,n[2]-o[2]];
    // Draw the actual roof-plane intersection at the facade, not a one-size
    // height subtraction. A 2 mm face offset avoids the retained collision cap.
    B.quadF(vertex(u,-r,-.004),vertex(u,r,-.004),b,a,wallTint,wallTint,dir);
    if ((along&&sign>0)||(!along&&sign<0)) B.tri(b,a,c,wallTint);
    else B.tri(a,b,c,wallTint);
    for(const e of [-1,1]){
      const out=vertex(E,e*across,0), inner=vertex(u,e*r,0), upper=e===1?b:a;
      // Rake soffit and its small folded corner return.
      B.quadF(out,vertex(E,0,h),c,upper,roofTint,roofTint,[0,-1,0]);
      if (along === (e===sign)) B.tri(out,upper,inner,roofTint);
      else B.tri(out,inner,upper,roofTint);
    }
  }
}
function hipRoof(W, fr, w, d, y, h, col) {
  const hw = w / 2, hd = d / 2, along = w >= d, r = along ? (w - d) / 2 : (d - w) / 2;
  const p = (lx, ly, lz) => { const q = fr.p(lx, lz); return [q[0], y + ly, q[1]]; };
  const r1 = along ? p(-r, h, 0) : p(0, h, -r), r2 = along ? p(r, h, 0) : p(0, h, r);
  const fl = p(-hw, 0, hd), fr2 = p(hw, 0, hd), br = p(hw, 0, -hd), bl = p(-hw, 0, -hd);
  const lo = shade(col, .82);
  if (along) {
    W.solid.quad(fl, fr2, r2, r1, col, lo); W.solid.quad(br, bl, r1, r2, col, lo);
    W.solid.tri(fr2, br, r2, lo, lo, col); W.solid.tri(bl, fl, r1, lo, lo, col);
  } else {
    W.solid.quad(fr2, br, r1, r2, col, lo); W.solid.quad(bl, fl, r2, r1, col, lo);
    W.solid.tri(fl, fr2, r2, lo, lo, col); W.solid.tri(br, bl, r1, lo, lo, col);
  }
  roofSoffits(W,p,hw,hd,shade(col,.57),'all');
  // eave underside shadow strip retained for the authored map and heightfield
  W.solid.quad(p(-hw, -.08, hd), p(hw, -.08, hd), fr2, fl, shade(col, .55));
}
function gableRoof(W, fr, w, d, y, h, col, wallTint) {
  const hw = w / 2, hd = d / 2, along = w >= d;
  const p = (lx, ly, lz) => { const q = fr.p(lx, lz); return [q[0], y + ly, q[1]]; };
  const lo = shade(col, .8), gc = wallTint ? shade(wallTint, .93) : col;
  if (along) {
    const a = p(-hw, h, 0), b = p(hw, h, 0);
    W.solid.quad(p(-hw, 0, hd), p(hw, 0, hd), b, a, col, lo); W.solid.quad(p(hw, 0, -hd), p(-hw, 0, -hd), a, b, col, lo);
    W.solid.tri(p(hw - .15, 0, hd - .15), p(hw - .15, 0, -hd + .15), p(hw - .15, h - .1, 0), gc); W.solid.tri(p(-hw + .15, 0, -hd + .15), p(-hw + .15, 0, hd - .15), p(-hw + .15, h - .1, 0), gc);
  } else {
    const a = p(0, h, -hd), b = p(0, h, hd);
    W.solid.quad(p(hw, 0, hd), p(hw, 0, -hd), a, b, col, lo); W.solid.quad(p(-hw, 0, -hd), p(-hw, 0, hd), b, a, col, lo);
    W.solid.tri(p(-hw + .15, 0, hd - .15), p(hw - .15, 0, hd - .15), p(0, h - .1, hd - .15), gc); W.solid.tri(p(hw - .15, 0, -hd + .15), p(-hw + .15, 0, -hd + .15), p(0, h - .1, -hd + .15), gc);
  }
  const under=shade(col,.57);
  roofSoffits(W,p,hw,hd,under,along?'z':'x');
  closeWalkGables(W,p,hw,hd,h,along,under,gc);
}
/** Striped shop awnings on given local sides (0 front +z, 1 right +x, 2 back, 3 left). */
function awnings(W, fr, w, d, y, colors, sides) {
  const [c1, c2] = colors.map(C);
  for (const s of sides) {
    const len = (s % 2 === 0 ? w : d) - 0.3, out = 0.75, drop = 0.38, n = Math.max(3, Math.round(len / 0.32));
    for (let k = 0; k < n; k++) {
      const a = -len / 2 + k * len / n, b = a + len / n, col = k % 2 ? c2 : c1;
      const pt = (along, o, yy) => {
        let lx, lz; const hw = w / 2, hd = d / 2;
        if (s === 0) { lx = along; lz = hd + o; } else if (s === 2) { lx = -along; lz = -hd - o; } else if (s === 1) { lx = hw + o; lz = -along; } else { lx = -hw - o; lz = along; }
        const q = fr.p(lx, lz); return [q[0], yy, q[1]];
      };
      W.solid.quad(pt(a, out, y - drop), pt(b, out, y - drop), pt(b, 0, y), pt(a, 0, y), col);
      W.solid.quad(pt(a, out, y - drop - .14), pt(b, out, y - drop - .14), pt(b, out, y - drop), pt(a, out, y - drop), shade(col, .9));
    }
  }
}

/* ------------------------------------------------------------------ districts (grid generator) */
/** Grid district: origin, axes (unit u and w vectors), column and row spans in local units. */
function grid(W, def) {
  const [ux, uz] = def.U, [wx, wz] = def.Wv, blocks = [];
  const at = (u, w) => [def.o[0] + ux * u + wx * w, def.o[1] + uz * u + wz * w];
  const ang = -Math.atan2(uz, ux);
  def.cols.forEach((cu, i) => def.rows.forEach((rw, j) => {
    const cu0 = cu[0], cu1 = cu[1], rw0 = rw[0], rw1 = rw[1];
    const kind = def.kind ? def.kind(i, j) : 'build'; if (!kind) return;
    const pts = [at(cu0, rw0), at(cu1, rw0), at(cu1, rw1), at(cu0, rw1), at((cu0 + cu1) / 2, (rw0 + rw1) / 2)];
    if (kind !== 'force' && !pts.every(p => landOK(p[0], p[1], def.margin ?? 2) && !reserved(W, p[0], p[1], 1) && (!def.poly || inPoly(p[0], p[1], def.poly)))) return;
    const c = at((cu0 + cu1) / 2, (rw0 + rw1) / 2);
    blocks.push({ district: def.name, i, j, x: c[0], z: c[1], w: cu1 - cu0, d: rw1 - rw0, ang, kind: kind === 'force' ? 'build' : kind, street: def.street, u0: cu0, u1: cu1, w0: rw0, w1: rw1, at });
  }));
  W.blocks.push(...blocks);
  W.grids = W.grids || []; W.grids.push({ def, blocks, at, ang });
  return blocks;
}

function buildDistricts(W) { drain(districtSteps(W)); }
function* districtSteps(W) {
  /* Downtown: grid parallel to the bay quay */
  const dt = grid(W, {
    name: 'downtown', o: Q0, U: QU, Wv: QW, street: 4,
    cols: [[3, 15], [19, 31], [35, 47], [51, 62]], rows: [[8, 20], [24, 35], [39, 50]], margin: 1,
    kind: (i, j) => (i === 3 && j === 0) ? 'boxingclub' : (i === 3 && j === 2) ? 'sportshall' : (i === 3 && j === 1) ? 'field' : (i === 1 && j === 1) ? 'plaza' : 'build'
  });
  W.downtown = dt;
  /* Old Town: small irregular blocks */
  const otU = [Math.cos(.02), Math.sin(.02)], otW = [-otU[1], otU[0]];
  W.oldtown = grid(W, {
    name: 'oldtown', o: [37, -71], U: otU, Wv: otW, street: 3,
    cols: [[0, 9], [12, 21.5], [24.5, 33], [36, 45], [48, 56.5]], rows: [[0, 8.5], [11.5, 20], [23, 31.5]], margin: 2,
    kind: (i, j) => (i === 2 && j === 1) ? 'square' : (i === 1 && j === 2) ? 'homegym' : 'build'
  });
  /* Market Row: one long pedestrian market street between two rows of blocks */
  const mrU = [Math.cos(.06), Math.sin(.06)], mrW = [-mrU[1], mrU[0]];
  W.marketFrame = { o: [17, -24], U: mrU, Wv: mrW };
  W.market = grid(W, {
    name: 'market', o: [17, -24], U: mrU, Wv: mrW, street: 3,
    cols: [[0, 10], [13, 23], [26, 36], [39, 49]], rows: [[-12, -3.5], [3.5, 12]], margin: 2,
    kind: (i, j) => (i === 3 && j === 0) ? 'markethall' : 'build'
  });
  /* Neon Strip hotels facing the beach boulevard */
  W.hotels = grid(W, {
    name: 'neon', o: [28, 15], U: [1, 0], Wv: [0, 1], street: 3,
    cols: [[0, 10], [13, 23], [26, 36], [39, 49], [52, 62], [65, 75]], rows: [[-6.5, 5]], margin: 1
  });
  /* suburbs and filler */
  W.suburbN = grid(W, {
    name: 'suburb', o: [16, -72], U: [1, 0], Wv: [0, 1], street: 2.6,
    cols: [[0, 8], [10.6, 18.6]], rows: [[0, 8], [10.6, 18.6], [21.2, 29.2]], margin: 2
  });
  W.suburbW = grid(W, {
    name: 'suburb', o: Q0, U: QU, Wv: QW, street: 2.6,
    cols: [[-42, -34], [-31.4, -23.4], [-20.8, -12.8], [-10.2, -2.2]], rows: [[12, 20], [22.6, 30.6], [33.2, 41.2], [43.8, 51.8], [54.4, 62.4], [65, 73]], margin: 2.5,
    poly: [[-86, -80], [-31, -80], [-31, -56], [-66, -18], [-78, -24], [-84, -36]]
  });
  W.parkStrip = grid(W, {
    name: 'park', o: [20, -6], U: [1, 0], Wv: [0, 1], street: 3,
    cols: [[0, 14], [17, 31], [34, 48]], rows: [[0, 10]], margin: 2, kind: () => 'park'
  });

  for (const b of W.blocks) {
    const pts = roundRect(b.x, b.z, b.w, b.d, b.ang, 1.1);
    b.pts = pts;
    if(W.walk){
      // An outboard coping strip recovers the lost walking room next to door
      // thresholds and podiums. Remain inside the old street shoulder; the road
      // graph and the overhead town polygon are untouched.
      const shoulder=b.street>=4?.19:b.street>=3?.17:.13;
      b.walkPts=roundRect(b.x,b.z,b.w+2*shoulder,b.d+2*shoulder,b.ang,1.1);
      sidewalkJoints(W,b);
    }
    plate(W,b.walkPts||pts);
    fillBlock(W, b);
    yield* pause();
  }
  // Market street plaza between the two rows
  const mf = W.marketFrame, mat = (u, w) => [mf.o[0] + mf.U[0] * u + mf.Wv[0] * w, mf.o[1] + mf.U[1] * u + mf.Wv[1] * w];
  W.marketStreet = [mat(-1.5, -3.5), mat(50.5, -3.5), mat(50.5, 3.5), mat(-1.5, 3.5)];
}

// Physical curb backs remain in the original ground/solid batches. Stone tops,
// joints and a few sealed hairline repairs are surface finishing only. Keep joints
// aligned to the actual rounded perimeter, regardless of district rotation.
function sidewalkJoints(W,b) {
  const B=W.sidewalkTrim, pts=b.walkPts, y=BLOCK_Y+.003;
  const palette=({
    downtown:['#b0b1a7','#b8b9ad','#c0beb1','#b5b5ab'],
    oldtown:['#aea390','#bbaf9b','#b6a895','#b9ab94'],
    market:['#b4a68d','#c2b498','#bcae94','#c1b099'],
    neon:['#b1aaa4','#bfb5a9','#b9afa6','#c2b9ab'],
    park:['#a8a28e','#b6ae99','#b3ab96','#bcb39d'],
    suburb:['#b3b5a7','#bec0b2','#b4b8ab','#bcbeb2'],
  }[b.district]).map(C);
  const width=.13, seam=.010;
  const mix=(a,d,t)=>[lerp(a[0],d[0],t),lerp(a[1],d[1],t)];
  for(let i=0;i<pts.length;i++){
    const a=pts[i],d=pts[(i+1)%pts.length];
    const len=Math.hypot(d[0]-a[0],d[1]-a[1]);
    const n=Math.max(1,Math.ceil(len/.365));
    // The inset always stays on its convex plate, including the rounded outer corners.
    const at=(t,w)=>{const q=mix(a,d,t),vx=b.x-q[0],vz=b.z-q[1],norm=Math.hypot(vx,vz);return [q[0]+vx*w/norm,y,q[1]+vz*w/norm];};
    for(let j=0;j<n;j++){
      const l=(j+seam)/n,r=(j+1-seam)/n;
      const c=palette[Math.floor(hash2(a[0]+i+j*.32,a[1]-j*.41)*palette.length)];
      B.quadF(at(l,.013),at(r,.013),at(r,width),at(l,width),c,shade(c,.95),[0,1,0]);
      // Occasional thin tar repairs, no repeating decal on every block or height change.
      if(len>2&&hash2(b.x+i+j*.39,b.z-j*.14)>.967&&b.kind==='build'){
        const col=shade(c,.76),t=(l+r)/2;
        const crack=[[t,.128],[t+.027/len,.18],[t-.014/len,.228],[t+.041/len,.304]];
        for(let k=1;k<crack.length;k++){
          const [t0,w0]=crack[k-1],[t1,w1]=crack[k],h=.008/len;
          B.quadF(at(t0-h,w0),at(t0+h,w0),at(t1+h,w1),at(t1-h,w1),col,col,[0,1,0]);
        }
      }
    }
  }
}

/* -------- block fillers */
function fillBlock(W, b) {
  const fr = frame(b.x, b.z, b.ang), hw = b.w / 2, hd = b.d / 2;
  switch (b.district) {
    case 'downtown': return b.kind === 'build' ? downtownBlock(W, b, fr) : null;
    case 'oldtown': return b.kind === 'build' ? rowHouses(W, b, fr, PAL.oldTown, 2, 3) : null;
    case 'market': return b.kind === 'build' ? marketBlock(W, b, fr) : null;
    case 'neon': return hotelBlock(W, b, fr);
    case 'suburb': return suburbBlock(W, b, fr);
      }
}
function downtownBlock(W, b, fr) {
  const core = qpt(36, 38), dist = Math.hypot(b.x - core[0], b.z - core[1]), tall = clamp(1 - dist / 40, 0, 1);
  if (tall > .25 || chance(.25)) {
    // one landmark tower on a podium
    const corner = [pick([-1, 1]), pick([-1, 1])], tw = b.w * rnd(.5, .6), td = b.d * rnd(.5, .6);
    const lx = corner[0] * (b.w / 2 - .7 - tw / 2), lz = corner[1] * (b.d / 2 - .7 - td / 2), [x, z] = fr.p(lx, lz);
    const tint = C(pick(PAL.office)), floors = Math.round(lerp(10, 27, tall) * rnd(.8, 1.15));
    const podium = building(W, { x: b.x, z: b.z, ry: fr.ry, w: b.w - 1.3, d: b.d - 1.3, floors: 1, style: 'office', tint: C('#e9e6df'), shop: true, shopTint: C('#ece6dc'), roofColor: C('#b7b9b4'), rooftop: false, awning: pick(PAL.awning), awningSides: [1] });
    tower(W, x, z, fr.ry, tw, td, podium, floors, tint);
    // a second slimmer building on the opposite corner
    const [x2, z2] = fr.p(-lx * .95, -lz * .95);
    building(W, { x: x2, z: z2, ry: fr.ry, w: b.w * .36, d: b.d * .36, y0: podium, floors: rint(3, 9), style: pick(['apartment', 'office']), tint: C(pick(PAL.apartment)), roofColor: C(PAL.roofFlat) });
  } else {
    const lw = (b.w - 1.2) / 2, ld = (b.d - 1.2) / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const [x, z] = fr.p(-b.w / 2 + .6 + lw * (i + .5), -b.d / 2 + .6 + ld * (j + .5));
      const style = pick(['apartment', 'office', 'apartment', 'brick']);
      building(W, { x, z, ry: fr.ry, w: lw - rnd(.4, .9), d: ld - rnd(.4, .9), floors: rint(4, 9), style, tint: C(pick(style === 'office' ? PAL.office : style === 'brick' ? ['#c9876b', '#b9a08a', '#d8b48f'] : PAL.apartment)), shop: chance(.7), shopTint: C('#ebe4d8'), roofColor: C(pick([PAL.roofFlat, PAL.roofFlat2])), awning: pick(PAL.awning), awningSides: [0, 1] });
    }
  }
}
/** Downtown tower: one of several silhouettes, with crown details and night lights. */
function tower(W, x, z, ry, w, d, y0, floors, tint) {
  const kind = pick(['setback', 'round', 'stepped', 'spire', 'setback', 'round']), fl = FACADE.office.floor;
  let top;
  if (kind === 'round') {
    const r = Math.min(w, d) / 2;
    top = prism(W, x, z, r, 12, y0, floors, 'office', tint);
    W.solid.add(P.cyl12, M(x, top, z, r * .9, .9, r * .9), shade(tint, .9));
    W.solid.add(P.cyl12, M(x, top + .9, z, r * .55, 1.6, r * .55), C('#e9eef3'));
    crownLights(W, x, top + .9, z, r * .9, 12);
    top += 2.5;
  } else if (kind === 'stepped') {
    const f1 = Math.round(floors * .55), f2 = Math.round(floors * .3), f3 = floors - f1 - f2;
    let t = building(W, { x, z, ry, w, d, y0, floors: f1, style: 'office', tint, roofColor: C(PAL.roofFlat2), rooftop: false });
    t = building(W, { x, z, ry, w: w * .78, d: d * .78, y0: t, floors: f2, style: 'office', tint, roofColor: C(PAL.roofFlat2), rooftop: false });
    top = building(W, { x, z, ry, w: w * .55, d: d * .55, y0: t, floors: Math.max(2, f3), style: 'office', tint, roofColor: C(PAL.roofFlat2) });
    crownBox(W, x, top, z, ry, w * .55, d * .55);
  } else if (kind === 'spire') {
    top = building(W, { x, z, ry, w, d, y0, floors, style: 'office', tint, roofColor: C(PAL.roofFlat2), rooftop: false });
    const f = frame(x, z, ry);
    W.solid.add(P.cone4, M(x, top, z, Math.min(w, d) * .62, 3.2, Math.min(w, d) * .62, ry + Math.PI / 4), shade(tint, .85).lerp(C('#dfe8f0'), .4));
    rod(W.solid, [x, top + 3, z], [x, top + 6.2, z], .07, C('#dfe3e8'));
    crownBox(W, x, top, z, ry, w, d); void f;
    top += 6.2;
  } else {
    top = building(W, { x, z, ry, w, d, y0, floors, style: 'office', tint, roofColor: C(PAL.roofFlat2), rooftop: false });
    const f2 = rint(3, 6), w2 = w * rnd(.6, .72), d2 = d * rnd(.6, .72);
    top = building(W, { x, z, ry, w: w2, d: d2, y0: top, floors: f2, style: 'office', tint, roofColor: C(PAL.roofFlat2) });
    if (chance(.5)) helipad(W, x, top + .08, z, Math.min(w2, d2) * .38); else { rod(W.solid, [x, top, z], [x, top + rnd(2, 4), z], .06, C('#d7dbe0')); }
    crownBox(W, x, top, z, ry, w2, d2);
  }
  glow(W, x, top + .2, z, '#ff3b30', 1, 1);
  void fl;
  return top;
}
function crownBox(W, x, y, z, ry, w, d) {
  const f = frame(x, z, ry), c = [f.p(-w / 2, d / 2), f.p(w / 2, d / 2), f.p(w / 2, -d / 2), f.p(-w / 2, -d / 2)];
  const col = pick(['#7fe8ff', '#ffffff', '#ffd27a']);
  if (W.NIGHT) for (let k = 0; k < 4; k++) neon(W, [[c[k][0], y + .3, c[k][1]], [c[(k + 1) % 4][0], y + .3, c[(k + 1) % 4][1]]], col, .07, .35);
}
function crownLights(W, x, y, z, r, n) { if (!W.NIGHT) return; for (let k = 0; k < n * 2; k++) { const a = k / (n * 2) * TAU; glow(W, x + Math.cos(a) * r, y + .5, z + Math.sin(a) * r, '#7fe8ff', 1.1, .7); } }
/** Polygonal (round) building with textured walls. */
function prism(W, x, z, r, n, y0, floors, style, tint) {
  const st = FACADE[style], top = y0 + floors * st.floor, B = W.facade[style], vOff = rint(0, 3) / 4;
  for (let k = 0; k < n; k++) {
    const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, am = (a0 + a1) / 2;
    const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
    const u1 = Math.max(1, Math.round(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / st.bay)) / 4, v1 = vOff + floors / 4;
    B.quadF([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], top, p1[1]], [p0[0], top, p0[1]], C('#ffffff'), C('#ffffff').multiplyScalar(.85), [Math.cos(am), 0, Math.sin(am)], [0, vOff, u1, vOff, u1, v1, 0, v1], tint);
  }
  W.solid.add(P.cyl12, M(x, top - .02, z, r * 1.02, .3, r * 1.02), shade(tint, .95).lerp(C('#ffffff'), .5));
  return top + .28;
}
function helipad(W, x, y, z, r) {
  W.solid.add(P.cyl20, M(x, y, z, r, .05, r), C('#4a5260'));
  W.marks.add(P.box, M(x, y + .06, z, r * .14, .01, r * .9), C('#f3f0e6')); W.marks.add(P.box, M(x - r * .3, y + .06, z, r * .14, .01, r * .9), C('#f3f0e6')); W.marks.add(P.box, M(x + r * .3, y + .06, z, r * .14, .01, r * .9), C('#f3f0e6'));
}
/** Perimeter row houses with a courtyard: the classic old town block. */
function rowHouses(W, b, fr, palette, fMin, fMax, skip) {
  const depth = rnd(3.2, 3.8), inset = .45, hw = b.w / 2, hd = b.d / 2, rows = [];
  // front (+z) and back (-z) rows along x, sides along z between them
  rows.push({ side: 0, a: -hw + inset, b: hw - inset, fixed: hd - inset - depth / 2 });
  rows.push({ side: 2, a: -hw + inset, b: hw - inset, fixed: -hd + inset + depth / 2 });
  const zA = -hd + inset + depth, zB = hd - inset - depth;
  if (zB - zA > 2.4) { rows.push({ side: 1, a: zA, b: zB, fixed: hw - inset - depth / 2 }); rows.push({ side: 3, a: zA, b: zB, fixed: -hw + inset + depth / 2 }); }
  for (const r of rows) {
    let pos = r.a;
    while (r.b - pos > 2.2) {
      let wdt = rnd(2.4, 3.8); if (r.b - pos - wdt < 2.4) wdt = r.b - pos;
      const mid = pos + wdt / 2, dpt = depth + rnd(-.25, .2);
      let lx, lz, rot;
      if (r.side === 0) { lx = mid; lz = r.fixed; rot = 0; } else if (r.side === 2) { lx = -mid; lz = r.fixed; rot = Math.PI; }
      else if (r.side === 1) { lx = r.fixed; lz = -mid; rot = Math.PI / 2; } else { lx = r.fixed; lz = mid; rot = -Math.PI / 2; }
      if (skip && skip(lx, lz)) { pos += wdt; continue; }
      const [x, z] = fr.p(lx, lz), floors = rint(fMin, fMax), roof = chance(.62) ? 'hip' : 'gable';
      const shopFront = r.side === 0 && chance(.35), T = outFor(W, x, z, 'building', null);
      const top = building(T, { x, z, ry: fr.ry + rot, w: wdt - .02, d: dpt, floors, style: chance(.18) ? 'brick' : 'plaster', tint: C(pick(palette)), roof, roofColor: roofCol(), roofH: rnd(.9, 1.3), shop: shopFront, shopTint: C(pick(palette)), awning: pick(PAL.awning) });
      if (chance(.45)) { const f2 = frame(x, z, fr.ry + rot); T.solid.add(P.box, M(...xyz(f2, rnd(-wdt / 3, wdt / 3), top + .2, rnd(-.6, .6)), .35, .9, .35, f2.ry), C('#b9a99a')); }
      pos += wdt;
    }
  }
  // courtyard tree
  if (zB - zA > 1.5 && b.w > 6) { const [x, z] = fr.p(rnd(-1, 1), rnd(-.5, .5)); W.inst.trees = W.inst.trees || []; W.inst.trees.push({ x, y: BLOCK_Y, z, s: rnd(.7, 1) }); }
}
function marketBlock(W, b, fr) {
  // buildings face the market street: north row faces +w (local +z), south row faces -w
  const facing = b.j === 0 ? 0 : 2, n = Math.max(2, Math.round(b.w / 3.4)), lw = (b.w - .9) / n, depth = b.d - 1.4;
  for (let k = 0; k < n; k++) {
    const lx = -b.w / 2 + .45 + lw * (k + .5);
    const [x, z] = fr.p(lx, 0);
    building(W, { x, z, ry: fr.ry + (facing ? Math.PI : 0), w: lw - .04, d: depth - rnd(0, .8), floors: rint(2, 4), style: pick(['plaster', 'apartment', 'brick', 'plaster']), tint: C(pick(PAL.market)), shop: true, shopTint: C(pick(PAL.market)), awning: pick(PAL.awning), roof: chance(.5) ? 'flat' : 'hip', roofColor: chance(.5) ? roofCol() : C(PAL.roofFlat) });
  }
}
function hotelBlock(W, b, fr) {
  const floors = rint(4, 7), tint = C(pick(PAL.hotel)), trim = C('#fbf8f2'), w = b.w - 1.6, d = b.d - 2.6;
  const [x, z] = fr.p(0, .2);
  const top = building(W, { x, z, ry: 0, w, d, floors, style: 'deco', tint, shop: true, shopTint: C('#f7f1e8'), roofColor: shade(tint, .8).lerp(C('#c9bfae'), .55), parapetColor: trim, awning: pick(PAL.awning), rooftop: false });
  const y1 = BLOCK_Y + FACADE.shop.floor, fz = z + d / 2;
  // streamline eyebrows on the front facade
  for (let f = 1; f <= floors; f++) W.solid.add(P.box, M(x, y1 + f * FACADE.deco.floor - .1, fz + .16, w + .12, .1, .34), trim);
  // rounded corner tower and stepped crown
  const side = chance(.5) ? -1 : 1, cr = 1.35, cx = x + side * (w / 2 - cr * .6), cz = fz - cr * .6, ch = top + rnd(1.2, 2.6);
  W.solid.add(P.cyl20, M(cx, BLOCK_Y, cz, cr, ch - BLOCK_Y, cr), tint, { ao: .25 });
  for (let f = 1; f <= floors; f++) W.solid.add(P.cyl20, M(cx, y1 + f * FACADE.deco.floor - .1, cz, cr + .08, .1, cr + .08), trim);
  W.solid.add(P.cyl20, M(cx, ch, cz, cr + .12, .22, cr + .12), trim);
  rod(W.solid, [cx, ch + .2, cz], [cx, ch + 1.8, cz], .05, trim);
  W.solid.add(P.box, M(x - side * w * .12, top, z, w * .34, 1.3, d * .4), trim, { top: shade(tint, .85) });
  W.solid.add(P.box, M(x - side * w * .12, top + 1.3, z, w * .2, .7, d * .26), tint);
  // entrance canopy
  W.solid.add(P.box, M(x - side * w * .18, y1 - .25, fz + .75, 2.4, .16, 1.5), trim);
  for (const s2 of [-1, 1]) rod(W.solid, [x - side * w * .18 + s2 * 1.05, BLOCK_Y, fz + 1.4], [x - side * w * .18 + s2 * 1.05, y1 - .25, fz + 1.4], .04, C('#c9b892'));
  b.hotelTop = top; b.hotelW = w; b.hotelD = d; b.hotelX = x; b.hotelZ = z; b.hotelTint = tint; b.hotelSide = side; b.hotelCorner = [cx, ch, cz];
}
function suburbBlock(W, b, fr) {
  const lots = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const [sx, sz] of lots) {
    if (chance(.12)) continue;
    const lx = sx * b.w / 4, lz = sz * b.d / 4;
    const px=lx+rnd(-.3,.3),pz=lz+rnd(-.3,.3),[x,z]=fr.p(px,pz);
    const w = rnd(2.4, 3.2), d = rnd(2.2, 2.8), rot = fr.ry + (sz > 0 ? 0 : Math.PI);
    building(W, { x, z, ry: rot, w, d, floors: rint(1, 2), style: 'plaster', tint: C(pick(PAL.oldTown)), roof: 'hip', roofColor: chance(.7) ? roofCol() : C(PAL.slateRoof), roofH: rnd(.8, 1.1) });
    const door=pz+sz*d/2,curb=sz*(b.d/2-.04),h=BLOCK_Y;
    const west=W.walk&&W.suburbW.includes(b);
    // West terraces share the normal raised parcel slab only outside the
    // hill's irregular foot. Approve the whole 0.64 map-unit-wide approach, not a
    // center line that could hide one side under the grass or cut a corner.
    const approachClear=west&&Math.abs(curb-door)>.35&&Array.from({length:9},(_,i)=>lerp(door,curb,i/8)).every(v=>
      [-.32,0,.32].every(u=>{
        const [a,b0]=fr.p(px+u,v);
        return inPoly(a,b0,b.walkPts)&&Math.hypot(a-HILL.x,b0-HILL.z)>HILL.r+.20&&landOK(a,b0,1)&&
          BACKDROP_HILLS.every(([hx,hz,r])=>Math.hypot(a-hx,b0-hz)>r+.42);
      }));
    if(W.walk&&(W.suburbN.includes(b)||approachClear)){
      const colors=['#415552','#715043','#584e56','#4b5640'];
      const c=C(colors[Math.floor(hash2(x,z)*colors.length)]),stem=C('#b8a589');
      const trim=west?W.parkTrim:W.sidewalkTrim;
      const P0=(u,y,n=.018)=>{const [x,z]=fr.p(px+u,door+sz*n);return [x,h+y,z];};
      const normal=[Math.sin(fr.ry)*sz,0,Math.cos(fr.ry)*sz];
      const face=(u,v,lo,hi,n,top,low)=>trim.quadF(P0(u,lo,n),P0(v,lo,n),P0(v,hi,n),P0(u,hi,n),top,low,normal);
      face(-.23,.23,.009,.77,.022,stem,shade(stem,.86));
      face(-.185,.185,.012,.70,.029,c,shade(c,.78));
      face(-.135,.135,.42,.62,.034,C('#576a6d'),C('#435556'));
      face(.108,.143,.32,.36,.039,C('#b8a36d'),C('#9d8856'));
      if(west){
        // Cut-stone jambs, lintel and flush sill are a visual extension of
        // the facade only; no new blocker enters the town's height bake.
        const basalt=C('#8f8071'), limestone=C('#c7b59a');
        const stone=(u,y,n,w,h,d,c)=>trim.add(P.box,M(...P0(u,y,n),w,h,d,rot),c);
        for(const side of [-1,1]){
          stone(side*.215,.014,.041,.046,.712,.060,limestone);
          stone(side*.215,.012,.049,.058,.133,.076,basalt);
        }
        stone(0,.716,.047,.498,.064,.086,limestone);
        stone(0,.004,.075,.518,.013,.147,basalt);
        face(-.142,.142,.468,.624,.047,C('#65807a'),C('#4e6464'));
        face(-.011,.011,.471,.624,.051,stem,shade(stem,.88));
      }
      // Visual only: the real top of this sidewalk remains the same height.
      const point=(u,z)=>{const [x,zz]=fr.p(px+u,z);return [x,h+.006,zz];};
      const stones=(west?['#b9a58c','#c4b29a','#aa977f','#cbbc9e']:['#afa28a','#bbad94','#b9ad99','#c3b7a0']).map(C);
      const end=door+sz*.012, L=Math.abs(curb-end),rows=Math.ceil(L/.18);
      for(let k=0;k<rows;k++){
        const a=lerp(end,curb,(k+.04)/rows),b=lerp(end,curb,(k+.96)/rows);
        for(let j=0;j<3;j++){
          const d0=-.28+j*.187+(k%2?.04:0),left=Math.max(-.28,d0),right=Math.min(.28,d0+.175);
          const stone=stones[(j+2*k+Math.floor(Math.abs(lx)))%stones.length];
          trim.quadF(point(left,a),point(right,a),point(right,b),point(left,b),stone,shade(stone,.95),[0,1,0]);
        }
        if(k%2)trim.quadF(point(-.28,a),point(-.24,a),point(-.24,b),point(-.28,b),stones[0],stones[0],[0,1,0]);
      }
      if(west){
        for(const sign of [-1,1]){
          const l=Math.min(sign*.31,sign*.283),r=Math.max(sign*.31,sign*.283);
          const c=C('#9d896f');
          trim.quadF(point(l,end),point(r,end),point(r,curb),point(l,curb),c,c,[0,1,0]);
        }
      }
      (b.frontPaths ||= []).push({a:fr.p(px,curb),b:fr.p(px,door+sz*.045),side:sz,...(west?{western:true}:{})});
    }
    W.inst.trees = W.inst.trees || []; if (chance(.8)) { const [tx, tz] = fr.p(lx + sx * 1.6, lz - sz * 1.3); W.inst.trees.push({ x: tx, y: BLOCK_Y, z: tz, s: rnd(.6, .9) }); }
    if (chance(.4)) { const [px, pz] = fr.p(lx - sx * .8, lz - sz * 1.5); b.pools = b.pools || []; b.pools.push([px, pz, fr.ry]); }
  }
}
function midriseBlock(W, b, fr) {
  const n = 2;
  for (let k = 0; k < n; k++) {
    const lx = (k - .5) * b.w / 2, [x, z] = fr.p(lx, rnd(-.3, .3));
    building(W, { x, z, ry: fr.ry, w: b.w / 2 - 1, d: b.d - 1.6, floors: rint(4, 7), style: 'apartment', tint: C(pick(PAL.apartment)), shop: chance(.5), shopTint: C('#efe8dc'), roofColor: C(PAL.roofFlat), awning: pick(PAL.awning) });
  }
}

/* ------------------------------------------------------------------ shared builders */
const UP = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
function beamM(a, b, tx, tz) {
  _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = _d.length() || 1e-6; _d.multiplyScalar(1 / len);
  if (_d.y < -0.99999) _q.set(1, 0, 0, 0); else _q.setFromUnitVectors(UP, _d);
  return _m.compose(_v.set(a[0], a[1], a[2]), _q, _s.set(tx, len, tz ?? tx));
}
const beam = (B, a, b, t, col, t2) => B.add(P.box, beamM(a, b, t, t2), col);
const rod = (B, a, b, r, col, pr) => B.add(pr || P.cyl6, beamM(a, b, r, r), col);
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const WHITE = () => new THREE.Color(1, 1, 1);
function glow(W, x, y, z, hex, size, k = 1) { if (!W.NIGHT) return; const c = CS(hex); W.glow.p.push(x, y, z); W.glow.c.push(c.r * k, c.g * k, c.b * k); W.glow.s.push(size); W.glow.ph.push(R()); }
function pool(W, x, z, r, hex, k = 1, y = BLOCK_Y, stretch = 1) { if (W.NIGHT) W.pools.push({ x, z, r, rz: r * stretch, c: CS(hex).multiplyScalar(k), y }); }
/** Neon tube: pale glass by day, glowing at night (unlit mesh plus soft glow sprites). */
function neon(W, pts, hex, t = 0.09, glowK = .5) {
  const col = W.NIGHT ? C(hex).lerp(WHITE(), .3).multiplyScalar(1.5) : C(hex).lerp(WHITE(), .45);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    beam(W.NIGHT ? W.glowSolid : W.solid, a, b, t, col);
    if (W.NIGHT && glowK > 0) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.3)); for (let k = 0; k <= n; k++) { const f = k / n; glow(W, lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f), hex, 1.7, glowK); } }
  }
}
/** Lit window panel: dark glass by day, warm light at night. */
function litQuad(W, a, b, c, d, dir, hexNight, hexDay = '#33445a') {
  if (W.NIGHT) W.glowSolid.quadF(a, b, c, d, C(hexNight), C(hexNight), dir); else W.solid.quadF(a, b, c, d, C(hexDay), C(hexDay), dir);
}
function occupy(W, kind, data) { W.occ.push([kind, data]); }

const SIGN_FONT = '"Inter Display","Inter","Arial Black",Impact,system-ui,sans-serif';
// The town's signs in the player's language (owner rule 2026-11-23: nothing is specific to one language). KO stays Latin
// (glossary.js). A translated sign keeps the English sign's footprint on the building (smaller letters when longer).
const SIGN_WORDS = {
  'GYM': ['אולם', 'ЗАЛ'], 'HOME GYM': ['האולם שלנו', 'РОДНОЙ ЗАЛ'], 'MARKET': ['שוק', 'РЫНОК'],
  'DOCKSIDE HANGAR': ['ההאנגר בנמל', 'АНГАР В ДОКАХ'], 'THE BASEMENT': ['המרתף', 'ПОДВАЛ'],
  'BOXING CLUB': ['מועדון אגרוף', 'БОКСЁРСКИЙ КЛУБ'], 'BOXING': ['אגרוף', 'БОКС'], 'CITY SPORTS HALL': ['היכל הספורט', 'ГОРОДСКОЙ СПОРТЗАЛ'],
  'HARBOR DOME': ['כיפת הנמל', 'КУПОЛ ГАВАНИ'], 'CHAMPIONSHIP ARENA': ['זירת האליפות', 'АРЕНА ЧЕМПИОНАТА'],
  'PIRATE COVE': ['מפרץ הפיראטים', 'ПИРАТСКАЯ БУХТА'], 'TECH PIER': ['מזח הטכנולוגיה', 'ТЕХНОПИРС'],
  'RING TOSS': ['קליעת טבעות', 'КОЛЬЦЕБРОС'], 'DUCK TARGETS': ['מטרות ברווזים', 'УТОЧКИ'],
  'BALL TOSS': ['קליעת כדורים', 'БРОСОК МЯЧА'], 'HIGH STRIKER': ['מבחן כוח', 'СИЛОМЕР'],
  'FERRIS WHEEL': ['גלגל ענק', 'КОЛЕСО ОБОЗРЕНИЯ'], 'CAROUSEL': ['קרוסלה', 'КАРУСЕЛЬ'], 'DROP TOWER': ['מגדל נפילה', 'БАШНЯ ПАДЕНИЯ'],
  'BUMPER CARS': ['מכוניות מתנגשות', 'АВТОДРОМ'], 'VIOLET BIG TOP': ['האוהל הסגול', 'ЛИЛОВЫЙ ШАТЁР'],
  'KAI ROO EXHIBITION TENT': ['אוהל תצוגה של קאי רו', 'ВЫСТАВОЧНЫЙ ШАТЁР КАЯ РУ'],
  'CRIMSON BIG TOP': ['האוהל האדום', 'АЛЫЙ ШАТЁР'], 'TEAL BIG TOP': ['האוהל הירוק', 'БИРЮЗОВЫЙ ШАТЁР'],
  'SPICED CIDER': ['סיידר חם', 'ПРЯНЫЙ СИДР'], 'FAIR SWEETS': ['ממתקי היריד', 'СЛАДОСТИ'], 'PRIZE EXCHANGE': ['דלפק פרסים', 'ПРИЗЫ'],
  'FAIR PHOTOS': ['תמונות מהיריד', 'ФОТО'], 'RIDE TICKETS': ['כרטיסים למתקנים', 'БИЛЕТЫ'],
  'HEDGE MAZE': ['מבוך שיחים', 'ЛАБИРИНТ'], 'MAZE EXIT': ['יציאה מהמבוך', 'ВЫХОД'], 'CHECKPOINT': ['נקודת ביקורת', 'ОТМЕТКА'],
  'HAUNTED HOUSE': ['בית הרוחות', 'ДОМ С ПРИЗРАКАМИ'], 'MIDNIGHT FAIR': ['יריד חצות', 'ПОЛНОЧНАЯ ЯРМАРКА'], 'NEON STRIP': ['שדרת הניאון', 'НЕОНОВАЯ УЛИЦА'],
  'HOTEL': ['מלון', 'ОТЕЛЬ'], 'GLORY INN': ['מלון גלורי', 'ГЛОРИ ИНН'], 'DINER': ['דיינר', 'ДАЙНЕР'], 'OPEN 24H': ['פתוח 24/7', 'КРУГЛОСУТОЧНО'],
  'ARCADE': ['משחקייה', 'АРКАДА'], 'PLAY': ['שחקו', 'ИГРАЙ'], 'DANCE': ['ריקודים', 'ТАНЦЫ'], 'KO BAR': ['בר KO', 'KO БАР'],
  'SURF': ['גלישה', 'СЁРФ'], 'TACOS': ['טאקו', 'ТАКО'], 'MOTEL': ['מוטל', 'МОТЕЛЬ'], 'VACANCY': ['יש חדרים', 'ЕСТЬ МЕСТА'],
  'CINEMA': ['קולנוע', 'КИНО'], 'TONIGHT': ['הערב', 'СЕГОДНЯ']
};
const SIGN_TEXT = { en: {}, he: Object.fromEntries(Object.entries(SIGN_WORDS).map(([k, v]) => [k, v[0]])), ru: Object.fromEntries(Object.entries(SIGN_WORDS).map(([k, v]) => [k, v[1]])) };
const signText = (W, en) => { const t = SIGN_WORDS[en]; return W.lang === 'he' && t ? t[0] : W.lang === 'ru' && t ? t[1] : en; };
let _measure = null;
function textW(text, px) { if (!_measure) _measure = canvas(8, 8).getContext('2d'); _measure.font = `900 ${px}px ${SIGN_FONT}`; return _measure.measureText(text).width; }
/** Register a sign. o: { text, x, y (top), z, ry, h, style: 'board'|'letters'|'blade', fg, bg, glow, board (depth), boardColor, flat } */
function sign(W, o) {
  const FS = 56, pad = o.style === 'letters' ? 11 : 20, en = o.text; o.text = signText(W, en); o.rtl = W.lang === 'he';
  if (o.style === 'blade') { o.cw = 88; o.ch = [...o.text].length * 60 + 2 * pad; }
  else { o.cw = Math.ceil(textW(o.text, FS) * 0.9 + 2 * pad); o.ch = 86; const enW = Math.ceil(textW(en, FS) * 0.9 + 2 * pad); if (o.cw > enW) o.h *= enW / o.cw; }
  if (o.maxWidth) o.h = Math.min(o.h, o.maxWidth * o.ch / o.cw);
  o.w = o.h * o.cw / o.ch; o.pad = pad; o.fs = FS;
  if (o.board) {
    const fr = frame(o.x, o.z, o.ry), [bx, bz] = fr.p(0, -o.board / 2);
    W.solid.add(P.box, M(bx, o.y - o.h - .07, bz, o.w + .14, o.h + .14, o.board, o.ry), C(o.boardColor || '#262b36'));
  }
  W.signs.push(o); return o;
}
function roundRectPath(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function drawSign(c, s, night) {
  const fg = s.fg || '#ffffff', bg = s.bg || '#e11d2e', gl = s.glow || fg;
  c.save(); c.translate(s.ax, s.ay);
  const font = `900 ${s.fs}px ${SIGN_FONT}`;
  const text = (fill, blur, mode) => {
    c.font = font; c.textBaseline = 'middle'; c.textAlign = 'center'; c.direction = s.rtl ? 'rtl' : 'ltr'; c.shadowBlur = blur; c.shadowColor = blur ? gl : 'transparent';
    const put = (t, x, y) => { if (mode === 'stroke') c.strokeText(t, x, y); else c.fillText(t, x, y); };
    if (mode === 'stroke') { c.strokeStyle = fill; c.lineWidth = 8; c.lineJoin = 'round'; } else c.fillStyle = fill;
    if (s.style === 'blade') [...s.text].forEach((ch, i) => put(ch, s.cw / 2, s.pad + 31 + i * 60));
    else { c.save(); c.translate(s.cw / 2, s.ch / 2 + 3); c.scale(0.9, 1); put(s.text, 0, 0); c.restore(); }
  };
  if (!night) {
    if (s.style !== 'letters') { roundRectPath(c, 2, 2, s.cw - 4, s.ch - 4, 12); c.fillStyle = bg; c.fill(); c.lineWidth = 4; c.strokeStyle = s.edge || 'rgba(255,255,255,.9)'; c.stroke(); }
    else text(s.outline || 'rgba(24,28,38,.95)', 0, 'stroke');
    text(fg, 0);
  } else {
    if (s.style !== 'letters' && s.lit !== false) { roundRectPath(c, 2, 2, s.cw - 4, s.ch - 4, 12); const k = new THREE.Color(bg).multiplyScalar(.32); c.fillStyle = '#' + k.getHexString(); c.fill(); c.lineWidth = 3.5; c.strokeStyle = gl; c.shadowBlur = 11; c.shadowColor = gl; c.stroke(); c.shadowBlur = 0; }
    text(gl, 20); text(gl, 9); text('#' + new THREE.Color(gl).lerp(new THREE.Color(1, 1, 1), .6).getHexString(), 3);
  }
  c.restore();
}

/* ------------------------------------------------------------------ geometry helpers for landmarks */
/** Barrel vault along local x of frame fr, centred at (cx, cz), springing at yB. */
function vault(B, fr, cx, cz, len, rad, ky, yB, col, col2, endCol, seg = 12, streetCaps = false) {
  const p = (lx, y, lz) => { const q = fr.p(cx + lx, cz + lz); return [q[0], y, q[1]]; };
  for (let k = 0; k < seg; k++) {
    const a0 = Math.PI * k / seg, a1 = Math.PI * (k + 1) / seg, m = (a0 + a1) / 2;
    const z0 = Math.cos(a0) * rad, y0 = yB + Math.sin(a0) * rad * ky, z1 = Math.cos(a1) * rad, y1 = yB + Math.sin(a1) * rad * ky;
    const dir = sub3(p(0, yB + Math.sin(m) * rad, Math.cos(m) * rad), p(0, yB, 0));
    const c = k % 2 ? col2 : col;
    B.quadF(p(-len / 2, y0, z0), p(len / 2, y0, z0), p(len / 2, y1, z1), p(-len / 2, y1, z1), c, c, dir);
    for (const sx of [-1, 1]) {
      const t = [p(sx * len / 2, yB, 0), p(sx * len / 2, y0, z0), p(sx * len / 2, y1, z1)];
      // At the first street-facing sightline the observer is below the
      // vault. The old inward cap shows through from the far end, leaving
      // only long broken-looking strips of roof in front of the skyline.
      const forward = streetCaps ? sx < 0 : sx > 0;
      B.tri(...(forward ? t : [t[0], t[2], t[1]]), endCol);
    }
  }
}
/** Ring of wall quads around an ellipse (rx, rz) between y0 and y1; colour per segment by fn. */
function ellipseWall(B, cx, cz, rx, rz, y0, y1, n, colFn, inward) {
  for (let k = 0; k < n; k++) {
    const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, am = (a0 + a1) / 2;
    const p0 = [cx + Math.cos(a0) * rx, cz + Math.sin(a0) * rz], p1 = [cx + Math.cos(a1) * rx, cz + Math.sin(a1) * rz];
    const dir = [Math.cos(am) / rx * (inward ? -1 : 1), 0, Math.sin(am) / rz * (inward ? -1 : 1)];
    const c = colFn(k, am);
    B.quadF([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], c, Array.isArray(c) ? c[1] : c, dir);
  }
}
/** Ring surface between two ellipse scales at heights ya (outer) and yb (inner). */
function ellipseRing(B, cx, cz, rx, rz, sa, sb, ya, yb, n, colFn, up = 1) {
  for (let k = 0; k < n; k++) {
    const a0 = k / n * TAU, a1 = (k + 1) / n * TAU;
    const P0 = (s, y, a) => [cx + Math.cos(a) * rx * s, y, cz + Math.sin(a) * rz * s];
    const c = colFn(k, (a0 + a1) / 2);
    B.quadF(P0(sa, ya, a0), P0(sa, ya, a1), P0(sb, yb, a1), P0(sb, yb, a0), c, c, [0, up, 0]);
  }
}
/** Striped circus tent: drum wall plus cone roof. */
function tent(W, x, z, r, wallH, roofH, y0, c1, c2, n = 16) {
  const A = C(c1), Bc = C(c2);
  for (let k = 0; k < n; k++) {
    const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, am = (a0 + a1) / 2, col = k % 2 ? A : Bc;
    const p = (a, rr, y) => [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr];
    W.solid.quadF(p(a0, r, y0), p(a1, r, y0), p(a1, r, y0 + wallH), p(a0, r, y0 + wallH), col, shade(col, .8), [Math.cos(am), 0, Math.sin(am)]);
    W.solid.tri(p(a1, r * 1.08, y0 + wallH - .1), p(a0, r * 1.08, y0 + wallH - .1), [x, y0 + wallH + roofH, z], col);
    W.solid.tri(p(a0, r * 1.08, y0 + wallH - .1), p(a1, r * 1.08, y0 + wallH - .1), p(am, r * 1.12, y0 + wallH - .45), shade(col, .9));
  }
  rod(W.solid, [x, y0 + wallH + roofH - .1, z], [x, y0 + wallH + roofH + 1.1, z], .05, C('#5a4a3a'));
  W.solid.tri([x, y0 + wallH + roofH + 1.1, z], [x + .9, y0 + wallH + roofH + .85, z], [x, y0 + wallH + roofH + .6, z], C(c2));
  W.solid.tri([x, y0 + wallH + roofH + 1.1, z], [x, y0 + wallH + roofH + .6, z], [x + .9, y0 + wallH + roofH + .85, z], C(c2));
}
function densify(poly, step) {
  const out = [];
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }
  return out;
}
/** Rocky plateau with layered cliff walls and a grassy top. Returns the top ring. */
function plateau(W, poly, yTop, inset = 1.4) {
  const pts = densify(poly, 1.8); let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
  const layers = [[-1.6, 0], [yTop * .3, .35], [yTop * .62, .75], [yTop * .86, 1.05], [yTop, inset]];
  const cols = [C('#8c7862'), C('#a88f73'), C('#c0a888'), C('#cdb798'), C('#93bd62')];
  const rings = layers.map(([y, ins], li) => pts.map((p, i) => {
    const dx = p[0] - cx, dz = p[1] - cz, L = Math.hypot(dx, dz), jit = li && li < 4 ? (hash2(i * 1.3, li) - .5) * 1.1 : 0;
    const k = (L - ins - jit) / L; return [cx + dx * k, y + (li && li < 4 ? (hash2(i * 3.1, li * 7) - .5) * .7 : 0), cz + dz * k];
  }));
  for (let li = 0; li < rings.length - 1; li++) for (let i = 0; i < pts.length; i++) {
    const a = rings[li][i], b = rings[li][(i + 1) % pts.length], c = rings[li + 1][(i + 1) % pts.length], d = rings[li + 1][i];
    const dir = [(a[0] + b[0]) / 2 - cx, 0, (a[2] + b[2]) / 2 - cz];
    const top = li === rings.length - 2 ? C('#9a8a6a') : cols[li + 1];
    W.solid.quadF(a, b, c, d, top, cols[li], dir);
  }
  const top = rings[rings.length - 1];
  const shape = new THREE.Shape(top.map(p => new THREE.Vector2(p[0], -p[2])));
  const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2); g.translate(0, yTop, 0);
  W.solid.add(proto(g), M(0, 0, 0), C('#96c266'));
  return { ring: top, cx, cz };
}
/** Radial height-field mound (used for Glory Hill and the backdrop hills). */
function mound(W, cx, cz, R0, H, opts = {}) {
  const rings = opts.rings || [0, .15, .3, .45, .6, .7, .78, .85, .9, .95, 1, 1.06], NS = opts.seg || 64;
  const hgt = opts.height || ((x, z, r) => LAND_Y + H * Math.pow(1 - sstep(0, 1, r / R0), 1.4) + (fbm(x * .12, z * .12) - .5) * H * .35 * (1 - sstep(.8, 1, r / R0)));
  const col = opts.color || ((x, z, y, r) => C(PAL.grass).lerp(C('#5f9a4c'), clamp((y - LAND_Y) / H, 0, 1) * .8));
  const V = rings.map(rr => { const out = []; for (let j = 0; j <= NS; j++) { const a = j / NS * TAU, r = rr * R0 * (rr >= 1 ? 1 : 1 + (hash2(j, 9) - .5) * .06), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; let y = rr >= 1 ? LAND_Y - .05 - (rr - 1) * 4 : hgt(x, z, r); out.push([x, y, z]); } return out; });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < NS; j++) {
    const a = V[i][j], b = V[i][j + 1], c = V[i + 1][j + 1], d = V[i + 1][j];
    const ca = col(a[0], a[2], a[1], rings[i] * R0), cd = col(d[0], d[2], d[1], rings[i + 1] * R0);
    W.solid.quadF(d, c, b, a, ca, cd, [0, 1, 0]);
  }
  return V;
}

/* ------------------------------------------------------------------ landmarks */
function* landmarkSteps(W) {
  for (const make of [waterfront, homeGym, townSquare, marketRow, docks, downtownLandmarks, harborDome, gloryHill, oldFort, pirateCove, techPier, fairgroundSteps, hotelNeon, backdrop, roads, places]) { const more = make(W); if (more?.next) yield* more; yield* pause(); }
}

/* ---- waterfront: downtown promenade, beach boulevard, promenade and beach life */
function coastZ(x) { // beach polyline (south coast) z at x, and the seaward normal
  const B = COAST.filter((p, i) => i >= 13 && i <= 18);
  for (let i = 0; i < B.length - 1; i++) if (x >= B[i][0] && x <= B[i + 1][0]) { const f = (x - B[i][0]) / (B[i + 1][0] - B[i][0]), dx = B[i + 1][0] - B[i][0], dz = B[i + 1][1] - B[i][1], l = Math.hypot(dx, dz); return { z: lerp(B[i][1], B[i + 1][1], f), nx: -dz / l, nz: dx / l }; }
  return { z: 37, nx: 0, nz: 1 };
}
function beachY(o) { const prof = [[0, LAND_Y], [3.2, .33], [6.2, .16], [7.6, 0]]; for (let i = 0; i < prof.length - 1; i++) if (o <= prof[i + 1][0]) return lerp(prof[i][1], prof[i + 1][1], (o - prof[i][0]) / (prof[i + 1][0] - prof[i][0])); return 0; }
// Street view only: access points from the hotel strip to the seafront.
// The islands are deliberately split at these same x coordinates.
const COAST_PEDESTRIAN_X = Object.freeze([42.4,68.55,98]);
function waterfront(W) {
  // downtown quay promenade
  const prom = [qpt(.6, .35), qpt(QL - .6, .35), qpt(QL - .6, 3.9), qpt(.6, 3.9)];
  plate(W, prom); occupy(W, 'poly', prom);
  W.paint.push((c, X, Y, S, path, line, pavement) => {
    path(prom);c.fillStyle=W.walk?pavement.coastwalk:'#e9dcc4';c.fill();
    if(!W.walk)return;
    c.save();path(prom);c.clip();
    for(const offset of [.52,3.71])line([qpt(.6,offset),qpt(QL-.6,offset)],.11,'#a8967d');
    c.restore();
  });
  for (let u = 3; u < QL - 2; u += 5.2) { if (Math.abs(u - 27) < 3) continue; const [x, z] = qpt(u, 2.2); addInst(W, 'palms', { x, y: BLOCK_Y, z, s: rnd(.9, 1.1) }); }
  for (let u = 5.8; u < QL - 2; u += 10.4) { const [x, z] = qpt(u, .9); lamp(W, x, BLOCK_Y, z); }
  // beach boulevard: asphalt, palm median, promenade
  W.roads.push({ pts: [[26, 26], [130, 26]], w: 9.6, lanes: [-2.4, 2.4] });
  if(W.walk){
    const cuts=COAST_PEDESTRIAN_X.flatMap(x=>[x-.86,x+.86]);
    const edges=[24,...cuts,118], islands=[];
    for(let i=0;i<edges.length;i+=2){
      const a=edges[i],b=edges[i+1],med=[[a,25.15],[b,25.15],[b,26.85],[a,26.85]];
      plate(W,med,LAND_Y,LAND_Y+.18);islands.push(med);
    }
    W.paint.push((c,X,Y,S,path,line,pavement)=>{
      for(const med of islands){path(med);c.fillStyle=pavement.lawn;c.fill();}
      for(const x of COAST_PEDESTRIAN_X){
        path([[x-.855,25.15],[x+.855,25.15],[x+.855,26.85],[x-.855,26.85]]);
        c.fillStyle=pavement.coastwalk;c.fill();
        for(const s of [-1,1])line([[x+s*.71,25.17],[x+s*.71,26.83]],.075,'#a4947e');
      }
    });
  }else{
    const med = []; for (let x = 24; x <= 118; x += 4) med.push([x, 25.15]); for (let x = 118; x >= 24; x -= 4) med.push([x, 26.85]);
    plate(W,med,LAND_Y,LAND_Y+.18);
    W.paint.push((c,X,Y,S,path)=>{path(med);c.fillStyle=PAL.park;c.fill();});
  }
  for (let x = 26; x < 118; x += 4.6) addInst(W, 'palms', { x, y: LAND_Y + .18, z: 26, s: rnd(1.05, 1.25) });
  const promo = []; for (let x = 31; x <= 116; x += 3) promo.push([x, 31.1]); for (let x = 116; x >= 31; x -= 3) promo.push([x, coastZ(x).z - .35]);
  plate(W, promo); occupy(W, 'poly', promo);
  W.paint.push((c, X, Y, S, path, line, pavement) => {
    path(promo);c.fillStyle=W.walk?pavement.coastwalk:'#efe2c8';c.fill();
    c.save();path(promo);c.clip();
    if(W.walk){
      line([[30,31.38],[117,31.38]],.28,'#ae8470');
      line([[30,31.61],[117,31.61]],.08,'#d3b697');
      for(const x of [34,47,61,75,89,103,114])line([[x,31.12],[x,coastZ(x).z]],.20,'#b38c76');
      const bank=[];for(let x=31;x<=116;x+=1)bank.push([x,coastZ(x).z-.57]);
      line(bank,.24,'#b79c7b');
    }else{
      c.strokeStyle='rgba(214,120,96,.55)';c.lineWidth=.5*S;
      for(let x=31;x<117;x+=1.6){c.beginPath();c.moveTo(X(x),Y(31));c.lineTo(X(x+2.5),Y(38));c.stroke();}
    }
    c.restore();
    if(W.walk){
      // Roadside continuation outside the raised seafront apron and the
      // Neon hotel blocks; don't claim or narrow the asphalt traffic lanes.
      line([[28.1,20.67],[108,20.67]],.96,pavement.neonwalk);
      line([[28.1,21.08],[108,21.08]],.09,'#a49a95');
      line([[31,30.97],[116,30.97]],.25,pavement.coastwalk);
    }
  });
  for (let x = 33; x < 115; x += 6.2) addInst(W, 'palms', { x, y: BLOCK_Y, z: lerp(31.1, coastZ(x).z, .62), s: rnd(.95, 1.2) });
  for (let x = 36; x < 115; x += 8.4) lamp(W, x, BLOCK_Y, 31.7, Math.PI);
  // Low shade trees on the landward edge, away from the road, existing lamps and palm line.
  for (const x of [42.1, 53.9, 68.3, 80.5, 93.9, 109.2]) {
    const z = 32.85;
    if (coastZ(x).z - z < 2.1 || W.inst.palms.some(p => Math.hypot(p.x - x, p.z - z) < 1.65)) continue;
    addInst(W, 'trees', { x, y: BLOCK_Y, z, s: .87, sy: .86, ry: x * .29, color: '#79a154' });
  }
  // beach life
  const ucol = ['#e8473b', '#f2c14e', '#2fa59a', '#ffffff', '#3c7fc0', '#f07f3c', '#d63d6d'];
  for (let x = 33; x < 114; x += rnd(1.6, 3.2)) {
    if (Math.abs(x - 99) < 3.5) continue;
    const cz = coastZ(x), o = rnd(1.8, 5.2), y = beachY(o), px = x + cz.nx * o, pz = cz.z + cz.nz * o;
    addInst(W, 'umbrellas', { x: px, y, z: pz, s: rnd(.85, 1.1), color: pick(ucol) });
    if (chance(.8)) W.solid.add(P.box, M(px + rnd(-.6, .6), y + .01, pz + .7, .5, .03, .95, rnd(-.3, .3)), C(pick(['#ffffff', '#f2c14e', '#3c7fc0', '#e8473b', '#7fd0c8'])));
    if (chance(.5)) addInst(W, 'people', { x: px + rnd(-1, 1), y, z: pz + rnd(-.5, 1.2), s: 1, color: pick(PAL.car) });
  }
  for (const x of [46, 71, 92]) lifeguard(W, x);
  // volleyball
  { const cz = coastZ(60).z, y = beachY(4); for (const dx of [-1.6, 1.6]) rod(W.solid, [60 + dx, y, cz + 4], [60 + dx, y + 1.2, cz + 4], .04, C('#ffffff')); beam(W.solid, [58.4, y + 1.05, cz + 4], [61.6, y + 1.05, cz + 4], .22, C('#f4f4f4'), .02); }
  // Preserve the original slips and random draws. Only the two rows
  // alongside the east quay are close enough to need walking-scale detail.
  const berth = (kind, spec) => {
    if (!W.walk) return addInst(W, kind, spec);
    (W.marina ||= { boats: [], sailboats: [], art: new Batch(), deck: dockPilotWood && new Batch({ uv: true }) })[kind].push(spec);
  };
  for (let z = 41.5; z < 52; z += 1.6) berth('boats', { x: 24.6 + rnd(-.1, .2), y: 0, z, s: rnd(.8, 1), ry: Math.PI / 2 + rnd(-.05, .05), color: pick(['#ffffff', '#f2efe6', '#e4eef5', '#ffffff']) });
  for (let z = 42; z < 51; z += 2.1) berth('sailboats', { x: 27.5, y: 0, z, s: rnd(.85, 1), ry: Math.PI / 2 + rnd(-.1, .1), color: pick(['#ffffff', '#f1ece2']) });
  beam(W.solid, [26.1, .45, 41], [26.1, .45, 52.5], .5, C('#a7835c'), .12);
  if (W.marina) authorMarina(W.marina);
  for (const [x, z, ry, s] of [[46, 52, .4, 1], [64, 58, -.3, 1.1], [-40, 40, .9, 1], [-56, 56, 2.3, .9], [10, 66, 1.4, 1.1], [80, 52, 2.8, 1], [-30, 58, 1.9, 1]]) addInst(W, 'sailboats', { x, y: 0, z, s, ry, color: '#ffffff', mv: { type: 'orbit', r: rnd(7, 13), w: rnd(.018, .04) * pick([-1, 1]), ph: rnd(0, TAU) } });
  for (const [x, z, ry, s] of [[-58, 70, 2.6, 1], [-46, 76, 2.4, .9], [-66, 78, 2.7, 1], [-30, 82, 2.5, 1], [40, 70, .5, 1], [-120, 30, 1.2, 1], [-112, 64, .4, 1]]) addInst(W, 'sailboats', { x, y: 0, z, s, ry, color: '#ffffff', mv: { type: 'orbit', r: rnd(9, 16), w: rnd(.015, .035) * pick([-1, 1]), ph: rnd(0, TAU) } });
  if (!W.NIGHT && !W.low) for (const [bx, bz, by] of [[-48, 44, 17], [-8, -54, 24], [62, 46, 15], [8, 58, 13]]) for (let k = 0; k < 6; k++) addInst(W, 'birds', { x: bx, y: by + rnd(-2, 2), z: bz, s: rnd(.8, 1.1), mv: { type: 'orbit', r: rnd(5, 11), w: rnd(.16, .26), ph: rnd(0, TAU), bob: rnd(.4, 1) } });
  { const fx = -44, fz = 30, fry = -2.3; addInst(W, 'ferries', { x: fx, y: 0, z: fz, s: 1, ry: fry }); wake(W, fx, fz, fry, 1.8); }
  for (let k = 0; k < 7; k++) { const z = 58 + k * 4; for (const x of [-26, -8]) { W.solid.add(P.cone6, M(x + k * .6, -.1, z, .28, .7, .28), C(x < -10 ? '#e8473b' : '#3fa66b')); glow(W, x + k * .6, .7, z, x < -10 ? '#ff3b30' : '#3bff6a', .8, .9); } }
  for (const [x, z, ry] of [[36, 48, .2], [-48, 32, -2.2], [58, 46, 2.8], [-8, 64, .9], [-66, 40, 1.2], [-90, 78, .3], [20, 80, 1.8]]) { addInst(W, 'boats', { x, y: 0, z, s: 1.1, ry, color: pick(['#ffffff', '#f2c14e', '#e8473b']) }); wake(W, x, z, ry); }
}
function wake(W, x, z, ry, sc = 1) {
  const fr = frame(x, z, ry), c = C(W.NIGHT ? '#3d5a7a' : '#ffffff'), cf = C(W.NIGHT ? '#173455' : '#2a9fc4');
  const p = (lx, lz) => { const q = fr.p(lx * sc, lz * sc); return [q[0], .03, q[1]]; };
  for (const s of [-1, 1]) W.solid.quadF(p(s * .2, -.75), p(s * .5, -.75), p(s * 1.7, -4.2), p(s * 1.62, -4.2), cf, c, [0, 1, 0]);
  W.solid.quadF(p(-.3, -.85), p(.3, -.85), p(.05, -3), p(-.05, -3), cf, c, [0, 1, 0]);
}
function lamp(W, x, y, z, ry = 0) {
  addInst(W, 'lamps', { x, y, z, s: 1, ry });
  const fr = frame(x, z, ry), [hx, hz] = fr.p(0, .42);
  // The overhead map keeps its distant glow; Walk adds its own occluded ground pools.
  // Still consume the same RNG for the street fixture so later scenery placement does not change.
  glow(W.walk ? sinkOf(W) : W, hx, y + 1.62, hz, '#ffd38a', 1.6, .9);
  if (!W.walk) pool(W, hx, hz, 2.2, '#ffcf8a', .55, y + .01);
}
function lifeguard(W, x) {
  const cz = coastZ(x), o = 4.2, y = beachY(o), px = x + cz.nx * o, pz = cz.z + cz.nz * o, fr = frame(px, pz, 0);
  for (const [a, b] of [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]]) beam(W.solid, [px + a, y, pz + b], [px + a * .8, y + 1.3, pz + b * .8], .08, C('#f4f1e8'));
  W.solid.add(P.box, M(px, y + 1.3, pz, 1.2, .75, 1.1), C('#e8473b'));
  W.solid.add(P.box, M(px, y + 2.05, pz, 1.45, .1, 1.35), C('#fdfaf2'));
  W.solid.add(P.box, M(px, y + 1.45, pz + .56, .8, .35, .02), C('#33445a'));
  beam(W.solid, [px + .2, y + .6, pz + .9], [px + .2, y + 1.3, pz + .45], .12, C('#e9e2d0'));
  rod(W.solid, [px + .7, y + 1.3, pz - .5], [px + .7, y + 2.8, pz - .5], .03, C('#ffffff'));
  W.solid.quadF([px + .7, y + 2.8, pz - .5], [px + 1.4, y + 2.6, pz - .5], [px + 1.4, y + 2.4, pz - .5], [px + .7, y + 2.3, pz - .5], C('#f2c14e'), C('#f2c14e'), [0, 0, 1]);
  void fr;
}

/* ---- Old Town: Home Gym and the town square */
function homeGym(W) {
  const b = W.oldtown.find(k => k.kind === 'homegym'); if (!b) return;
  const fr = frame(b.x, b.z, b.ang), gw = 6.6, gd = 5.2, lx = -b.w / 2 + .5 + gw / 2, lz = b.d / 2 - .5 - gd / 2;
  // the rest of the block keeps its row houses
  rowHouses(W, b, fr, PAL.oldTown, 2, 3, (x, z) => x < lx + gw / 2 + .2 && z > lz - gd / 2 - .2);
  const [x, z] = fr.p(lx, lz), g = frame(x, z, fr.ry);
  const brick = C('#b4503d'), D = outFor(W, x, z, 'homegym', null); // D: left out at street level where the walk's own gym front stands
  const top = building(D, { x, z, ry: fr.ry, w: gw, d: gd, floors: 2, style: 'brick', tint: brick, shop: true, shopTint: C('#8f3a2f'), roofColor: C('#a9a397'), parapetColor: C('#8f3a2f'), rooftop: false });
  W.homeGym = { x, z, top };
  // rooftop billboard: GYM
  const p = (a, b2) => g.p(a, b2);
  for (const sx of [-1.6, 1.6]) { const [px, pz] = p(sx, gd / 2 - .6); beam(D.solid, [px, top, pz], [px, top + 1.2, pz], .14, C('#3a3f48')); }
  { const [sx, sz] = p(0, gd / 2 - .45); sign(D, { text: 'GYM', x: sx, y: top + 2.95, z: sz, ry: fr.ry, h: 1.9, style: 'board', bg: '#e11d2e', fg: '#ffffff', glow: '#ff3344', board: .18, boardColor: '#f2efe8' }); }
  // fascia sign over the shop windows
  { const [sx, sz] = p(-.6, gd / 2 + .05); sign(D, { text: 'HOME GYM', x: sx, y: BLOCK_Y + 1.3, z: sz, ry: fr.ry, h: .5, style: 'letters', fg: '#f4c152', glow: '#ffcf5a' }); }
  { const [cx2, cz2] = p(1.6, gd / 2 + .55); D.solid.add(P.box, M(cx2, BLOCK_Y + 1.02, cz2, 1.9, .1, 1.1, fr.ry, -.12), C('#e11d2e')); for (const s2 of [-.85, .85]) { const [qx, qz] = p(1.6 + s2, gd / 2 + 1.05); beam(D.solid, [qx, BLOCK_Y, qz], [qx, BLOCK_Y + .96, qz], .05, C('#2a2d33')); } glow(D, cx2, BLOCK_Y + .9, cz2, '#ffd9a0', 1.8, .7); }
  for (let k = 0; k < 6; k++) { const [qx, qz] = p(rnd(-2.5, 3), gd / 2 + rnd(1.3, 2.3)); addInst(D, 'people', { x: qx, y: BLOCK_Y, z: qz, s: 1, color: pick(['#e11d2e', '#1f2633', '#f4c152', '#ffffff', '#2b62d9']) }); }
  // giant boxing glove hanging from a bracket at the front-right corner
  const [bx0, bz0] = p(gw / 2, gd / 2 - .25), [bx1, bz1] = p(gw / 2 + 1.45, gd / 2 - .25);
  const yb = BLOCK_Y + FACADE.shop.floor + FACADE.brick.floor * 1.75;
  beam(D.solid, [bx0, yb, bz0], [bx1, yb, bz1], .12, C('#2e3238'));
  beam(D.solid, [bx0, yb - .9, bz0], [bx1 - .5, yb, bz1 - (bz1 - bz0) * .35], .08, C('#2e3238'));
  rod(D.solid, [bx1, yb, bz1], [bx1, yb - .35, bz1], .03, C('#9aa0a8'));
  glove(D, bx1, yb - .35, bz1, fr.ry + .5, 1.3);
  W.homeGym.glove = [bx1, yb - 1.4, bz1];
  glow(D, bx1, yb - 1.2, bz1, '#ff4050', 3.2, .55); pool(D, bx1, bz1, 2.6, '#ff6070', .45);
  // workout yard on the open side: heavy bag frame, tyres, bench
  const [yx, yz] = p(gw / 2 + 1.5, -.4);
  const yf = frame(yx, yz, fr.ry);
  for (const sx of [-.7, .7]) { const [ax, az] = yf.p(sx, 0); beam(W.solid, [ax, BLOCK_Y, az], [ax, BLOCK_Y + 1.8, az], .1, C('#30353d')); }
  { const [ax, az] = yf.p(-.8, 0), [cx2, cz2] = yf.p(.8, 0); beam(W.solid, [ax, BLOCK_Y + 1.8, az], [cx2, BLOCK_Y + 1.8, cz2], .1, C('#30353d')); }
  { const [ax, az] = yf.p(0, 0); W.solid.add(P.cyl8, M(ax, BLOCK_Y + .45, az, .22, 1.05, .22), C('#c42532')); W.solid.add(P.cyl8, M(ax, BLOCK_Y + 1.5, az, .16, .12, .16), C('#22262c')); }
  for (const [tx, tz] of [[-.4, 1.3], [.5, 1.5], [.1, 1.1]]) { const [ax, az] = yf.p(tx, tz); W.solid.add(P.cyl8, M(ax, BLOCK_Y, az, .32, .14, .32), C('#2a2d33')); }
  occupy(W, 'disc', [x, z, 6]);
}
function glove(W, x, y, z, ry, s) {
  const red = C('#d8232f'), redD = C('#a91822'), white = C('#f6f2ea'), f = frame(x, z, ry);
  const at = (lx, ly, lz) => { const q = f.p(lx * s, lz * s); return [q[0], y + ly * s, q[1]]; };
  W.solid.add(P.cyl12, M(...at(0, -.55, 0), .34 * s, .55 * s, .34 * s, ry), white);
  W.solid.add(P.box, M(...at(0, -.45, .3), .08 * s, .4 * s, .06 * s, ry), C('#e9e1d2'));
  W.solid.add(P.sph, M(...at(0, -1.05, .02), .5 * s, .62 * s, .44 * s, ry), red);
  W.solid.add(P.sph, M(...at(.04, -1.32, .12), .44 * s, .36 * s, .4 * s, ry), red);
  W.solid.add(P.sph, M(...at(-.38, -.98, .2), .16 * s, .3 * s, .16 * s, ry, 0, .35), redD);
  W.solid.add(P.box, M(...at(0, -.66, 0), .7 * s, .06 * s, .66 * s, ry), C('#f4c152'));
}
// The overhead atlas is deliberately untouched. At walking camera height
// a ground-only decal pass supplies readable joints on the raised square.
function squareLimestone(W,b,fr) {
  if(!W.walk) return 0;
  const B=W.parkTrim, y=BLOCK_Y+.006, dx=.36,dz=.25;
  const shades=['#b3a79a','#bcb0a0','#ada094','#c1b6a9','#b9a99a'].map(C);
  const keepOut=[[0,0,1.7]];
  for(const sx of [-1,1])for(const sz of [-1,1]) keepOut.push([sx*(b.w/2-1.6),sz*(b.d/2-1.6),1.13]);
  const at=([x,z],h=y)=>{const [px,pz]=fr.p(x,z);return [px,h,pz];};
  let laid=0;
  for(let row=0;row<Math.floor(b.d/dz);row++)for(let col=-1;col<Math.ceil(b.w/dx);col++){
    const x=(col+(row%2)*.5)*dx-b.w/2+.37,z=row*dz-b.d/2+.2;
    const gap=.015, l=x+gap,r=x+dx-gap,t=z+gap,d=z+dz-gap;
    const cx=(l+r)/2,cz=(t+d)/2;
    const corners=[[l,t],[r,t],[r,d],[l,d]];
    if(!corners.every(p=>{const [a,b0]=fr.p(...p);return inPoly(a,b0,b.pts);}))continue;
    if(keepOut.some(([a,b0,rad])=>Math.hypot(Math.max(l-a,0,a-r),Math.max(t-b0,0,b0-d))<rad))continue;
    const v=hash2(cx*7.41,cz*5.27),chip=.017+.016*v;
    const poly=[[l+chip,t],[l,t+chip],[l,d-chip],[l+chip,d],[r-chip,d],[r,d-chip],[r,t+chip],[r-chip,t]];
    const color=shades[Math.min(shades.length-1,Math.floor(v*shades.length))];
    const center=at([cx,cz],y+.002);
    for(let i=0;i<poly.length;i++){
      const a=at(poly[i]),b=at(poly[(i+1)%poly.length]);
      const c=i===0||i===7?shade(color,1.055):i===3||i===4?shade(color,.94):color;
      B.tri(center,a,b,c,c,c);
    }
    laid++;
  }
  return laid;
}
function townSquare(W) {
  const b = W.oldtown.find(k => k.kind === 'square'); if (!b) return;
  const fr = frame(b.x, b.z, b.ang), y = BLOCK_Y;
  squareLimestone(W,b,fr);
  W.paint.push((c, X, Y, S, path, _line, pavement) => {
    path(b.pts); c.fillStyle = W.walk ? pavement.oldtown : '#eadfca'; c.fill(); c.save(); path(b.pts); c.clip();
    if(!W.walk) {
      c.strokeStyle = 'rgba(176,150,120,.35)'; c.lineWidth = .08 * S;
      for (let k = -8; k <= 8; k++) { c.beginPath(); const a = fr.p(k, -6), bb = fr.p(k, 6); c.moveTo(X(a[0]), Y(a[1])); c.lineTo(X(bb[0]), Y(bb[1])); c.stroke(); }
    }
    for (const [sx, sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
      const [x,z]=fr.p(sx*(b.w/2-1.6),sz*(b.d/2-1.6));
      const ring=(radius,colour)=>{c.beginPath();c.arc(X(x),Y(z),radius*S,0,TAU);c.fillStyle=colour;c.fill();};
      if(W.walk){
        // Ground-level surrounding material; the older raised visible planter
        // above this texture still supplies exactly the same collision.
        ring(1.125,'#746b56');ring(1.084,'#c8b798');ring(1.002,'#69634b');ring(.947,'#7f9a5e');
        c.lineWidth=.027*S;c.strokeStyle='#aa9879';
        for(let k=0;k<16;k++){
          const a=k*TAU/16;c.beginPath();
          c.moveTo(X(x+Math.cos(a)*1.008),Y(z+Math.sin(a)*1.008));
          c.lineTo(X(x+Math.cos(a)*1.077),Y(z+Math.sin(a)*1.077));c.stroke();
        }
      }else ring(1.1,PAL.park);
    }
    c.restore();
  });
  // Authored art is optional. Keep the original geometry for the free-walk height field.
  // color/depth writes are off in normal rendering; the height pass uses its own depth material.
  const art = W.art?.oldParkFountain?.scene;
  const fountainSolid = art ? new Batch() : W.solid;
  fountainSolid.add(P.cyl20, M(b.x, y, b.z, 1.7, .32, 1.7), C('#e4d9c4'));
  fountainSolid.add(P.cyl20, M(b.x, y + .32, b.z, 1.45, .02, 1.45), C('#6fd0e0'));
  fountainSolid.add(P.cyl12, M(b.x, y, b.z, .35, .9, .35), C('#e4d9c4'));
  fountainSolid.add(P.cyl12, M(b.x, y + .9, b.z, .7, .12, .7), C('#e4d9c4'));
  fountainSolid.add(P.cone8, M(b.x, y + 1.02, b.z, .3, .6, .3), C('#cdeff5'));
  if (art) {
    const model = art.clone(true);
    model.name = 'Old Town park fountain'; model.position.set(b.x, y, b.z); W.group.add(model);
    detailParkFountain(W, model);
    animateParkFountain(W, model);
    const geometry = fountainSolid.geometry(), material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const proxy = new THREE.Mesh(geometry, material); proxy.name = 'Old Town park fountain collision';
    proxy.userData.fwSolid = true; W.group.add(proxy); W.disposables.push(geometry, material);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [tx, tz] = fr.p(sx * (b.w / 2 - 1.6), sz * (b.d / 2 - 1.6));
    const parkArt = sx === sz ? 'oldParkBroad' : 'oldParkUpright';
    addInst(W, 'trees', { x: tx, y, z: tz, s: rnd(.8, .95), parkArt });
    if (W.walk) {
      // A slim, flush segmented stone ring reads at eye level rather than
      // relying just on the distant, filtered terrain texture.
      for(let k=0;k<24;k++){
        const a=k*TAU/24+.012,b=(k+1)*TAU/24-.012;
        const v=(q,r)=>[tx+Math.cos(q)*r,y+.009,tz+Math.sin(q)*r];
        const c=C(['#baac95','#cabca5','#b9ab9a'][k%3]);
        W.parkTrim.quadF(v(a,.995),v(b,.995),v(b,1.099),v(a,1.099),c,c,[0,1,0]);
      }
      W.solid.add(P.cyl20, M(tx, y, tz, .80, .12, .80), C('#9b856a'));
      W.solid.add(P.cyl20, M(tx, y + .12, tz, .83, .045, .83), C('#d5bf99'));
      W.solid.add(P.cyl20, M(tx, y + .165, tz, .72, .013, .72), C('#65634a'));
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        W.solid.add(P.ico, M(tx + .53 * Math.cos(a), y + .17, tz + .53 * Math.sin(a), .13, .09, .11), C(i % 2 ? '#6b814f' : '#4f693e'));
      }
    }
  }
  if (W.walk) furnishFountainSquare(W, fr, y, b.w);
  // clock tower on the back corner
  const [cx, cz] = fr.p(-b.w / 2 + 1.4, -b.d / 2 + 1.4), ct = frame(cx, cz, fr.ry);
  W.solid.add(P.box, M(cx, y, cz, 1.7, 7.2, 1.7, fr.ry), C('#efe2c6'), { ao: .25 });
  W.solid.add(P.box, M(cx, y + 5.3, cz, 1.9, .2, 1.9, fr.ry), C('#d9c9a8'));
  W.solid.add(P.box, M(cx, y + 7.2, cz, 1.95, .22, 1.95, fr.ry), C('#d9c9a8'));
  W.solid.add(P.cone4, M(cx, y + 7.42, cz, 1.45, 2.1, 1.45, fr.ry + Math.PI / 4), roofCol());
  for (const [lx, lz, a] of [[0, .86, 0], [.86, 0, Math.PI / 2]]) {
    const [qx, qz] = ct.p(lx, lz);
    W.solid.add(P.cyl20, M(qx, y + 6.2, qz, .52, .04, .52, fr.ry + a, Math.PI / 2), C('#fbf8f0'));
    const fx = Math.sin(fr.ry + a) * .03, fz = Math.cos(fr.ry + a) * .03;
    beam(W.solid, [qx + fx, y + 6.2, qz + fz], [qx + fx, y + 6.55, qz + fz], .05, C('#2a2a2a'));
    beam(W.solid, [qx + fx, y + 6.2, qz + fz], [qx + fx + Math.cos(fr.ry + a) * .25, y + 6.2, qz + fz - Math.sin(fr.ry + a) * .25], .05, C('#2a2a2a'));
    glow(W, qx + fx * 4, y + 6.2, qz + fz * 4, '#fff1c4', 1.6, .5);
  }
  for (let k = 0; k < 7; k++) { const [px, pz] = fr.p(rnd(-b.w / 2 + 1, b.w / 2 - 1), rnd(-b.d / 2 + 1, b.d / 2 - 1)); if (Math.hypot(px - b.x, pz - b.z) > 2.1) addInst(W, 'people', { x: px, y, z: pz, s: 1, color: pick(PAL.car) }); }
  pool(W, b.x, b.z, 3, '#ffd9a0', .4);
}

/** Two outward-clear seating bays, with room on all four approaches to the fountain. */
function furnishFountainSquare(W, square, y, width) {
  const iron = C('#263d3a'), brass = C('#bb9964'), boards = ['#af7542', '#bd8650', '#935d38'].map(C);
  for (const side of [-1, 1]) {
    const [x,z] = square.p(side * Math.max(2.9, width * .27), 0);
    const f = frame(x, z, square.ry - side * Math.PI / 2);
    const piece = (proto, lx, h, lz, w, dy, d, color, tilt = 0) => {
      const [px,pz] = f.p(lx, lz);
      W.solid.add(proto, M(px,y+h,pz,w,dy,d,f.ry,tilt),color);
    };
    for (const a of [-.27,.27]) {
      piece(P.box,a,0,.04,.037,.145,.145,iron);
      piece(P.box,a,.025,-.092,.033,.275,.037,iron,-.14);
      piece(P.box,a,.189,.034,.036,.043,.146,iron);
      piece(P.cyl8,a,.231,.12,.020,.016,.020,brass);
    }
    piece(P.box,0,.127,.005,.62,.028,.191,C('#755034'));
    for (let i=0;i<4;i++) piece(P.box,0,.155,-.07+i*.041,.62,.018,.036,boards[i%3]);
    for (let i=0;i<3;i++) piece(P.box,0,.215+i*.036,-.098-i*.005,.62,.029,.017,boards[(i+1)%3],-.14);
    piece(P.box,0,.304,-.112,.64,.018,.025,iron);

    const [bx,bz] = square.p(side * Math.max(2.9, width * .27), .76);
    W.solid.add(P.cyl12,M(bx,y,bz,.10,.24,.10),iron);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      W.solid.add(P.box,M(bx+.096*Math.cos(a),y+.026,bz+.096*Math.sin(a),.023,.200,.012,-a+Math.PI/2),boards[i%3]);
    }
    W.solid.add(P.cyl12,M(bx,y+.235,bz,.108,.024,.108),iron);
    W.solid.add(P.cyl12,M(bx,y+.26,bz,.096,.009,.096),brass);
    W.solid.add(P.cyl12,M(bx,y+.269,bz,.075,.006,.075),C('#152221'));
  }
}

function detailParkFountain(W, model) {
  const stone = new Batch(), jade = C('#477c78'), pale = C('#c9bca1'), gold = C('#a78452');
  // The transparent water reveals the ceramic floor, including the slim grout gaps.
  stone.add(P.cyl20, M(0,.263,0,1.42,.006,1.42), C('#a9aa92'));
  for (let band=0;band<7;band++) {
    const inner=.34+band*.15, outer=inner+.144, n=32+band*6;
    for(let tile=0;tile<n;tile++){
      const a=(tile+(band%2)*.5)*TAU/n+.005, b=a+TAU/n-.010;
      const point=(r,h)=>[r*Math.cos(h),.274,r*Math.sin(h)];
      const accent=band===0||band===6||((tile+3*band)%11<2);
      const color=(accent?jade:pale).clone().multiplyScalar(.87+.13*((tile*17+band*7)%9)/8);
      stone.quadF(point(inner,a),point(inner,b),point(outer,b),point(outer,a),color,color,[0,1,0]);
    }
  }
  // A bronze bead and recessed ceramic panels give the rim a readable profile at street level.
  for (let i=0;i<48;i++){
    const a=i*TAU/48, radius=1.685;
    stone.add(P.box,M(radius*Math.cos(a),.202,radius*Math.sin(a),.158,.042,.025,-a+Math.PI/2),i%4===0?gold:jade);
  }
  for(const [radius,y,thickness] of [[1.692,.196,.009],[1.692,.249,.009],[.355,.413,.012],[.538,1.043,.009]]){
    const trim = new THREE.TorusGeometry(radius,thickness,5,64).rotateX(-Math.PI/2).translate(0,y,0);
    const plain = trim.toNonIndexed();
    stone.add(plain,M(0,0,0),gold);
    trim.dispose();plain.dispose();
  }
  const geo=stone.geometry(), mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.68});
  const waterClock = { value: 0 };
  mat.onBeforeCompile = shader => {
    shader.uniforms.fountainWaterClock = waterClock;
    shader.vertexShader = 'varying vec3 fountainTile;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfountainTile = position;');
    shader.fragmentShader = 'varying vec3 fountainTile; uniform float fountainWaterClock;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (fountainTile.y > .258 && fountainTile.y < .278) {
          vec2 p = fountainTile.xz;
          float a = sin(dot(p, vec2(26.0, 19.0)) + sin(p.y * 18.0 - fountainWaterClock * 2.2));
          float b = sin(dot(p, vec2(-17.0, 33.0)) + sin(p.x * 13.0 + fountainWaterClock * 1.7));
          float caustic = smoothstep(.79, 1.0, 1.0 - abs(a + .53 * b));
          diffuseColor.rgb *= .92 + .18 * caustic;
        }`);
  };
  mat.customProgramCacheKey = () => 'old-town-fountain-mosaic';
  const detail=new THREE.Mesh(geo,mat);detail.name='Fountain ceramic and bronze detail';
  model.add(detail);W.disposables.push(geo,mat);
  W.animated.push(time => { waterClock.value = time; });
}

/** Animate the authored jets and their six contact points. */
function animateParkFountain(W, model) {
  const jets = model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName('Water jets and droplets • visual'));
  const baked = model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName('Contact ripples • visual'));
  if (!jets?.isMesh || !baked?.geometry) return;
  const vertices = baked.geometry.attributes.position, points = [];
  // The approved GLB groups two rings of 48 vertices at each impact, in authored order.
  const verticesPerImpact = 96;
  if (vertices.count !== 6 * verticesPerImpact) return;
  for (let i = 0; i < vertices.count; i += verticesPerImpact) {
    const center = new THREE.Vector3();
    for (let j = i; j < i + verticesPerImpact; j++) {
      center.x += vertices.getX(j);
      center.y += vertices.getY(j);
      center.z += vertices.getZ(j);
    }
    points.push(center.divideScalar(verticesPerImpact));
  }
  // In the approved GLB each 91-vertex jet group has a 75-vertex arc followed by two static splash spikes.
  // Draw the arc alone so the animated spray is the only water thrown back up at impact.
  const arcVertices = 75, groupVertices = 91, index = jets.geometry.index;
  if (index && jets.geometry.attributes.position.count === points.length * groupVertices) {
    const arc = jets.geometry.clone();
    arc.setIndex(Array.from(index.array).filter(vertex => vertex % groupVertices < arcVertices));
    jets.geometry = arc;
    W.disposables.push(arc);
  }
  const jetTime = { value: 0 }, flow = jets.material.clone();
  flow.onBeforeCompile = shader => {
    shader.uniforms.fountainTime = jetTime;
    shader.vertexShader = 'varying vec3 fountainJet;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfountainJet = position;');
    shader.fragmentShader = 'varying vec3 fountainJet; uniform float fountainTime;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float travelled = length(fountainJet.xz);
        float streak = sin(travelled * 58.0 - fountainTime * 32.0)
                     + 0.47 * sin(travelled * 101.0 - fountainTime * 47.0 + fountainJet.z * 9.0);
        diffuseColor.rgb *= 0.72 + 0.49 * smoothstep(0.1, 1.4, streak);`);
  };
  flow.transparent = true; flow.opacity = .58; flow.depthWrite = false;
  jets.renderOrder = 2;
  flow.customProgramCacheKey = () => 'old-town-fountain-flow';
  jets.material = flow;

  const water = model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName('Upper surface of basin water'));
  const cup = model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName('Upper cup water'));
  if (water?.isMesh && cup?.isMesh) {
    const surface = water.material.clone();
    surface.roughness = .23; surface.metalness = .04;
    surface.transparent = true; surface.depthWrite = false;
    water.renderOrder = cup.renderOrder = 1;
    const impacts = points.map((p, i) => `jetImpact(p, vec2(${p.x.toFixed(4)}, ${p.z.toFixed(4)}), ${(i * .91).toFixed(2)}, slope, foam);`).join('\n');
    surface.onBeforeCompile = shader => {
      shader.uniforms.fountainTime = jetTime;
      shader.vertexShader = 'varying vec3 fountainSurface;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfountainSurface = position;');
      shader.fragmentShader = `varying vec3 fountainSurface;
        uniform float fountainTime;
        void jetImpact(vec2 p, vec2 center, float seed, inout vec2 slope, inout float foam) {
          vec2 delta = p - center;
          if (dot(delta, delta) > .0784) return;
          vec2 forward = normalize(center), side = vec2(-forward.y, forward.x);
          float along = dot(delta, forward), across = dot(delta, side);
          float t = fountainTime;
          // The angled stream pushes a narrow tongue of disturbed water past the landing point.
          float tongue = max(along + .032, 0.0);
          float width = .018 + tongue * .33;
          float bent = across + (.006 + tongue * .10) * sin(t * 8.0 + along * 35.0 + seed);
          float tail = (1.0 - smoothstep(.035, .19, along)) * smoothstep(-.050, -.016, along);
          float wake = (1.0 - smoothstep(width * .4, width, abs(bent))) * tail;
          float churn = sin(along * 110.0 - t * 19.0 + seed)
                      * sin(across * 125.0 + along * 28.0 + t * 12.0);
          float core = 1.0 - smoothstep(.007, .036, length(vec2(along * .76, bent)));
          foam = max(foam, core * (.57 + .19 * churn) + wake * .46 * smoothstep(.12, .83, churn));
          // Broken, off-axis capillary crests survive beyond the spray, then blend into the basin.
          float reach = length(vec2(along * .72, across * 1.23));
          float scatter = sin(along * 23.0 + across * 49.0 + t * 4.0 + seed);
          float crest = cos(reach * 76.0 - t * 16.0 + scatter * .9);
          float decay = (1.0 - smoothstep(.032, .18, reach)) * smoothstep(.015, .045, reach);
          slope += (forward * crest + side * scatter * .7) * decay * .13
                 + (forward * churn + side * scatter) * wake * .07;
        }
      ` + shader.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec2 p = fountainSurface.xz;
        vec2 slope = vec2(sin(dot(p, vec2(9.0, 13.0)) - fountainTime * 3.2),
                          sin(dot(p, vec2(14.0, -7.0)) + fountainTime * 2.4)) * .047;
        float foam = 0.0;
        if (fountainSurface.y < .5) {
          ${impacts}
        }
        normal = normalize(normal + mat3(viewMatrix) * vec3(slope.x, 0.0, slope.y));
        float glancing = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        diffuseColor.rgb = mix(vec3(.033, .18, .177), vec3(.22, .43, .48), glancing * .66);
        float depth = 1.0 - smoothstep(.70, 1.41, length(p));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.61, .79, .77), foam * .72);
        diffuseColor.a = min(.82, .22 + depth * .12 + glancing * .44 + foam * .44);
      `);
    };
    surface.customProgramCacheKey = () => 'old-town-fountain-water';
    water.material = cup.material = surface;
    W.disposables.push(surface);
  }

  const splashGeometry = new THREE.BufferGeometry(), origins = [], flight = [];
  points.forEach((p, impact) => {
    for (let i = 0; i < 9; i++) {
      origins.push(p.x, p.y + .001, p.z);
      const bearing = Math.atan2(p.z, p.x);
      flight.push((i * .618 + impact * .137) % 1, bearing + Math.sin(i * 2.399 + impact) * 1.39, .31 + .14 * ((i + impact) % 5));
    }
  });
  splashGeometry.setAttribute('position', new THREE.Float32BufferAttribute(origins, 3));
  splashGeometry.setAttribute('flight', new THREE.Float32BufferAttribute(flight, 3));
  const splashMaterial = new THREE.ShaderMaterial({
    uniforms: { fountainTime: jetTime, focalPixels: { value: 360 } },
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 flight; uniform float fountainTime; uniform float focalPixels; varying float fade;
      void main() {
        float lifetime = .16 + .20 * flight.z;
        float age = fract(fountainTime / lifetime + flight.x);
        float elapsed = age * lifetime;
        vec3 p = position + vec3(cos(flight.y) * elapsed * (.19 + .28 * flight.z),
          0.72 * flight.z * age * (1.0 - age), sin(flight.y) * elapsed * (.19 + .28 * flight.z));
        vec4 eye = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp(focalPixels * .020 / max(1.0, -eye.z), 1.0, 3.4);
        fade = smoothstep(0.0, .12, age) * (1.0 - smoothstep(.5, 1.0, age));
      }`,
    fragmentShader: `varying float fade;
      void main() {
        float a = 1.0 - smoothstep(.18, .5, length(gl_PointCoord - .5));
        gl_FragColor = vec4(.78, .93, .98, a * fade * .43);
      }`
  });
  const splash = new THREE.Points(splashGeometry, splashMaterial);
  splash.name = 'Fountain impact spray'; splash.renderOrder = 3;
  splashGeometry.computeBoundingSphere(); splashGeometry.boundingSphere.radius += .3;
  splash.onBeforeRender = renderer => {
    splashMaterial.uniforms.focalPixels.value = renderer.domElement.height;
  };
  model.add(splash);
  W.disposables.push(splashGeometry, splashMaterial);

  baked.visible = false;
  W.disposables.push(flow);
  W.animated.push(time => { jetTime.value = time; });
}

/* ---- Market Row: stalls, string lights, the market hall */
// Wall-to-wall masonry in Market Row, including the areas under the stands.
// A single render-only batch: matching beds, staggered stones, low bevels,
// restrained warm bands. The original continuous walk surface stays below it.
function marketWalkPaving(B,at,y) {
  const point=(u,w,h)=>{const [x,z]=at(u,w);return [x,h,z];};
  const mortar=C('#69574b'), cream=['#b09e85','#c2ac91','#aa9a87','#b5a088','#bbab97','#a99986','#b9a38a'].map(C),
    clay=['#945d49','#ad7257','#9f614e','#b17b5e','#8a594d'].map(C),
    apron=['#9a7e6b','#ae8c76','#ad927e','#a17d6d','#b49681','#a89280'].map(C),
    border=['#6c6255','#807261','#746858','#8a7967'].map(C),
    drainage=['#827d70','#8c8475','#756f63'].map(C);
  const quad=(u0,w0,u1,w1,h,col)=>B.quadF(point(u0,w0,h),point(u0,w1,h),point(u1,w1,h),point(u1,w0,h),col,col,[0,1,0]);
  quad(-1.5,-3.5,50.5,3.5,y+.006,mortar);
  const hash=(i,j,k=0)=>{let h=Math.imul(i+57,374761393)^Math.imul(j+11,668265263)^Math.imul(k+7,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
  function stone(u0,w0,u1,w1,col,hBias=0){
    if(u1-u0<.032||w1-w0<.032)return;
    const gap=.008, bevel=.010,h=y+.015+hBias,low=y+.008;
    const a=point(u0+gap,w0+gap,low),d=point(u1-gap,w0+gap,low);
    const i=point(u0+gap+bevel,w0+gap+bevel,h),j=point(u0+gap+bevel,w1-gap-bevel,h),
      k=point(u1-gap-bevel,w1-gap-bevel,h),l=point(u1-gap-bevel,w0+gap+bevel,h);
    const edge=col.clone().multiplyScalar(.77),light=col.clone().multiplyScalar(1.035);
    B.quadF(i,j,k,l,col,light,[0,1,0]);
    B.quadF(a,i,l,d,edge,col,[0,1,0]);
    B.quadF(d,l,k,point(u1-gap,w1-gap,low),edge,col,[0,1,0]);
  }
  // Actual cut masonry at the entrance and cross-passages, not flat stripes laid
  // over a repeat. Five readable surfaces meet on the same gently chamfered bed.
  const bands=[[-3.5,-3.27,1,.34,border],[-3.27,-3.08,1,.35,drainage],[-3.08,-1.22,6,.40,apron],[-1.22,-1.02,1,.48,border],
    [-1.02,1.02,8,.59,cream],[1.02,1.22,1,.48,border],[1.22,3.08,6,.40,apron],[3.08,3.27,1,.35,drainage],[3.27,3.5,1,.34,border]];
  const crossings=[[-1.5,-.48],[2.92,3.72],[11.68,12.52],[19.12,19.90],[25.05,25.88],[37.25,38.16],[48.90,49.84]];
  const runs=[];let pos=-1.5;
  for(const [lo,hi] of crossings){if(lo>pos)runs.push([pos,lo,false]);runs.push([lo,hi,true]);pos=hi;}
  runs.push([pos,50.5,false]);
  let j=0;
  for(const [left,right,count,width,base] of bands)for(let row=0;row<count;row++,j++){
    const w0=lerp(left,right,row/count),w1=lerp(left,right,(row+1)/count);
    for(const [from,to,threshold] of runs){
      const band=threshold&&base!==drainage&&base!==border, step=band?.278:width;
      const shift=(j%2)*step*.47, mix=band?clay:base;
      const seam=i=>from+i*step+shift+(hash(i,j,threshold?16:14)-.5)*step*.22;
      for(let i=-1;i<=Math.ceil((to-from)/step)+1;i++){
        const a=Math.max(from,seam(i)),v=Math.min(to,seam(i+1));
        if(v-a<.032)continue;
        const h=(hash(i,j,12)-.5)*.0012,col=mix[Math.floor(hash(i,j,4)*mix.length)].clone().multiplyScalar(.91+hash(i,j,1)*.158);
        if(!band&&base!==border&&v-a>step*.83&&hash(i,j,5)>.86){
          const cut=a+(v-a)*(.42+.14*hash(i,j,6));
          stone(a,w0,cut,w1,col,h);stone(cut,w0,v,w1,col.clone().multiplyScalar(.94+.09*hash(i,j,7)),h);
        }else stone(a,w0,v,w1,col,h);
      }
    }
  }
}

function marketRow(W) {
  const mf = W.marketFrame, at = (u, w) => [mf.o[0] + mf.U[0] * u + mf.Wv[0] * w, mf.o[1] + mf.U[1] * u + mf.Wv[1] * w], ry = -Math.atan2(mf.U[1], mf.U[0]);
  plate(W, W.marketStreet); occupy(W, 'poly', W.marketStreet);
  if(W.walk)marketWalkPaving(W.marketPaving,at,BLOCK_Y);
  W.paint.push((c, X, Y, S, path) => {
    path(W.marketStreet); c.fillStyle = '#c1aa90'; c.fill(); c.save(); path(W.marketStreet); c.clip();
    c.strokeStyle = 'rgba(180,140,100,.3)'; c.lineWidth = .07 * S;
    for (let u = -2; u < 52; u += .9) { const a = at(u, -4), b = at(u, 4); c.beginPath(); c.moveTo(X(a[0]), Y(a[1])); c.lineTo(X(b[0]), Y(b[1])); c.stroke(); }
    c.restore();
  });
  const fruit = ['#e2574c', '#f2c14e', '#7bc06b', '#f08a3c', '#9b5fc0', '#ffffff', '#e8a0b4'];
  for (const w of [-1.55, 1.55]) for (let u = .5; u < 49.5; u += 2.45) {
    if (chance(.12)) continue;
    const [x, z] = at(u, w), f = frame(x, z, ry + (w > 0 ? Math.PI : 0)), [ac, bc] = pick(PAL.awning).map(C);
    const T = outFor(W, x, z, 'stall', { u, w });
    const p = (lx, ly, lz) => { const q = f.p(lx, lz); return [q[0], BLOCK_Y + ly, q[1]]; };
    T.solid.add(P.box, M(...p(0, 0, 0), 1.7, .62, .8, f.ry), C('#9c7350'));
    T.solid.add(P.box, M(...p(0, .62, 0), 1.76, .05, .86, f.ry), C('#c79c6c'));
    for (let k = 0; k < 4; k++) T.solid.add(P.ico, M(...p(-.6 + k * .4, .7, rnd(-.15, .15)), .17, .12, .17, rnd(0, 3)), C(pick(fruit)));
    for (const [sx, sz] of [[-.82, -.4], [.82, -.4], [-.82, .55], [.82, .55]]) beam(T.solid, p(sx, 0, sz), p(sx, sz > 0 ? 1.45 : 1.65, sz), .05, C('#6b5a48'));
    const n = 6, awning = W.walk ? T.overhead : T.solid;
    for (let k = 0; k < n; k++) { const a = -.9 + k * 1.8 / n, bb = a + 1.8 / n; awning.quadF(p(a, 1.68, -.5), p(bb, 1.68, -.5), p(bb, 1.4, .72), p(a, 1.4, .72), k % 2 ? bc : ac, k % 2 ? bc : ac, sub3(p(0, 2, .6), p(0, 1, -.2))); }
    if (chance(.8)) addInst(T, 'people', { x: x + rnd(-1, 1), y: BLOCK_Y, z: z + rnd(-.6, .6) * (w > 0 ? -1 : 1) + (w > 0 ? -1.3 : 1.3) * Math.cos(ry), s: 1, color: pick(PAL.car) });
  }
  for (let k = 0; k < 150; k++) { const u = rnd(-.5, 49.5), wv = chance(.6) ? rnd(-.7, .7) : pick([-1, 1]) * rnd(2.5, 3.2), [x, z] = at(u, wv), o = { x, y: BLOCK_Y, z, s: rnd(.95, 1.05), color: pick(PAL.car) };
    if (k % 3 === 0) { const u0 = Math.max(0, u - rnd(4, 12)), u1 = Math.min(49, u + rnd(4, 12)); o.mv = { type: 'lane', a: at(u0, wv), b: at(u1, wv), off: .22, speed: rnd(.3, .55), s0: u - u0 }; }
    addInst(W, 'people', o); }
  for (let u = 3.7; u < 48; u += rnd(4, 7)) { const [x, z] = at(u, 0); addInst(outFor(W, x, z, 'umbrella', { u, w: 0 }), 'umbrellas', { x, y: BLOCK_Y, z, s: rnd(1.1, 1.3), color: pick(['#e8473b', '#f2c14e', '#2fa59a', '#ffffff', '#f07f3c']) }); }
  for (let u = 1; u < 49; u += 2.2) for (const w of [-3.15, 3.15]) if (chance(.45)) { const [x, z] = at(u, w), T = outFor(W, x, z, 'crate', { u, w }); T.solid.add(P.box, M(x, BLOCK_Y, z, .45, .3, .35, rnd(0, 1)), C(pick(['#b98a5a', '#9c7350', '#c9a06a']))); T.solid.add(P.ico, M(x, BLOCK_Y + .33, z, .16, .1, .14), C(pick(['#e2574c', '#f2c14e', '#7bc06b', '#f08a3c']))); }
  // Distant overview markers only. The real walk uses grounded Market Row lamp posts
  // and cables from its street set; the low overview wires never hang in that scene.
  const festoon = W.walk ? sinkOf(W).solid : W.solid;
  for (let u = 1.5; u < 49; u += 4.2) {
    const a = at(u, -3.7), b = at(u + 2.1, 3.7), ya = BLOCK_Y + 2.9, n = 9;
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const f = k / n, pt = [lerp(a[0], b[0], f), ya - Math.sin(Math.PI * f) * .55, lerp(a[1], b[1], f)];
      if (prev) beam(festoon, prev, pt, .018, C(W.NIGHT ? '#3b3b3b' : '#e9e4da'));
      if (k > 0 && k < n) {
        if (W.NIGHT) { festoon.add(P.ico, M(pt[0], pt[1] - .08, pt[2], .07, .07, .07), C('#fff3c4')); if(!W.walk)glow(W, pt[0], pt[1] - .08, pt[2], k % 3 ? '#ffd27a' : '#ff8fb0', 1.1, .8); }
        else { // bunting: a small double-sided pennant
          const fc = C(pick(['#e8473b', '#f2c14e', '#2fa59a', '#3c7fc0', '#f07f3c', '#ffffff'])), dx = (b[0] - a[0]) / 7.9 * .16, dz = (b[1] - a[1]) / 7.9 * .16;
          const l = [pt[0] - dx, pt[1], pt[2] - dz], r = [pt[0] + dx, pt[1], pt[2] + dz], tip = [pt[0], pt[1] - .32, pt[2]];
          festoon.tri(l, r, tip, fc); festoon.tri(r, l, tip, fc);
        }
      }
      prev = pt;
    }
  }
  if (!W.walk) for (let u = 3; u < 49; u += 6) { const [x, z] = at(u, 0); pool(W, x, z, 3, '#ffcc88', .4); }
  // market hall on the north-east block
  const b = W.market.find(k => k.kind === 'markethall');
  if (b) {
    const fr = frame(b.x, b.z, b.ang), w = b.w - 1.1, d = b.d - 1.5;
    const top = building(W, { x: b.x, z: b.z, ry: fr.ry, w, d, floors: 1, style: 'brick', tint: C('#e3c79a'), shop: true, shopTint: C('#d9b886'), roof: 'none', awning: ['#2fa59a', '#ffffff'], awningSides: [0] });
    if (W.walk) {
      // Seat the overhanging vault on a continuously closed fascia. An
      // upward street sightline must not see daylight through the eave.
      W.overhead.add(P.box, M(b.x, top - .093, b.z, w + .304, .103, d + .404, fr.ry), C('#406e65'));
    }
    vault(W.solid, fr, 0, 0, w + .3, d / 2 + .2, .7, top, C('#6fa596'), C('#5f9486'), C(W.walk ? '#6c907e' : '#e3c79a'), 14, W.walk);
    vault(W.solid, fr, 0, 0, w * .7, d / 6, .9, top + (d / 2) * .7 - .1, C('#9fd0c4'), C('#8cc2b4'), C(W.walk ? '#86ac9a' : '#e3c79a'), 8, W.walk);
    const [sx, sz] = fr.p(0, d / 2 + .06);
    sign(W, { text: 'MARKET', x: sx, y: top - .08, z: sz, ry: fr.ry, h: .62, style: 'board', bg: '#2fa59a', fg: '#ffffff', glow: '#6ff5e6' });
    W.marketHall = { x: b.x, z: b.z, top: top + d / 2 * .7 };
  }
}

/* ---- The Docks */
// Map units are 3 m in street view. Keep the old stock geometry for ship
// deck dressing; only the quay slots carry the new ISO-sized transforms.
const CONTAINER_STOCK = [1.50, .64, .62]; // model-local length, height, width
const QUAY_CONTAINER = { long: 12.192/3, short: 6.058/3, height: 2.591/3, width: 2.438/3 };
function quayContainers(W, colours) {
  const { short, long, height, width } = QUAY_CONTAINER, [a,b,c] = CONTAINER_STOCK;
  const columns = [-3.76,-2.60,-1.44,-.28,.88,2.04,3.20,4.36,7.62,8.78,9.94,11.10,12.26,13.42,15.68,16.84,18,19.16,20.32];
  const colour = n => colours[(n + colours.length) % colours.length];
  const put = (x,z,length,ry,n,tag,seed) => {
    for (let k=0;k<n;k++) addInst(W,'containers',{
      x, z, y:LAND_Y+k*height, s:1, sx:length/a, sy:height/b, sz:width/c, ry, color:colour(seed+k*3),
      quay:true, quayLivery:tag && n===1
    });
  };
  // Broad central aisle around the existing lighting posts. The gaps at
  // x=6.4 and x=14.4 still cross both rows. None reach the 51.54 promenade.
  columns.forEach((x,i)=>{
    put(x,41,short,Math.PI/2, i<5 ? 1 : i%7===2 ? 2 : 1, true, i*3+1);
    if (i>=4 && i<=13) put(x,46.13,short,Math.PI/2, i%5===2?3:1+i%2, false, i*7);
  });
  // Long units use their own two rear end bays, one/ two levels, not
  // stretched across the pedestrian gaps or propped on short containers.
  put(-1.74,46.13,long,0,2,false,0);
  put(18.00,46.13,long,0,2,false,7);
}
function docks(W) {
  const area = [[-21, 53], [23, 53], [23, 23.2], [-7, 23.2], [-21, 37.5]];
  occupy(W, 'poly', area);
  W.paint.push((c, X, Y, S, path, line, pavement) => {
    path(area); c.fillStyle = W.walk ? '#a8a69f' : '#cdc6b8'; c.fill(); c.save(); path(area); c.clip();
    if (W.walk) {
      // Slightly different pour tones between slab joints; no coloured aggregate.
      const pours = ['#a5a39c', '#a7a49d', '#a9a7a0', '#aaa8a1', '#a6a49e'];
      for (let x = -22; x < 24; x += 3) for (let z = 23; z < 54; z += 3) {
        c.fillStyle = pours[Math.floor(hash2(x, z) * pours.length)];
        c.fillRect(X(x), Y(z), 3 * S, 3 * S);
      }
    }
    c.strokeStyle = 'rgba(120,112,100,.25)'; c.lineWidth = .06 * S;
    for (let x = -22; x < 24; x += 3) { c.beginPath(); c.moveTo(X(x), Y(22)); c.lineTo(X(x), Y(54)); c.stroke(); }
    for (let z = 23; z < 54; z += 3) { c.beginPath(); c.moveTo(X(-22), Y(z)); c.lineTo(X(24), Y(z)); c.stroke(); }
    line([[-21, 48.6], [23, 48.6]], .12, '#6a6258'); line([[-21, 52.2], [23, 52.2]], .12, '#6a6258');
    // Paint the bay limits, not yellow bars through the new pedestrian aisles.
    for (const [left,right] of [[-4.29,4.88],[7.08,13.96],[15.12,20.85]]) {
      for (const [near,far] of [[39.82,42.17],[44.96,47.31]]) {
        line([[left,near],[right,near]],.094,'#d5b354');
        line([[left,far],[right,far]],.094,'#d5b354');
        for (const x of [left,right]) line([[x,near],[x,far]],.094,'#d5b354');
      }
    }
    line([[-6, 36.5], [21, 36.5]], .16, '#f2c14e', [1, .8]);
    if(W.walk){
      // Public quay walkway, clear of loading lanes, bollards and the
      // hangar axis. Flat pavers are not a new collision wall.
      line([[-20.5,51.54],[22.6,51.54]],.92,pavement.coastwalk);
      line([[-20.5,51.05],[22.6,51.05]],.085,'#a89981');
    }
    c.restore();
  });
  const ccol = ['#c8452f', '#2f6fa3', '#e2a33a', '#3d8c6c', '#8c3b2f', '#e1ddd3', '#4a5a78', '#b85c2a', '#2b7f8f', '#d9603b'];
  // Advance exactly the old random sequence so the port change cannot
  // reshuffle later landmarks or props in the shared original map.
  for (let x = -3.6; x < 20.6; x += .8) {
    if (Math.abs(x - 6.4) < .5 || Math.abs(x - 14.4) < .5) continue;
    for (let row=0;row<4;row++) { const h=rint(0,3); for (let k=0;k<h;k++) pick(ccol); }
  }
  quayContainers(W, ccol);
  // Keep the stock random draws for later landmarks even when the approved quay replaces these batches.
  const mooring = W.harbor ? { NIGHT: W.NIGHT, solid: new Batch(), glowSolid: new Batch(),
    glow: { p: [], c: [], s: [], ph: [] }, inst: {} } : W;
  for (const cx of [-1, 11]) crane(mooring, cx);
  cargoShip(mooring, 5, 56.4);
  addInst(W, 'tugs', { x: 24, y: 0, z: 59, s: 1, ry: -2.6 }); addInst(W, 'tugs', { x: -16, y: 0, z: 57, s: 1, ry: .4 });
  // bollards and quay lamps
  for (let x = -19; x < 22; x += 2.6) W.solid.add(P.cyl8, M(x, LAND_Y, 52.6, .14, .32, .14), C('#2f3339'));
  for (let x = -18; x < 22; x += 10) { lamp(W, x, LAND_Y, 52.2, Math.PI); pool(W, x, 56.5, .5, '#ffb455', .32, .02, 5); }
  for (const [mx, mz] of [[-2.4, 42.6], [7.2, 42.6], [17.2, 42.6], [4, 33.6]]) {
    rod(W.solid, [mx, LAND_Y, mz], [mx, LAND_Y + 7.2, mz], .09, C('#7d848e'));
    W.solid.add(P.box, M(mx, LAND_Y + 7.2, mz, 1.3, .16, .5), C('#5b626c'));
    for (const dx of [-.45, 0, .45]) glow(W, mx + dx, LAND_Y + 7.05, mz, '#ffb45a', 1.5, .95);
    if (!W.walk) pool(W, mx, mz, 7, '#ff8a1e', .3, LAND_Y + .01);
    else if (W.NIGHT) (W.dockPools ||= []).push({ x:mx, z:mz, r:5.6, y:LAND_Y + .01, c:CS('#e7e4dc') });
  }
  for (const cx of [-1, 11]) { if (!W.walk) pool(W, cx, 50.4, 3, '#cfe0ff', .28, LAND_Y + .01); pool(W, cx, 56.5, 3.2, '#cfe0ff', .2, 1.75); }
  pool(W, -13.6, 57.5, 2.2, '#ffa040', .3, .02, 3);
  // Dockside Hangar (barrel vault, doors open to the south)
  const hx = -13.6, hz = 45.4, hl = 11.2, hw = 9.6, hfr = frame(hx, hz, Math.PI / 2);
  for (const sx of [-1, 1]) W.solid.add(P.box, M(hx + sx * (hw / 2 - .1), LAND_Y, hz, .2, 1.4, hl), C('#7b8b96'), { ao: .3 });
  const canopy=W.walk?W.overhead:W.solid;
  vault(canopy, hfr, 0, 0, hl, hw / 2, .82, LAND_Y + 1.4, C('#9fb1bd'), C('#8b9eab'), C('#8296a4'), 14);
  for (let k = -2; k <= 2; k++) { const zz = hz + k * hl / 5; canopy.add(P.box, M(hx, LAND_Y + 1.4 + hw / 2 * .82 - .05, zz, .5, .18, .25), C('#6f7f8b')); }
  // front gable: doors and sign
  const fz = hz + hl / 2 + .02;
  if (!W.walk) litQuad(W, [hx - 2.6, LAND_Y, fz], [hx + 2.6, LAND_Y, fz], [hx + 2.6, LAND_Y + 3.2, fz], [hx - 2.6, LAND_Y + 3.2, fz], [0, 0, 1], '#ffb35c', '#1c2028');
  for (const sx of [-1, 1]) W.solid.add(P.box, M(hx + sx * 3.6, LAND_Y, fz + .12, 2.2, 3.4, .14), C('#c8452f'));
  kaiOutdoor(W,'drink','docks',hx-3.77,LAND_Y+1.19,fz+.205,1.53,1.15);
  sign(W, { text: 'DOCKSIDE HANGAR', x: hx, y: LAND_Y + 4.75, z: fz + .05, ry: 0, h: .75, style: 'board', bg: '#1d2430', fg: '#f4c152', glow: '#ff4fa0', board: .1 });
  if (!W.walk) pool(W, hx, fz + 2.8, 5.2, '#ffb066', .75, LAND_Y + .01, 1.2);
  glow(W, hx, LAND_Y + 1.8, fz + .3, '#ffb35c', 7, .5);
  for (let k = 0; k < 14; k++) addInst(W, 'people', { x: hx + rnd(-3, 3), y: LAND_Y, z: fz + rnd(.6, 3.2), s: 1, color: pick(PAL.car) });
  W.hangar = { x: hx, z: hz, top: LAND_Y + 1.4 + hw / 2 * .82 };
  // warehouses
  const wh = [[-.5, 29.2, 11.5, 7.6, '#3f7f8d', '#b4523a'], [11.2, 29.4, 7.4, 8, '#c9a15c', '#8a929b']];
  for (const [x, z, w, d, wall, roof] of wh) {
    building(W, { x, z, ry: 0, w, d, floors: 2, style: 'industrial', tint: C(wall), roof: 'gable', roofColor: C(roof), roofH: 1.6, y0: LAND_Y });
    for (let k = -1; k <= 1; k++) W.solid.add(P.box, M(x + k * w / 3.2, LAND_Y, z + d / 2 + .02, 1.6, 2, .1), C('#5d6670'));
  }
  // The Basement: brick shed with a lit stairwell down
  const bx = 19.6, bz = 28.4;
  building(W, { x: bx, z: bz, ry: 0, w: 4.6, d: 5.2, floors: 2, style: 'brick', tint: C('#7e3a31'), roofColor: C('#5c5751'), y0: LAND_Y, parapetColor: C('#5c2c26') });
  const sz0 = bz + 2.65;
  W.solid.add(P.box, M(bx, LAND_Y - .02, sz0 + 1.2, 2.4, .05, 2.4), C('#15171b'));
  for (let k = 0; k < 5; k++) W.solid.add(P.box, M(bx, LAND_Y - .02 - k * .02, sz0 + .3 + k * .42, 2.0, .06, .3), C(k % 2 ? '#3a3d44' : '#4a4e56'));
  for (const sx of [-1.2, 1.2]) { beam(W.solid, [bx + sx, LAND_Y + .5, sz0], [bx + sx, LAND_Y + .5, sz0 + 2.4], .05, C('#2a2d33')); for (let k = 0; k < 4; k++) beam(W.solid, [bx + sx, LAND_Y, sz0 + k * .8], [bx + sx, LAND_Y + .5, sz0 + k * .8], .04, C('#2a2d33')); }
  W.solid.add(P.box, M(bx, LAND_Y, sz0 + 2.42, 2.4, .08, .08), C('#2a2d33'));
  litQuad(W, [bx - .55, LAND_Y, sz0 + .01], [bx + .55, LAND_Y, sz0 + .01], [bx + .55, LAND_Y + 1.4, sz0 + .01], [bx - .55, LAND_Y + 1.4, sz0 + .01], [0, 0, 1], '#ff2d40', '#8e1d27');
  sign(W, { text: 'THE BASEMENT', x: bx, y: LAND_Y + 3.3, z: sz0 + .04, ry: 0, h: .7, style: 'letters', fg: '#ff3b4e', glow: '#ff2d55', outline: 'rgba(40,10,14,.95)' });
  neon(W, [[bx - 1.9, LAND_Y + 1.75, sz0 + .1], [bx + 1.9, LAND_Y + 1.75, sz0 + .1]], '#ff2d55', .07, .7);
  pool(W, bx, sz0 + 1.4, 3.2, '#ff3050', .8, LAND_Y + .01); glow(W, bx, LAND_Y + .9, sz0 + .5, '#ff2d40', 3.5, .6);
  for (let k = 0; k < 7; k++) addInst(W, 'people', { x: bx + 1.8 + k * .5, y: LAND_Y, z: sz0 + 3 + rnd(-.2, .2), s: 1, color: pick(PAL.car) });
  W.basement = { x: bx, z: bz, top: LAND_Y + 2 * FLOOR + .3 };
}
function crane(W, cx) {
  const y0 = LAND_Y, red = C('#e8573a'), white = C('#f3f1ea'), dark = C('#3a3f48'), H = 8.2, zA = 48.6, zB = 52.2;
  for (const sx of [-1.3, 1.3]) for (const z of [zA, zB]) beam(W.solid, [cx + sx, y0, z], [cx + sx * .9, y0 + H, z], .32, red);
  for (const z of [zA, zB]) beam(W.solid, [cx - 1.3, y0 + H * .45, z], [cx + 1.3, y0 + H * .45, z], .26, red);
  for (const sx of [-1.2, 1.2]) beam(W.solid, [cx + sx, y0 + H * .45, zA], [cx + sx, y0 + H * .45, zB], .22, red);
  W.solid.add(P.box, M(cx, y0 + H, (zA + zB) / 2, 2.6, .5, 4.2), white);
  W.solid.add(P.box, M(cx, y0 + H + .5, zA + .6, 1.8, 1.1, 1.8), white);
  W.solid.add(P.box, M(cx, y0 + H + .5, zA + 1.52, 1.4, .3, .04), C('#33445a'));
  beam(W.solid, [cx, y0 + H + .25, zA - 3.5], [cx, y0 + H + .25, zB + 12], .55, red, .4);
  beam(W.solid, [cx, y0 + H + 2.6, zB - .6], [cx, y0 + H + .4, zB + 11], .1, dark);
  beam(W.solid, [cx, y0 + H + 2.6, zB - .6], [cx, y0 + H + .4, zA - 3.2], .1, dark);
  beam(W.solid, [cx, y0 + H + .4, zB - .6], [cx, y0 + H + 2.7, zB - .6], .22, red);
  W.solid.add(P.box, M(cx, y0 + H - .1, zB + 6, .8, .4, 1), dark);
  beam(W.solid, [cx, y0 + H - .1, zB + 6], [cx, y0 + 3.2, zB + 6], .03, dark);
  glow(W, cx, y0 + H + 2.75, zB - .6, '#ff3b30', 1.2, 1);
}
function cargoShip(W, x, z) {
  const L = 25, Bm = 4.4, B = W.solid, hull = C('#2d4466'), red = C('#b8402f');
  const st = [[-L / 2, .92], [-L / 2 + 2, 1], [L / 2 - 4, 1], [L / 2 - 1.2, .55], [L / 2, .08]];
  const sec = (sx, k, y) => [x + sx, y, z + k * Bm / 2];
  for (let i = 0; i < st.length - 1; i++) {
    const [x0, w0] = st[i], [x1, w1] = st[i + 1];
    for (const side of [-1, 1]) {
      B.quadF(sec(x0, side * w0 * .8, -.8), sec(x1, side * w1 * .8, -.8), sec(x1, side * w1, .35), sec(x0, side * w0, .35), red, red, [0, 0, side]);
      B.quadF(sec(x0, side * w0, .35), sec(x1, side * w1, .35), sec(x1, side * w1, 1.7), sec(x0, side * w0, 1.7), hull, hull, [0, 0, side]);
      B.quadF(sec(x0, side * w0, 1.55), sec(x1, side * w1, 1.55), sec(x1, side * w1, 1.72), sec(x0, side * w0, 1.72), C('#f2efe6'), C('#f2efe6'), [0, 0, side]);
    }
    B.quadF(sec(x0, -w0, 1.7), sec(x1, -w1, 1.7), sec(x1, w1, 1.7), sec(x0, w0, 1.7), C('#7a3a30'), C('#7a3a30'), [0, 1, 0]);
  }
  B.quadF(sec(-L / 2, -.92, -.8), sec(-L / 2, .92, -.8), sec(-L / 2, .92, 1.7), sec(-L / 2, -.92, 1.7), hull, hull, [-1, 0, 0]);
  // superstructure aft
  const ax = x - L / 2 + 2.4;
  B.add(P.box, M(ax, 1.7, z, 2.8, 3.2, 3.6), C('#f4f2ec'), { ao: .15 });
  B.add(P.box, M(ax, 4.9, z, 3.2, .3, 4.4), C('#f4f2ec'));
  for (let f = 0; f < 3; f++) litQuad(W, [ax + 1.41, 2.2 + f, z - 1.6], [ax + 1.41, 2.2 + f, z + 1.6], [ax + 1.41, 2.6 + f, z + 1.6], [ax + 1.41, 2.6 + f, z - 1.6], [1, 0, 0], '#ffe1a8');
  B.add(P.cyl12, M(ax - .8, 4.9, z, .55, 1.6, .55), C('#e8473b'));
  B.add(P.cyl12, M(ax - .8, 6.1, z, .58, .25, .58), C('#1d2430'));
  // deck containers
  const ccol = ['#c8452f', '#2f6fa3', '#e2a33a', '#3d8c6c', '#e1ddd3', '#4a5a78', '#2b7f8f'];
  for (let cx = ax + 2.4; cx < x + L / 2 - 4.5; cx += 1.6) { const h0 = rint(1, 3); for (let k = -2; k <= 2; k++) { const h = Math.max(1, h0 - (Math.abs(k) === 2 ? 1 : 0)); for (let j = 0; j < h; j++) addInst(W, 'containers', { x: cx, y: 1.7 + j * .66, z: z + k * .68, s: 1, ry: 0, color: pick(ccol) }); } }
  glow(W, x + L / 2 - .5, 3, z, '#ff3b30', 1, 1); glow(W, ax, 6.8, z, '#ffffff', 1, 1);
}

/* ---- Downtown landmarks: Boxing Club, City Sports Hall and field, plaza */
function downtownLandmarks(W) {
  const fr0 = frame(0, 0, -Math.atan2(QU[1], QU[0])), ryD = fr0.ry, side = ryD + Math.PI / 2; // local +x faces the camera
  const bc = W.downtown.find(b => b.kind === 'boxingclub');
  if (bc) {
    const fr = frame(bc.x, bc.z, bc.ang), w = 7.4, d = 8, [x, z] = fr.p(bc.w / 2 - .6 - w / 2, 0);
    const top = building(W, { x, z, ry: fr.ry, w, d, floors: 4, style: 'brick', tint: C('#d6b99a'), shop: true, shopTint: C('#7d2730'), roofColor: C('#a9a397'), parapetColor: C('#7d2730') });
    const g = frame(x, z, fr.ry);
    // marquee canopy on the camera side (+x)
    const p = (lx, ly, lz) => { const q = g.p(lx, lz); return [q[0], ly, q[1]]; };
    W.solid.add(P.box, M(...p(w / 2 + .7, BLOCK_Y + 1.25, 0), 1.4, .32, 3.6, fr.ry), C('#b5202d'));
    W.solid.add(P.box, M(...p(w / 2 + 1.38, BLOCK_Y + 1.2, 0), .06, .42, 3.7, fr.ry), C('#f4c152'));
    for (let k = -4; k <= 4; k++) glow(W, ...p(w / 2 + 1.45, BLOCK_Y + 1.35, k * .42), '#ffe08a', .9, .9);
    for (const sz of [-1.6, 1.6]) beam(W.solid, p(w / 2 + 1.3, BLOCK_Y, sz), p(w / 2 + 1.3, BLOCK_Y + 1.25, sz), .07, C('#2a2d33'));
    { const q = p(w / 2 + .05, 0, 0); sign(W, { text: 'BOXING CLUB', x: q[0], y: top + 1.15, z: q[2], ry: side, h: .95, style: 'letters', fg: '#f4c152', glow: '#ff3344' }); }
    for (const sz of [-1.6, 1.6]) { const q = p(w / 2 + .02, 0, sz); beam(W.solid, [q[0], top, q[2]], [q[0], top + .25, q[2]], .08, C('#30353d')); }
    { const q = p(w / 2 - .5, 0, d / 2 + .05); sign(W, { text: 'BOXING', x: q[0], y: top - .2, z: q[2], ry: fr.ry, h: 3.4, style: 'blade', bg: '#c41f2e', fg: '#ffffff', glow: '#ff4455', board: .2 }); }
    // banners
    for (const sz of [-2.6, 2.6]) { const q = p(w / 2 + .03, 0, sz); W.solid.quadF([q[0], top - .4, q[2] - .35], [q[0], top - .4, q[2] + .35], [q[0], top - 2.4, q[2] + .35], [q[0], top - 2.4, q[2] - .35], C('#c41f2e'), C('#c41f2e'), [Math.sin(side), 0, Math.cos(side)]); }
    W.boxingClub = { x, z, top };
    // smaller neighbour on the rest of the block
    const [nx, nz] = fr.p(-bc.w / 2 + .6 + 1.6, 0);
    building(W, { x: nx, z: nz, ry: fr.ry, w: 3, d: 8, floors: 3, style: 'apartment', tint: C('#efe6d6'), shop: true, shopTint: C('#e9e2d6'), roofColor: C(PAL.roofFlat) });
    for (let k = 0; k < 10; k++) { const q = p(w / 2 + rnd(1.6, 2.6), BLOCK_Y, rnd(-2, 2)); addInst(W, 'people', { x: q[0], y: BLOCK_Y, z: q[2], s: 1, color: pick(PAL.car) }); }
  }
  const sh = W.downtown.find(b => b.kind === 'sportshall');
  if (sh) {
    const fr = frame(sh.x, sh.z, sh.ang), w = sh.w - 1.4, d = sh.d - 2;
    const top = building(W, { x: sh.x, z: sh.z, ry: fr.ry, w, d, floors: 2, style: 'office', tint: C('#f2f4f6'), roof: 'none' });
    vault(W.solid, fr, 0, 0, w + .4, d / 2 + .3, .45, top, C('#e7eaee'), C('#d9dee4'), C('#f2f4f6'), 14);
    vault(W.solid, fr, 0, 0, w + .45, .8, .3, top + (d / 2) * .45 - .06, C('#e11d2e'), C('#c81a29'), C('#e11d2e'), 6);
    const g = frame(sh.x, sh.z, fr.ry), q = g.p(w / 2 + .32, 0);
    sign(W, { text: 'CITY SPORTS HALL', x: q[0], y: top - .1, z: q[1], ry: side, h: .6, style: 'board', bg: '#1d4f91', fg: '#ffffff', glow: '#7cc4ff' });
    const [ax,az]=g.p(w/2+.184,Math.min(2.7,d*.29));
    kaiOutdoor(W,'training','sports-hall',ax,top-1.01,az,1.58,1.18,fr.ry+Math.PI/2);
    W.sportsHall = { x: sh.x, z: sh.z, top: top + d / 2 * .45 };
  }
  const fl = W.downtown.find(b => b.kind === 'field');
  if (fl) {
    const fr = frame(fl.x, fl.z, fl.ang);
    W.paint.push((c, X, Y, S) => {
      c.save(); c.translate(X(fl.x), Y(fl.z)); c.rotate(-fl.ang);
      const rr = (w, h, r, col) => { roundRectPath(c, -w / 2 * S, -h / 2 * S, w * S, h * S, r * S); c.fillStyle = col; c.fill(); };
      rr(fl.w - .6, fl.d - .6, 1, '#c95a43'); rr(fl.w - 2.4, fl.d - 2.4, 2.4, '#6fbf58');
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = .08 * S; for (const k of [.45, .9, 1.35]) { roundRectPath(c, (-(fl.w - .6) / 2 + k) * S, (-(fl.d - .6) / 2 + k) * S, (fl.w - .6 - 2 * k) * S, (fl.d - .6 - 2 * k) * S, (1 + k) * S); c.stroke(); }
      c.strokeRect(-(fl.w - 3.4) / 2 * S, -(fl.d - 3.4) / 2 * S, (fl.w - 3.4) * S, (fl.d - 3.4) * S); c.beginPath(); c.moveTo(0, -(fl.d - 3.4) / 2 * S); c.lineTo(0, (fl.d - 3.4) / 2 * S); c.stroke();
      c.beginPath(); c.arc(0, 0, .9 * S, 0, TAU); c.stroke();
      for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#6fbf58' : '#64b04f'; c.fillRect((-(fl.w - 3.4) / 2 + k * (fl.w - 3.4) / 8) * S, -(fl.d - 3.4) / 2 * S + 1, (fl.w - 3.4) / 8 * S, (fl.d - 3.4) * S - 2); }
      c.restore();
    });
    for (let k = 0; k < 3; k++) { const q = fr.p(-fl.w / 2 + .2, 0); W.solid.add(P.box, M(q[0], BLOCK_Y + k * .25, q[1], 1.4 - k * .4, .25, fl.d - 3, fr.ry, 0, 0), C(k % 2 ? '#e11d2e' : '#f4f4f4')); }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const q = fr.p(sx * (fl.w / 2 - .5), sz * (fl.d / 2 - .5)); rod(W.solid, [q[0], BLOCK_Y, q[1]], [q[0], BLOCK_Y + 4.5, q[1]], .06, C('#9aa3ad')); W.solid.add(P.box, M(q[0], BLOCK_Y + 4.5, q[1], .7, .4, .2, fr.ry), C('#e9edf1')); glow(W, q[0], BLOCK_Y + 4.7, q[1], '#eaf4ff', 2.2, .8); }
    pool(W, fl.x, fl.z, 5.5, '#dfeeff', .45);
  }
  const pz = W.downtown.find(b => b.kind === 'plaza');
  if (pz) {
    const fr = frame(pz.x, pz.z, pz.ang);
    W.paint.push((c, X, Y, S, path) => { path(pz.pts); c.fillStyle = '#eee5d5'; c.fill(); c.save(); c.translate(X(pz.x), Y(pz.z)); for (let r = 1.4; r < 6; r += 1.2) { c.beginPath(); c.arc(0, 0, r * S, 0, TAU); c.strokeStyle = 'rgba(180,150,120,.35)'; c.lineWidth = .1 * S; c.stroke(); } c.restore(); });
    W.solid.add(P.cyl20, M(pz.x, BLOCK_Y, pz.z, 2.2, .3, 2.2), C('#e4d9c4')); W.solid.add(P.cyl20, M(pz.x, BLOCK_Y + .3, pz.z, 1.95, .02, 1.95), C('#6fd0e0'));
    // golden glove sculpture on a plinth
    W.solid.add(P.box, M(pz.x, BLOCK_Y, pz.z, .9, 1.1, .9, fr.ry), C('#2f3540'));
    gloveGold(W, pz.x, BLOCK_Y + 2.45, pz.z, fr.ry);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; addInst(W, 'palms', { x: pz.x + Math.cos(a) * 4.2, y: BLOCK_Y, z: pz.z + Math.sin(a) * 4.2, s: rnd(.85, 1) }); }
    for (let k = 0; k < 16; k++) { const a = rnd(0, TAU), r = rnd(2.8, 5); addInst(W, 'people', { x: pz.x + Math.cos(a) * r, y: BLOCK_Y, z: pz.z + Math.sin(a) * r, s: 1, color: pick(PAL.car) }); }
    // Keep the radial walkways and the golden glove open, planting only the corners.
    for (const [sx, sz] of [[-1,-1], [1,-1], [-1,1], [1,1]]) {
      const [x, z] = fr.p(sx * (pz.w / 2 - 1.55), sz * (pz.d / 2 - 1.55));
      if (W.inst.palms.some(p => Math.hypot(p.x - x, p.z - z) < 1.65)) continue;
      addInst(W, 'trees', { x, y: BLOCK_Y, z, s: sx === sz ? 1.02 : .92, sy: sx === sz ? .88 : 1.07, ry: 1 + .7 * sx + .3 * sz, color: '#77974e' });
    }
    pool(W, pz.x, pz.z, 4, '#ffe2a8', .5); glow(W, pz.x, BLOCK_Y + 1.8, pz.z, '#ffd36a', 3, .5);
  }
}
function gloveGold(W, x, y, z, ry) {
  const gold = C('#f4c152'), goldD = C('#c9952f'), f = frame(x, z, ry);
  W.solid.add(P.cyl12, M(x, y - 1.35, z, .36, .5, .36), C('#f6f2ea'));
  W.solid.add(P.sph, M(x, y - .3, z, .55, .72, .48, ry), gold);
  W.solid.add(P.sph, M(...(() => { const q = f.p(-.42, .2); return [q[0], y - .25, q[1]]; })(), .18, .34, .18, ry, 0, -.3), goldD);
}

/* ---- Harbor Dome on its island platform, with a bridge */
function harborDome(W) {
  const { x, z, r, bx, bz } = DOME, top = LAND_Y + .45;
  W.waterDiscs = W.waterDiscs || []; W.waterDiscs.push([x, z, r + .1]);
  W.solid.add(P.cyl20, M(x, -1.6, z, r, top + 1.6, r), C('#b8b0a2'), { ao: .2 });
  W.solid.add(P.cyl20, M(x, top, z, r - .2, .06, r - .2), C('#e8e0d0'));
  W.solid.add(P.cyl20, M(x, top, z, r * .99, .22, r * .99), C('#f2ece0'));
  // dome: white ribbed shell, glass drum, gold crown
  const R2 = 6.6, yb = top + .3;
  W.solid.add(P.cyl20, M(x, yb, z, R2 + .15, 1.25, R2 + .15), C('#dfe5ea'));
  for (let k = 0; k < 20; k++) { const a = (k + .5) / 20 * TAU; litQuad(W, [x + Math.cos(a - .12) * (R2 + .17), yb + .25, z + Math.sin(a - .12) * (R2 + .17)], [x + Math.cos(a + .12) * (R2 + .17), yb + .25, z + Math.sin(a + .12) * (R2 + .17)], [x + Math.cos(a + .12) * (R2 + .17), yb + 1.05, z + Math.sin(a + .12) * (R2 + .17)], [x + Math.cos(a - .12) * (R2 + .17), yb + 1.05, z + Math.sin(a - .12) * (R2 + .17)], [Math.cos(a), 0, Math.sin(a)], '#9fe6ff', '#3d6f8f'); }
  W.solid.add(P.hemi, M(x, yb + 1.25, z, R2, R2 * .62, R2), C('#f7f8f8'));
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; const pts = []; for (let j = 0; j <= 8; j++) { const t = j / 8 * Math.PI / 2; pts.push([x + Math.cos(a) * Math.cos(t) * (R2 + .04), yb + 1.25 + Math.sin(t) * R2 * .62 + .03, z + Math.sin(a) * Math.cos(t) * (R2 + .04)]); } for (let j = 0; j < 8; j++) beam(W.solid, pts[j], pts[j + 1], .16, C('#cfd6dd')); }
  W.solid.add(P.cyl12, M(x, yb + 1.25 + R2 * .62 - .15, z, 1, .45, 1), C('#f4c152'));
  W.solid.add(P.cone12, M(x, yb + 1.25 + R2 * .62 + .3, z, .5, .9, .5), C('#f4c152'));
  glow(W, x, yb + 1.25 + R2 * .62 + 1.1, z, '#ffe08a', 2.4, 1);
  // sign band facing the camera
  const ang = .24, sx = x + Math.sin(ang) * (R2 + .5), sz = z + Math.cos(ang) * (R2 + .5);
  sign(W, { text: 'HARBOR DOME', x: sx, y: yb + 2.75, z: sz, ry: ang, h: 1.25, style: 'board', bg: '#1d4f91', fg: '#ffffff', glow: '#5fd0ff', board: .14 });
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; lamp(W, x + Math.cos(a) * (r - .7), top + .22, z + Math.sin(a) * (r - .7), -a + Math.PI / 2); }
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + .3; if (Math.abs(Math.atan2(Math.sin(a - (Math.PI / 2 - ang)), Math.cos(a - (Math.PI / 2 - ang)))) < .7) continue; addInst(W, 'palms', { x: x + Math.cos(a) * (r - 1.4), y: top + .22, z: z + Math.sin(a) * (r - 1.4), s: .9 }); }
  if (W.NIGHT) for (let k = 0; k < 28; k++) { const a = k / 28 * TAU; glow(W, x + Math.cos(a) * (R2 + .3), yb + 1.3, z + Math.sin(a) * (R2 + .3), '#7fe3ff', 1.2, .8); }
  // bridge from the quay
  const dx = x - bx, dz = z - bz, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, len = L - r + .4, ry = Math.atan2(ux, uz);
  const deckY = W.walk ? .7 : 1.15, mid = [bx + ux * len / 2, bz + uz * len / 2]; // free walk: the deck meets the platform level
  (W.boatNoGoSpans ||= []).push([[bx,bz],[bx+ux*(len+.3),bz+uz*(len+.3)],1.7]);
  W.solid.add(P.box, M(mid[0], deckY, mid[1], 3.2, .35, len + .6, ry), C('#e9e3d6'));
  W.solid.add(P.box, M(mid[0], deckY + .35, mid[1], 2.4, .02, len + .6, ry), C(PAL.asphalt));
  for (const s of [-1.5, 1.5]) W.solid.add(P.box, M(mid[0] + Math.cos(ry) * s, deckY + .35, mid[1] - Math.sin(ry) * s, .14, .4, len + .6, ry), C('#f4f1ea'));
  if (W.walk) { // street level (free walk): a ramp from the quay up to the deck, so the dome can be reached on foot
    const a = [bx - ux * 4.2, bz - uz * 4.2], b = [bx + ux * .1, bz + uz * .1], nx = -uz * 1.2, nz = ux * 1.2, top = deckY + .37;
    W.solid.quadF([a[0] - nx, LAND_Y, a[1] - nz], [b[0] - nx, top, b[1] - nz], [b[0] + nx, top, b[1] + nz], [a[0] + nx, LAND_Y, a[1] + nz], C(PAL.asphalt), C(PAL.asphalt), [0, 1, 0]);
    for (const s of [-1, 1]) W.solid.quadF([a[0] + nx * s, LAND_Y - .2, a[1] + nz * s], [b[0] + nx * s, top - .2, b[1] + nz * s], [b[0] + nx * s, top, b[1] + nz * s], [a[0] + nx * s, LAND_Y, a[1] + nz * s], C('#e9e3d6'), C('#e9e3d6'), [nx * s, 0, nz * s]);
  }
  for (let k = 1; k < 4; k++) { const f = k / 4, px = bx + ux * len * f, pz = bz + uz * len * f; W.solid.add(P.box, M(px, -1, pz, 2.6, deckY + 1, .8, ry), C('#d6cfc1')); }
  for (let k = 0; k <= 4; k++) { const f = k / 4, px = bx + ux * len * f, pz = bz + uz * len * f; lamp(W, px + Math.cos(ry) * 1.35, deckY + .35, pz - Math.sin(ry) * 1.35, ry + Math.PI / 2); }
  W.dome = { x, z, top: yb + 1.25 + R2 * .62 + 1.2 };
}

/* ---- Glory Hill with the Championship Arena */
let HILL_ROAD = null;
function hillProfile(r) { return LAND_Y + HILL.h * Math.pow(1 - sstep(HILL.top, HILL.r, r), 1.15); }
function hillRoad() {
  if (HILL_ROAD) return HILL_ROAD;
  const pts = [], th0 = .3 * Math.PI, dth = -1.62 * Math.PI, n = 150;
  for (let i = 0; i <= n; i++) { const s = i / n, r = lerp(HILL.r + 1.2, HILL.top + .4, Math.pow(s, .92)), a = th0 + dth * s; pts.push([HILL.x + Math.cos(a) * r, hillProfile(r) + .04, HILL.z + Math.sin(a) * r]); }
  return (HILL_ROAD = pts);
}
function hillY(x, z) {
  const r = Math.hypot(x - HILL.x, z - HILL.z);
  let y = hillProfile(r) + (fbm(x * .15 + 3, z * .15) - .5) * 2.4 * sstep(HILL.top + .6, HILL.top + 3.2, r) * (1 - sstep(HILL.r - 4, HILL.r, r));
  const rd = hillRoad(); let best = 1e9, by = 0;
  for (let i = 0; i < rd.length - 1; i++) { const d = segDist(x, z, rd[i][0], rd[i][2], rd[i + 1][0], rd[i + 1][2]); if (d < best) { best = d; by = (rd[i][1] + rd[i + 1][1]) / 2; } }
  if (best < 3) y = lerp(by - .06, y, sstep(1.5, 3, best));
  return y;
}
function gloryHill(W) {
  const rings = [0, .1, .2, .3, .4, .45, .5]; for (let r = .52; r <= 1.0001; r += .025) rings.push(r); rings.push(1.04, 1.08);
  mound(W, HILL.x, HILL.z, HILL.r, HILL.h, {
    rings, seg: 120, height: (x, z) => hillY(x, z),
    color: (x, z, y, r) => { const t = clamp((y - LAND_Y) / HILL.h, 0, 1), n = fbm(x * .3, z * .3); const c = C('#74ad4c').lerp(C('#8cc35b'), t); if (r > HILL.top + 1 && r < HILL.r - 2 && n > .64) c.lerp(C('#a88f6e'), .55); return r >= HILL.r ? C(PAL.grass) : c; }
  });
  // road ribbon with dashes and lamps
  const rd = hillRoad(), asp = C(PAL.asphalt), edge = C('#eae6dc');
  for (let i = 0; i < rd.length - 1; i++) {
    const a = rd[i], b = rd[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), nx = -dz / l * 1.2, nz = dx / l * 1.2;
    const A1 = [a[0] - nx, a[1] + .02, a[2] - nz], A2 = [a[0] + nx, a[1] + .02, a[2] + nz], B1 = [b[0] - nx, b[1] + .02, b[2] - nz], B2 = [b[0] + nx, b[1] + .02, b[2] + nz];
    W.solid.quadF(A1, B1, B2, A2, asp, asp, [0, 1, 0]);
    for (const s of [-1, 1]) W.solid.quadF([a[0] + nx * s, a[1] + .02, a[2] + nz * s], [b[0] + nx * s, b[1] + .02, b[2] + nz * s], [b[0] + nx * s * 1.12, b[1] + .1, b[2] + nz * s * 1.12], [a[0] + nx * s * 1.12, a[1] + .1, a[2] + nz * s * 1.12], edge, edge, [0, 1, 0]);
    if (i % 2 === 0) W.marks.quadF([a[0] - nx * .05, a[1] + .04, a[2] - nz * .05], [lerp(a[0], b[0], .6) - nx * .05, lerp(a[1], b[1], .6) + .04, lerp(a[2], b[2], .6) - nz * .05], [lerp(a[0], b[0], .6) + nx * .05, lerp(a[1], b[1], .6) + .04, lerp(a[2], b[2], .6) + nz * .05], [a[0] + nx * .05, a[1] + .04, a[2] + nz * .05], C(PAL.line), C(PAL.line), [0, 1, 0]);
    if (i % 12 === 6) { const r0 = Math.hypot(a[0] - HILL.x, a[2] - HILL.z), ox = (a[0] - HILL.x) / r0, oz = (a[2] - HILL.z) / r0; lamp(W, a[0] + ox * 1.6, a[1], a[2] + oz * 1.6, Math.atan2(-ox, -oz)); }
  }
  occupy(W, 'disc', [HILL.x, HILL.z, HILL.r + .5]);
  // trees on the slopes
  for (let k = 0; k < 230; k++) {
    const a = rnd(0, TAU), r = rnd(HILL.top + 1.8, HILL.r - .6), x = HILL.x + Math.cos(a) * r, z = HILL.z + Math.sin(a) * r;
    let near = 1e9; for (let i = 0; i < rd.length; i += 3) near = Math.min(near, Math.hypot(rd[i][0] - x, rd[i][2] - z)); if (near < 2.6) continue;
    if (fbm(x * .2, z * .2) < .4 && chance(.6)) continue;
    addInst(W, chance(.55) ? 'pines' : 'trees', { x, y: hillY(x, z) - .05, z, s: rnd(.75, 1.15) });
  }
  stadium(W, HILL.x, HILL.z - .4, LAND_Y + HILL.h + .02);
}
function stadium(W, cx, cz, y0) {
  const A = 8.6, Bz = 7.0, N = 72, B = W.solid;
  // plaza on the hill top
  ellipseRing(B, cx, cz + .4, HILL.top + .15, HILL.top + .15, 1, 0, y0, y0, 48, (k) => C(k % 2 ? '#e6d9c2' : '#dfd1b8'));
  for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, r0 = A * 1.34, r1 = HILL.top - .3; W.marks.quadF([cx + Math.cos(a - .006) * r0, y0 + .015, cz + .4 + Math.sin(a - .006) * r0], [cx + Math.cos(a + .006) * r0, y0 + .015, cz + .4 + Math.sin(a + .006) * r0], [cx + Math.cos(a + .004) * r1, y0 + .015, cz + .4 + Math.sin(a + .004) * r1], [cx + Math.cos(a - .004) * r1, y0 + .015, cz + .4 + Math.sin(a - .004) * r1], C('#cbbb9f'), C('#cbbb9f'), [0, 1, 0]); }
  for (const a of [.35, 1.2, 1.95, 2.8, 3.6, 4.5, 5.4]) { const px = cx + Math.cos(a) * (HILL.top - 1.6), pz = cz + .4 + Math.sin(a) * (HILL.top - 1.6); if (Math.abs(a - Math.PI / 2) < .5) continue; B.add(P.cyl12, M(px, y0, pz, .95, .32, .95), C('#cfc2a8')); B.add(P.cyl12, M(px, y0 + .32, pz, .82, .02, .82), C('#6fae4c')); addInst(W, 'trees', { x: px, y: y0 + .3, z: pz, s: .7 }); }
  for (let k = 0; k < 12; k++) { const a = (k + .5) / 12 * TAU; lamp(W, cx + Math.cos(a) * (HILL.top - .4), y0, cz + .4 + Math.sin(a) * (HILL.top - .4), Math.atan2(-Math.cos(a), -Math.sin(a))); }
  ellipseRing(B, cx, cz, A, Bz, 1.32, 1.08, y0 + .01, y0 + .01, N, k => C(k % 6 < 3 ? '#d9cdb6' : '#e5dbc7'));
  // podium, facade and red band
  ellipseWall(B, cx, cz, A * 1.05, Bz * 1.05, y0, y0 + .5, N, () => C('#cfc6b6'));
  ellipseRing(B, cx, cz, A, Bz, 1.05, 1.0, y0 + .5, y0 + .5, N, () => C('#e8e2d6'));
  const gate = k => { const a = (k + .5) / N * TAU; return Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < .22; };
  ellipseWall(B, cx, cz, A, Bz, y0 + .5, y0 + 2.5, N, k => gate(k) ? C('#20252e') : C(k % 2 ? '#f6f4ef' : '#e3dfd7'));
  ellipseWall(B, cx, cz, A * 1.006, Bz * 1.006, y0 + 2.5, y0 + 2.95, N, () => C('#e11d2e'));
  ellipseWall(B, cx, cz, A * 1.006, Bz * 1.006, y0 + 2.95, y0 + 3.08, N, () => C('#f4c152'));
  ellipseWall(B, cx, cz, A, Bz, y0 + 3.08, y0 + 3.5, N, () => C('#f6f4ef'));
  ellipseRing(B, cx, cz, A, Bz, 1.0, .96, y0 + 3.5, y0 + 3.5, N, () => C('#ffffff'));
  // stands: two tiers with sector colours
  const seat = (k, a) => { const s = Math.floor(((a / TAU) * 16 + .5)) % 16; return C(s === 4 ? '#f4c152' : s % 2 ? '#c92a35' : '#a8202b'); };
  ellipseRing(B, cx, cz, A, Bz, .96, .8, y0 + 3.45, y0 + 2.05, N, seat);
  ellipseWall(B, cx, cz, A * .8, Bz * .8, y0 + 1.7, y0 + 2.05, N, () => C('#e9e5dd'), true);
  ellipseRing(B, cx, cz, A, Bz, .79, .64, y0 + 1.7, y0 + .95, N, (k, a) => seat(k, a).lerp(C('#2a2f3a'), .35));
  ellipseWall(B, cx, cz, A * .64, Bz * .64, y0 + .8, y0 + .95, N, () => C('#f4f4f4'), true);
  if (!W.low) for (let k = 0; k < 520; k++) { // the crowd: specks of colour on both tiers
    const a = rnd(0, TAU), up = chance(.45), sc = up ? rnd(.81, .95) : rnd(.65, .78), yy = up ? lerp(y0 + 2.05, y0 + 3.45, (sc - .8) / .16) : lerp(y0 + .95, y0 + 1.7, (sc - .64) / .15);
    addInst(W, 'people', { x: cx + Math.cos(a) * A * sc, y: yy - .05, z: cz + Math.sin(a) * Bz * sc, s: .9, color: pick(['#ffffff', '#f4c152', '#e11d2e', '#2b62d9', '#f6f1e6', '#ff8a3c', '#1f2633', '#ffffff']) });
  }
  // arena floor with the ring
  ellipseRing(B, cx, cz, A, Bz, .64, 0, y0 + .82, y0 + .82, N, () => C('#28324a'));
  const ry = 0;
  B.add(P.box, M(cx, y0 + .82, cz, 2.6, .42, 2.6, ry), C('#1f4fa0'), { top: C('#4f8ee0') });
  for (const [sx, sz, col] of [[-1, -1, '#e11d2e'], [1, 1, '#2b62d9'], [-1, 1, '#f4f4f4'], [1, -1, '#f4f4f4']]) B.add(P.cyl6, M(cx + sx * 1.2, y0 + 1.24, cz + sz * 1.2, .07, .7, .07), C(col));
  for (const h of [.3, .48, .64]) for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) beam(B, [cx + a[0] * 1.2, y0 + 1.24 + h, cz + a[1] * 1.2], [cx + b[0] * 1.2, y0 + 1.24 + h, cz + b[1] * 1.2], .03, C('#ffffff'));
  // roof canopy over the outer stands, with trusses
  ellipseRing(B, cx, cz, A, Bz, 1.04, .84, y0 + 3.95, y0 + 4.3, N, k => C(k % 2 ? '#fbfbf9' : '#f1f1ee'));
  ellipseRing(B, cx, cz, A, Bz, .84, 1.04, y0 + 4.26, y0 + 3.91, N, () => C('#9aa1aa'), -1);
  ellipseWall(B, cx, cz, A * .84, Bz * .84, y0 + 4.18, y0 + 4.32, N, () => C('#e11d2e'), true);
  for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; beam(B, [cx + Math.cos(a) * A * 1.0, y0 + 3.5, cz + Math.sin(a) * Bz * 1.0], [cx + Math.cos(a) * A * 1.03, y0 + 3.95, cz + Math.sin(a) * Bz * 1.03], .12, C('#c8ccd2')); }
  // giant screens on the north roof facing south
  for (const sx of [-3.2, 3.2]) { const zz = cz - Bz * .9; B.add(P.box, M(cx + sx, y0 + 4.2, zz, 3.2, 1.9, .28), C('#1c212b')); litQuad(W, [cx + sx - 1.45, y0 + 4.35, zz + .15], [cx + sx + 1.45, y0 + 4.35, zz + .15], [cx + sx + 1.45, y0 + 5.95, zz + .15], [cx + sx - 1.45, y0 + 5.95, zz + .15], [0, 0, 1], '#7fb8ff', '#2d4f86'); }
  sign(W, { text: 'CHAMPIONSHIP ARENA', x: cx, y: y0 + 2.42, z: cz + Bz + .12, ry: 0, h: .62, style: 'board', bg: '#14181f', fg: '#f4c152', glow: '#ffd36a', edge: '#f4c152', board: .1 });
  // entrance canopy
  B.add(P.box, M(cx, y0 + 1.75, cz + Bz + .6, 3.6, .16, 1.4), C('#e11d2e'));
  for (const sx of [-1.6, 1.6]) beam(B, [cx + sx, y0, cz + Bz + 1.2], [cx + sx, y0 + 1.75, cz + Bz + 1.2], .1, C('#f4c152'));
  // floodlight masts
  for (const a of [.62, 2.52, 3.76, 5.66]) {
    const px = cx + Math.cos(a) * A * 1.2, pz = cz + Math.sin(a) * Bz * 1.22, H = 8.6, face = Math.atan2(cx - px, cz - pz);
    beam(B, [px, y0, pz], [px, y0 + H, pz], .22, C('#c9ced5'));
    const f = frame(px, pz, face);
    B.add(P.box, M(px, y0 + H - .2, pz, 1.9, 1.1, .28, face, -.35), C('#e5e8ec'));
    if (W.NIGHT) {
      for (let i = -1; i <= 1; i++) for (let j = 0; j < 2; j++) { const q = f.p(i * .55, .2); glow(W, q[0], y0 + H + .1 + j * .4, q[1], '#f4f8ff', 2.4, 1); }
      const q = f.p(0, .3); W.beamList.push({ a: [q[0], y0 + H + .2, q[1]], b: [cx + (px - cx) * .1, y0 + .9, cz + (pz - cz) * .1], r0: .45, r1: 3.2, hex: '#e8f1ff', k: .075 });
    }
  }
  pool(W, cx, cz, 6.5, '#f0f6ff', .9, y0 + .85);
  if (W.NIGHT) for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; glow(W, cx + Math.cos(a) * A * .85, y0 + 4.2, cz + Math.sin(a) * Bz * .85, '#fff4d6', 1.2, .9); }
  // flags around the plaza
  for (let k = 0; k < 10; k++) {
    const a = (k + .5) / 10 * TAU, px = cx + Math.cos(a) * (HILL.top - .6), pz = cz + .4 + Math.sin(a) * (HILL.top - .6);
    rod(B, [px, y0, pz], [px, y0 + 3.4, pz], .05, C('#d7dbe0'));
    const col = C(k % 2 ? '#e11d2e' : '#f4c152');
    B.quadF([px, y0 + 3.35, pz], [px + 1, y0 + 3.2, pz], [px + 1, y0 + 2.6, pz], [px, y0 + 2.7, pz], col, col, [0, 0, 1]);
    B.quadF([px, y0 + 3.35, pz], [px + 1, y0 + 3.2, pz], [px + 1, y0 + 2.6, pz], [px, y0 + 2.7, pz], col, col, [0, 0, -1]);
  }
  for (let k = 0; k < 40; k++) { const a = rnd(.2, Math.PI - .2), r = rnd(1.15, 1.3); addInst(W, 'people', { x: cx + Math.cos(a) * A * r, y: y0, z: cz + Math.sin(a) * Bz * r + .5, s: 1, color: pick(PAL.car) }); }
  W.arena = { x: cx, z: cz, top: y0 + 6 };
}

/* ---- Old Fort on the headland, with a lighthouse */
function oldFort(W) {
  const top = LAND_Y + FORT.h, { ring } = plateau(W, FORT.poly, top, 1.5);
  W.waterLand = W.waterLand || []; W.waterLand.push(FORT.poly);
  occupy(W, 'poly', FORT.poly);
  const fr = frame(FORT.x + 1.5, FORT.z, .22), stone = C('#ddd0b6'), stoneD = C('#bcae93'), B = W.solid, y = top;
  const p = (lx, lz) => fr.p(lx, lz);
  const hw = 6.4, hd = 5.4, wallH = 2.1, t = .8;
  // courtyard
  { const q = p(0, 0); B.add(P.box, M(q[0], y, q[1], hw * 2 - .2, .03, hd * 2 - .2, fr.ry), C('#d9cfb9')); }
  const walls = [[[-hw, hd], [hw, hd]], [[hw, hd], [hw, -hd]], [[hw, -hd], [-hw, -hd]], [[-hw, -hd], [-hw, hd]]];
  for (const [a, b] of walls) {
    const A = p(...a), Bp = p(...b), len = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), mx = (A[0] + Bp[0]) / 2, mz = (A[1] + Bp[1]) / 2, ang = Math.atan2(Bp[0] - A[0], Bp[1] - A[1]);
    if (W.walk && a[0] === hw && b[0] === hw) { // free walk: the gate wall has its passage open (the gatehouse below is an arch)
      for (const [z0, z1] of [[.62, hd], [-hd, -.62]]) { const q = p(hw, (z0 + z1) / 2); B.add(P.box, M(q[0], y, q[1], t, wallH, z1 - z0, ang), stone, { ao: .3 }); }
    } else
    B.add(P.box, M(mx, y, mz, t, wallH, len, ang), stone, { ao: .3 });
    const n = Math.floor(len / .75);
    for (let k = 0; k < n; k++) { if (k % 2) continue; const f = (k + .5) / n; B.add(P.box, M(lerp(A[0], Bp[0], f), y + wallH, lerp(A[1], Bp[1], f), t + .04, .38, .42, ang), stoneD); }
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const q = p(sx * hw, sz * hd);
    B.add(P.cyl12, M(q[0], y - .2, q[1], 1.45, wallH + .9, 1.45), stone, { ao: .3 });
    if (sz < 0) B.add(P.cone12, M(q[0], y + wallH + .7, q[1], 1.7, 2.1, 1.7), C(PAL.slateRoof));
    else for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; B.add(P.box, M(q[0] + Math.cos(a) * 1.25, y + wallH + .7, q[1] + Math.sin(a) * 1.25, .42, .36, .42, -a), stoneD); }
  }
  // keep with flag
  const kq = p(-2, -1.5);
  B.add(P.box, M(kq[0], y, kq[1], 4, 4.6, 3.6, fr.ry), C('#e3d7bf'), { ao: .3 });
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { const q = frame(kq[0], kq[1], fr.ry).p(-1.75 + k * .7, s * 1.65); B.add(P.box, M(q[0], y + 4.6, q[1], .36, .38, .36, fr.ry), stoneD); }
  rod(B, [kq[0], y + 4.6, kq[1]], [kq[0], y + 7.4, kq[1]], .05, C('#5b4a3a'));
  B.quadF([kq[0], y + 7.35, kq[1]], [kq[0] + 1.3, y + 7.1, kq[1]], [kq[0] + 1.3, y + 6.45, kq[1]], [kq[0], y + 6.6, kq[1]], C('#e11d2e'), C('#e11d2e'), [0, 0, 1]);
  B.quadF([kq[0], y + 7.35, kq[1]], [kq[0] + 1.3, y + 7.1, kq[1]], [kq[0] + 1.3, y + 6.45, kq[1]], [kq[0], y + 6.6, kq[1]], C('#e11d2e'), C('#e11d2e'), [0, 0, -1]);
  for (const [lx, lz] of [[-1.6, -1.81], [0, -1.81], [1.6, -1.81]]) { const kf = frame(kq[0], kq[1], fr.ry), q = kf.p(lx * .7, lz); litQuad(W, ...[[-.18, 2.2], [.18, 2.2], [.18, 3], [-.18, 3]].map(([a, h]) => { const r = kf.p(lx * .7 + a, -1.81); return [r[0], y + h, r[1]]; }), [Math.sin(fr.ry + Math.PI), 0, Math.cos(fr.ry + Math.PI)], '#ffcf7a', '#3a3530'); void q; }
  // cannons on the seaward wall
  for (let k = -2; k <= 2; k++) { const q = p(-hw - .2, k * 1.7), r = p(-hw - 1.4, k * 1.7); rod(B, [q[0], y + 1.6, q[1]], [r[0], y + 1.75, r[1]], .16, C('#2a2d33')); }
  // gatehouse to the east and the ramp down to the town
  const g = p(hw, 0);
  if (W.walk) { const gf = frame(g[0], g[1], fr.ry); for (const sz of [-1, 1]) { const q = gf.p(0, sz * 1.1); B.add(P.box, M(q[0], y, q[1], 1.6, 3.1, 1, fr.ry), stone, { ao: .3 }); } } // free walk: an open gateway (no lintel: the town's walkable ground is read from above)
  else B.add(P.box, M(g[0], y, g[1], 1.6, 3.1, 3.2, fr.ry), stone, { ao: .3 });
  for (let k = 0; k < 3; k++) { if (W.walk && k === 1) continue; const q = frame(g[0], g[1], fr.ry).p(0, -1.2 + k * 1.2); B.add(P.box, M(q[0], y + 3.1, q[1], 1.7, .38, .42, fr.ry), stoneD); }
  const gd = frame(g[0], g[1], fr.ry).p(.81, 0);
  if (!W.walk) W.solid.add(P.box, M(gd[0], y, gd[1], .04, 1.8, 1.3, fr.ry), C('#3a2f26'));
  const r0 = p(hw + 1.2, 0), r1 = [r0[0] + 13.5 * Math.cos(fr.ry) + 1, r0[1] - 13.5 * Math.sin(fr.ry) + 3.5];
  const dx = r1[0] - r0[0], dz = r1[1] - r0[1], L = Math.hypot(dx, dz), nx = -dz / L * 1.2, nz = dx / L * 1.2;
  const ry0 = top + .02, ry1 = LAND_Y + .02;
  B.quadF([r0[0] - nx, ry0, r0[1] - nz], [r1[0] - nx, ry1, r1[1] - nz], [r1[0] + nx, ry1, r1[1] + nz], [r0[0] + nx, ry0, r0[1] + nz], C('#cbbfa6'), C('#cbbfa6'), [0, 1, 0]);
  for (const s of [-1, 1]) {
    B.quadF([r0[0] + nx * s * 1.1, ry0 + .45, r0[1] + nz * s * 1.1], [r1[0] + nx * s * 1.1, ry1 + .45, r1[1] + nz * s * 1.1], [r1[0] + nx * s * 1.1, -1, r1[1] + nz * s * 1.1], [r0[0] + nx * s * 1.1, -1, r0[1] + nz * s * 1.1], stone, stoneD, [nx * s, 0, nz * s]);
    B.quadF([r0[0] + nx * s * .95, ry0 + .45, r0[1] + nz * s * .95], [r1[0] + nx * s * .95, ry1 + .45, r1[1] + nz * s * .95], [r1[0] + nx * s * 1.1, ry1 + .45, r1[1] + nz * s * 1.1], [r0[0] + nx * s * 1.1, ry0 + .45, r0[1] + nz * s * 1.1], stoneD, stoneD, [0, 1, 0]);
  }
  if (W.walk) { const q = p(hw + .95, 0); B.add(P.box, M(q[0], y - .6, q[1], 1.5, .62, 2.4, fr.ry), C('#cbbfa6')); } // free walk: a landing from the ramp into the gate
  W.fortRampEnd = r1;
  for (let k = 0; k < 9; k++) { const a = rnd(0, TAU), rr = rnd(2, 9); const q = [FORT.x + Math.cos(a) * rr - 3, FORT.z + Math.sin(a) * rr]; if (inPoly(q[0], q[1], ring.map(v => [v[0], v[2]])) && Math.abs(fr.p(0, 0)[0] - q[0]) + Math.abs(fr.p(0, 0)[1] - q[1]) > 9) addInst(W, 'pines', { x: q[0], y: top, z: q[1], s: rnd(.7, 1) }); }
  // lighthouse on the seaward tip
  const lx = -105.2, lz = -45.5, ly = top - .05;
  B.add(P.cyl12, M(lx, ly, lz, 1.35, .6, 1.35), C('#d8ccb3'));
  const taper = P.taper || (P.taper = proto(new THREE.CylinderGeometry(.78, 1.0, 1, 14, 1).translate(0, .5, 0)));
  const segs = [['#fbfaf6', 1.8], ['#e11d2e', 1.5], ['#fbfaf6', 1.5], ['#e11d2e', 1.3]]; let yy = ly + .6, rr = 1.05;
  for (const [col, h] of segs) { B.add(taper, M(lx, yy, lz, rr, h, rr), C(col)); yy += h; rr *= .86; }
  B.add(P.cyl12, M(lx, yy, lz, 1.0, .12, 1.0), C('#2a2d33'));
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; beam(B, [lx + Math.cos(a) * .95, yy + .12, lz + Math.sin(a) * .95], [lx + Math.cos(a) * .95, yy + .55, lz + Math.sin(a) * .95], .04, C('#2a2d33')); }
  if (W.NIGHT) W.glowSolid.add(P.cyl12, M(lx, yy + .12, lz, .52, .8, .52), C('#fff1b0')); else B.add(P.cyl12, M(lx, yy + .12, lz, .52, .8, .52), C('#9fd3df'));
  B.add(P.hemiLow, M(lx, yy + .92, lz, .62, .55, .62), C('#e11d2e'));
  glow(W, lx, yy + .5, lz, '#fff2b8', 5, 1);
  W.lighthouse = [lx, yy + .5, lz];
  W.fort = { x: FORT.x, z: FORT.z, top: y + 7.5 };
}

/* ---- Pirate Cove: island, cove beach, ship */
function pirateCove(W) {
  const cx = ISLAND.x, cz = ISLAND.z, pts = [];
  for (let k = 0; k < 28; k++) { const a = k / 28 * TAU, r = 10.2 * (1 + Math.sin(a * 3 + 1) * .07 + Math.sin(a * 5 + 2) * .04); pts.push([cx + Math.cos(a) * r * 1.12, cz + Math.sin(a) * r]); }
  let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area > 0) pts.reverse();
  const shape = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1])));
  const sg = new THREE.ShapeGeometry(shape); sg.rotateX(-Math.PI / 2); sg.translate(0, LAND_Y, 0);
  W.ground.add(proto(sg), M(0, 0, 0), C('#ffffff'));
  beachRibbon(W, pts, true, .42);
  W.waterLand = W.waterLand || []; W.waterLand.push(pts); W.waterBeaches = W.waterBeaches || []; W.waterBeaches.push([pts, 7.6 * .42]);
  W.paint.push((c, X, Y, S, path) => { path(pts); c.fillStyle = PAL.sandDry; c.fill(); const inner = pts.map(p => [cx + (p[0] - cx) * .62 - 1.5, cz + (p[1] - cz) * .62 - 1]); path(inner); c.fillStyle = '#9fcf6e'; c.fill(); });
  occupy(W, 'poly', pts);
  // rocky arc on the west and north
  for (let k = 0; k < 16; k++) {
    const a = Math.PI * .55 + k / 15 * Math.PI * 1.15, r = rnd(7.4, 9.8), x = cx + Math.cos(a) * r * 1.1, z = cz + Math.sin(a) * r;
    W.solid.add(P.ico, M(x, LAND_Y - .6, z, rnd(1.5, 2.6), rnd(1.8, 4.2) * (1 - Math.abs(k - 7.5) / 12), rnd(1.4, 2.2), rnd(0, TAU), rnd(-.2, .2)), C(pick(['#a99070', '#b9a07e', '#937b62', '#c4ad8a'])));
  }
  for (let k = 0; k < 9; k++) { const a = rnd(-.4, 1.8), r = rnd(2, 5.5); addInst(W, 'palms', { x: cx + Math.cos(a) * r, y: LAND_Y, z: cz + Math.sin(a) * r, s: rnd(.85, 1.15) }); }
  // hut and campfire
  const hx = cx - 1, hz = cz - 1.6;
  W.solid.add(P.box, M(hx, LAND_Y, hz, 2.2, 1.1, 1.8, .3), C('#a87e52'), { ao: .3 });
  W.solid.add(P.cone4, M(hx, LAND_Y + 1.05, hz, 1.9, 1.3, 1.6, .3 + Math.PI / 4), C('#d2b071'));
  W.solid.add(P.cyl8, M(cx + 1.5, LAND_Y, cz + 1.4, .45, .12, .45), C('#5a4636'));
  glow(W, cx + 1.5, LAND_Y + .4, cz + 1.4, '#ff9a3c', 2.6, 1); pool(W, cx + 1.5, cz + 1.4, 2.6, '#ff9a3c', .8, LAND_Y + .02);
  W.solid.add(P.box, M(cx + .2, LAND_Y, cz + 2.6, .7, .45, .45, .4), C('#7a4f2a'), { top: C('#f4c152') });
  // jetty to the east and the ship
  const jy = .55;
  W.solid.add(P.box, M(cx + 13.4, jy, cz + 1.4, 7.2, .14, 1.3), C('#a7835c'));
  for (let k = 0; k < 6; k++) for (const s of [-.55, .55]) W.solid.add(P.cyl6, M(cx + 10.2 + k * 1.3, -1, cz + 1.4 + s, .1, jy + 1.05, .1), C('#6e5139'));
  // GOTR-0118: a boardwalk from the nearest shore out to the jetty, and a ramp from the jetty onto the island: the cove is
  // reachable on foot (drawn on the map too, so the map and the walk show the same town)
  { const end = [cx + 17, cz + 1.4], deckTop = jy + .14; let best = null, bd = 1e9;
    for (let i = 0; i < LAND.length; i++) { const a = LAND[i], b = LAND[(i + 1) % LAND.length], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? clamp(((end[0] - a[0]) * dx + (end[1] - a[1]) * dz) / l, 0, 1) : 0, q = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(q[0] - end[0], q[1] - end[1]); if (d < bd) { bd = d; best = q; } }
    const ux = (end[0] - best[0]) / bd, uz = (end[1] - best[1]) / bd, start = [best[0] - ux * 3, best[1] - uz * 3], len = Math.hypot(end[0] - start[0], end[1] - start[1]), ry = Math.atan2(ux, uz), mid = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
    (W.boatNoGoSpans ||= []).push([start,end,.75]);
    W.solid.add(P.box, M(mid[0], jy, mid[1], 1.3, .14, len, ry), C('#a7835c'));
    for (let d = 4; d < len; d += 1.6) for (const s of [-.55, .55]) W.solid.add(P.cyl6, M(start[0] + ux * d + uz * s, -1, start[1] + uz * d - ux * s, .1, jy + 1.05, .1), C('#6e5139'));
    const r0 = [start[0] - ux * 3.2, start[1] - uz * 3.2], nx = -uz * .65, nz = ux * .65;
    W.solid.quadF([r0[0] - nx, LAND_Y, r0[1] - nz], [start[0] - nx, deckTop, start[1] - nz], [start[0] + nx, deckTop, start[1] + nz], [r0[0] + nx, LAND_Y, r0[1] + nz], C('#a7835c'), C('#a7835c'), [0, 1, 0]);
    const j0 = [cx + 9.8, cz + 1.4], j1 = [cx + 7, cz + 1.4];
    W.solid.quadF([j1[0], LAND_Y, j1[1] - .65], [j0[0], deckTop, j0[1] - .65], [j0[0], deckTop, j0[1] + .65], [j1[0], LAND_Y, j1[1] + .65], C('#a7835c'), C('#a7835c'), [0, 1, 0]);
    occupy(W, 'line', [[start, end], 2]); }
  pirateShip(W, cx + 16, cz + 7, -1.05, 1.3);
  sign(W, { text: 'PIRATE COVE', x: cx + 10.4, y: 2.0, z: cz + 2.2, ry: .2, h: .45, style: 'board', bg: '#5a3a26', fg: '#f4c152', glow: '#ffb84a', edge: '#3a2416', board: .06 });
  rod(W.solid, [cx + 10.4, jy, cz + 2.2], [cx + 10.4, 1.55, cz + 2.2], .05, C('#5a3a26'));
  W.cove = { x: cx, z: cz, top: 6 };
}
function pirateShip(W, x, z, ry, sc = 1) {
  const f = frame(x, z, ry), B = W.solid, p = (lx, y, lz) => { const q = f.p(lx * sc, lz * sc); return [q[0], y * sc, q[1]]; };
  const st = [[-4.8, 1.0, 2.6], [-3.6, 1.15, 2.2], [-1, 1.25, 1.7], [2, 1.12, 1.7], [3.6, .8, 1.95], [5.0, .05, 2.3]];
  const dark = C('#3b2416'), wood = C('#6b3f23'), gold = C('#d9a441'), deck = C('#b88a5a');
  for (let i = 0; i < st.length - 1; i++) {
    const [x0, w0, d0] = st[i], [x1, w1, d1] = st[i + 1];
    for (const s of [-1, 1]) {
      B.quadF(p(x0, -.6, s * w0 * .55), p(x1, -.6, s * w1 * .55), p(x1, .55, s * w1), p(x0, .55, s * w0), dark, dark, [0, 0, s]);
      B.quadF(p(x0, .55, s * w0), p(x1, .55, s * w1), p(x1, d1, s * w1), p(x0, d0, s * w0), wood, wood, [0, 0, s]);
      B.quadF(p(x0, d0 - .3, s * w0 * 1.01), p(x1, d1 - .3, s * w1 * 1.01), p(x1, d1 - .2, s * w1 * 1.01), p(x0, d0 - .2, s * w0 * 1.01), gold, gold, [0, 0, s]);
    }
    B.quadF(p(x0, d0 - .25, -w0 * .95), p(x1, d1 - .25, -w1 * .95), p(x1, d1 - .25, w1 * .95), p(x0, d0 - .25, w0 * .95), deck, deck, [0, 1, 0]);
  }
  B.quadF(p(-4.8, -.6, -.6), p(-4.8, -.6, .6), p(-4.8, 2.4, 1.05), p(-4.8, 2.4, -1.05), C('#5a351e'), C('#5a351e'), [-1, 0, 0]);
  for (let k = -1; k <= 1; k++) litQuad(W, p(-4.82, 1.5, k * .5 - .15), p(-4.82, 1.5, k * .5 + .15), p(-4.82, 1.9, k * .5 + .15), p(-4.82, 1.9, k * .5 - .15), [-Math.cos(ry), 0, Math.sin(ry)], '#ffc46b', '#d9a441');
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const lx = -2.6 + k * 1.3; B.quadF(p(lx, .85, s * 1.36), p(lx + .3, .85, s * 1.36), p(lx + .3, 1.1, s * 1.36), p(lx, 1.1, s * 1.36), C('#1a120c'), C('#1a120c'), [0, 0, s]); }
  const masts = [[-2.4, 6.4], [.6, 7.4], [3.2, 6.0]], sail = C('#efe3c6'), sailD = C('#d9cba9');
  for (const [mx, h] of masts) {
    rod(B, p(mx, 1, 0), p(mx, h, 0), .1 * sc, C('#5a3a26'));
    for (const [yy, wd] of [[h * .45, 1.6], [h * .72, 1.25]]) {
      beam(B, p(mx, yy + 1.15, -wd), p(mx, yy + 1.15, wd), .07, C('#5a3a26'));
      B.quadF(p(mx + .15, yy + 1.1, -wd * .95), p(mx + .15, yy + 1.1, wd * .95), p(mx + .45, yy - .2, wd * .85), p(mx + .45, yy - .2, -wd * .85), sail, sailD, [Math.cos(ry), 0, -Math.sin(ry)]);
      B.quadF(p(mx + .15, yy + 1.1, -wd * .95), p(mx + .15, yy + 1.1, wd * .95), p(mx + .45, yy - .2, wd * .85), p(mx + .45, yy - .2, -wd * .85), sailD, sailD, [-Math.cos(ry), 0, Math.sin(ry)]);
    }
  }
  rod(B, p(4.6, 1.6, 0), p(7.2, 2.6, 0), .07 * sc, C('#5a3a26'));
  beam(B, p(.6, 7.4, 0), p(7.1, 2.6, 0), .025, C('#3a2a1e')); beam(B, p(.6, 7.4, 0), p(-4.6, 2.5, 0), .025, C('#3a2a1e'));
  const fl = p(.6, 7.4, 0);
  B.quadF(fl, [fl[0] - .9, fl[1] - .1, fl[2]], [fl[0] - .9, fl[1] - .65, fl[2]], [fl[0], fl[1] - .55, fl[2]], C('#15151a'), C('#15151a'), [0, 0, 1]);
  B.quadF(fl, [fl[0] - .9, fl[1] - .1, fl[2]], [fl[0] - .9, fl[1] - .65, fl[2]], [fl[0], fl[1] - .55, fl[2]], C('#15151a'), C('#15151a'), [0, 0, -1]);
  glow(W, ...p(-4.6, 2.6, 0), '#ffb84a', 1.6, 1);
}

const y0Deck = () => 1.21;
/* ---- Tech Pier */
function techPier(W) {
  const B = W.solid, white = C('#f4f6f8'), deck = C('#8e9eae'), cyan = '#2de0ff', x0 = TECH.x;
  // walkway from the promenade
  const wz0 = coastZ(x0).z - .4, wz1 = W.walk ? 50.5 : 49.6; // free walk: the walkway reaches the platform
  B.add(P.box, M(x0, .85, (wz0 + wz1) / 2, 3.2, .3, wz1 - wz0, 0), deck, { top: C('#8d9cab') });
  if (W.walk) B.quadF([x0 - 1.3, LAND_Y, wz0 - 4.2], [x0 - 1.3, 1.16, wz0 + .05], [x0 + 1.3, 1.16, wz0 + .05], [x0 + 1.3, LAND_Y, wz0 - 4.2], deck, deck, [0, 1, 0]); // free walk: a ramp up from the promenade
  for (let z = wz0 + 2; z < wz1; z += 2.4) for (const s of [-1.3, 1.3]) B.add(P.cyl6, M(x0 + s, -1, z, .12, 1.9, .12), C('#9aa3ad'));
  for (const s of [-1.55, 1.55]) neon(W, [[x0 + s, 1.3, wz0 + .6], [x0 + s, 1.3, wz1]], cyan, .05, .25);
  // platform
  const px = TECH.x - 1, pz = 57.2, pw = 22, pd = 14;
  W.waterDiscs = W.waterDiscs || []; W.waterDiscs.push([px, pz, 3]);
  B.add(P.box, M(px, .7, pz, pw, .5, pd), deck, { top: C('#97a6b5') });
  for (const dz of [-pd / 2 + .5, pd / 2 - .5]) B.add(P.box, M(px, y0Deck(), pz + dz, pw - .6, .02, .35), C('#2fb6c9'));
  for (let k = 0; k < 6; k++) B.add(P.box, M(px - 8 + k * 3.2, y0Deck(), pz + .2, 2.4, .02, .9), C('#7a8a9a'));
  for (let i = -3; i <= 3; i++) for (const j of [-1, 0, 1]) B.add(P.cyl8, M(px + i * 3.3, -1.2, pz + j * 5.5, .28, 1.95, .28), C('#9aa3ad'));
  const y = 1.2;
  // capsule pod
  rod(B, [px - 8, y + 1.5, pz - 2.5], [px - 1, y + 1.5, pz - 2.5], 1.45, white, P.cyl12);
  for (const ex of [-7.2, -1.8]) rod(B, [px + ex - .2, y + 1.5, pz - 2.5], [px + ex + .2, y + 1.5, pz - 2.5], 1.48, C('#2fb6c9'), P.cyl12);
  B.add(P.sph, M(px - 8, y + 1.5, pz - 2.5, 1.45, 1.45, 1.45), white); B.add(P.sph, M(px - 1, y + 1.5, pz - 2.5, 1.45, 1.45, 1.45), white);
  for (let k = 0; k < 6; k++) litQuad(W, [px - 7.4 + k * 1.1, y + 1.4, pz - 1.08], [px - 6.7 + k * 1.1, y + 1.4, pz - 1.08], [px - 6.7 + k * 1.1, y + 2.1, pz - 1.08], [px - 7.4 + k * 1.1, y + 2.1, pz - 1.08], [0, 0, 1], '#bdf5ff', '#3b6f8a');
  neon(W, [[px - 8.2, y + .55, pz - 1.15], [px - .8, y + .55, pz - 1.15]], cyan, .06, .35);
  B.add(P.box, M(px - 4.5, y, pz - 2.5, 6, .3, 2), C('#d9dee4'));
  // glass dome lab
  B.add(P.cyl20, M(px + 5.5, y, pz - 1, 3.4, .4, 3.4), white);
  B.add(P.hemi, M(px + 5.5, y + .4, pz - 1, 3.1, 2.6, 3.1), C(W.NIGHT ? '#1b5a73' : '#7fd6e6'));
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, pts = []; for (let j = 0; j <= 6; j++) { const t = j / 6 * Math.PI / 2; pts.push([px + 5.5 + Math.cos(a) * Math.cos(t) * 3.13, y + .4 + Math.sin(t) * 2.62, pz - 1 + Math.sin(a) * Math.cos(t) * 3.13]); } for (let j = 0; j < 6; j++) beam(B, pts[j], pts[j + 1], .07, white); }
  glow(W, px + 5.5, y + 1.6, pz - 1, '#5ff0ff', 6, .35);
  // spire
  const sx = px + 1, sz = pz + 3.2;
  B.add(P.taper || (P.taper = proto(new THREE.CylinderGeometry(.78, 1.0, 1, 14, 1).translate(0, .5, 0))), M(sx, y, sz, 1.1, 14.5, 1.1), white);
  for (const [h, r] of [[4.5, 2.2], [8.5, 1.8], [12, 1.4]]) { B.add(P.cyl20, M(sx, y + h, sz, r, .14, r), C('#3fc4d6')); if (W.NIGHT) { W.glowSolid.add(P.cyl20, M(sx, y + h - .05, sz, r * 1.02, .06, r * 1.02), C(cyan).multiplyScalar(1.4)); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; glow(W, sx + Math.cos(a) * r, y + h, sz + Math.sin(a) * r, cyan, 1.2, .6); } } else B.add(P.cyl20, M(sx, y + h - .05, sz, r * 1.02, .06, r * 1.02), C('#7fe3f0')); }
  rod(B, [sx, y + 14.5, sz], [sx, y + 17, sz], .07, C('#c9d0d8'));
  glow(W, sx, y + 17, sz, '#ff3b30', 1.2, 1);
  // teal walkways, a glass plaza disc and a holo arch at the platform front
  B.add(P.box, M(px, y + .01, pz + 1.4, pw - 1.5, .02, 1.2), C('#2fb6c9'));
  B.add(P.cyl20, M(px - 4.5, y + .01, pz + 2.6, 2.1, .03, 2.1), C(W.NIGHT ? '#1f8fa8' : '#8fe6ef'));
  const ax = px + 3.6, az2 = pz + 5.9;
  for (let k = 0; k < 16; k++) { const a0 = k / 16 * Math.PI, a1 = (k + 1) / 16 * Math.PI; neon(W, [[ax + Math.cos(a0) * 2.4, y + Math.sin(a0) * 2.6, az2], [ax + Math.cos(a1) * 2.4, y + Math.sin(a1) * 2.6, az2]], cyan, .16, .45); }
  // solar canopy and wind turbines
  for (let k = 0; k < 4; k++) B.add(P.box, M(px - 7 + k * 1.9, y + 1.1, pz + 4.6, 1.7, .08, 2.4, 0, -.35), C('#2b4f86'), { top: C('#365f9e') });
  for (const [tx, tz] of [[px + 9.5, pz + 5], [px + 10, pz - 5.5]]) { rod(B, [tx, y, tz], [tx, y + 6, tz], .12, white); B.add(P.box, M(tx, y + 5.8, tz, .4, .4, .7), white); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .3; beam(B, [tx, y + 6, tz + .4], [tx + Math.cos(a) * 2.3, y + 6 + Math.sin(a) * 2.3, tz + .4], .14, white, .04); } }
  // entrance arch with sign
  const az = coastZ(x0).z - 1.6;
  for (const s of [-1.9, 1.9]) beam(B, [x0 + s, BLOCK_Y, az], [x0 + s, BLOCK_Y + 2.9, az], .22, white);
  (W.walk ? W.overhead : B).add(P.box, M(x0, BLOCK_Y + 2.9, az, 4.4, .55, .35), white);
  sign(W, { text: 'TECH PIER', x: x0, y: BLOCK_Y + 3.38, z: az + .2, ry: 0, h: .44, style: 'letters', fg: '#1aa3c4', glow: cyan, outline: 'rgba(255,255,255,.95)' });
  for (let k = 0; k < 10; k++) addInst(W, 'people', { x: px + rnd(-9, 9), y: y, z: pz + rnd(-5, 5), s: 1, color: pick(PAL.car) });
  pool(W, px, pz, 7, '#6fe8ff', .16, y + .02);
  W.tech = { x: px, z: pz, top: y + 9 };
}

// Stitched pavilion canvas: tension between poles, lapped seams, a
// hanging scalloped valance and a clearly closed double entry flap.
function fairCanvas(W,x,z,r,wall,roof,y,a,b,n,walkInside=false) {
  const B=W.solid, top=W.walk?W.overhead:B, bands= W.low?3:6;
  const cream=C('#f3daba'), cord=C('#59412b'), rust=C('#884b38');
  const open=W.walk&&walkInside, doorH=open?1.02:.72;
  const canopy=open?(W.fairTentRoof??=new Batch()):top;
  if(open)B.add(P.cyl20,M(x,y+.009,z,r*.985,.023,r*.985),C('#8e6047'));
  const p=(q,rad,h)=>[x+Math.cos(q)*rad,y+h,z+Math.sin(q)*rad];
  const skirt=(q,rad,h,angle)=>p(q,rad,h-.043*Math.sin(Math.PI*angle));
  const crown=(q,f,angle)=>{
    const height=wall+roof*Math.pow(1-f,.88)-Math.sin(Math.PI*f)*.065*Math.sin(Math.PI*angle);
    return p(q,.11+(r*1.05-.11)*f,height);
  };
  const seam=(p,q,d=.029)=>beam(canopy,p,q,d,cream);
  const onset=Math.PI/2-Math.PI/n;
  for(let k=0;k<n;k++){
    const q=onset+k*TAU/n, end=q+TAU/n, mid=(q+end)/2, hue=C(k%2?a:b);
    // Trim the upper fabric nearest the fixed oblique camera when the roof is cut.
    // A solid knee wall stays in the movement raster and marks the boundary.
    const cut=open&&Math.cos(mid)<.22 ? .28 : wall;
    for(let c=0;c<4;c++){
      const u=c/4,v=(c+1)/4, Q=lerp(q,end,u),E=lerp(q,end,v);
      const scale=f=>r*(1-.027*Math.sin(Math.PI*f));
      const col=shade(hue,.83+.16*Math.sin(Math.PI*(u+v)/2));
      const doorStrip=open&&(k===0||(k===1&&c===0)||(k===n-1&&c===3));
      const low=doorStrip?doorH:0;
      const face=(batch,bottom,upper,inner)=>{
        if(upper<=bottom+.001)return;
        const rad=inner?.996:1,u0=p(Q,scale(u)*rad,bottom),v0=p(E,scale(v)*rad,bottom),
          u1=p(Q,scale(u)*rad,upper),v1=p(E,scale(v)*rad,upper);
        const n=[Math.cos(mid),0,Math.sin(mid)];
        if(inner)batch.quadF(v0,u0,u1,v1,shade(col,.64),shade(col,.56),n.map(v=>-v));
        else batch.quadF(u0,v0,v1,u1,col,shade(col,.77),n);
      };
      if(W.walk&&!doorStrip){
        // A vertical sheet has zero horizontal area and the walk height bake
        // cannot see it. Follow the actual fabric edge (not the roof or open doorway).
        const A=p(Q,scale(u),0),D=p(E,scale(v),0),samples=W.fairTentWallSamples??=[];
        const steps=Math.max(1,Math.ceil(Math.hypot(D[0]-A[0],D[2]-A[2])*W.scale/.22));
        for(let i=0;i<=steps;i++){
          const t=i/steps;samples.push([lerp(A[0],D[0],t)*W.scale,lerp(A[2],D[2],t)*W.scale,.34]);
        }
      }
      const lowerBatch=doorStrip?top:B;
      face(lowerBatch,low,cut,false);
      if(open)face(top,Math.max(low,.018),cut,true);
      if(cut<wall){
        face(canopy,Math.max(low,cut),wall,false);face(canopy,Math.max(low,cut),wall,true);
      }
      canopy.quadF(skirt(Q,r*1.049,wall-.21,u),skirt(E,r*1.049,wall-.21,v),p(E,r*1.049,wall),p(Q,r*1.049,wall),col,shade(col,.82),[Math.cos(mid),0,Math.sin(mid)]);
      for(let j=0;j<bands;j++){
        const f=j/bands,g=(j+1)/bands;
        canopy.quadF(crown(Q,f,u),crown(E,f,v),crown(E,g,v),crown(Q,g,u),shade(hue,1.05-g*.13),shade(col,.95),[Math.cos(mid),.7,Math.sin(mid)]);
        if(open)canopy.quadF(crown(Q,g,u),crown(E,g,v),crown(E,f,v),crown(Q,f,u),shade(hue,.64),shade(col,.60),[-Math.cos(mid),-.7,-Math.sin(mid)]);
      }
      seam(skirt(Q,r*1.052,wall-.21,u),skirt(E,r*1.052,wall-.21,v),.017);
      beam(canopy,p(Q,r*1.051,wall),p(E,r*1.051,wall),.025,cord);
      if(!doorStrip)beam(B,p(Q,scale(u)*1.003,.09),p(E,scale(v)*1.003,.09),.022,cord);
    }
    for(let j=0;j<bands;j++)seam(crown(q,j/bands,0),crown(q,(j+1)/bands,0),.022);
    if(!open||(k!==0&&k!==1)){
      const h=open&&Math.cos(q)<.22?.28:wall;
      beam(B,p(q,r*1.008,.06),p(q,r*1.008,h-.015),.014,cream);
      rod(B,p(q,r*.99,0),p(q,r*.99,h),.044,cord);
      if(h<wall){
        beam(canopy,p(q,r*1.008,h-.015),p(q,r*1.008,wall-.015),.014,cream);
        rod(canopy,p(q,r*.99,h),p(q,r*.99,wall),.044,cord);
      }
    }
    if(k%2===0&&(!open||k!==0)){
      const anchor=p(q,r*1.112,.035);
      const tie = p(q,r*1.023,wall*.88);
      const ropes=open&&Math.cos(q)<.22?canopy:B;
      rod(ropes,tie,anchor,.019,cord);
      rod(ropes,p(q,r*1.019,wall*.84),p(q,r*1.019,wall*.925),.035,rust);
      rod(B,[anchor[0],y+.028,anchor[2]],[anchor[0],y+.102,anchor[2]],.03,cord);
      B.add(P.box,M(anchor[0],anchor[1],anchor[2],.12,.07,.12,-q),rust);
    }
  }
  if(open){
    const F=Math.PI/2,half=1.5*Math.PI/n,L=F-half,R=F+half;
    const trim=(q,h)=>p(q,r*1.018,h);
    // Rolled red curtains and posts mark a genuinely open doorway.
    for(const [q,side] of [[L,-1],[R,1]]){
      rod(B,trim(q,.025),trim(q,doorH+.09),.045,cream);
      const inner=q+side*.040;
      top.quadF(trim(q,.028),trim(inner,.17),trim(inner,.94),trim(q,doorH),C(a),shade(C(a),.66),[0,0,1]);
      rod(top,trim(q,.49),trim(inner,.49),.024,cream);
    }
    rod(top,trim(L,doorH),trim(R,doorH),.041,rust);
    W.fairTentEntrance={x,z,radius:r,frontZ:z+r*Math.cos(half),clearW:2*r*Math.sin(half)-.14,clearH:doorH-.04};
  } else {
    // Give each tent a person-sized closed entrance, independent of its roof panel count.
    const door=(q,h)=>p(q,r*1.021,h), F=Math.PI/2;
    const half=Math.asin(.24/(r*1.021)),L=F-half,R=F+half;
    for(const edge of [L,R])rod(B,door(edge,.025),door(edge,doorH),.032,cream);
    rod(B,door(L,doorH),door(R,doorH),.044,rust);
    for(const [q,e,col] of [[L,F,C('#46283b')],[F,R,C('#553344')]])
      B.quadF(door(q,.035),door(e,.035),door(e,doorH-.02),door(q,doorH-.02),col,shade(col,.68),[0,0,1]);
    rod(B,door(F,.08),door(F,doorH-.026),.022,cord);
    for(const q of [L+(F-L)*.39,F+(R-F)*.61]){
      const pin=door(q,.40);B.add(P.sph,M(pin[0],pin[1],pin[2]+.015,.028,.028,.026),cream);
    }
  }
  canopy.add(P.cyl12,M(x,y+wall+roof-.045,z,.115,.081,.115),cord);
  rod(canopy,p(0,0,wall+roof-.12),p(0,0,wall+roof+.63),.052,cord);
  const flag=[p(0,0,wall+roof+.60),p(0,.61,wall+roof+.48),p(0,0,wall+roof+.28)];
  canopy.tri(...flag,cream);canopy.tri(flag[0],flag[2],flag[1],cream);
}

// A walk-only gallery: the overview still uses the original closed tent.
// All cases have visible solid bases; art is one atlas and one draw.
function kaiOutdoor(W,kind,id,x,y,z,w,h,ry=0){
  if(!W.walk||!window.KaiCampaign)return;
  const A=W.kaiCampaign??=new Batch({uv:true}),F=frame(x,z,ry), n=[Math.sin(ry),0,Math.cos(ry)];
  const v=(u,y,d)=>{const [x,z]=F.p(u,d);return [x,y,z];};
  // Thin mounted enamel frame; never adds obstacles to the walking raster.
  W.overhead.add(P.box,M(...v(0,y-h/2-.024,-.024),w+.047,h+.048,.049,ry),C('#3c2b30'));
  A.quadF(v(-w/2,y-h/2,.004),v(w/2,y-h/2,.004),v(w/2,y+h/2,.004),v(-w/2,y+h/2,.004),
    C('#ffffff'),null,n,window.KaiCampaign.uv(kind));
  (W.kaiLocations??=[]).push({id,kind,x,y,z,w,h,ry});
}
function fairChampionGallery(W,{x,z},y) {
  const B=W.solid, A=W.championArt=new Batch({uv:true}), rug=W.parkTrim;
  const wine=C('#6a2238'), ink=C('#231922'), oak=C('#533631'), gold=C('#d7a15a'),
    brass=C('#a76d3e'), ivory=C('#ecd5ab'), dark=C('#39232a');
  const place=(a,h,b)=>[x+a,y+h,z+b];
  const box=(batch,a,h,b,w,t,d,c,q=0)=>batch.add(P.box,M(...place(a,h,b),w,t,d,q),c);
  const cyl=(a,h,b,r,t,c)=>B.add(P.cyl12,M(...place(a,h,b),r,t,r),c);
  const oval=(a,h,b,w,t,d,c,rx=0,rz=0)=>B.add(P.sph,M(...place(a,h,b),w,t,d,0,rx,rz),c);
  const line=(a,b,d,c)=>rod(B,place(...a),place(...b),d,c);
  // Narrow floorboard seams on the interior deck (outside the gallery runner).
  for(let j=-7;j<=7;j++){
    const a=j*.225, d=Math.sqrt(1.805**2-a*a);
    box(rug,a,.033,d*.006,.007,.001,d*1.98,C('#7b4b3c'));
    for(let k=-2;k<=2;k++){
      const b=k*.62+((j+8)%3)*.17-.16;
      if(Math.abs(b)<d-.125)box(rug,a+.108,.033,b,.207,.001,.006,C('#80523e'));
    }
  }
  // Brass-inlaid runner: flush with the fabric floor and wide enough to invite walking.
  for(const [w,d,h,c] of [[1.38,2.78,.036,ink],[1.32,2.72,.037,brass],[1.27,2.67,.038,wine]]){
    box(rug,0,h,.12,w,.001,d,c);
  }
  for(const a of [-.53,.53])box(rug,a,.039,.12,.017,.001,2.48,brass);
  for(const b of [.94,-.55])for(const a of [-.53,.53])box(rug,a,.040,b,.047,.001,.047,ivory,Math.PI/4);

  // View the pictures from above without laying them flat: slanted display
  // easels, well inside the cutaway edge and away from the central aisle.
  for(const [i,a,b,q,w,h] of [
    [0,.02,-1.45,0,.92,.64],[1,.90,-1.01,-.94,.65,.48],
    [2,1.36,-.27,-1.55,.70,.52],[3,1.22,.62,-1.96,.66,.49]
  ]) {
    const s=Math.sin(q),c=Math.cos(q),slant=.81,co=Math.cos(slant),si=Math.sin(slant);
    box(B,a,.032,b,w*.79,.101,.24,ink,q);
    box(B,a,.132,b,w*.72,.031,.20,brass,q);
    for(const u of [-.30,.30]){
      const d=u*w;
      line([a+c*d,.15,b-s*d],[a+c*d-s*.10,.75,b-s*d-c*.10],.034,oak);
    }
    const center=[a,.71,b];
    const uvPoint=(u,v,l=0)=>place(center[0]+c*u-s*(si*v-co*l),center[1]+co*v+si*l,center[2]-s*u-c*(si*v-co*l));
    const face=(batch,w,h,level,col,uv=null)=>{
      const e=w/2,f=h/2, n=[s*co,si,c*co];
      const p=[uvPoint(-e,-f,level),uvPoint(e,-f,level),uvPoint(e,f,level),uvPoint(-e,f,level)];
      batch.quadF(...p,col,col,n,uv);
    };
    face(B,w+.084,h+.075,.005,oak);
    face(B,w+.048,h+.043,.009,gold);
    face(B,w+.020,h+.018,.012,ink);
    const u=(i%2)*.5,v=i<2?.5:0,k=.009;
    face(A,w,h,.016,ivory,[u+k,v+k,u+.5-k,v+k,u+.5-k,v+.5-k,u+k,v+.5-k]);
  }
  // Low cases next to the west boundary keep the fixed camera's sightline open.
  const trophy=(a,b,base,s,t)=> {
    const metal=t?ivory:gold;
    cyl(a,base,b,.046*s,.030*s,ink);
    cyl(a,base+.030*s,b,.019*s,.064*s,metal);
    oval(a,base+.120*s,b,.050*s,.041*s,.050*s,metal);
    cyl(a,base+.129*s,b,.054*s,.014*s,metal);
    for(const side of [-1,1]) {
      line([a+side*.036*s,base+.143*s,b],[a+side*.073*s,base+.145*s,b],.009*s,metal);
      line([a+side*.073*s,base+.145*s,b],[a+side*.066*s,base+.109*s,b],.009*s,metal);
      line([a+side*.066*s,base+.109*s,b],[a+side*.041*s,base+.101*s,b],.009*s,metal);
    }
  };
  for(const [a,b,w,d,q] of [[-1.27,-.38,.46,.69,0],[-1.12,.62,.47,.62,0],[-.55,-1.30,.38,.30,.16]]){
    box(B,a,.033,b,w,.250,d,dark,q);
    box(B,a,.095,b,w+.028,.044,d+.027,oak,q);
    box(B,a,.281,b,w+.036,.033,d+.040,brass,q);
    box(B,a,.309,b,w-.016,.010,d-.015,wine,q);
    if(q){
      // His first championship belt, stretched open on a velvet cushion.
      box(B,a,.320,b,.32,.025,.19,wine);
      box(B,a,.346,b,.306,.026,.090,ink);
      box(B,a,.371,b,.129,.014,.124,brass);
      oval(a,.387,b,.061,.013,.055,gold);
      for(const u of [-.098,.098])oval(a+u,.378,b,.028,.011,.028,ivory);
      for(const u of [-.037,.037])oval(a+u,.395,b,.008,.010,.008,ivory);
    }else {
      for(const u of [-.135,.135])trophy(a+u,b+.095,.32,.85,1);
      trophy(a,b-.12,.32,1.35,0);
    }
  }
  // Two deliberately sculptural metal miniatures, distinct poses of the
  // same kangaroo: squared guard and arms raised after a championship.
  const statue=(a,b,s,win)=>{
    const base=.224,metal=win?gold:brass,deep=win?brass:shade(brass,.70);
    const O=(u,h,v,w,t,d,col=metal,rx=0,rz=0)=>oval(a+u*s,base+h*s,b+v*s,w*s,t*s,d*s,col,rx,rz);
    const L=(u,h,v,X,H,V,d,col=metal)=>line([a+u*s,base+h*s,b+v*s],[a+X*s,base+H*s,b+V*s],d*s,col);
    box(B,a,.032,b,.37,.065,.37,ink,Math.PI/4);
    cyl(a,.096,b,.181,.112,oak);cyl(a,.203,b,.190,.026,gold);
    O(0,.27,0,.123,.184,.085);O(0,.13,0,.119,.076,.087,deep);
    O(0,.455,.014,.079,.077,.065);O(0,.435,.071,.061,.042,.070);
    for(const side of [-1,1]){
      const u=side*.065;
      O(u,.545,.002,.025,.104,.024,metal,-.19,-side*.18);
      O(u,.082,.028,.067,.057,.066);
      O(u,.025,.064,.044,.025,.076,deep);
      const elbow=side*(win?.18:.16), d=win?.49:.28;
      L(side*.087,.355,.008,elbow,d,.045,.070);
      L(elbow,d,.045,side*(win?.18:.123),win?.603:.41,.096,.055);
      O(side*(win?.18:.123),win?.62:.418,.105,.062,.069,.053,deep);
    }
    L(0,.146,-.057,.015,.054,-.159,.060);
    L(.015,.054,-.159,.077,.041,-.246,.043);
    L(.077,.041,-.246,.129,.036,-.284,.024);
  };
  statue(.51,-.87,1.17,true);
  statue(.98,.92,.89,false);
}

function fairCarousel(W,x,z,y) {
  const B=W.solid, top=W.walk?W.overhead:B, trim=C('#a87937'), dark=C('#354955'), ivory=C('#f4e3bd'), red=C('#8c263d');
  const perimeter=2.72,p=(a,r,h)=>[x+Math.cos(a)*r,y+h,z+Math.sin(a)*r];
  // Actual raised boarding platform and matching closed outer railing; no
  // additional invisible radius or animated geometry in the contact field.
  B.add(P.cyl20,M(x,y,z,perimeter,.42,perimeter),dark);
  B.add(P.cyl20,M(x,y+.399,z,2.65,.058,2.65),trim);
  const groups=20;
  for(let k=0;k<groups;k++){
    const a=k/groups*TAU,b=(k+1)/groups*TAU;
    rod(B,p(a,perimeter,.43),p(a,perimeter,.92),.069,trim);
    for(const h of [.55,.91])rod(B,p(a,perimeter,h),p(b,perimeter,h),.039,dark);
    // Rounded fascia and the canvas's layered valance.
    top.quadF(p(a,2.82,2.30),p(b,2.82,2.30),p(b,2.82,2.56),p(a,2.82,2.56),k%2?red:ivory,red,[Math.cos((a+b)/2),0,Math.sin((a+b)/2)]);
    const crest=(r,h)=>top.quadF(p(a,r,h),p(b,r,h),p(b,r,h+.055),p(a,r,h+.055),trim,shade(trim,.78),[Math.cos((a+b)/2),0,Math.sin((a+b)/2)]);
    crest(2.85,2.325);crest(2.85,2.53);
    const rr=[2.83,2.45,1.68,.72,.14], hh=[2.58,2.69,2.91,3.27,3.50];
    for(let j=0;j<rr.length-1;j++){
      const lining=shade(k%2?red:ivory,.71-j*.02);
      top.quadF(p(a,rr[j],hh[j]-.026),p(b,rr[j],hh[j]-.026),p(b,rr[j+1],hh[j+1]-.026),p(a,rr[j+1],hh[j+1]-.026),lining,lining,[-Math.cos((a+b)/2),-1,-Math.sin((a+b)/2)]);
      top.quadF(p(a,rr[j],hh[j]),p(b,rr[j],hh[j]),p(b,rr[j+1],hh[j+1]),p(a,rr[j+1],hh[j+1]),shade(k%2?red:ivory,1.05-j*.02),shade(k%2?red:ivory,.9),[Math.cos((a+b)/2),1,Math.sin((a+b)/2)]);
      beam(top,p(a,rr[j]+.018,hh[j]+.016),p(a,rr[j+1]+.018,hh[j+1]+.016),.024,trim);
    }
    const lining=shade(k%2?red:ivory,.65);
    top.tri(p(a,.14,3.474),p(b,.14,3.474),p(a,0,3.474),lining,lining,lining);
    const at=p((a+b)/2,2.826,2.444);
    const lit=k%2?C('#fff1b5'):C('#ffe0a1');
    top.add(P.ico,M(at[0],at[1],at[2],.064,.064,.064),lit);
    if(W.NIGHT) glow(W,at[0],at[1],at[2],'#ffd6a1',.51,.48);
  }
  B.add(P.cyl12,M(x,y+.43,z,.29,2.1,.29),red);
  for(const h of [.53,.72,2.18,2.42])B.add(P.cyl12,M(x,y+h,z,.327,.075,.327),trim);
  top.add(P.cyl12,M(x,y+2.49,z,.105,1.01,.105),trim);
  top.add(P.ico,M(x,y+3.50,z,.15,.23,.15),trim);
  W.carousel={x,y,z};
}

function buildCarousel(W,disposables) {
  if(!W.carousel)return;
  const {x,y,z}=W.carousel, B=new Batch(), pole=new Batch(), deck=new Batch(), T=THREE;
  const shell=C('#b84752'), padding=C('#2b4754'), gold=C('#d7a350'), dark=C('#432839');
  // Wrap-around open pod, dished floor cushion, curved back/arms and a real
  // restraint. One shared low-poly geometry, ten moving instances.
  const ps=(a,r,h)=>[Math.cos(a)*r,h,Math.sin(a)*r*.87];
  const n=13;
  for(let k=0;k<n;k++){
    const a=-2.92+k/n*4.31,b=-2.92+(k+1)/n*4.31;
    const rise=u=>.26+.32*Math.pow(Math.sin(Math.PI*u),.76);
    const A=rise(k/n),B0=rise((k+1)/n);
    const d=[Math.cos((a+b)/2),0,Math.sin((a+b)/2)];
    B.quadF(ps(a,.38,.04),ps(b,.38,.04),ps(b,.42,B0),ps(a,.42,A),shell,dark,d);
    B.quadF(ps(a,.32,.13),ps(a,.38,A-.033),ps(b,.38,B0-.033),ps(b,.32,.13),padding,shade(padding,.73),d.map(v=>-v));
    B.quadF(ps(a,.38,A-.033),ps(a,.42,A),ps(b,.42,B0),ps(b,.38,B0-.033),gold,shade(gold,.82),[0,1,0]);
  }
  B.add(P.cyl20,M(0,.021,0,.37,.11,.315),dark);
  B.add(P.cyl20,M(0,.121,0,.312,.067,.27),padding);
  rod(B,[-.25,.31,.18],[.28,.31,.18],.026,gold);
  rod(B,[.28,.12,.18],[.28,.31,.18],.024,gold);
  rod(B,[-.25,.12,.18],[-.25,.31,.18],.024,gold);
  pole.add(P.cyl8,M(0,0,0,.029,1.83,.029),gold);
  for(const h of [.07,1.74])pole.add(P.cyl8,M(0,h,0,.068,.043,.068),dark);
  deck.add(P.cyl20,M(0,.412,0,2.498,.053,2.498),C('#995f41'));
  for(let k=0;k<20;k++){
    const a=k/20*TAU;deck.add(P.box,M(Math.cos(a)*2.44,.467,Math.sin(a)*2.44,.075,.016,.15,-a),gold);
  }
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.64,metalness:.13});
  const seatMat=mat.clone(),rodMat=mat.clone();
  const rotor=new T.Group();rotor.name='Midnight carousel rotor';rotor.position.set(x,y,z);
  const pad=new T.Mesh(deck.geometry(),mat);pad.name='Carousel moving deck';rotor.add(pad);
  const seats=new T.InstancedMesh(B.geometry(),seatMat,10);seats.name='Carousel ten fitted pods';seats.frustumCulled=false;
  const rods=new T.InstancedMesh(pole.geometry(),rodMat,10);rods.name='Carousel ride posts';rods.frustumCulled=false;
  const colors=['#ffffff','#ffe5ac','#cee9ed','#f8d9f1','#d5f2c5'];
  for(let k=0;k<10;k++){seats.setColorAt(k,C(colors[k%colors.length]));rods.setColorAt(k,C('#ffffff'));}
  rotor.add(seats,rods);W.group.add(rotor);
  const set=t=>{
    rotor.rotation.y=t*.213;
    for(let k=0;k<10;k++){
      const a=k/10*TAU,xx=Math.cos(a)*1.91,zz=Math.sin(a)*1.91;
      rods.setMatrixAt(k,M(xx,.47,zz));
      const h=.73+.115*Math.sin(t*.94+k*Math.PI*.4);
      seats.setMatrixAt(k,M(xx,h,zz,1,1,1,-a+.42));
    }
    seats.instanceMatrix.needsUpdate=rods.instanceMatrix.needsUpdate=true;
  };set(0);W.animated.push(set);
  disposables.push(mat,seatMat,rodMat,pad.geometry,seats.geometry,rods.geometry,
    {dispose(){seats.dispose?.();rods.dispose?.();}});
}

// Heritage fair palette: repeat the same finishes from the gate to the seating.
const FAIR_TRIM = { plum: '#492944', wine: '#8e3e55', brass: '#d9a35f', cream: '#f5dfb5', teal: '#326d6c' };
function fairMarquee(W, x, y, z) {
  const B = W.solid, H = W.walk ? W.overhead : B, F = FAIR_TRIM;
  const box = (batch, lx, ly, lz, w, h, d, tint) => batch.add(P.box, M(x+lx,y+ly,z+lz,w,h,d), C(tint));
  for (const s of [-1,1]) {
    const a = s*2.6;
    box(B,a,0,0,.62,.19,.68,F.plum);
    box(B,a,.19,0,.44,2.78,.43,F.wine);
    for (const j of [-1,1]) box(B,a+j*.14,.23,.226,.047,2.70,.055,F.brass);
    for (const h of [.21,.25,2.65,2.83]) box(B,a,h,0,.52,.062,.53,F.brass);
    box(B,a,2.89,0,.6,.17,.58,F.plum);
    B.add(P.sph,M(x+a,y+3.8,z,.13,.14,.13),C(F.brass));
  }
  // The flat lintel and the shallow rising crown are overhead, not invisible walls.
  box(H,0,2.98,0,5.69,.62,.46,F.plum);
  box(H,0,2.94,0,5.82,.071,.52,F.brass);
  for (let k=0;k<14;k++) {
    const a=-2.9+k*5.8/14,b=-2.9+(k+1)*5.8/14;
    const curve=u=>3.62+.58*Math.cos(u/2.9*Math.PI/2);
    const pa=curve(a),pb=curve(b);
    for (const d of [-1,1]) {
      const f=z+d*.227;
      H.quadF([x+a,y+3.52,f],[x+b,y+3.52,f],[x+b,y+pb,f],[x+a,y+pa,f],C(F.plum),C(F.wine),[0,0,d]);
      beam(H,[x+a,y+pa,f],[x+b,y+pb,f],.043,C(F.brass));
    }
    H.quadF([x+a,y+pa,z-.227],[x+b,y+pb,z-.227],[x+b,y+pb,z+.227],[x+a,y+pa,z+.227],C(F.brass),C(F.brass),[0,1,0]);
  }
  for (const d of [-1,1]) {
    const face=z+d*.272;
    const medal=(u,v)=>[x+u,y+3.86+v,face];
    H.quadF(medal(-.23,0),medal(0,-.20),medal(.23,0),medal(0,.20),C(F.brass),C(F.cream),[0,0,d]);
    sign(W,{text:'MIDNIGHT FAIR',x,y:y+3.58,z:face,ry:d===1?0:Math.PI,h:.45,style:'letters',fg:F.cream,glow:'#f9b970',outline:'rgba(40,18,28,.9)'});
    for (let k=-8;k<=8;k++) {
      const u=k*.312;
      H.add(P.sph,M(x+u,y+3.07,face,.042,.047,.042),C(F.cream));
      if (W.NIGHT && k%2===0) glow(W,x+u,y+3.12,face+d*.024,'#ffbd76',.35,.30);
    }
  }
  for (const a of [-2.6,2.6]) pool(W,x+a*.82,z-.28,1.44,'#ffc27b',.24,y+.011);
}

function fairWalkMarquee(W, x, y, z, yaw, span, keepLegacyPhases) {
  const fr=frame(x,z,yaw), at=(u,h,v)=>{const [a,b]=fr.p(u*span,v);return [a,y+h,b];};
  const normal=(u,v)=>[u*Math.cos(yaw)+v*Math.sin(yaw),0,-u*Math.sin(yaw)+v*Math.cos(yaw)];
  const B = W.solid, H = W.overhead, F = FAIR_TRIM;
  const box = (batch, lx, ly, lz, w, h, d, tint) => batch.add(P.box, M(...at(lx,ly,lz),w*span,h,d,yaw), C(tint));
  for (const s of [-1,1]) {
    const a = s*2.6;
    box(B,a,0,0,.62,.19,.68,F.plum);
    box(B,a,.19,0,.44,2.78,.43,F.wine);
    for (const j of [-1,1]) box(B,a+j*.14,.23,.226,.047,2.70,.055,F.brass);
    for (const h of [.21,.25,2.65,2.83]) box(B,a,h,0,.52,.062,.53,F.brass);
    box(B,a,2.89,0,.6,.17,.58,F.plum);
    box(H,a,3.06,0,.22,.73,.23,F.wine);
    box(H,a,3.74,0,.30,.083,.31,F.brass);
    H.add(P.ico1,M(...at(a,3.8,0),.13,.14,.13),C(F.brass));
  }
  // The flat lintel and the shallow rising crown are overhead, not invisible walls.
  box(H,0,2.98,0,5.69,.62,.46,F.plum);
  box(H,0,2.94,0,5.82,.071,.52,F.brass);
  for (let k=0;k<14;k++) {
    const a=-2.9+k*5.8/14,b=-2.9+(k+1)*5.8/14;
    const curve=u=>3.62+.58*Math.cos(u/2.9*Math.PI/2);
    const pa=curve(a),pb=curve(b);
    for (const d of [-1,1]) {
      const f=d*.227;
      H.quadF(at(a,3.52,f),at(b,3.52,f),at(b,pb,f),at(a,pa,f),C(F.plum),C(F.wine),normal(0,d));
      beam(H,at(a,pa,f),at(b,pb,f),.043,C(F.brass));
    }
    H.quadF(at(a,pa,-.227),at(b,pb,-.227),at(b,pb,.227),at(a,pa,.227),C(F.brass),C(F.brass),[0,1,0]);
  }
  for (const d of [-1,1]) {
    const face=d*.272;
    const medal=(u,v)=>at(u,3.86+v,face);
    H.quadF(medal(-.23,0),medal(0,-.20),medal(.23,0),medal(0,.20),C(F.brass),C(F.cream),normal(0,d));
    const [sx,sy,sz]=at(0,3.58,face);
    const plaque=fairSign(W,{text:'MIDNIGHT FAIR',x:sx,y:sy,z:sz,ry:yaw+(d===1?0:Math.PI),h:.45*span,style:'letters',fg:F.cream,glow:'#f9b970',outline:'rgba(40,18,28,.9)'});
    if(keepLegacyPhases)plaque.legacyPhases=nightSignGlowCount(plaque);
    for (let k=-8;k<=8;k++) {
      const u=k*.312;
      H.add(P.ico,M(...at(u,3.07,face),.042,.047,.042),C(F.cream));
      fairDetailGlow(W,...at(u,3.105,face+d*.024),'#ffbd76',.42,.58);
      if(W.NIGHT&&keepLegacyPhases&&k%2===0)R();
    }
  }
  for (const a of [-2.6,2.6]) {
    const [ax,az]=fr.p(a*.82*span,-.28);pool(W,ax,az,1.65,'#ffc27b',.45,y+.027);
  }
}

function fairRestBay(W, x, y, z, yaw) {
  if(W.walk) {
    // A flush stone pullout joins the main path; seating remains outside the through lane.
    const B=W.parkTrim, F=frame(x,z,yaw);
    const point=(u,v,h)=>{ const [a,b]=F.p(u,v);return [a,y+h,b]; };
    B.quadF(point(-1.23,-.42,.008),point(1.23,-.42,.008),point(1.23,.56,.008),point(-1.23,.56,.008),C('#777065'),C('#777065'),[0,1,0]);
    for(let u=0;u<10;u++) for(let v=0;v<5;v++) {
      const a=-1.225+u*.245,b=-.415+v*.195,c=C((u+2*v)%3===0?'#a79b8c':'#989084');
      B.quadF(point(a+.008,b+.007,.016),point(a+.237,b+.007,.016),point(a+.237,b+.187,.016),point(a+.008,b+.187,.016),c,c,[0,1,0]);
    }
    y+=.017;
  }
  const B=W.solid,F=FAIR_TRIM, fr=frame(x,z,yaw);
  const piece=(u,h,v,w,t,d,c)=>{
    const [a,b]=fr.p(u,v);B.add(P.box,M(a,y+h,b,w,t,d,yaw),C(c));
  };
  for (const u of [-.39,.39]) {
    piece(u,0,0,.067,.16,.22,F.plum);
    piece(u,.12,-.09,.051,.24,.045,F.plum);
  }
  for (const v of [-.07,0,.07]) piece(0,.156,v,.97,.037,.056,'#a06747');
  for (const h of [.23,.297]) piece(0,h,-.105,.97,.047,.041,'#a06747');
  for (const u of [-.89,.89]) {
    const [px,pz]=fr.p(u,0);
    if(W.walk&&u>0){
      B.add(P.cyl12,M(px,y,pz,.187,.28,.187),C(F.teal));
      B.add(P.cyl12,M(px,y+.023,pz,.196,.035,.196),C(F.plum));
      B.add(P.cyl12,M(px,y+.245,pz,.193,.029,.193),C(F.brass));
      const [mx,mz]=fr.p(u,.085);
      B.add(P.box,M(mx,y+.275,mz,.195,.052,.136,yaw),C('#1c2c30'));
      B.add(P.sph,M(px,y+.308,pz,.18,.05,.156),C(F.teal));
      piece(u,.173,.100,.066,.039,.028,F.brass);
      continue;
    }
    B.add(P.cyl12,M(px,y,pz,.213,.176,.213),C(F.teal));
    B.add(P.cyl12,M(px,y+.15,pz,.236,.05,.236),C(F.brass));
    B.add(P.cyl12,M(px,y+.187,pz,.193,.016,.193),C('#514536'));
    for(let k=0;k<5;k++) {
      const a=k*TAU/5, dx=Math.cos(a), dz=Math.sin(a), h=.085+(k%3)*.02;
      rod(B,[px+dx*.04,y+.198,pz+dz*.04],[px+dx*.12,y+.198+h,pz+dz*.12],.008,C('#577453'));
      B.add(P.ico,M(px+dx*.12,y+.198+h,pz+dz*.12,.049,.034,.049),C(k%2?F.cream:'#dc8190'));
    }
  }
}

const FAIR_LANES = [[[86,3.2],[86,-8],[80,-16],[80,-28]],[[86,-8],[88,-15.5],[91,-19.3],[98,-22]]];
// Kiosk local +Z is its service face. Project rows from the actual kerb
// instead of dropping axis-aligned kiosks on top of a diagonal route.
function fairLaneRow(a,b,distances,side) {
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len, setBack=1.83;
  const nx=-dz*side,nz=dx*side, yaw=Math.atan2(-nx,-nz);
  return distances.map(t=>[a[0]+dx*t+nx*setBack,a[1]+dz*t+nz*setBack,yaw]);
}
// Open portals at the paved approach and park-edge connections; only walking
// gets the larger street furniture. Chart/model positions remain identical.
const FAIR_GATEWAYS = [
  { id:'main', x:86, z:3, yaw:0, span:1, path:[[86,5.49],[86,4],[86,1.65]] },
  { id:'west', x:74.55, z:-27.9, yaw:-Math.PI/2, span:.85, path:[[69.38,-27.9],[71.55,-27.9],[73.1,-27.9],[77.55,-28],[78.40,-28.53],[80,-28]] },
  { id:'south', x:80, z:-31.1, yaw:Math.PI, span:.86, path:[[80,-35.61],[80,-34.35],[80,-32.6],[80,-28]] },
  { id:'east', x:102.08, z:-7.05, yaw:Math.PI/2, span:.84, path:[[102.76,-7.05],[100.9,-7.05],[99.43,-7.9],[98.34,-8.02]] },
];
// The east promenade uses the Fair-side verge, not the center of the
// vehicle lane. West and south feed the same continuous external sidewalk.
const FAIR_OUTSIDE = [
  [[106.24,-7.05],[107.0,-7.05],[107.0,4.7],[105.6,4.7]],
];
const FAIR_WALK_LANES=[...FAIR_LANES,...FAIR_GATEWAYS.map(g=>g.path),...FAIR_OUTSIDE];
const FAIR_STONE = [[2.15,'#82776a'],[1.98,'#a49a8d']];
function fairPaverRuns(paths,r){
  return paths.flatMap(path=>path.slice(1).map(([x,z],i)=>{
    const [a,b]=path[i],dx=x-a,dz=z-b;
    return {a,b,dx,dz,q:dx*dx+dz*dz,r,loX:Math.min(a,x)-r-.2,hiX:Math.max(a,x)+r+.2,
      loZ:Math.min(b,z)-r-.2,hiZ:Math.max(b,z)+r+.2};
  }));
}
const FAIR_CORE_RUNS=fairPaverRuns(FAIR_LANES,1.045);
const FAIR_EXIT_RUNS=fairPaverRuns([...FAIR_GATEWAYS.map(g=>g.path),...FAIR_OUTSIDE],.73);
const FAIR_PAVER_RUNS=[...FAIR_CORE_RUNS,...FAIR_EXIT_RUNS];
function fairPaverField(x,z,runs=FAIR_PAVER_RUNS){
  let f=-3;
  for(const {a,b,dx,dz,q,r,loX,hiX,loZ,hiZ} of runs){
    if(x<loX||x>hiX||z<loZ||z>hiZ)continue;
    const d=clamp(((x-a)*dx+(z-b)*dz)/q,0,1);
    f=Math.max(f,r-Math.hypot(x-a-d*dx,z-b-d*dz));
  }
  // Preserve the asphalt of the live road. Its east gate transition is a
  // marked crossing, not a stone slab across traffic.
  const east=Math.max(102.80-x,x-106.20,z-4,-42-z);
  const neon=Math.max(67-x,x-106,5.50-z,z-8.50);
  const southRoad=-37.28665+(x-72.33284)*.02;
  const south=Math.max(72.33-x,x-81.33,Math.abs(z-southRoad)-1.50);
  const westRoad=68.12870+(z+32.95022)*(-.06);
  const west=Math.max(-32.95-z,z+24.47,Math.abs(x-westRoad)-1.50);
  return Math.min(f,east,neon,south,west,8.56-z);
}
function fairWalkPaving(W,y) {
  const B=W.fairPaving=new Batch(), mortar=C('#777065'), field=fairPaverField;
  // Use the same stone lattice for verges, exterior paths and the original
  // midway. Exactly one mortar polygon per cell, not overlapping aprons.
  const ramp=(x,z)=>z>8.12&&Math.abs(x-86)<.76?clamp((z-8.12)/.40,0,1)*CURB:0;
  const clip=(corners)=>{
    const poly=[];
    for(let k=0;k<corners.length;k++){
      const a=corners[k],b=corners[(k+1)%corners.length],f=field(...a),g=field(...b);
      if(f>=0)poly.push(a);
      if((f>=0)!==(g>=0)){const t=f/(f-g);poly.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)]);}
    }
    return poly;
  };
  const bed=(poly)=>{
    const p=([a,b])=>[a,y+.008+ramp(a,b),b],origin=p(poly[0]);
    for(let j=1;j<poly.length-1;j++)B.tri(origin,p(poly[j]),p(poly[j+1]),mortar);
  };
  const palette=['#989084','#a79b8c','#a1978d','#8f8981','#aba497','#9e9383'].map(C);
  const random=(i,j,k=0)=>{
    let h=Math.imul(i+61,374761393)^Math.imul(j+29,668265263)^Math.imul(k+13,144664877);
    h=Math.imul(h^(h>>>13),1274126177);
    return ((h^(h>>>16))>>>0)/4294967296;
  };
  const width=.245,depth=.185;
  for(let j=-38;j<205;j++){
    const z=-29.13+j*depth, stagger=(j%2)*width*.5;
    for(let i=-43;i<119;i++){
      const x=78.75+i*width+stagger;
      if(field(x+width*.5,z+depth*.5)<-.15)continue;
      const ox=(random(i,j,1)-.5)*.009,oz=(random(i,j,2)-.5)*.006;
      const ax=x+.009+ox,bx=x+width-.009+ox,az=z+.008+oz,bz=z+depth-.008+oz;
      const cell=clip([[x,z],[x,z+depth],[x+width,z+depth],[x+width,z]]);
      if(cell.length>=3)bed(cell);
      const poly=clip([[ax,az],[ax,bz],[bx,bz],[bx,az]]);
      if(poly.length<3)continue;
      const cx=poly.reduce((v,p)=>v+p[0],0)/poly.length,cz=poly.reduce((v,p)=>v+p[1],0)/poly.length;
      const nearEdge=field(cx,cz)<.18, top=palette[Math.floor(random(i,j,3)*palette.length)].clone()
        .multiplyScalar((nearEdge?.91:1)*(.94+random(i,j,4)*.12));
      if(fairPaverField(cx,cz,FAIR_CORE_RUNS)<0){
        const p=([a,b])=>[a,y+.017+ramp(a,b),b],base=p(poly[0]);
        for(let j=1;j<poly.length-1;j++)B.tri(base,p(poly[j]),p(poly[j+1]),top);
        continue;
      }
      const bevel=(a,k)=>[lerp(a[0],cx,.075),y+.016+random(i,j,5)*.003+(random(i,j,8+k)-.5)*.0015,lerp(a[1],cz,.075)];
      const inner=poly.map(bevel);
      const bevelColor=top.clone().multiplyScalar(.86),middle=top.clone().multiplyScalar(.97+random(i,j,6)*.065);
      const height=inner.reduce((v,p)=>v+p[1],0)/inner.length;
      for(let k=0;k<poly.length;k++){
        const m=(k+1)%poly.length,a=poly[k],b=poly[m];
        B.quadF([a[0],y+.009,a[1]],[b[0],y+.009,b[1]],inner[m],inner[k],bevelColor,top,[0,1,0]);
        B.tri([cx,height,cz],inner[k],inner[m],middle,top,top);
      }
    }
  }
  const rr=W.sidewalkRamps, p=(x,z)=>[x,y+ramp(x,z),z];
  // Smooth real-height curb transition into the near building's footway.
  rr.quadF(p(85.33,8.12),p(85.33,8.54),p(86.67,8.54),p(86.67,8.12),C('#aaa18d'),C('#aaa18d'),[0,1,0]);
  const mark=C('#e6dcbe'), stripe=(x,z)=>[x,y+.009,z];
  for(let i=0;i<6;i++){
    const a=5.56+i*.455,b=a+.236;
    W.marks.quadF(stripe(85.35,a),stripe(85.35,b),stripe(86.65,b),stripe(86.65,a),mark,mark,[0,1,0]);
  }
  for(let i=0;i<6;i++){
    const a=-38.57+i*.47,b=a+.245;
    W.marks.quadF(stripe(79.38,a),stripe(79.38,b),stripe(80.62,b),stripe(80.62,a),mark,mark,[0,1,0]);
    const u=66.42+i*.47,v=u+.245;
    W.marks.quadF(stripe(u,-28.52),stripe(u,-27.28),stripe(v,-27.28),stripe(v,-28.52),mark,mark,[0,1,0]);
  }
  // The far sides join the existing lower walking sidewalk curb. Add
  // shallow wings only on its verge; leave the middle lanes unobstructed.
  const curb=(x,z,h)=>[x,y+h,z],fill=C('#aaa18d');
  rr.quadF(curb(79.36,-38.33,0),curb(79.36,-38.73,CURB),curb(80.64,-38.73,CURB),curb(80.64,-38.33,0),fill,fill,[0,1,0]);
  rr.quadF(curb(66.02,-28.54,CURB),curb(66.02,-27.26,CURB),curb(66.41,-27.26,0),curb(66.41,-28.54,0),fill,fill,[0,1,0]);
  for(let i=0;i<7;i++){
    const a=102.86+i*.47,b=a+.245;
    W.marks.quadF(stripe(a,-7.68),stripe(a,-6.42),stripe(b,-6.42),stripe(b,-7.68),mark,mark,[0,1,0]);
  }
}


function fairSign(W,s){return sign(W,{...s,fairFixture:true});}
// Keep new Fair lighting variation independent of the stream that places other districts and cars.
function fairDetailGlow(W,x,y,z,hex,size,k=1){
  if(!W.NIGHT)return;
  const c=CS(hex);W.glow.p.push(x,y,z);W.glow.c.push(c.r*k,c.g*k,c.b*k);W.glow.s.push(size);
  W.glow.ph.push(hash2(x*17+y*11,z*31+y*19));
}
// Map-space coordinates, shared by the aerial set, street walk, and independent NPC/game controllers.
const FAIR_ATTRACTIONS = [
  {id:'fair-maze',theme:'hedge-maze',playability:'timed-game-hook',attend:[89.24,-3.99,Math.PI],path:[[86,-3.2],[87.4,-3],[88.8,-3],[89,-3.2],[89.48,-3.54]]},
  {id:'fair-maze-exit',theme:'hedge-maze',playability:'exit',attend:[89.35,-.94,-Math.PI/2],path:[[86,-3.2],[87.4,-3],[88.8,-3],[89,-3.2],[89.06,-2.46],[89.06,-.56],[89.48,-.42]]},
  {id:'haunted-house',theme:'haunted-mansion',playability:'decorative',attend:[97.36,-23.15,0],path:[[91,-19.3],[98,-22],[99,-22.8],[99,-23],[98.8,-23.2],[98.76,-23.28]]},
  {id:'ferris-wheel',theme:'ferris-wheel',playability:'decorative',attend:[93.98,-8.18,0],path:[[86,-6],[88.41,-6.15],[91.37,-7.12],[94.72,-8.24]]},
  {id:'drop-tower',theme:'drop-tower',playability:'decorative',attend:[99.37,-8.43,0],path:[[94.72,-8.24],[96.26,-7.91],[98.34,-8.02],[99.85,-8.34]]},
  {id:'carousel',theme:'carousel',playability:'decorative',attend:[82.90,-16.92,.22],path:[[80,-16.15],[81.1,-16.42],[82.89,-17.31]]},
  {id:'bumper-cars',theme:'bumper-cars',playability:'decorative',attend:[80.81,1.62,0],path:[[86,2.60],[82.80,2.40],[82.59,2.57],[80.2,2.15],[80.2,1.45]]},
  {id:'violet-big-top',theme:'big-top',playability:'decorative',attend:[81.91,-4.21,0],path:[[86,-5.90],[84.34,-5.38],[84.4,-5.4],[82.6,-4.2],[82.6,-4],[82.63,-3.93],[81.16,-3.91]]},
  {id:'crimson-big-top',theme:'big-top',playability:'decorative',attend:[77.26,-20.11,0],path:[[80,-18.45],[78.28,-19.1],[76.53,-20.05]]},
  {id:'teal-big-top',theme:'big-top',playability:'decorative',attend:[88.80,-23.84,-.27],path:[[89.52,-17.78],[89.6,-17.8],[91,-22.6],[91.8,-23.4],[90.48,-23.54],[89.57,-23.82]]},
];
const FAIR_TRADES = [
  {id:'cider-cart',theme:'cider',label:'SPICED CIDER',x:82.73,z:-2.42,yaw:Math.PI/2,access:[[84.34,-5.38],[84.68,-3.52],[83.60,-2.42]],cloth:'#a04744',goods:['#724d39','#cf9b4e','#d28e68']},
  {id:'sweet-cart',theme:'confectionery',label:'FAIR SWEETS',x:76.96,z:-13.60,yaw:Math.PI/2,access:[[80,-16.6],[79.14,-15.07],[78.12,-13.60]],cloth:'#586f89',goods:['#d9979c','#e4c893','#b5b889']},
  {id:'prize-counter',theme:'prizes',label:'PRIZE EXCHANGE',x:95.15,z:-24.13,yaw:0,attend:[94.70,-23.26],access:[[96.5,-21.42],[96.07,-22.96],[95.15,-23.17]],cloth:'#4e754d',goods:['#a98243','#ab7072','#cdb8a1']},
  {id:'photo-cart',theme:'photographs',label:'FAIR PHOTOS',x:76.14,z:-26.45,yaw:Math.PI/2,access:[[80,-25.68],[78.27,-25.91],[77.25,-26.45]],cloth:'#68527c',goods:['#ac9471','#697b92','#d7c8a4']},
  {id:'ride-tickets',theme:'tickets',label:'RIDE TICKETS',x:98.80,z:-6.71,yaw:Math.PI,access:[[96.26,-7.91],[98.25,-8.10],[98.80,-7.62]],cloth:'#426979',goods:['#b85b50','#d1a754','#eadbc0']},
];
// Flyers, photographs, prizes and refreshments are non-game booths too,
// not just the ticket counter. Preserve all authored aerial props.
const fairTradesIn=W=>W.walk?[]:FAIR_TRADES;
const fairPath=(W,a)=>W.walk&&a.id==='teal-big-top'?[...a.path.slice(0,2),[90.37,-21.10],[90.36,-22.05],...a.path.slice(2)]:a.path;
function fairDistrictGround(W,y){
  const B=W.parkTrim;
  // Landings use different masonry finishes without turning into disconnected colored slabs.
  // Keep the original paved midway and install continuous stone approaches on either side of it.
  const beds=[
    [78.65,-1.0,4.28,2.32,'#8e8980','#b5a797'],      // bumper-car service court
    [81.07,-7.18,3.62,3.63,'#93806a','#bcab8b'],     // brass and ochre big top court
    [76.65,-22.61,2.72,3.01,'#997a72','#bc9484'],    // red canvas court
    [89.55,-26.10,2.78,2.55,'#80928d','#9eb1a7'],    // teal canvas court
    [84.0,-20.15,3.80,3.78,'#8f867d','#b49f85'],    // carousel roundel
    [94.2,-12.86,5.51,5.07,'#8b918e','#a9aca3'],    // wheel heavy stone plinth apron
    [98.6,-25.64,4.10,4.42,'#625f6e','#897e87'],    // haunted slate manor court
    [99.9,-9.74,1.53,1.74,'#8d7c91','#b4a0a8'],     // drop-tower basalt and egg powder
    [89.2,-2.01,1.14,2.06,'#7c8c72','#a9ad8c'],     // maze ticket and exit apron
  ];
  const runs=[...FAIR_ATTRACTIONS,...fairTradesIn(W).map(o=>({path:o.access}))].flatMap(o=>fairPath(W,o).slice(1).map(([x,z],i)=>{
    const a=fairPath(W,o)[i],dx=x-a[0],dz=z-a[1];return [a[0],a[1],dx,dz,dx*dx+dz*dz];}));
  const oldRuns=FAIR_LANES.flatMap(o=>o.slice(1).map(([x,z],i)=>{
    const a=o[i],dx=x-a[0],dz=z-a[1];return[a[0],a[1],dx,dz,dx*dx+dz*dz];
  }));
  const dist=(list,x,z)=>{
    let d=Infinity;for(const [ax,az,dx,dz,q] of list){const t=clamp(((x-ax)*dx+(z-az)*dz)/q,0,1);
      d=Math.min(d,Math.hypot(ax+dx*t-x,az+dz*t-z));}return d;
  };
  const at=(x,z,h)=>[x,y+h,z];
  const p=(x,z,h,col)=>C(col).multiplyScalar(.92+hash2(x+87,z-4)*.156+h);
  const zone=(x,z)=>{
    // Stay visually beneath 2.04's original herringbone center strips, even where a new path meets them.
    if(W.walk ? fairPaverField(x,z)>-.20 : dist(oldRuns,x,z)<1.015)return null;
    let best=null;
    for(const [a,b,w,d,edge,core] of beds){const q=Math.hypot((x-a)/w,(z-b)/d);if(q<.995&&(!best||q<best[0]))best=[q,edge,core];}
    if(dist(runs,x,z)<.65&&(!best||best[0]>.9))return [dist(runs,x,z)/.67,'#887a69','#baa991'];
    return best;
  };
  const box=(x,z,w,d,h,c)=>B.quadF(at(x-w/2,z-d/2,h),at(x-w/2,z+d/2,h),at(x+w/2,z+d/2,h),at(x+w/2,z-d/2,h),c,c,[0,1,0]);
  const size=W.walk?.28:.37,depth=W.walk?.21:.27;
  for(let j=0,z=-31;z<=3.1;z+=depth,j++)for(let i=0,x=74.25+(j%2)*size*.48;x<=102.65;x+=size,i++){
    const group=zone(x,z);if(!group)continue;
    const [q,edge,core]=group,h=.009+hash2(x*17,z*19)*.0008, dark=q>.91;
    box(x,z,size+.004,depth+.004,h,C(dark?edge:'#746954'));
    const ox=(hash2(i,j)-.5)*.012,oz=(hash2(j,i)-.5)*.010;
    box(x+ox,z+oz,size-.012,depth-.013,h+.008,p(x,z,dark?-.01:0,dark?edge:core));
  }
  // A painted planting plan is shared across both views. The moving/collision model
  // remains the actual ground and same physical paving, not a capability-changing texture.
  W.paint.push((c,X,Y,S,path,line)=>{
    for(const [x,z,rx,rz,fill,stroke] of [
      [76.37,-6.4,2.72,3.72,'#788b59','#a5a77a'],[77.51,-17.98,2.14,2.15,'#889661','#b6b37f'],
      [85.6,-29.34,3.61,1.55,'#7b8d57','#b9aa82'],[94.28,-30.10,2.03,1.30,'#78865e','#b2a67e'],
      [100.98,-19.10,1.15,5.25,'#78865d','#9c977b'],[100.93,-2.48,1.14,4.65,'#7e8c61','#a9ab80'],
      [92.38,2.09,5.13,.64,'#84915d','#b0a77d'],[84.18,-10.50,1.48,1.27,'#8c9262','#b1a784'],
      [80.80,-12.33,1.82,1.61,'#88955e','#aca87e'],[87.44,-22.00,1.37,.96,'#899766','#acaa83'],
    ]){
      c.beginPath();c.ellipse(X(x),Y(z),rx*S,rz*S,0,0,TAU);c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=S*.09;c.stroke();
      for(let i=0;i<22;i++){
        const angle=i*2.39996,rr=Math.sqrt(hash2(i,x))*.94,sz=(.08+.17*hash2(i,z))*S;
        c.beginPath();c.ellipse(X(x+Math.cos(angle)*rx*rr),Y(z+Math.sin(angle)*rz*rr),sz*1.3,sz,.32,0,TAU);
        c.fillStyle=i%2?'rgba(76,114,49,.19)':'rgba(196,190,117,.23)';c.fill();
      }
    }
  });
}
function fairLandscaping(W,y){
  const R=W.overhead,T=W.parkTrim,B=W.solid,terracotta=C('#8f6e4e'),beige=C('#b5a687'),leaf=['#64774c','#708750','#506745','#879255'].map(C);
  // Keep new planting on explicitly bounded islands, never at an entrance, curb cut or ride boarding point.
  for(const [x,z,rx,rz] of [
    [75.94,-7.2,.65,1.59],[77.15,-18.05,.84,.65],[84.9,-28.78,1.64,.63],
    [93.75,-30.35,1.24,.57],[100.9,-17.96,.56,2.13],[100.92,-20.94,.55,.86],
    [91.02,2.12,1.52,.33],[96.04,2.12,2.23,.33],[81.6,-12.46,1.13,.53],
    [85.16,-10.64,.66,.64],
  ]){
    T.add(P.cyl20,M(x,y+.017,z,rx,.067,rz),terracotta);
    T.add(P.cyl20,M(x,y+.075,z,rx*.91,.035,rz*.91),C('#5d573d'));
    const n=Math.max(5,Math.floor((rx+rz)*5));
    for(let i=0;i<n;i++){
      const a=i*2.399963,d=Math.sqrt((i+.3)/n)*.83,px=x+Math.sin(a)*rx*d,pz=z+Math.cos(a)*rz*d;
      const c=leaf[i%leaf.length],r=.16+hash2(px,pz)*.087;
      R.add(P.ico,M(px,y+.083,pz,r,.17+hash2(pz,px)*.18,r,i*.32),c);
      if(i%3===0)R.add(P.ico,M(px+.03,y+.274,pz+.04,r*.28,.05,r*.31,a),C(i%2?'#d0a96e':'#ad7981'));
    }
  }
  // Grounded amber path bollards and the appropriate entrance side, not a runway down the center.
  for(const [x,z] of (W.walk
    ? [[88.64,.19],[90.84,-9.2],[95.78,-6.83],[97.36,-9.02],[87.40,-14.1],[82.8,-15.45],[78.37,-21.25],[79.36,-2.31],[96.95,-23.2],[90.55,-24.72],[81.88,-3.50]]
    : [[88.63,-4.32],[88.64,.19],[91.05,-7.50],[95.78,-7.32],[98.08,-8.94],
    [87.55,-14.31],[83.04,-15.77],[79.0,-21.25],[79.36,-2.31],[93.54,-21.88],[98.76,-22.89],[90.38,-24.39],[82.24,-4.60]])){
    const latePath=[...FAIR_PAVER_RUNS,...fairPaverRuns(FAIR_ATTRACTIONS.map(a=>a.path),.65)];
    let px=x,pz=z;
    if(W.walk&&fairPaverField(x,z,latePath)>-.17){
      const safe=[];
      for(let r=.30;r<=2.25;r+=.15)for(let k=0;k<16;k++){
        const a=k*TAU/16,u=x+r*Math.cos(a),v=z+r*Math.sin(a);
        if(u>73.2&&u<102.5&&v>-32.9&&v<2.8&&fairPaverField(u,v,latePath)<-.20)safe.push([u,v]);
      }
      if(!safe.length)continue;
      [px,pz]=safe[0];
    }
    if(W.walk)(W.fairBollards??=[]).push([px,pz]);
    B.add(P.cyl8,M(px,y,pz,.074,.525,.074),C('#3c4044'));
    B.add(P.cyl8,M(px,y,pz,.112,.069,.112),beige);
    R.add(P.cyl8,M(px,y+.50,pz,.095,.062,.095),C('#7a6643'));
    R.add(P.cyl8,M(px,y+.551,pz,.065,.084,.065),C('#e9c980'));
    R.add(P.cone8,M(px,y+.629,pz,.093,.087,.093),C('#3c4044'));
    if(W.NIGHT){fairDetailGlow(W,px,y+.586,pz,'#ffc66f',.33,.42);pool(W,px,pz,.58,'#ffc26c',.21,y+.032);}
  }
}
function fairTradeKiosk(W,y,o){
  const fr=frame(o.x,o.z,o.yaw),stage=W.overhead, base=W.solid;
  const wood=C('#5a4e43'),trim=C('#b28b52'),canvas=C('#ecd9b6'),primary=C(o.cloth),dark=C('#3a3432'),ivory=C('#f2dcbc');
  const pt=(a,h,b)=>{const [x,z]=fr.p(a,b);return [x,y+h,z];};
  const box=(B,a,h,b,w,t,d,color)=>B.add(P.box,M(...pt(a,h,b),w,t,d,o.yaw),color);
  box(base,0,0,-.015,1.19,.358,.65,wood);
  box(stage,0,.328,.25,1.25,.069,.30,trim);
  for(const a of [-.55,.55])for(const t of [-.267,.258]){
    box(stage,a,.072,t,.081,.82,.07,dark);box(stage,a,.105,t,.114,.078,.105,trim);
  }
  for(let a=-.48;a<.51;a+=.12)box(stage,a,.075,.317,.108,.226,.023,shade(primary,1.08+hash2(a,o.x)*.16));
  box(stage,0,.40,-.287,1.015,.409,.052,shade(primary,.55));
  box(stage,0,.504,-.217,1.058,.029,.125,wood);
  box(stage,0,.654,-.219,1.02,.025,.133,trim);
  for(let k=0;k<6;k++){
    const a=-.62+k*.2065,b=a+.207,c=k%2?primary:canvas;
    stage.quadF(pt(a,.935,-.35),pt(b,.935,-.35),pt(b,.815,.421),pt(a,.815,.421),c,shade(c,.85),[0,1,0]);
    stage.quadF(pt(a,.815,.421),pt(b,.815,.421),pt(b,.755,.421),pt(a,.755,.421),c,shade(c,.85),[Math.sin(o.yaw),0,Math.cos(o.yaw)]);
    beam(stage,pt(a,.937,-.352),pt(a,.817,.422),.012,shade(canvas,.85));
  }
  box(stage,0,.661,.345,1.11,.098,.080,dark);
  const [sx,sy,sz]=pt(0,.742,.390);
  fairSign(W,{text:o.label,x:sx,y:sy,z:sz,ry:o.yaw,h:.105,style:'letters',fg:'#ffedc1',glow:'#ffcc81',outline:'rgba(15,10,18,.96)'});
  for(let j=0;j<3;j++){
    const x=(j-1)*.27,col=C(o.goods[j]);
    box(stage,x,.398,.188,.22,.027,.14,wood);
    if(o.theme==='prizes'){
      stage.add(P.ico,M(...pt(x,.475,.192),.082,.115,.065,o.yaw),col);
      for(const side of [-1,1])stage.add(P.ico,M(...pt(x+side*.045,.536,.193),.027,.046,.035,o.yaw),ivory);
    }else if(o.theme==='photographs'||o.theme==='tickets'){
      for(let k=0;k<3;k++)box(stage,x+.014*k,.424+.017*k,.192,.155,.017,.096,shade(col,1+k*.095));
    }else for(let k=0;k<3;k++){
      const xx=x+(k-1)*.059;
      stage.add(P.cyl8,M(...pt(xx,.424,.196),.026,.072+k*.016,.027,o.yaw),col);
      stage.add(P.ico,M(...pt(xx,.483+k*.011,.196),.029,.029,.025,o.yaw),ivory);
    }
    for(let k=0;k<2;k++)stage.add(P.cyl8,M(...pt(x+.035*k,.686,-.208),.027,.063,.030,o.yaw),shade(col,.86+k*.14));
  }
  if(W.NIGHT)for(const u of [-.40,.40]){
    const q=pt(u,.78,.365);stage.add(P.ico,M(...q,.031,.035,.03),ivory);
    fairDetailGlow(W,...q,'#ffba76',.32,.39);
  }
}

// Fixed, audited 11 x 6 garden. Digits carry an opening east (1) and south (2).
// Loops on both sides of the compass offer real alternate routes; the compass
// remains the only connection between the entrance and exit sections.
const FAIR_MAZE_LINKS = [
  '11333111312','12301102232','32130130020',
  '11223332302','12102212222','11110111110',
];
const FAIR_MAZE = {
  entrance:{x:89.48,z:-3.54}, start:{x:90.52,z:-3.54},
  checkpoint:{x:99.88,z:-2.50}, exit:{x:89.48,z:-.42},
  bounds:{x0:90,x1:101.44,z0:-5.10,z1:1.14},
};
const MAZE_STEP=1.04, MAZE_EDGE=.219;
function fairMazeWallLines(){
  const {x0,x1,z0,z1}=FAIR_MAZE.bounds, walls=[];
  const wall=(a,b,c,d,outer=false)=>walls.push([a,b,c,d,outer]);
  wall(x0,z0,x1,z0,true);wall(x0,z1,x1,z1,true);wall(x1,z0,x1,z1,true);
  // Two deliberate gate gaps; visually and physically identical on the overview perimeter.
  let from=z0;
  for(const {z} of [FAIR_MAZE.entrance,FAIR_MAZE.exit]){
    wall(x0,from,x0,z-.47,true);from=z+.47;
  }
  wall(x0,from,x0,z1,true);
  for(let r=0;r<6;r++)for(let c=0;c<11;c++){
    const ox=x0+c*MAZE_STEP,oz=z0+r*MAZE_STEP,n=Number(FAIR_MAZE_LINKS[r][c]);
    if(c<10&&!(n&1))wall(ox+MAZE_STEP,oz,ox+MAZE_STEP,oz+MAZE_STEP);
    if(r<5&&!(n&2))wall(ox,oz+MAZE_STEP,ox+MAZE_STEP,oz+MAZE_STEP);
  }
  return walls;
}
function fairMaze(W,y){
  const B=new Batch(),block=new Batch(),T=W.parkTrim;
  const {x0,x1,z0,z1}=FAIR_MAZE.bounds;
  const rect=(x,z,h,w,d,c,height=.016)=>T.add(P.box,M(x,y+h,z,w,height,d),C(c));
  rect((x0+x1)/2,(z0+z1)/2,.009,x1-x0+.26,z1-z0+.26,'#707c4d');
  if(W.walk){
    const palette=['#b2a079','#a89974','#b5a986','#ae9f80','#a99a79'];
    for(let r=0;r<6;r++)for(let c=0;c<11;c++){
      const ox=x0+c*MAZE_STEP,oz=z0+r*MAZE_STEP,area=(dx,dz,w,d)=>rect(ox+dx,oz+dz,.029,w,d,palette[Math.floor(hash2(c*31+dx,r*71+dz)*palette.length)],.006);
      for(let j=0;j<4;j++)for(let k=0;k<4;k++)area((j+.5)*.20+.12,(k+.5)*.20+.12,.197,.197);
      const n=Number(FAIR_MAZE_LINKS[r][c]);
      if(n&1)area(1.04,.52,.246,.79);
      if(n&2)area(.52,1.04,.79,.246);
    }
    for(const {z} of [FAIR_MAZE.entrance,FAIR_MAZE.exit])rect(x0,z,.028,.28,.80,'#a39a72',.006);
  }
  const bark=C('#5c583a'),dark=C('#283e31'),foliage=['#556f46','#647d4b','#526c45','#5c7547','#687d4e','#4d6842'].map(C);
  const points=fairMazeWallLines();
  for(let i=0;i<points.length;i++){
    const [a,b,c,d,outer]=points[i];if(!W.walk&&!outer)continue;
    const horizontal=a!==c,length=Math.hypot(c-a,d-b),ry=horizontal?0:Math.PI/2;
    const mx=(a+c)/2,mz=(b+d)/2,top=1.12, half=(outer?.02:.042);
    // A grounded soil base and a closed broad clipped crown remain solid even between the detailed leaves.
    const width=MAZE_EDGE, at=(g,h,n)=>[lerp(a,c,g)+(horizontal?0:n),y+h,lerp(b,d,g)+(horizontal?n:0)];
    const end=outer?.016:.066;
    block.add(P.box,M(mx,y-.035,mz,length+end,top+.038,width,ry),dark);
    B.add(P.box,M(mx,y,mz,length+end,.122,width+.037,ry),bark);
    const plate=outer?Math.min(18,Math.ceil(length/.25)):4;
    for(let k=0;k<plate;k++){
      const f=k/plate,g=(k+1)/plate,n=(k+.5)/plate;
      const q=hash2(i*13,k*19),col=foliage[Math.floor(q*foliage.length)];
      const dy=(hash2(i*31,k*7)-.5)*.075;
      B.add(P.box,M(...at(n,.119,0),(length/plate)+.024,.908+dy,width-.020,ry),shade(col,.79));
      for(const side of [-1,1]){
        const qcol=shade(col,side<0?.88:1.05);
        B.quadF(at(f,.113,side*.12),at(g,.113,side*.12),at(g,.956+dy,side*(.117+half)),at(f,.956+dy,side*(.117+half)),shade(qcol,.82),qcol,horizontal?[0,0,side]:[side,0,0]);
        B.add(P.ico,M(...at(n,.88+dy,side*.093),horizontal?length/plate*.54:.08,.177,horizontal?.08:length/plate*.54,k*.38),shade(qcol,1.15));
        if(k%2===1||!outer)B.add(P.ico,M(...at(n,.38+dy,side*.126),horizontal?length/plate*.41:.042,.121,horizontal?.042:length/plate*.41,k*.42),shade(qcol,.99));
      }
      // Randomized but deterministic clipped living top, not a flat concrete silhouette.
      B.add(P.ico,M(...at(n,1.017+dy,0),horizontal?length/plate*.62:.189,.133,horizontal?.189:length/plate*.62,i*.64),shade(col,1.11));
    }
  }
  if(!W.walk){
    // An aerial view sees the same portals, shape and hedge-garden identity, not a free plan of the timed challenge.
    // Interior layout is deliberately not included at all; a dense, compact overhead grove occupies that silhouette.
    for(let r=0;r<5;r++)for(let c=0;c<9;c++){
      const a=hash2(c*43,r+1),b=hash2(c,r*27+5),x=x0+1.31+c*1.01+(a-.5)*.50,z=z0+.90+r*1.10+(b-.5)*.37;
      B.add(P.ico1,M(x,y+.83,z,.89+a*.24,.43+b*.32,.74+b*.23,a*TAU),shade(foliage[(r*4+c*5)%6],.97+b*.24));
      B.add(P.ico,M(x-.38,y+1.22,z+.19,.44,.27,.46,b*TAU),foliage[(c+r+1)%6]);
    }
  }
  const add=(batch,name,draw,solid)=>{
    if(!batch.tris)return;
    const g=batch.geometry(),m=draw?new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96}):new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
    if(draw){
      // One tiny repeating leaf atlas adds layered broadleaf grain without extra geometry or draws.
      const image=canvas(256,256),ctx=image.getContext('2d');
      ctx.fillStyle='#909090';ctx.fillRect(0,0,256,256);
      for(let i=0;i<1800;i++){
        const x=256*hash2(i,11),z=256*hash2(i,25),a=TAU*hash2(i,1),sz=1.8+6.3*hash2(i,4);
        const light=Math.round(113+132*hash2(i,35));ctx.fillStyle=`rgb(${light},${light},${light})`;
        for(const dx of [-256,0,256])for(const dz of [-256,0,256]){
          if(x+dx < -10 || x+dx > 266 || z+dz < -10 || z+dz > 266)continue;
          ctx.beginPath();ctx.ellipse(x+dx,z+dz,sz,sz*.41,a,0,TAU);ctx.fill();
        }
      }
      const tex=new THREE.CanvasTexture(image);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
      tex.anisotropy=W.low?1:2;tex.encoding=THREE.sRGBEncoding;
      const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
      for(let i=0;i<p.count;i++){
        const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));
        const x=p.getX(i),h=p.getY(i),z=p.getZ(i),f=1.52;
        uv[i*2]=(ax>ay&&ax>az?z:x)*f;uv[i*2+1]=(ay>ax&&ay>az?z:h)*f;
      }
      g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      m.map=tex;m.color.setRGB(1.28,1.28,1.28);W.disposables.push(tex);
    }
    const o=new THREE.Mesh(g,m);o.name=name;o.castShadow=draw;o.receiveShadow=draw;o.userData.fwSolid=solid;
    W.group.add(o);W.disposables.push(g,m);
  };
  add(B,'Midnight Fair living hedges',true,false);
  if(W.walk)add(block,'Fair maze hedge collision: physical walls',false,true);

  const gold=C('#b09753'),cream=C('#d4c5a2'),iron=C('#283c34'),brass=C('#725b34');
  const arch=(z,enter)=>{
    const face=x0-.035, outside=face-.155, R=W.walk?W.overhead:W.solid, s=enter?1:0;
    for(const b of [-1,1]){
      const az=z+b*.54;W.solid.add(P.box,M(face,y,az,.29,.16,.24),cream);
      W.solid.add(P.cyl8,M(face,y+.12,az,.071,1.31,.080),iron);
      W.solid.add(P.cyl8,M(face,y+1.23,az,.115,.10,.115),gold);
      W.solid.add(P.ico,M(face,y+1.32,az,.079,.092,.079),cream);
      W.overhead.add(P.box,M(outside,y+.93,az,.108,.15,.101),brass);
      if(W.NIGHT)fairDetailGlow(W,outside-.013,y+1.01,az,'#ffca7b',.35,.42);
    }
    for(let k=0;k<10;k++){
      const u=-1+k/5,v=u+.2, at=n=>[face,y+1.30+.33*Math.sqrt(Math.max(0,1-n*n)),z+n*.54];
      beam(R,at(u),at(v),.034,iron);
    }
    R.add(P.box,M(face-.07,y+1.258,z,.115,.241,s?1.23:.86),iron);
    R.add(P.box,M(face-.082,y+1.245,z,.123,.026,s?1.24:.87),gold);
    R.add(P.box,M(face-.082,y+1.490,z,.123,.026,s?1.24:.87),gold);
    fairSign(W,{text:enter?'HEDGE MAZE':'MAZE EXIT',x:outside,y:y+1.455,z,ry:-Math.PI/2,h:.169,style:'letters',fg:'#fff1b6',glow:'#f3c77b',outline:'rgba(20,23,21,.95)'});
    if(W.NIGHT)pool(W,face-.48,z,.78,'#ffcb82',.32,y+.040);
  };
  arch(FAIR_MAZE.entrance.z,true);arch(FAIR_MAZE.exit.z,false);
  if(W.walk){
    // Sell at the playable entrance, not at a remote booth. Match the
    // walking-goal visual vocabulary, but use a dark-rimmed amber ring.
    const lobby=FAIR_MAZE.entrance, entryRing=new THREE.Group();
    entryRing.name='Fair maze ticket ground ring';
    entryRing.position.set(lobby.x,y+.026,lobby.z);
    entryRing.visible=false;
    for(const [inner,outer,h,color] of [[.298,.445,0,'#49301d'],[.324,.419,.0008,'#ffbf58']]){
      const g=new THREE.RingGeometry(inner,outer,48).rotateX(-Math.PI/2);
      const material=new THREE.MeshBasicMaterial({color:C(color),transparent:true,depthWrite:false,toneMapped:false,side:THREE.FrontSide});
      const m=new THREE.Mesh(g,material);m.position.y=h;m.userData.fwSolid=false;m.renderOrder=h?9:8;
      entryRing.add(m);W.disposables.push(g,material);
    }
    W.group.add(entryRing);

    const {x,z}=FAIR_MAZE.checkpoint, dir=Math.PI/2;
    T.add(P.cyl12,M(x,y+.030,z,.32,.015,.32),brass);
    T.add(P.cyl12,M(x,y+.046,z,.267,.007,.267),iron);
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4, q=k%2?.112:.228;
      const front=[x+q*Math.sin(a),y+.054,z+q*Math.cos(a)];
      T.tri([x,y+.054,z],front,[x+.037*Math.sin(a+.8),y+.054,z+.037*Math.cos(a+.8)],cream);
      T.tri([x,y+.054,z],[x+.037*Math.sin(a-.8),y+.054,z+.037*Math.cos(a-.8)],front,gold);
    }
    const xw=x-.371;
    W.overhead.add(P.box,M(xw,y+.85,z,.068,.203,.53),iron);
    fairSign(W,{text:'CHECKPOINT',x:xw+.04,y:y+1.012,z,ry:dir,h:.107,style:'letters',fg:'#fff1b6',glow:'#f3c77b',outline:'rgba(20,23,21,.95)'});
    if(W.NIGHT){pool(W,x,z,.58,'#ffca7a',.35,y+.054);fairDetailGlow(W,xw+.044,y+1.07,z,'#ffd58a',.22,.40);}
  }
  W.fairMaze=JSON.parse(JSON.stringify(FAIR_MAZE));
}

function fairHauntedHouse(W,y){
  const hx=98.5,hz=-26.5,ry=-.12,fr=frame(hx,hz,ry),B=W.solid,shell=W.walk?W.overhead:B;
  // Consume the old generic structure's two facade random draws, so unrelated streets don't move.
  building(sinkOf(W),{x:hx,z:hz,ry,w:6,d:4.6,floors:2,style:'plaster',tint:C('#6d5a86'),roof:'gable',roofColor:C('#3a2f4a'),roofH:2.2,y0:y});
  // The removed five green window glow phases must leave the town stream at the same offset.
  if(W.NIGHT)for(let i=0;i<5;i++)R();
  const wall=C('#594963'),wood=C('#49343b'),lead=C('#292c3a'),copper=C('#6d7669'),marble=C('#8b7986'),shadow=C('#272631');
  const slates=['#333649','#4c4455','#3b3c51','#423c50','#4f4357'].map(C);
  const p=(a,h,b)=>{const [x,z]=fr.p(a,b);return [x,y+h,z];};
  const put=(bt,a,h,b,w,t,d,c)=>bt.add(P.box,M(...p(a,h,b),w,t,d,ry),c);
  const glass=W.NIGHT?C('#a8ffac'):C('#63766f');
  const lr=(a,b,rad,c,bt=shell)=>beam(bt,p(...a),p(...b),rad,c);
  const polygon=(bt,arr,co,n=[Math.sin(ry),0,Math.cos(ry)])=>{
    const v=arr.map(q=>p(...q));
    for(let i=1;i+1<v.length;i++){
      const A=v[0],E=v[i],F=v[i+1],u=[E[0]-A[0],E[1]-A[1],E[2]-A[2]],vv=[F[0]-A[0],F[1]-A[1],F[2]-A[2]];
      const d=(u[1]*vv[2]-u[2]*vv[1])*n[0]+(u[2]*vv[0]-u[0]*vv[2])*n[1]+(u[0]*vv[1]-u[1]*vv[0])*n[2];
      if(d>=0)bt.tri(A,E,F,co);else bt.tri(A,F,E,co);
    }
  };
  put(B,0,0,0,6.04,2.83,4.58,wall);
  put(B,0,0,0,6.23,.20,4.73,shadow);
  put(shell,0,1.18,0,6.10,.047,4.66,marble);
  put(shell,0,2.71,0,6.17,.111,4.69,wood);
  put(shell,0,2.84,0,6.28,.151,4.86,lead);
  for(const side of [-1,1])for(const t of [-1,1])for(let i=0;i<15;i++){
    const xx=side*(2.96-(i%2)*.071), zz=t*(2.27-(i%2===0?.045:.121));
    put(shell,xx,.187+i*.166,zz,i%2===0?.22:.28,.136,i%2===0?.21:.32,shade(marble,.71+(i%4)*.057));
  }
  for(const s of [-1,1]){
    const roof=(u,t)=>[u,2.96+1.76*t,s*(2.465-2.465*t)];
    for(let j=0;j<9;j++){
      const a=j/9,b=(j+1)/9;
      for(let i=0;i<18;i++){
        const x=(i-9)*.373+(j%2)*.16;
        const u=Math.max(-3.16,x),v=Math.min(3.16,x+.371);
        if(v-u<.04)continue;
        shell.quadF(p(...roof(u,a-.005)),p(...roof(v,a-.005)),p(...roof(v,b)),p(...roof(u,b)),slates[(i*7+j*13)%slates.length],slates[(i*7+j*13)%slates.length],[0,.85,s*.55]);
        lr(roof(u,a),roof(v,a),.013,lead);
      }
    }
  }
  for(const s of [-1,1]){
    polygon(shell,[[s*3.10,2.89,2.46],[s*3.10,2.89,-2.46],[s*3.10,4.72,0]],wall,[s,0,0]);
    for(const t of [-1,1])lr([s*3.16,2.94,t*2.48],[s*3.16,4.72,0],.091,lead);
  }
  lr([-3.18,4.72,0],[3.17,4.72,0],.07,lead);
  for(let i=0;i<21;i++){const x=(i-10)*.268;lr([x,4.75,0],[x,4.88+((i%3)==0?.07:0),0],.018,copper);}
  lr([-2.71,4.89,0],[2.71,4.89,0],.028,lead);
  put(B,2.18,4.15,-.90,.53,1.20,.61,shade(wall,.75));
  put(shell,2.18,5.31,-.90,.69,.13,.76,lead);
  for(const a of [-.16,.16]){const q=p(2.18+a,5.44,-.90);shell.add(P.cyl8,M(...q,.106,.25,.112,ry),shadow);}

  const lancet=(x,h,z,w,t,ill=true)=>{
    const half=w/2,top=h+t,cut=h+t*.61,shape=[[x-half,h,z],[x+half,h,z],[x+half,cut,z],[x,top,z],[x-half,cut,z]];
    put(shell,x,h-.07,z,.18+w,.076,.17,marble);
    polygon(ill&&W.NIGHT?W.glowSolid:shell,shape,ill?glass:shadow);
    for(let i=0;i<5;i++)lr(shape[i],shape[(i+1)%5],i===0?.082:.056,marble);
    lr([x,h+.01,z+.033],[x,top-.098,z+.033],.031,lead);
    for(const u of [-.24,.24])lr([x+u*w,h+.041,z+.035],[x+u*w,cut+.025,z+.035],.022,lead);
    lr([x-half,cut-.082,z+.034],[x+half,cut-.082,z+.034],.033,lead);
  };
  for(const x of [-1.72,1.90]){
    lancet(x,.52,2.306,.64,1.04);lancet(x,1.79,2.310,.63,.83);
    const q=p(x,.96,2.43);if(W.NIGHT){fairDetailGlow(W,...q,'#94fdb9',.60,.3);pool(W,q[0],q[2]+.30,.87,'#9ae2a6',.21,y+.039);}
  }
  for(const x of [-2.18,-.81,.80,2.15]){
    const q=p(x,1.88,-2.34);
    // Dim rear panes instead of a lit duplicate front sign.
    put(shell,x,1.54,-2.298,.39,.61,.066,shadow);put(shell,x,1.63,-2.339,.22,.40,.01,glass);
    if(W.NIGHT)fairDetailGlow(W,...q,'#b3e5ad',.32,.17);
  }

  // Twin carnival turrets and a taller center vestibule distinguish the attraction in silhouette.
  for(const [a,b,ht,roofH] of [[-2.50,1.72,3.13,1.83],[2.46,1.71,2.93,1.47]]){
    const q=p(a,0,b);B.add(P.cyl8,M(...q,.73,ht,.74,ry+Math.PI/8),wall);
    const at=(h)=>p(a,h,b);
    shell.add(P.cyl8,M(...at(ht-.04),.84,.21,.86,ry+Math.PI/8),marble);
    shell.add(P.cone8,M(...at(ht+.11),.92,roofH,.94,ry+Math.PI/8),lead);
    for(let k=0;k<8;k++){
      const v=k*TAU/8+Math.PI/8;
      lr([a+Math.cos(v)*.86,ht+.139,b+Math.sin(v)*.86],[a,ht+.08+roofH,b],.025,slates[k%5]);
    }
    shell.add(P.sph,M(...at(ht+.098+roofH),.081,.075,.083),copper);
    lancet(a,Math.min(2.17,ht*.69),b+.715,.21,.63);
  }
  const cx=.23,px=2.35;
  put(B,cx,.035,px+.16,1.36,1.24,.35,shadow);
  polygon(shell,[[cx-.68,1.12,px+.35],[cx+.68,1.12,px+.35],[cx,1.85,px+.35]],shadow);
  for(const side of [-1,1]){
    put(shell,cx+side*.735,.092,px+.37,.118,1.27,.23,marble);
    lr([cx+side*.735,1.32,px+.49],[cx,1.91,px+.49],.099,marble);
    lr([cx+side*.622,1.16,px+.50],[cx,1.73,px+.50],.049,copper);
    const q=p(cx+side*.91,1.05,px+.49);
    shell.add(P.cyl8,M(...q,.076,.19,.076),C('#e2a45f'));
    shell.add(P.cone8,M(q[0],q[1]+.164,q[2],.115,.088,.115),lead);
    if(W.NIGHT)fairDetailGlow(W,q[0],q[1]+.087,q[2]+.025,'#ffc177',.49,.59);
  }
  for(let i=0;i<9;i++){
    const u=cx+(i-4)*.127;
    put(shell,u,.164,px+.459,.116,.96,.042,shade(wood,.81+(i%3)*.08));
    put(shell,u,.26,px+.485,.012,.765,.012,shadow);
  }
  for(const h of [.37,.94])put(shell,cx,h,px+.49,1.07,.05,.070,lead);
  for(const u of [-.106,.106])shell.add(P.sph,M(...p(cx+u,.619,px+.535),.041,.040,.022),copper);
  put(W.parkTrim,cx,.024,px+.51,1.32,.043,.65,marble);
  put(W.parkTrim,cx,.013,px+.86,1.48,.024,.55,shade(marble,.86));
  const sx=p(cx,2.34,px+.515);
  put(shell,cx,1.945,px+.394,2.42,.465,.204,lead);
  const retired=sign(W,{text:'HAUNTED HOUSE',x:hx,y,z:hz,ry,h:.5,style:'letters'});
  W.signs.pop();
  fairSign(W,{text:'HAUNTED HOUSE',x:sx[0],y:sx[1],z:sx[2],ry,h:.258,style:'letters',fg:'#b6f6ad',glow:'#99f0a8',outline:'rgba(13,23,24,.98)',
    legacyPhases:nightSignGlowCount(retired)});
  // Bronze bat crest fixed to the upper eave instead of a billboard.
  const wing=[[-.74,3.34],[-.6,3.62],[-.33,3.48],[-.19,3.47],[-.12,3.65],[0,3.53],[.12,3.65],[.19,3.47],[.33,3.48],[.6,3.62],[.74,3.34],[.40,3.40],[.24,3.22],[0,3.36],[-.24,3.22],[-.40,3.40]];
  const sealZ=1.83;
  shell.add(P.cyl20,M(...p(0,3.45,sealZ),.49,.098,.49,ry,Math.PI/2),shade(marble,.86));
  for(let i=0;i<wing.length;i++){
    const a=wing[i],b=wing[(i+1)%wing.length];
    polygon(shell,[[0,3.45,sealZ+.095],[a[0],a[1],sealZ+.095],[b[0],b[1],sealZ+.095]],lead);
    lr([a[0],a[1],sealZ+.095],[b[0],b[1],sealZ+.095],.019,copper);
  }
  for(const side of [-1,1]){
    // Low wrought yard rail, cut open exactly across the manor’s approach.
    const ax=side*1.41,bx=side*2.73,qz=3.04;
    for(const h of [.16,.45])lr([ax,h,qz],[bx,h,qz],.029,lead,B);
    for(let i=0;i<7;i++){
      const a=lerp(ax,bx,i/6);lr([a,0,qz],[a,.54,qz],.036,lead,B);
      shell.add(P.ico,M(...p(a,.515,qz),.039,.081,.039),copper);
    }
  }
  if(W.NIGHT){const q=p(cx,.25,px+.99);pool(W,q[0],q[2],1.08,'#caf592',.36,y+.040);}
}

function fairAttractionPlaques(W,y){
  const R=W.overhead,shade=C('#403a41'),brass=C('#b99357');
  const plaques=[
    ['FERRIS WHEEL',94.42,-9.64,.78,1.51,.36],
    ['CAROUSEL',84,-17.56,.74,1.18,0],
    ['DROP TOWER',100.0,-9.64,1.24,.99,0],
    ['BUMPER CARS',78.50,1.115,2.29,1.81,0],
    ['VIOLET BIG TOP',81.1,-4.38,.811,.90,0],
    [W.walk?'KAI ROO EXHIBITION TENT':'CRIMSON BIG TOP',76.5,-20.59,W.walk?1.23:.785,W.walk?1.78:1.0,0],
    ['TEAL BIG TOP',89.5,-24.29,.790,.82,0],
  ];
  for(const [label,x,z,h,w,yaw] of plaques){
    const f=frame(x,z,yaw),[tx,tz]=f.p(0,.042);
    const v=label.endsWith('BIG TOP')?.156:.182;
    R.add(P.box,M(x,y+h-v-.025,z,w,v+.052,.086,yaw),shade);
    R.add(P.box,M(x,y+h+.014,z,w+.035,.030,.107,yaw),brass);
    R.add(P.box,M(x,y+h-v-.029,z,w+.035,.024,.106,yaw),brass);
    fairSign(W,{text:label,x:tx,y:y+h,z:tz,ry:yaw,h:v,maxWidth:label==='KAI ROO EXHIBITION TENT'?w-.08:undefined,style:'letters',fg:'#fff0c5',glow:'#ffc57d',outline:'rgba(21,17,20,.95)'});
  }
}

// Keep the original bird's-eye pavilion and its random sequence untouched.
// The enclosed walking-scale ride uses a support deck, never its roof, in terrain baking.
function fairBumperPavilion(W,bx,y,bz){
  const B=new Batch(),R=W.overhead,D=W.parkTrim,deck=.155,fx=3.08,fz=2.05,gate=1.7;
  const navy=C('#174450'),blue=C('#286773'),rib=C('#e1cfaa'),brass=C('#bb965c'),red=C('#9b5348');
  const base=C('#57545a'),steel=C('#404c54'),rails=C('#33363a'),slate=C('#555d6b'),gasket=C('#37363e');
  const p=(x,h,z)=>[bx+x,y+h,bz+z];
  const put=(b,proto,x,h,z,dx,dy,dz,color,ry=0)=>b.add(proto,M(bx+x,y+h,bz+z,dx,dy,dz,ry),color);
  const box=(b,x,h,z,dx,dy,dz,c)=>put(b,P.box,x,h,z,dx,dy,dz,c);
  const bar=(b,a,d,w,c)=>beam(b,p(...a),p(...d),w,c);
  const pin=(b,x,h,z,r,dt,c)=>put(b,P.cyl8,x,h,z,r,dt,r,c);
  // Riveted concrete plinth and metal driving surface: .465 m above the fair path.
  box(B,0,0,0,6.30,.105,4.26,base);
  box(B,0,.105,0,6.28,.032,4.24,slate);
  box(B,0,.137,0,6.25,deck-.137,4.20,steel);
  for(const s of [-1,1]){
    box(B,0,.071,s*2.136,6.30,.029,.028,rib);
    box(B,s*3.151,.071,0,.028,.029,4.20,rib);
  }
  for(let k=-4;k<=4;k++){
    const u=k*.69;
    box(D,u,deck+.0006,0,.013,.0005,4.16,gasket);
    for(const side of [-1,1])for(const i of [-1,0,1])
      put(D,P.cyl6,u+i*.18,deck+.001,side*1.96,.022,.005,.022,shade(base,1.18));
  }
  for(const s of [-1,1]){
    box(D,0,deck+.002,s*1.87,5.95,.001,.025,brass);
    box(D,s*2.982,deck+.002,0,.025,.001,3.75,brass);
  }
  // Entry steps and swing gate are closed; this is scenery, not a playable ride.
  for(const [h,z,d] of [[.052,2.316,.19],[.104,2.185,.19]])
    box(B,gate,0,z,1.35,h,d,slate);
  for(const [h,z] of [[.053,2.402],[.105,2.272]])
    box(D,gate,h,z,1.24,.003,.027,brass);
  const post=(x,z,heavy=false)=>{
    box(B,x,0,z,heavy?.143:.10,deck+.48,heavy?.143:.10,navy);
    box(B,x,0,z,.19,.092,.19,steel);
    box(B,x,deck+.47,z,.14,.037,.14,brass);
  };
  const fence=(x,z,a,d,gate=false)=>{
    const dx=a-x,dz=d-z,l=Math.hypot(dx,dz),n=Math.ceil(l/.158);
    const at=(t,h)=>[x+t*dx,deck+h,z+t*dz];
    // The thick continuous toe guard is visible, no invisible blocking slab.
    const ry=Math.atan2(-dz,dx);
    put(B,P.box,(x+a)*.5,deck-.031,(z+d)*.5,l,.15,.19,rails,ry);
    for(const [h,c,w] of [[.126,rails,.057],[.34,navy,.044],[.465,brass,.050]])
      bar(B,at(0,h),at(1,h),w,c);
    for(let k=1;k<n;k++){
      const [X,h,Z]=at(k/n,.09);box(B,X,h,Z,.026,.367,.026,gate?red:navy);
    }
  };
  const ring=[[-fx,fz],[-fx,-fz],[0,-fz],[fx,-fz],[fx,fz],[gate+.68,fz],[gate-.68,fz],[0,fz],[-fx,fz]];
  for(let i=0;i<ring.length-1;i++){
    const [x,z]=ring[i],[a,d]=ring[i+1];post(x,z,i<4||i===5||i===6);
    fence(x,z,a,d,i===5);
  }
  // Gate handles, latch and hinge collars are attached to the real gate bars.
  box(B,gate,deck+.33,fz+.034,.13,.060,.08,brass);
  for(const s of [-1,1])for(const h of [.15,.38])
    box(B,gate+s*.63,deck+h,fz+.028,.085,.064,.048,slate);
  // Steel columns and an opaque barrel canopy. The underframe/conductor
  // lattice lives well above the riders, independent of terrain collision.
  const height=z=>2.08+.54*(1-(z/2.32)**2);
  for(const x of [-3.09,0,3.09])for(const z of [-2.04,2.04]){
    box(B,x,0,z,.22,.13,.22,base);
    box(B,x,.12,z,.102,1.98,.102,navy);
    box(B,x,.19,z,.144,.108,.144,rib);
    box(R,x,1.91,z,.143,.157,.143,rib);
    bar(R,[x,1.82,z],[x+.20*(x>0?-1:1),2.095,z],.041,rib);
  }
  const width=3.43;
  for(let j=0;j<14;j++){
    const a=lerp(-2.32,2.32,j/14),d=lerp(-2.32,2.32,(j+1)/14);
    const ha=height(a),hd=height(d),c=j%2?blue:navy;
    R.quadF(p(-width,ha,a),p(width,ha,a),p(width,hd,d),p(-width,hd,d),c,c,[0,1,0]);
    R.quadF(p(-width,ha-.022,a),p(width,ha-.022,a),p(width,hd-.022,d),p(-width,hd-.022,d),c,c,[0,-1,0]);
    for(const x of [-width,-1.72,0,1.72,width])bar(R,[x,ha-.042,a],[x,hd-.042,d],x===0?.037:.046,rib);
    for(const s of [-1,1]){
      const x=s*width;
      R.quadF(p(x,2.065,a),p(x,2.065,d),p(x,hd,d),p(x,ha,a),j%2?navy:blue,navy,[s,0,0]);
    }
  }
  for(const s of [-1,1]){
    const z=s*2.307;
    box(R,0,1.95,z,6.95,.157,.102,navy);
    box(R,0,1.932,z,6.98,.031,.135,brass);
    box(R,0,2.100,z,6.93,.031,.131,rib);
    for(let k=0;k<19;k++){
      const x=-3.29+k*.365;
      pin(R,x,1.975,z+s*.061,.047,.052,brass);
      const rr=k%3===0?'#ffde8d':k%3===1?'#ffae62':'#fff0be';
      put(R,P.ico,x,2.00,z+s*.096,.031,.026,.032,C(rr));
      if(W.NIGHT)fairDetailGlow(W,bx+x,y+2.015,bz+z+s*.122,rr,.48,.72);
    }
  }
  for(let k=-6;k<=6;k++){
    const x=k*.49;
    bar(R,[x,1.56,-2.13],[x,1.56,2.13],.012,rails);
  }
  for(let k=-3;k<=3;k++){
    const z=k*.67;
    bar(R,[-3.15,1.56,z],[3.15,1.56,z],.013,rails);
    for(const s of [-1,1])bar(R,[s*3.11,1.56,z],[s*3.11,height(z)-.07,z],.018,rails);
  }
  for(const x of [-2.3,-.76,.76,2.3]) {
    box(R,x,1.69,0,.64,.049,.16,slate);
    box(R,x,1.679,0,.54,.012,.121,C('#ffedcb'));
    if(W.NIGHT){fairDetailGlow(W,bx+x,y+1.678,bz,'#ffe5b8',.56,.40);pool(W,bx+x,bz,1.44,'#f7c390',.38,y+deck+.003);}
  }
  const g=B.geometry(),m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.80});
  const model=new THREE.Mesh(g,m);model.name='Midnight Fair bumper pavilion deck and safety fence';
  model.userData.fwSolid=true;model.receiveShadow=true;W.group.add(model);W.disposables.push(g,m);
  if(W.NIGHT){pool(W,bx+gate,bz+2.3,1.1,'#f7c497',.37,y+.008);}
  fairBumperCars(W,bx,y+deck,bz);
}

function fairBumperCars(W,bx,deck,bz){
  const skin=new Batch(),kit=new Batch(),black=C('#28272b'),rubber=C('#34333b');
  const leather=C('#6e4340'),chrome=C('#b8b5af'),matte=C('#4e474b'),glass=C('#f9df9b'),ruby=C('#d66545');
  const P0=(x,y,z)=>[x,y,z], N=18, arcs=[];
  for(let i=0;i<N;i++)arcs.push([Math.sin(i/N*TAU),Math.cos(i/N*TAU)]);
  // Rounded rubber ring touches the floor at the chassis, tapered pressed-metal
  // body has an inset cockpit, not a solid oval under an attached seat.
  const rim=(row,i)=>{
    const [w,h,l,z=0]=row,[a,b]=arcs[i%N];
    return P0(a*w*(b>.4?.928:1),h,b*l+z);
  };
  const rings=(B,rows,colors)=>{
    for(let k=0;k<rows.length-1;k++)for(let i=0;i<N;i++){
      const [a,b]=arcs[i];B.quadF(rim(rows[k],i),rim(rows[k],i+1),rim(rows[k+1],i+1),rim(rows[k+1],i),
        colors[k+1],colors[k],k===rows.length-2&&B===skin?[0,1,0]:[a,.25,b]);
    }
  };
  rings(kit,[[.274,.014,.371],[.306,.032,.418],[.302,.079,.416],[.281,.096,.395]],[black,rubber,black,matte]);
  rings(skin,[[.266,.082,.382],[.287,.111,.389],[.269,.192,.374],[.234,.228,.339],[.145,.173,.208,-.035]],
    ['#a5a6a3','#e6e1dc','#fffaf4','#fffdfa','#c0b8b0'].map(C));
  const part=(g,x,h,z,sx,sy,sz,c,ry=0)=>
    kit.add(g,M(x,h,z,sx,sy,sz,ry),c);
  part(P.cyl12,0,.0009,0,.268,.001,.38,C('#343943'));
  part(P.box,0,.12,-.022,.284,.036,.418,black);
  part(P.box,0,.164,-.117,.243,.042,.183,leather);
  part(P.box,0,.195,-.213,.267,.125,.052,leather);
  part(P.box,0,.210,.111,.271,.051,.105,matte);
  part(P.cyl8,0,.250,.095,.017,.068,.017,chrome);
  part(P.cyl12,0,.314,.084,.061,.011,.061,black);
  part(P.cyl8,0,.324,.084,.021,.009,.021,chrome);
  for(const s of [-1,1]){
    part(P.ico,s*.134,.167,.304,.045,.026,.022,chrome);
    part(P.ico,s*.134,.171,.329,.033,.020,.012,glass);
    part(P.ico,s*.124,.144,-.345,.037,.014,.015,ruby);
    part(P.box,s*.231,.116,-.005,.043,.035,.136,chrome);
  }
  part(P.cyl8,.207,.203,-.208,.025,.052,.025,black);
  part(P.cyl6,.207,.25,-.208,.008,1.56-.25-(deck-LAND_Y),.008,chrome);
  part(P.box,.207,1.56-(deck-LAND_Y)-.013,-.208,.068,.016,.036,chrome);
  const count=7,colors=['#d93954','#f1aa37','#2aabaf','#2e6ac2','#8359ba','#72a756','#cd657a'];
  const instance=(b,name,rough,metal)=>{
    const g=b.geometry(),mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:rough,metalness:metal});
    const o=new THREE.InstancedMesh(g,mat,count);
    o.name=name;o.userData.fwSolid=false;o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    o.frustumCulled=false; // explicit attraction-distance gate below, rather than a stale origin-based box
    W.group.add(o);W.disposables.push(g,mat,o);return o;
  };
  const a=instance(skin,'Midnight Fair bumper car colored shells',.36,.12), b=instance(kit,'Midnight Fair bumper car trim and power shoes',.71,.08);
  colors.forEach((v,i)=>a.setColorAt(i,C(v)));
  const slots=[[-2.05,-.98],[0,-1.12],[1.94,-.96],[-2.18,.87],[-.74,.97],[.69,.75],[2.13,.77]];
  const cars=slots.map(([x,z],i)=>({x,z,u:0,v:0,yaw:.72+i*.89,phase:i*1.97}));
  const radius=.446,xMax=2.518,zMax=1.389;
  function advance(h,t){
    for(const [i,q] of cars.entries()){
      const heading=t*(i%2?-.32:.26)+q.phase+Math.sin(t*.21+q.phase)*.85;
      q.u=lerp(q.u,Math.sin(heading)*(.44+(i%3)*.055),h*1.2);
      q.v=lerp(q.v,Math.cos(heading)*(.44+(i%3)*.055),h*1.2);
      q.u-=q.x*.07*h;q.v-=q.z*.10*h;
      q.x+=q.u*h;q.z+=q.v*h;
      if(Math.abs(q.x)>xMax)q.u*=-.47;
      if(Math.abs(q.z)>zMax)q.v*=-.47;
      q.x=clamp(q.x,-xMax,xMax);q.z=clamp(q.z,-zMax,zMax);
    }
    for(let k=0;k<5;k++)for(let i=0;i<count;i++)for(let j=i+1;j<count;j++){
      const q=cars[i],r=cars[j],dx=r.x-q.x,dz=r.z-q.z,d=Math.hypot(dx,dz);
      if(d>=2*radius)continue;
      const x=d?dx/d:1,z=d?dz/d:0,space=(2*radius-d+.0007)*.5;
      q.x=clamp(q.x-x*space,-xMax,xMax);r.x=clamp(r.x+x*space,-xMax,xMax);
      q.z=clamp(q.z-z*space,-zMax,zMax);r.z=clamp(r.z+z*space,-zMax,zMax);
      const close=(q.u-r.u)*x+(q.v-r.v)*z;
      if(close>0){const j=close*.61;q.u-=j*x;q.v-=j*z;r.u+=j*x;r.v+=j*z;}
    }
    for(const q of cars)if(Math.hypot(q.u,q.v)>.045){
      const want=Math.atan2(q.u,q.v),d=Math.atan2(Math.sin(want-q.yaw),Math.cos(want-q.yaw));
      q.yaw+=clamp(d,-2.16*h,2.16*h);
    }
  }
  function draw(){
    for(let i=0;i<count;i++){
      const q=cars[i],mat=M(bx+q.x,deck,bz+q.z,1,1,1,q.yaw);
      a.setMatrixAt(i,mat);b.setMatrixAt(i,mat);
    }
    a.instanceMatrix.needsUpdate=b.instanceMatrix.needsUpdate=true;
  }
  draw();
  // Respect Fair opening hours: moving scenery, not a playable driving session.
  // Fixed simulation steps, two draw calls, and no update across town.
  let sim=0,acc=0;
  W.animated.push((t,dt,camera)=>{
    if(camera){
      const p=camera.position,s=W.scale;
      a.visible=b.visible=Math.hypot(p.x-bx*s,p.z-bz*s)<86;
      if(!a.visible)return;
    }
    if(!W.NIGHT&&W.fairOperatingHours?.activities!=='always')return;
    const h=1/60;
    acc+=Math.min(Math.max(dt,0),.08);
    while(acc>=h){acc-=h;sim+=h;advance(h,sim);}
    draw();
  });
}

/* ---- Midnight Fairground */
function fairground(W) { drain(fairgroundSteps(W)); }
function* fairgroundSteps(W) {
  const area = [[73, -33], [103, -33], [103, 3.2], [73, 3.2]];
  occupy(W, 'poly', area);
  W.paint.push((c, X, Y, S, path, line) => {
    path(area); c.fillStyle = '#d6bf96'; c.fill(); c.save(); path(area); c.clip();
    for (let k = 0; k < 300; k++) { c.globalAlpha = .18; c.fillStyle = k % 2 ? '#c9ae84' : '#e2cfaa'; c.beginPath(); c.arc(X(rnd(73, 103)), Y(rnd(-33, 3)), rnd(.4, 1.4) * S, 0, TAU); c.fill(); }
    c.globalAlpha = 1; c.restore();
    if(!W.walk) for(const [w,col] of FAIR_STONE)for(const p of FAIR_LANES)line(p,w,col);
  });
  const y = LAND_Y;
  if(W.walk)fairWalkPaving(W,y);
  yield* pause();
  fairDistrictGround(W,y);
  fairLandscaping(W,y);
  yield* pause();
  // Ferris wheel facing the camera, rotating
  ferrisWheel(W, 94, -13, y);
  // World metres are three times map units: 15.3 / 11.1 / 9.9 m canvas diameters,
  // with approximately 2.6 m side walls and 4–5 m peaks instead of 10–18 m roofs.
  fairCanvas(W,81.1,-7,2.55,.90,.91,y,'#603780','#fab24a',16);
  fairCanvas(W,76.5,-22.5,1.85,W.walk?1.27:.86,W.walk?1.02:.81,y,'#a93246','#f6dfc1',14,true);
  yield* pause();
  if(W.fairTentEntrance){
    const a=W.fairTentEntrance,q=.91,r=a.radius*1.039;
    kaiOutdoor(W,'exhibit','crimson-tent',a.x+Math.cos(q)*r,y+.677,a.z+Math.sin(q)*r,.88,.66,Math.PI/2-q);
    if(window.KaiCampaign){
      const f=frame(a.x+Math.cos(q)*r,a.z+Math.sin(q)*r,Math.PI/2-q);
      for(const u of [-.29,.29]){
        const [x,z]=f.p(u,-.106);
        W.overhead.add(P.box,M(x,y+.594,z,.058,.18,.192,f.ry),C('#674236'));
      }
    }
    fairChampionGallery(W,a,y);
  }
  fairCanvas(W,89.5,-26,1.65,.84,.76,y,'#1b7778','#dceddb',12);
  yield* pause();
  fairCarousel(W,84,-20,y);
  yield* pause();
  fairHauntedHouse(W,y);
  yield* pause();
  fairMaze(W,y);
  if (W.walk) {
    for (const g of FAIR_GATEWAYS) fairWalkMarquee(W,g.x,y,g.z,g.yaw,g.span,g.id==='main');
    for (const bay of FAIR_STREET_REST) fairRestBay(W,bay.x,y,bay.z,bay.yaw);
  } else {
    fairMarquee(W,86,y,3);
    fairRestBay(W,87.61,y,-4.35,-Math.PI/2);
    fairRestBay(W,81.61,y,-24.1,-Math.PI/2);
  }
  yield* pause();
  // stalls, string lights and the crowd
  const kioskCollision = new Batch();
  const entrance=FAIR_LANES[0], spur=FAIR_LANES[1];
  const rows = [
    ...fairLaneRow(spur[2],spur[3],[1.05,2.70,4.35],-1),
    ...fairLaneRow(entrance[0],entrance[1],[2.05,3.57,5.09],1),
    ...fairLaneRow(entrance[0],entrance[1],[2.05,3.57,5.09],-1)
  ];
  // Put the real boxing game inside the Fair instead of at the marquee.
  if(W.walk) [rows[1],rows[3]]=[rows[3],rows[1]];
  const activeRows = W.walk ? rows.slice(0,5) : rows;
  const booths = activeRows.map(([x,z])=>[x,z]);
  for (let k = 0; k < 9; k++) {
    // Retain RNG consumption; move the booths outside the authored boarding platform.
    pick(PAL.awning);
    const [x,z,yaw] = rows[k];
    if (W.walk && k >= 5) continue; // no duplicate, non-playable attraction stands
    fairKiosk(W, x, y, z, k, yaw);
    if (W.walk) {
      const [ksx,ksy,ksz]=fairKioskScale(W,k);
      // Standalone games only block their steel deck, not the former booth width.
      const power = k === 3 || k === 4, [cx,cz]=power?frame(x,z,yaw).p(0,.075*ksz):[x,z];
      kioskCollision.add(P.box, M(cx, y, cz, (power?(k===3?.80:.88):1.50) * ksx,
        (power?1.80:.95) * ksy, (power?.96:1.10) * ksz, yaw), C('#ffffff'));
    }
  }
  yield* pause();
  // Only game-themed booths remain in the walking scene; no standalone sellers.
  const trades=fairTradesIn(W);
  trades.forEach(o=>fairTradeKiosk(W,y,o));
  const theme=['ring-toss','duck-targets','ball-toss','boxing','high-striker'];
  W.fairAttendants=activeRows.map(([x,z,yaw],i)=>({id:'fair-booth-'+(i+1),kind:'stall',theme:theme[[0,1,2,3,4,0,2,1,4][i]],
    x:x-.59*Math.sin(yaw)+.41*Math.cos(yaw),z:z-.59*Math.cos(yaw)-.41*Math.sin(yaw),yaw,
    // Keep original entry-reference anchors (the payment rings use them).
    // At street height the attendant stands on the counter's shoulder instead of behind its rear wall.
    ...(W.walk?{present:(i===3||i===4)
      ? [[.61,.13],[-.61,.13],[.71,.35],[-.71,.35],[.71,.58],[-.71,.58]].map(([u,v])=>frame(x,z,yaw).p(u,v))
      : [.68,.79,.93].flatMap(v=>[.48,-.48,.57,-.57].map(u=>frame(x,z,yaw).p(u,v)))}:{})}));
  for(const o of trades)W.fairAttendants.push({id:o.id,kind:'stall',theme:o.theme,x:o.attend?.[0]??o.x-.58*Math.sin(o.yaw),z:o.attend?.[1]??o.z-.58*Math.cos(o.yaw),yaw:o.yaw});
  for(const {id,theme,attend:[x,z,yaw]} of FAIR_ATTRACTIONS)W.fairAttendants.push({id,kind:'attraction',theme,x,z,yaw});
  W.fairAttractions=FAIR_ATTRACTIONS.map(({attend,...a})=>({...a,path:fairPath(W,a).map(p=>p.slice())})).concat(
    trades.map(o=>({id:o.id,theme:o.theme,playability:'decorative',path:o.access.map(p=>p.slice())})));
  if (W.walk) {
    const geometry = kioskCollision.geometry(), material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const proxy = new THREE.Mesh(geometry, material); proxy.name = 'Fair kiosks collision';
    proxy.userData.fwSolid = true; proxy.userData.booths = booths; proxy.userData.rows = activeRows; W.group.add(proxy); W.disposables.push(geometry, material);
  }
  const originalStrands = [[[74, 2.4], [83, -4]], [[89, 2.4], [96, -6]], [[80, -14], [92, -21]], [[76, -29], [94, -31]]];
  // Walking fixtures stay in the verge/planting margins, not at the Ferris
  // boarding turn, booth counter queues, or the through-lane centreline.
  const strands = W.walk ? FAIR_STREET_STRANDS : originalStrands;
  if (W.walk) for(let i=0;i<4*11;i++){
    if(!W.NIGHT)pick(['#f2c14e','#e8473b','#8fe3db']);
    pick(['#ffcf6a','#ff6fb5','#8f7bff','#7dffdf']);
    if(W.NIGHT)R();
  }
  const poles = new Batch(), cableBatch = W.walk ? W.overhead : W.solid;
  const enamel = C('#302e37'), brass = C('#a18056'), wire = C('#333039');
  const ropeY = y + (W.walk ? 2.82 : 2.35), pools = ['#ffb05e', '#ffb66c', '#eab4c8', '#bcaaff'];
  const anchored=new Set();
  strands.forEach(([a, b], i) => {
    for (const [x, z] of [a, b]) {
      const key=x+','+z;if(anchored.has(key))continue;anchored.add(key);
      poles.add(P.cyl8, M(x, y, z, .095, ropeY-y+.08, .095), enamel);
      poles.add(P.cyl8, M(x, y, z, .17, .16, .17), enamel);
      poles.add(P.cyl8, M(x, ropeY - .03, z, .133, .062, .133), brass);
      poles.add(P.ico, M(x, ropeY + .08, z, .074, .063, .074), brass);
    }
    let prev = null; const n = W.walk ? Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.68) : 12;
    for (let k = 0; k <= n; k++) {
      const f = k / n, pt = [lerp(a[0], b[0], f), ropeY - Math.sin(Math.PI * f) * .42, lerp(a[1], b[1], f)];
      if (prev) beam(cableBatch, prev, pt, .028, wire);
      if (k && k < n) {
        const [x, h, z] = pt;
        cableBatch.add(P.cyl6, M(x, h - .084, z, .035, .087, .035), enamel);
        const jewel=['#ffcf6a','#f797a9','#b2a7fa','#92ead0'];
        const tint=W.walk ? jewel[(k+i*3)%jewel.length] : (W.NIGHT ? '#fff3c4' : pick(['#f2c14e','#e8473b','#8fe3db']));
        cableBatch.add(P.ico, M(x, h - .108, z, .078, .087, .078), C(tint));
        if(W.walk)fairDetailGlow(W,x,h-.076,z,tint,.69,.72);
        else glow(W,x,h-.077,z,pick(['#ffcf6a','#ff6fb5','#8f7bff','#7dffdf']),.8,.8);
        // Rounded lanterns and stitched pennants alternate on the same supported cable.
        if (k%(W.walk?3:2)===0) {
          const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l;
          const fcol=C([FAIR_TRIM.wine,FAIR_TRIM.cream,FAIR_TRIM.teal,FAIR_TRIM.brass][(i+k/2)%4]);
          const dst=(u,v,w=0)=>[x+ux*u-uz*w,h+v,z+uz*u+ux*w];
          const A=dst(-.19,-.018),B=dst(.19,-.018),Q=dst(.025,-.41,.062);
          cableBatch.tri(A,B,Q,fcol);cableBatch.tri(B,A,Q,fcol);
          beam(cableBatch,A,B,.017,C(FAIR_TRIM.brass));
        }

      }
      prev = pt;
    }
    for (const f of (W.walk?[.23,.5,.77]:[.29,.71])) pool(W, lerp(a[0], b[0], f), lerp(a[1], b[1], f), W.walk?1.90:1.9, pools[i%pools.length], W.walk?.32:.23, W.walk?y+.029:y+.01);
  });
  yield* pause();
  const poleGeo = poles.geometry(), poleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .68 });
  const poleMesh = new THREE.Mesh(poleGeo, poleMat);
  poleMesh.name = 'Midnight Fair festoon poles';
  poleMesh.userData.fwSolid = true;
  poleMesh.userData.anchors = strands.flat();
  poleMesh.receiveShadow = true;
  W.group.add(poleMesh);
  W.disposables.push(poleGeo, poleMat);
  if(W.walk)W.fairCirculation={gates:FAIR_GATEWAYS,rest:FAIR_STREET_REST,strands,lanes:FAIR_WALK_LANES,crossings:[[[86,5.46],[86,8.68]],[[102.76,-7.05],[106.24,-7.05]],[[80,-35.61],[80,-38.61]],[[69.38,-27.9],[66.12,-27.9]]],bollards:W.fairBollards};
  // Preserve the original placement and later heading draws without displaying placeholder Fair figures.
  for (let k = 0; k < 60; k++) addInst(W,'people',{x:rnd(75,101),y,z:rnd(-31,1),s:1,color:pick(PAL.car),retiredFairPerson:true});
  // Keep the town RNG stable when replacing arbitrary ground spill positions.
  for (let k = 0; k < 6; k++) { rnd(76, 100); rnd(-30, 0); pick(['#b47bff', '#ff8a2a', '#ff5fb0']); }
  yield* pause();
  // drop tower
  const tx = 100, tz = -10;
  W.solid.add(P.cyl12, M(tx, y, tz, .9, .5, .9), C('#3b2a52'));
  W.solid.add(P.cyl8, M(tx, y, tz, .32, 13, .32), C('#e9e4f2'));
  W.solid.add(P.cyl12, M(tx, y + 8.2, tz, 1.25, .55, 1.25), C('#f28c28'));
  W.solid.add(P.cone12, M(tx, y + 13, tz, .6, 1, .6), C('#6b3fa0'));
  glow(W, tx, y + 14, tz, '#ff5fb0', 1.6, 1);
  if (W.NIGHT) for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; glow(W, tx + Math.cos(a) * 1.3, y + 8.5, tz + Math.sin(a) * 1.3, k % 2 ? '#ffd34a' : '#ff5fb0', 1.1, .9); }
  for (let k = 0; k < 7; k++) glow(W, tx, y + 1.5 + k * 1.6, tz + .35, '#b47bff', .9, .8);
  // Preserve the original overhead model and random draws, including all
  // subsequent district lighting and world placement.
  const bx=78.5,bz=-1.2;
  if(!W.walk){
    W.solid.add(P.box,M(bx,y,bz,6.4,.08,4.2),C('#2b2f3a'));
    for(const [sx,sz] of [[-3,-1.9],[3,-1.9],[-3,1.9],[3,1.9],[0,-1.9],[0,1.9]])
      rod(W.solid,[bx+sx,y,bz+sz],[bx+sx,y+2.2,bz+sz],.07,C('#e9e4f2'));
    W.solid.add(P.box,M(bx,y+2.2,bz,6.8,.35,4.6),C('#6b3fa0'));
    for(let k=0;k<9;k++)W.solid.add(P.box,M(bx-3.1+k*.78,y+2.2,bz+2.31,.39,.35,.02),C(k%2?'#f28c28':'#ffd34a'));
  }
  for(let k=0;k<7;k++){
    const x=bx+rnd(-2.4,2.4),z=bz+rnd(-1.5,1.5),yaw=rnd(0,TAU);
    const color=C(pick(['#e8473b','#f2c14e','#2fa59a','#3c7fc0','#d63d6d']));
    if(!W.walk)W.solid.add(P.box,M(x,y+.08,z,.55,.3,.4,yaw),color);
  }
  if(W.NIGHT){
    for(let k=0;k<10;k++){
      if(W.walk)R();
      else glow(W,bx-3.2+k*.71,y+2.5,bz+2.4,k%2?'#ffd34a':'#ff8a2a',.9,.9);
    }
    if(!W.walk)pool(W,bx,bz,4,'#b47bff',.5,y+.1);
  }
  yield* pause();
  if(W.walk)fairBumperPavilion(W,bx,y,bz);
  yield* pause();
  fairAttractionPlaques(W,y);
  W.fairOperatingHours={activities:'always', attendants:'always', publicPaths:'always', maze:'always'};
  W.fair = { x: 88, z: -14, top: 20 };
}
// Free Walk scale: 2.8 m counter width, 1.8 m base depth and 1.09 m worktop.
const FAIR_KIOSK_SCALE = [.60, .381, .54]; // authored aerial mesh, unchanged
// Most constrained centres are 1.52 map units apart. A 1.28 map-unit canopy
// (3.83m in the street) leaves a physical break without narrowing the aisle.
const FAIR_WALK_KIOSK_SCALE = [.76, .445, .61];
const fairKioskScale = (W,k) => !W.walk?FAIR_KIOSK_SCALE:k===0?[.68,.445,.56]:FAIR_WALK_KIOSK_SCALE;
const FAIR_STREET_REST = [
  {x:88.1,z:-4.52,yaw:0},{x:81.62,z:-24.1,yaw:-Math.PI/2},
  {x:83.93,z:4.14,yaw:Math.PI/2},{x:93.24,z:-5.07,yaw:Math.PI},
  {x:85.96,z:-18.22,yaw:Math.PI*.2},{x:92.31,z:-25.23,yaw:Math.PI*.14},
  {x:77.1,z:-29.37,yaw:.18},
];
const FAIR_STREET_STRANDS = [
  [[83.43,3.65],[88.64,3.65]], [[82.98,-3.49],[89.60,-2.98]],
  [[84.10,-10.66],[88.49,-5.34]], [[90.81,-9.22],[95.40,-6.06]],
  [[95.40,-6.06],[100.72,-6.25]], [[84.10,-10.66],[89.78,-13.91]],
  [[79.28,-12.08],[85.18,-14.99]], [[78.15,-17.16],[86.72,-17.82]],
  [[79.06,-22.36],[86.51,-23.33]], [[86.51,-23.33],[94.1,-23.12]],
  [[76.51,-30.12],[83.18,-30.23]], [[83.18,-30.23],[90.18,-29.63]],
];
const FAIR_GAMES = ['RING TOSS','DUCK TARGETS','BALL TOSS','BOXING','HIGH STRIKER'];
function fairKiosk(W, x, y, z, k, yaw) {
  const kind=[0,1,2,3,4,0,2,1,4][k];
  const [cloth, linen, wood, accent] = [
    ['#9e3d49','#f4deb0','#643d2e','#cb8c42'],
    ['#266c74','#e8e0c4','#4f3932','#d89b39'],
    ['#59457d','#f0dfd0','#574034','#ca943d'],
    ['#80344c','#eddbc7','#533630','#d99543'],
    ['#2d625d','#f1deaf','#604032','#dbaa5b'],
  ][kind].map(C);
  const brass=C('#b88a4d'), dark=C('#352a2a'), ivory=C('#f5dcb2'), R=W.overhead;
  const [sx,sy,sz]=fairKioskScale(W,k), fr=frame(x,z,yaw), rotation=new THREE.Matrix4().makeRotationY(yaw);
  const arcadeFront = W.walk && (kind===3 || kind===4);
  // The machine sits directly on the paving, where its old stage used to be.
  const shift=v=>v+Math.max(0,v-.95)*.19-(arcadeFront?.12:0);
  const at=(u,h,v)=>{const [a,b]=fr.p(u*sx,v*sz); return [a,y+shift(h)*sy,b];};
  const put=(geo,u,h,v,w,t,d,col,rx=0,ry=0)=>{
    const m=M(u,shift(h),v,w,shift(h+t)-shift(h),d,ry,rx),e=m.elements;
    for(let j=0;j<16;j+=4){e[j]*=sx;e[j+1]*=sy;e[j+2]*=sz;}
    m.premultiply(rotation); e[12]+=x;e[13]+=y;e[14]+=z;R.add(geo,m,col);
  };
  const box=(...p)=>put(P.box,...p), orb=(...p)=>put(P.sph,...p), cyl=(...p)=>put(P.cyl12,...p);
  if (!arcadeFront) {
    box(0,0,0,1.50,.12,1.10,wood);
    box(0,.12,-.49,1.36,1.88,.07,shade(cloth,.56));
    box(0,.12,.38,1.36,.74,.15,wood);
    for(const u of [-.69,.69])for(const v of [-.50,.50]){
      box(u,.12,v,.10,1.94,.10,wood);box(u,.12,v,.15,.09,.14,dark);
      for(const h of [.27,.82,1.96])box(u,h,v,.113,.032,.111,brass);
    }
    for(let i=0;i<7;i++){
      const u=(i-3)*.185;
      box(u,.21,.477,.176,.57,.034,i%2?cloth:shade(cloth,.78));
      box(u,.245,.499,.013,.500,.014,shade(wood,.8));
      orb(u,.756,.505,.016,.015,.014,brass);
    }
    for(const h of [.182,.792])box(0,h,.50,1.38,.047,.043,brass);
    box(0,.86,.32,1.56,.09,.56,wood);box(0,.9505,.32,1.59,.012,.58,shade(linen,.91));
    box(0,.868,.61,1.57,.052,.024,brass);
    for(const u of [-.69,.69])box(u,1.99,0,.088,.085,1.07,wood);
    const panel=(u,t,v)=>at(u,t,v);
    for(let i=0;i<7;i++){
      const a=-.84+i*.24,b=a+.24,tint=(i+k)%2?cloth:linen;
      for(const d of [-1,1]){
        const e=d*.647;
        R.quadF(panel(a,2.08,e),panel(b,2.08,e),panel(b,2.35,0),panel(a,2.35,0),tint,shade(tint,.82),[0,1,0]);
        R.quadF(panel(a,2.08,e),panel(b,2.08,e),panel(b,1.92,e),panel(a,1.92,e),tint,shade(tint,.76),[Math.sin(yaw)*d,0,Math.cos(yaw)*d]);
        beam(R,panel(a,2.085,e),panel(a,2.355,0),.009,shade(linen,.92));
      }
    }
    beam(R,panel(-.845,2.351,0),panel(.845,2.351,0),.025,brass);
    if(W.walk){
      // A full-width enamel fascia, positioned below the ridge and in front of the canvas.
      // Keep the area of the plaque fixed across languages and leave room for the brass border.
      box(0,1.755,.653,1.67,.51,.12,dark);
      box(0,1.775,.757,1.60,.462,.036,brass);
      box(0,1.80,.784,1.54,.412,.027,shade(cloth,.48));
      const [a,b,c]=at(0,2.222,.815);
      sign(W,{text:FAIR_GAMES[kind],x:a,y:b,z:c,ry:yaw,h:.186,maxWidth:1.45*sx,style:'letters',
        fg:'#fff2cc',glow:'#ffe1a2',outline:'rgba(33,22,22,.96)'});
      for(const u of [-.762,.762])for(const h of [1.837,2.177])orb(u,h,.816,.024,.024,.024,ivory);
    }else{
      const [sx0,by,sz0]=at(0,2.02,.7311);
      box(0,1.79,.656,1.35,.245,.067,dark);
      box(0,1.79,.698,1.38,.026,.03,brass);
      sign(W,{text:FAIR_GAMES[kind],x:sx0,y:by-.022,z:sz0,ry:yaw,h:.084,style:'letters',fg:'#ffe6b5',glow:'#ffd195',outline:'rgba(37,19,23,.9)'});
    }
    for(const u of [-.60,-.40,.40,.60]){
      const q=at(u,1.83,.701);
      orb(u,1.83,.701,.026,.026,.026,ivory);
      if(W.NIGHT)glow(W,q[0]+Math.sin(yaw)*.006,q[1],q[2]+Math.cos(yaw)*.006,'#ffbf73',.22,.24);
    }
  } else {
    // Two small enameled machine headers, bolted to each machine, with clear
    // air above and open sides. No surrounding frame, shelter or serving desk.
    const punch = kind===3, h=punch?1.78:1.91, face=punch?.51:-.16;
    const edge=C(punch?'#64cfe0':'#f4bd58'), backing=C(punch?'#672035':'#203a5f');
    for(const u of (punch?[-.24,.24]:[-.12,.12]))
      box(u,punch?1.60:1.67,punch?.52:-.16,.072,punch?.36:.34,.16,backing);
    box(0,h,face,.99,.27,.10,dark);
    box(0,h+.021,face+.055,.95,.228,.035,edge);
    box(0,h+.036,face+.080,.904,.202,.035,backing);
    const [a,b,c]=at(0,h+.209,face+.105);
    sign(W,{text:FAIR_GAMES[kind],x:a,y:b,z:c,ry:yaw,h:.143,maxWidth:.82*sx,style:'letters',
      fg:'#fff1c8',glow:'#ffdc98',outline:'rgba(25,19,29,.95)'});
    for(const u of [-.445,.445])for(const t of [.062,.212])orb(u,h+t,face+.101,.017,.018,.019,ivory);
  }
  const prize=(u,h,col)=>{
    orb(u,h,-.395,.079,.095,.054,col);
    orb(u,h+.116,-.378,.059,.061,.046,col);
    for(const a of [-.046,.046])orb(u+a,h+.176,-.377,.025,.032,.021,col);
    orb(u,h+.117,-.334,.032,.026,.014,ivory);
  };
  if(kind<=2){
    box(0,1.52,-.381,1.29,.057,.196,brass);
    for(let j=0;j<4;j++)prize(-.45+j*.30,1.57,[C('#b97867'),C('#9d856c'),C('#87a097'),C('#c59c65')][j]);
  }
  if(kind===0){ // Rings, turned wood pegs and a return tray.
    box(0,.96,-.12,1.26,.063,.35,shade(cloth,.82));
    for(const u of [-.42,0,.42]){cyl(u,1.021,-.12,.043,.24,.043,brass);orb(u,1.256,-.12,.05,.036,.047,ivory);}
    box(-.39,.951,.39,.48,.045,.26,dark);
    for(let j=0;j<3;j++){
      const u=-.395+j*.115;
      for(let i=0;i<12;i++){
        const f=i*TAU/12,g=(i+1)*TAU/12;
        beam(R,at(u+.066*Math.cos(f),1.018,.39+.07*Math.sin(f)),at(u+.066*Math.cos(g),1.018,.39+.07*Math.sin(g)),.015,[ivory,accent,cloth][j]);
      }
    }
  }else if(kind===1){ // Painted duck silhouettes on a staged gallery rail.
    box(0,1.005,-.17,1.24,.073,.19,dark);
    for(const [h,v] of [[1.10,-.09],[1.33,-.33]])box(0,h,v,1.20,.034,.064,accent);
    for(const [u,h,v] of [[-.40,1.14,-.08],[0,1.14,-.08],[.40,1.14,-.08],[-.21,1.37,-.31],[.21,1.37,-.31]]){
      orb(u,h,v,.106,.056,.038,ivory);orb(u-.069,h+.072,v,.052,.049,.036,accent);
      orb(u-.117,h+.066,v+.017,.044,.019,.022,C('#d97e42'));
      orb(u-.081,h+.086,v+.032,.010,.010,.008,dark);
    }
  }else if(kind===2){ // Three recessed round baskets and a shallow ball tray.
    box(0,1.001,-.04,1.25,.050,.33,dark);
    for(const u of [-.41,0,.41]){
      cyl(u,1.049,-.055,.133,.156,.133,wood);cyl(u,1.199,-.055,.159,.038,.159,brass);
      cyl(u,1.231,-.055,.112,.008,.112,dark);
    }
    box(-.43,.952,.36,.35,.035,.25,wood);
    for(const [u,v] of [[-.53,.34],[-.42,.31],[-.32,.41]])orb(u,.991,v,.046,.044,.042,C('#c85d63'));
  }else if(arcadeFront && kind===3){
    // Upright arcade cabinet, not a tabletop prop: score tower, cantilevered
    // rounded hood, exposed teardrop target and a rubber-edged standing deck.
    const ink=C('#1b202a'), edge=C('#363d4b'), wine=C('#80283f'), scarlet=C('#dc3c48');
    const steel=C('#98a5a9'), ice=C('#7ce6f6'), digits=C('#ff806c');
    box(0,.12,.075,.78,.067,.92,ink);
    box(0,.187,.076,.73,.026,.86,steel);
    for(let i=-3;i<=3;i++)for(let j=0;j<4;j++){
      box(i*.078,.213,.25+j*.075,.039,.004,.013,shade(steel,.85),0,(i+j)%2?.58:-.58);
    }
    box(0,.21,-.29,.64,.32,.32,wine);
    box(0,.51,-.30,.66,1.18,.33,ink);
    box(0,.50,-.124,.49,.50,.025,wine);
    box(0,.781,-.124,.49,.32,.032,edge);
    box(0,.801,-.102,.43,.267,.024,ink);
    for(const u of [-.247,.247])box(u,.64,-.096,.018,.485,.019,ice);
    for(const h of [.805,1.047])box(0,h,-.075,.432,.012,.01,ice);
    // Own seven-segment zeroes: stand-by score, no decoration masquerading as buttons.
    for(const u of [-.123,0,.123]){
      for(const h of [.839,1.003])box(u,h,-.071,.068,.016,.010,digits);
      for(const j of [-1,1])for(const h of [.853,.929])box(u+j*.034,h,-.071,.014,.066,.01,digits);
    }
    box(0,.68,-.101,.143,.079,.025,steel);
    box(0,.699,-.082,.094,.023,.018,ink);
    const hood=(h,t,r,depth,color)=>{
      const points=[[-r,-.295],[r,-.295]];
      for(let j=0;j<=12;j++)points.push([r*Math.cos(j*Math.PI/12),.385+depth*Math.sin(j*Math.PI/12)]);
      const center=(level)=>at(0,level,.05);
      for(let j=0;j<points.length;j++){
        const [u,v]=points[j], [a,b]=points[(j+1)%points.length];
        const lo=at(u,h,v),ln=at(a,h,b),hi=at(u,h+t,v),hn=at(a,h+t,b);
        const dir=fr.p(b-v,u-a);
        R.quadF(lo,ln,hn,hi,color,shade(color,.84),[dir[0]-x,0,dir[1]-z]);
        R.tri(center(h),lo,ln,shade(color,.84));
        R.tri(center(h+t),hn,hi,color);
      }
    };
    hood(1.495,.040,.35,.29,ink);
    hood(1.535,.028,.355,.30,ice);
    hood(1.563,.160,.359,.308,wine);
    cyl(0,1.465,.400,.145,.038,.1325,edge);
    rod(R,at(0,1.480,.411),at(0,1.366,.411),.034,steel);
    cyl(0,1.306,.411,.0445,.078,.042,ink);
    // Weld the bag as a single tapered surface instead of stacking two balls.
    const rings=[[1.065,.017],[1.089,.070],[1.136,.129],[1.205,.147],[1.261,.104],[1.321,.062]];
    const rim=(i,j)=>{const [h,r]=rings[i],a=j*TAU/16;return at(r*Math.cos(a),h,.411+r*.78*Math.sin(a));};
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<16;j++){
      const a=(j+.5)*TAU/16, r=fr.p(Math.cos(a),Math.sin(a));
      const color=(j<2||j>=14||j>=6&&j<10)?wine:scarlet;
      R.quadF(rim(i,j),rim(i,j+1),rim(i+1,j+1),rim(i+1,j),color,shade(color,.88),[r[0]-x,0,r[1]-z]);
    }
    orb(0,1.055,.411,.032,.021,.028,wine);
  }else if(kind===3){ // Preserve the original overhead map asset.
    box(0,1.00,-.30,.77,.58,.29,shade(cloth,.69));box(0,1.53,-.16,.53,.19,.047,dark);
    for(const u of [-.15,0,.15])box(u,1.568,-.130,.062,.084,.010,accent);
    box(0,1.38,-.13,.31,.063,.27,brass);rod(R,at(0,1.39,.04),at(0,1.324,.04),.018,brass);
    orb(0,1.15,.04,.12,.16,.12,C('#aa4240'));orb(0,1.303,.04,.059,.054,.061,wood);
    box(0,.96,.10,.58,.059,.22,dark);
  }else if(arcadeFront){ // Floor-standing High Striker, separate from the boxing cabinet.
    const ink=C('#202e46'), blue=C('#29649e'), red=C('#bf454f'), sun=C('#f4bd58'), chrome=C('#a9b9c6');
    box(0,.12,.035,.64,.095,.94,ink);
    box(0,.216,.035,.54,.033,.87,blue);
    box(0,.25,-.245,.39,1.58,.26,ink);
    box(0,.31,-.102,.31,1.53,.031,blue);
    for(const u of [-.153,.153])box(u,.31,-.08,.028,1.53,.035,sun);
    box(0,.38,-.063,.084,1.44,.032,ink); // vertical channel for the rising striker
    for(let i=0;i<=9;i++){
      const h=.43+i*.147, major=i%3===0;
      for(const u of [-.106,.106])box(u,h,-.074,major?.093:.055,major?.027:.012,.020,major?sun:chrome);
    }
    // Independent prize band at three-quarters of the usable track, below the bell.
    for(const u of [-.124,.124])box(u,1.334,-.033,.117,.047,.059,sun);
    box(0,.406,-.008,.139,.06,.054,red);
    cyl(0,1.641,-.032,.167,.07,.167,ink,Math.PI/2);
    cyl(0,1.641,.039,.147,.035,.147,sun,Math.PI/2);
    orb(0,1.527,.073,.101,.21,.05,sun);
    orb(0,1.613,.112,.033,.057,.020,ivory);
    box(0,.247,.226,.415,.104,.34,red);
    box(0,.351,.226,.32,.039,.238,ink); // impact pad, not a spare tabletop item
    for(const j of [-1,1]){
      box(j*.277,.22,-.17,.048,.32,.047,red);
      box(j*.277,.508,-.18,.048,.042,.32,red);
      rod(R,at(j*.277,.235,.0),at(j*.277,.515,-.315),.020,red);
    }
    rod(R,at(-.403,.29,.31),at(-.32,.915,-.19),.023,sun);
    box(-.32,.88,-.19,.215,.112,.118,red,0,-.12);
  }else{ // Original High Striker prop stays in the overhead map.

    box(0,1.00,-.33,.53,.72,.15,wood);box(0,1.07,-.233,.11,.57,.026,dark);
    for(let j=0;j<7;j++)box(.15,1.086+j*.082,-.223,.106,.017,.022,brass);
    cyl(0,1.685,-.22,.117,.056,.114,brass);
    box(0,1.22,-.210,.154,.044,.025,ivory);
    cyl(.20,.951,.29,.17,.052,.17,dark);cyl(.20,1.00,.29,.103,.039,.103,accent);
    rod(R,at(-.53,1.00,.37),at(-.15,1.045,.30),.023,wood);
    box(-.16,1.015,.28,.174,.109,.20,dark,0,.24);
  }
}

function ferrisWheel(W, x, z, y0) {
  // Keep the generated support in its own mesh so it can disappear visually
  // after a late GLB load without changing the already-built walk height field.
  const ry = .36, f = frame(x, z, ry), Rw = 7.6, H = 9.4, N = 16, B = new Batch();
  const at = (lx, ly, lz) => { const q = f.p(lx, lz); return [q[0], y0 + ly, q[1]]; };
  for (const s of [-1, 1]) { beam(B, at(-3.4, 0, s * 1.4), at(0, H, s * .55), .3, C('#d9dde4')); beam(B, at(3.4, 0, s * 1.4), at(0, H, s * .55), .3, C('#d9dde4')); beam(B, at(-1.7, H / 2, s * .95), at(1.7, H / 2, s * .95), .16, C('#d9dde4')); }
  rod(B, at(0, H, -.8), at(0, H, .8), .32, C('#b9bfc8'));
  B.add(P.box, M(...at(0, 0, 0), 3.4, .5, 4.4, ry), C('#5b4a78'));
  // rotating rim: its own small mesh
  const wb = new Batch(), rimA = C('#f0f2f5'), lightCol = ['#ff5fb0', '#ffd34a', '#5ff0ff', '#a98bff'];
  for (const s of [-.45, .45]) for (let k = 0; k < N * 2; k++) {
    const a0 = k / (N * 2) * TAU, a1 = (k + 1) / (N * 2) * TAU;
    beam(wb, [Math.cos(a0) * Rw, Math.sin(a0) * Rw, s], [Math.cos(a1) * Rw, Math.sin(a1) * Rw, s], .16, rimA);
  }
  for (let k = 0; k < N; k++) { const a = k / N * TAU; for (const s of [-.45, .45]) beam(wb, [0, 0, s * .4], [Math.cos(a) * Rw, Math.sin(a) * Rw, s], .06, C('#c9ced6')); beam(wb, [Math.cos(a) * Rw, Math.sin(a) * Rw, -.45], [Math.cos(a) * Rw, Math.sin(a) * Rw, .45], .1, rimA); }
  W.wheel = { support: B, geo: wb, x, z, y: y0 + H, floorY: y0, ry, R: Rw, N, lightCol };
}

/* ---- Neon Strip: hotel signs and neon outlines */
function hotelNeon(W) {
  const names = [['HOTEL', 'GLORY INN', '#ff3fa4'], ['DINER', 'OPEN 24H', '#3ff0ff'], ['ARCADE', 'PLAY', '#b56bff'], ['DANCE', 'KO BAR', '#ff5ad1'], ['SURF', 'TACOS', '#ffe14a'], ['MOTEL', 'VACANCY', '#ff5a3c'], ['CINEMA', 'TONIGHT', '#5cff8a']];
  const hotels = W.hotels.filter(b => b.hotelTop).sort((a, b) => a.x - b.x);
  hotels.forEach((b, i) => {
    const [blade, front, hex] = names[i % names.length], x = b.hotelX, z = b.hotelZ, w = b.hotelW, d = b.hotelD, top = b.hotelTop, fz = z + d / 2, side = b.hotelSide || 1, [cx, ch, cz] = b.hotelCorner;
    const bx = x - side * (w / 2 - .55), bh = Math.min(top - BLOCK_Y - 2, blade.length * .66);
    sign(W, { text: blade, x: bx, y: top - .25, z: fz + .45, ry: 0, h: bh, style: 'blade', bg: '#1b1f2a', fg: hex, glow: hex, board: .2, boardColor: '#f4f1ea' });
    sign(W, { text: front, x: x + side * w * .1, y: BLOCK_Y + 1.8, z: fz + .36, ry: 0, h: .64, style: 'letters', fg: hex, glow: hex, outline: 'rgba(20,22,30,.9)' });
    neon(W, [[x - w / 2, top + .32, fz + .04], [x + w / 2, top + .32, fz + .04]], hex, .07, .45);
    const alt = names[(i + 2) % names.length][2];
    neon(W, [[cx, BLOCK_Y + 1.4, cz + 1.39], [cx, ch, cz + 1.39]], alt, .07, .4);
    if (W.NIGHT) { const ring = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * TAU; ring.push([cx + Math.cos(a) * 1.5, ch + .11, cz + Math.sin(a) * 1.5]); } neon(W, ring, alt, .06, .3); }
    if (W.NIGHT) { pool(W, x, fz + 2.6, 4.2, hex, .5); glow(W, x, BLOCK_Y + 1, fz + .6, '#ffd9a8', 3, .4); }
    for (let k = 0; k < 5; k++) addInst(W, 'people', { x: x + rnd(-w / 2, w / 2), y: BLOCK_Y, z: fz + rnd(.6, 1.8), s: 1, color: pick(PAL.car) });
  });
  const mid = hotels[Math.floor(hotels.length / 2)];
  if (mid) { const x = mid.hotelX, z = mid.hotelZ, top = mid.hotelTop; for (const s of [-2.4, 2.4]) beam(W.solid, [x + s, top, z], [x + s, top + 1.4, z], .14, C('#3a3f48')); sign(W, { text: 'NEON STRIP', x, y: top + 3.1, z: z + .1, ry: 0, h: 1.7, style: 'board', bg: '#ff3fa4', fg: '#ffffff', glow: '#ff3fa4', board: .2, boardColor: '#1b1f2a' }); W.neonSign = { x, z, top: top + 3.1 }; }
  if(W.walk&&window.KaiCampaign&&hotels.length>1){
    const b=hotels.at(-1),x=b.hotelX,z=b.hotelZ+b.hotelD/2-.55,y=b.hotelTop;
    kaiOutdoor(W,'drink','neon-billboard',x,y+1.29,z,2.48,1.86);
    for(const dx of [-.87,.87])W.overhead.add(P.box,M(x+dx,y-.075,z-.08,.096,1.65,.1),C('#344354'));
  }
  // searchlights over the strip at night
}

/* ---- backdrop hills and forests beyond the city */
function clouds(W) {
  if (W.NIGHT) return;
  const B = W.clouds = new Batch();
  for (const [x, z, y, s] of [[-122, -58, 30, 1.3], [-104, 14, 27, 1.15], [116, -76, 31, 1.4], [138, 4, 27, 1.1], [-40, -98, 33, 1.2], [-70, 84, 24, 1.2]]) {
    const n = rint(4, 6);
    for (let k = 0; k < n; k++) B.add(P.sph, M(x + (k - n / 2) * 2.5 * s + rnd(-.6, .6), y + rnd(0, 1) - Math.abs(k - n / 2) * .5, z + rnd(-1.4, 1.4), rnd(2.6, 3.6) * s, rnd(1.5, 2.1) * s, rnd(2.2, 3) * s, rnd(0, TAU)), C('#ffffff'));
    B.add(P.sph, M(x, y - .6, z, n * 1.5 * s, .7 * s, 2.6 * s), C('#eef3f7'));
  }
}
function backdrop(W) {
  clouds(W);
  for (const [x, z, r, h] of BACKDROP_HILLS) {
    mound(W, x, z, r, h, { seg: 40, color: (px, pz, py) => C('#86b95a').lerp(C('#4f8f4a'), clamp((py - LAND_Y) / 14, 0, 1)) });
    const n = Math.round(r * r / 9);
    for (let k = 0; k < n; k++) {
      const a = rnd(0, TAU), rr = Math.sqrt(R()) * r * .92, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      if (pz > -74 && px < 108 && px > -100) continue;
      const py = LAND_Y + h * Math.pow(1 - sstep(0, 1, rr / r), 1.4) + (fbm(px * .12, pz * .12) - .5) * h * .35 * (1 - sstep(.8, 1, rr / r));
      addInst(W, chance(.65) ? 'pines' : 'trees', { x: px, y: py - .1, z: pz, s: rnd(.9, 1.4) });
    }
  }
}

/* ---- roads between districts */
function roads(W) {
  W.roads.push({ pts: [qpt(64, 20), [-2, 21.4], [24, 21.4], [31, 26]], w: 4, lanes: [0] });
  W.roads.push({ pts: [qpt(46, 52), [2, -22], [hillRoad()[0][0], hillRoad()[0][2]]], w: 3.4, lanes: [0] });
  W.roads.push({ pts: [[12, 1], [19, 1]], w: 3 });
  W.roads.push({ pts: [[13, -2], [15.5, -10]], w: 3 });
  W.roads.push({ pts: [[104.5, 4], [104.5, -42]], w: 3.4, lanes: [0] });
  W.roads.push({ pts: [[86, 5.5], [86, 2]], w: 2.6, ...(W.walk?{pedestrianSpur:true}:{}) });
  if (W.fortRampEnd) W.roads.push({ pts: [qpt(0, 6), qpt(-6, 9), [W.fortRampEnd[0] + 3, W.fortRampEnd[1] + 4], W.fortRampEnd], w: 3, lanes: [0] });
  for (const r of W.roads) occupy(W, 'line', [r.pts, r.w + 1]);
}

/* ---- pins */
function places(W) {
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const pl = [];
  const hg = W.homeGym || { x: 52, z: -46, top: 4 };
  pl.push({ id: 'oldtown', kind: 'chapter', chapter: 1, name: 'Old Town', sub: 'Home Gym · morning', state: 'current', anchor: v(hg.x, hg.top + 4.3, hg.z), focus: { x: hg.x + 4, z: hg.z + 4, dist: 64 } });
  const mh = W.marketHall || { x: 40, z: -20, top: 4 }, mf = W.marketFrame, mc = [mf.o[0] + mf.U[0] * 22, mf.o[1] + mf.U[1] * 22];
  pl.push({ id: 'market', kind: 'chapter', chapter: 2, name: 'Market Row', sub: 'Street fights · evening', anchor: v(mc[0], 6, mc[1]), focus: { x: mc[0] + 2, z: mc[1] + 2, dist: 60 } });
  const hgr = W.hangar || { x: -10, z: 45, top: 5 };
  pl.push({ id: 'docks', kind: 'chapter', chapter: 3, name: 'The Docks', sub: 'The Basement · Dockside Hangar', anchor: v(hgr.x, hgr.top + 2.6, hgr.z), focus: { x: 2, z: 40, dist: 70 } });
  const bc = W.boxingClub || { x: -20, z: 15, top: 6 }, dc = qpt(38, 30);
  pl.push({ id: 'downtown', kind: 'chapter', chapter: 4, name: 'Downtown', sub: 'Boxing Club · City Sports Hall', anchor: v(dc[0], 30, dc[1]), focus: { x: dc[0], z: dc[1], dist: 100 } });
  const ns = W.neonSign || { x: 60, z: 15, top: 10 };
  pl.push({ id: 'neon', kind: 'place', chapter: 4, name: 'Neon Strip', anchor: v(ns.x, ns.top + .8, ns.z), focus: { x: ns.x, z: ns.z + 8, dist: 72 } });
  const dm = W.dome || DOME;
  pl.push({ id: 'dome', kind: 'place', chapter: 4, name: 'Harbor Dome', anchor: v(dm.x, (dm.top || 8) + .6, dm.z), focus: { x: dm.x, z: dm.z, dist: 60 } });
  const ar = W.arena || { x: HILL.x, z: HILL.z, top: 15 };
  pl.push({ id: 'hill', kind: 'chapter', chapter: 5, name: 'Glory Hill', sub: 'Championship Arena · stadium lights', anchor: v(ar.x, ar.top + 1.5, ar.z), focus: { x: ar.x, z: ar.z + 4, dist: 70 } });
  const t = W.tech || TECH; pl.push({ id: 'tech', kind: 'side', name: 'Tech Pier', anchor: v(t.x + 2, t.top + 5, t.z + 3), focus: { x: t.x, z: t.z - 4, dist: 60 } });
  const f = W.fair || { x: 88, z: -14 }; pl.push({ id: 'fair', kind: 'side', name: 'Midnight Fairground', anchor: v(f.x + 6, 19, f.z), focus: { x: f.x, z: f.z, dist: 64 } });
  const cv = W.cove || ISLAND; pl.push({ id: 'cove', kind: 'side', name: 'Pirate Cove', anchor: v(cv.x + 12, 9.5, cv.z + 3), focus: { x: cv.x + 6, z: cv.z, dist: 60 } });
  const ft = W.fort || FORT; pl.push({ id: 'fort', kind: 'side', name: 'Old Fort', anchor: v(ft.x + 2, ft.top + 1, ft.z), focus: { x: ft.x + 6, z: ft.z + 4, dist: 64 } });
  W.places.push(...pl);
}


/* ------------------------------------------------------------------ vegetation and props (instanced) */
function addInst(W, type, o) { (W.inst[type] = W.inst[type] || []).push(o); }
/** Occupancy raster (0.5 unit cells) so countryside trees never land on streets, blocks or landmarks. */
function occupancy(W) {
  const RES = .5, w = Math.round(GROUND.w / RES), h = Math.round(GROUND.h / RES), cv = canvas(w, h), c = cv.getContext('2d');
  const X = x => (x - GROUND.x0) / RES, Y = z => (z - GROUND.z0) / RES;
  const path = pts => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.closePath(); };
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
  path(LAND); c.fillStyle = '#000'; c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 6 / RES; c.lineJoin = 'round'; c.beginPath(); LAND.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.stroke();
  c.fillStyle = '#fff';
  for (const b of W.blocks) { path(roundRect(b.x, b.z, b.w + b.street * 2 + 1, b.d + b.street * 2 + 1, b.ang, 1)); c.fill(); }
  for (const [kind, d] of W.occ) {
    if (kind === 'poly') { path(d); c.fill(); }
    else if (kind === 'disc') { c.beginPath(); c.arc(X(d[0]), Y(d[1]), d[2] / RES, 0, TAU); c.fill(); }
    else if (kind === 'line') { c.lineWidth = d[1] / RES; c.lineCap = 'round'; c.beginPath(); d[0].forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.stroke(); }
  }
  const data = c.getImageData(0, 0, w, h).data;
  return (x, z) => { const i = Math.round(X(x)), j = Math.round(Y(z)); if (i < 0 || j < 0 || i >= w || j >= h) return !inPoly(x, z, LAND) || polyDist(x, z, LAND) < 4; return data[(j * w + i) * 4] > 127; };
}
/** A small number of civic plantings on already-open paved edges; keep road, pins and plaza centres clear. */
function civicPlanting(W) {
  const leaf = ['#739350', '#7b994a', '#8da455'];
  let i = 0;
  function plant(x, z, s, shape) {
    const id = i++;
    addInst(W, 'trees', { x, z, y: BLOCK_Y, s, sx: shape[0], sy: shape[1], sz: shape[2], ry: id * .87, color: leaf[id % leaf.length] });
  }
  const mf = W.marketFrame;
  // Between shopfronts and stalls; the middle of the marked pedestrian lane stays open.
  for (const [u, w] of [[5,-3.30],[15,3.30],[24,-3.30],[34,3.30],[44,-3.30]]) {
    plant(mf.o[0] + mf.U[0] * u + mf.Wv[0] * w, mf.o[1] + mf.U[1] * u + mf.Wv[1] * w, .63, [.79, 1.13, .84]);
  }
  for (const b of W.blocks) if ((b.district === 'oldtown' && b.kind === 'square') || b.kind === 'park') {
    const fr = frame(b.x, b.z, b.ang);
    const pts = b.kind === 'park' ? [[-.31, -.26], [.31, .26]] : [[-.31, .05], [.31, -.05]];
    for (const [a, c] of pts) {
      const [x, z] = fr.p(b.w * a, b.d * c);
      // Do not overlap a naturally generated park tree on the same grass.
      if (!b.parkWalks||!parkWalkNear(b.parkWalks,x,z,1.0)) {
        if (!(W.inst.trees || []).some(o => (!W.walk||!o.retiredParkTree)&&Math.hypot(o.x - x, o.z - z) < 1.25)) plant(x, z, .75, [.98, .86, 1.11]);
      }
    }
  }
}
// This one civic pond belongs to the middle park opposite Market Row. The other
// two plots keep their paths and vegetation, without duplicated blue discs.
const MARKET_POND_X = 44, MARKET_POND_Z = -1;
const isMarketPondPlot = b => Math.abs(b.x-MARKET_POND_X)<.001 && Math.abs(b.z-MARKET_POND_Z)<.001;
const pondClear = (x,z) => ((x-MARKET_POND_X)/3.24)**2 + ((z-MARKET_POND_Z)/2.64)**2 < 1;
function marketParkPond(W, b) {
  const X=b.x,Z=b.z,Y=BLOCK_Y, slices=W.low?32:48, basin=new Batch(), landscaping=new Batch(), proxy=new Batch();
  const up=[0,1,0], flag=(hex)=>C(hex);
  const profile=(a)=>1+.039*Math.cos(3*a+.43)+.024*Math.sin(5*a-.7);
  const at=(a,r,h)=>[X+2.17*r*Math.cos(a)*profile(a),Y+h,Z+1.47*r*Math.sin(a)*profile(a)];
  const facing=a=>[Math.cos(a),0,Math.sin(a)];
  const stone=['#999889','#a6a594','#aaa996','#b3ad98','#a4a290'].map(flag);
  const shelf=['#527768','#63816d','#758d71','#55776a'].map(flag);
  const dark=flag('#31564f'), deepest=flag('#254e48'), grout=flag('#626357');
  const waterHeight=.255;
  const water=new Batch();
  for(let i=0;i<slices;i++){
    const a=i*TAU/slices,b=(i+1)*TAU/slices,m=(a+b)*.5,dir=facing(m);
    const p=(q,r,h)=>at(q,r,h), ring=(batch,lo,hlo,hi,hhi,top,bottom,normal=up)=>{
      batch.quadF(p(a,lo,hlo),p(b,lo,hlo),p(b,hi,hhi),p(a,hi,hhi),top,bottom,normal);
    };
    // Rounded walls, waterline stain and a sloped tiled floor beneath a dropped waterline.
    ring(basin,1.014,.007,1.006,.19,stone[(i+1)%5],grout,dir);
    ring(basin,1.006,.19,1.035,.212,grout,grout,dir);
    ring(basin,1.035,.212,1.028,.367,stone[i%5],grout,dir);
    ring(basin,1.028,.367,.894,.367,stone[i%5],stone[(i+1)%5]);
    ring(basin,.894,.367,.888,.303,grout,stone[i%5],dir.map(v=>-v));
    ring(basin,.888,.303,.850,.135,shelf[i%4],grout,dir.map(v=>-v));
    ring(basin,.850,.135,.57,.036,shelf[i%4],dark);
    ring(basin,.57,.036,.31,.015,dark,deepest);
    ring(basin,.31,.015,0,.015,deepest,deepest);
    // A flush footpath around the pool, not an additional obstacle.
    ring(landscaping,1.04,.011,1.33,.011,flag(i%3?'#b7ad95':'#beb39d'),flag('#bcb3a0'));
    // Deep-zone water is slightly less transparent than water over the submerged shelves.
    ring(water,.885,waterHeight,.55,waterHeight,flag('#307a72'),flag('#74a18f'));
    ring(water,.55,waterHeight,0,waterHeight,flag('#346e69'),flag('#318075'));
    // Physics uses a disk precisely inset to the exterior object envelope.
    ring(proxy,1.013,.367,0,.367,grout,grout);
  }
  function add(batch,name,mat,solid=false){
    const geo=batch.geometry(), mesh=new THREE.Mesh(geo,mat);
    mesh.name=name;mesh.userData.fwSolid=solid;mesh.receiveShadow=!solid;W.group.add(mesh);W.disposables.push(geo,mat);
    return mesh;
  }
  const grass=['#607642','#536f3b','#6e8148','#809047'].map(flag);
  for(const a of [.54,2.66,3.71,5.78]){
    // The reeds and stones have real submerged roots and remain wholly inside the collision rim.
    for(let i=0;i<5;i++){
      const ang=a+.066*(i-2),[x,h,z]=at(ang,.777+.029*Math.sin(i*2.3),.108);
      basin.add(P.ico,M(x,h,z,.085,.047,.063,ang),flag(i%2?'#808576':'#9ba49a'));
      const top=h+.25+.035*Math.sin(i*2.9);
      rod(basin,[x,h,z],[x+.020*Math.cos(ang),top,z+.018*Math.sin(ang)],.008,grass[i%4]);
      if(i%2===0)basin.add(P.ico,M(x+.020*Math.cos(ang),top-.025,z+.018*Math.sin(ang),.014,.044,.014),flag('#726250'));
      for(let j=0;j<3;j++){
        const d=j*2.4+ang, L=.093+.043*(j%2), dx=Math.cos(d)*L,dz=Math.sin(d)*L;
        basin.tri([x-.014,h+.064,z+.012],[x+.014,h+.064,z-.012],[x+dx,top-.06+j*.02,z+dz],grass[(i+j)%4],grass[(j+1)%4],grass[(i+1)%4]);
      }
    }
  }
  // Two wooden slat seats looking into the water, placed in inset lateral alcoves.
  const metal=flag('#384b48'), woods=['#966747','#ab7f55','#b08960'].map(flag);
  for(const sign of [-1,1]){
    const F=frame(X+sign*2.96,Z, -sign*Math.PI/2);
    const bench=(geo,x,h,z,w,sy,d,col,rx=0)=>{
      const [px,pz]=F.p(x,z);
      W.solid.add(geo,M(px,Y+h,pz,w,sy,d,F.ry,rx),col);
    };
    for(const x of [-.24,.24]){
      bench(P.box,x,0,0,.05,.19,.185,metal);
      bench(P.box,x,.074,-.059,.037,.27,.038,metal,-.12);
    }
    for(let i=0;i<4;i++)bench(P.box,0,.176,-.069+.048*i,.64,.026,.043,woods[i%3]);
    for(let i=0;i<3;i++)bench(P.box,0,.232+i*.041,-.08-i*.008,.64,.032,.025,woods[(i+1)%3],-.12);
  }
  const stoneMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94});
  add(landscaping,'Market park pond flush paving',stoneMat.clone());
  add(basin,'Market park pond stone basin and planted shallows',stoneMat);
  add(proxy,'Market park pond collision',new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),true);
  const tm={value:0}, surf=new THREE.MeshStandardMaterial({vertexColors:true,color:W.NIGHT?0xa8c5c1:0xeafcf5,
    roughness:.32,metalness:.04,transparent:true,opacity:.56,depthWrite:false});
  surf.onBeforeCompile=shader=>{
    shader.uniforms.pondTime=tm;shader.uniforms.pondCenter={value:new THREE.Vector2(X,Z)};
    shader.vertexShader='varying vec2 pondUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npondUV = position.xz;');
    shader.fragmentShader='varying vec2 pondUV; uniform float pondTime; uniform vec2 pondCenter;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 q = pondUV - pondCenter;
      float wave = sin(dot(q,vec2(10.0,6.5)) + pondTime*1.15 + sin(q.y*4.4-pondTime*.52)*.81);
      float breaks = .74+.26*sin(dot(q,vec2(-3.2,5.3))+pondTime*.45);
      float shimmer = smoothstep(.80,1.0,wave)*.105*breaks;
      float r = length(q/vec2(2.05,1.39));
      diffuseColor.rgb += vec3(.48,.71,.62)*shimmer;
      diffuseColor.a *= .68+.29*(1.0-smoothstep(.43,.92,r)) + shimmer*.30;`);
  };
  surf.customProgramCacheKey=()=> 'market-park-pond-water-v1';
  const surface=add(water,'Market park pond translucent water',surf);surface.renderOrder=3;

  const swimmers=[];
  if(W.walk) {
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.66});
    for(let i=0;i<2;i++){
      const fish=new Batch(), scales=flag(i?'#d7c9a5':'#d48042'), flank=flag(i?'#bca263':'#9d5532'), eye=flag('#32352b');
      fish.add(P.ico1,M(0,-.031,0,.053,.071,.121),scales);
      fish.add(P.ico1,M(.011,-.006,-.040,.043,.041,.058),flank);
      fish.add(P.ico,M(.035,.012,.057,.010,.010,.010),eye);
      fish.add(P.ico,M(-.035,.012,.057,.010,.010,.010),eye);
      for(const sign of [-1,1])fish.tri([0,0,-.088],[sign*.043,-.012,-.188],[0,-.036,-.15],flank,scales,flank);
      const o=add(fish,'Market park pond koi '+(i+1),i?mat.clone():mat);swimmers.push(o);
    }
  }
  const update=t=>{tm.value=t;swimmers.forEach((o,i)=>{
    const a=t*(i?.39:.50)+i*2.6,sx=i?1.27:.91,sz=i?.63:.49;
    o.position.set(X+sx*Math.cos(a),Y+.169+.012*Math.sin(2.7*a+i),Z+sz*Math.sin(a));
    o.rotation.y=Math.atan2(-sx*Math.sin(a),sz*Math.cos(a)) + .17*Math.sin(t*5.7+i);
  });};
  update(0);W.animated.push(update);
}
// Small edge bays in the two outer parks; the central koi-pond seating is already furnished.
const parkBays = [[27,-1],[61,-1]];
const parkHasBay = b => parkBays.some(([x,z])=>Math.abs(b.x-x)+Math.abs(b.z-z)<.001);
const parkBayClear = (x,z) => Math.abs(x)<1.3 && Math.abs(Math.abs(z)-2.7)<.8;
function furnishParkBays(W,b,fr) {
  const dark=C('#354942'), timber=['#876148','#a37b53','#b58a61'].map(C);
  for(const side of [-1,1]){
    const [x,z]=fr.p(0,side*2.7), F=frame(x,z,fr.ry+(side>0?Math.PI:0));
    const part=(lx,lz,dy,sx,sy,sz,c,proto=P.box)=>{
      const [px,pz]=F.p(lx,lz);W.solid.add(proto,M(px,BLOCK_Y+dy,pz,sx,sy,sz,F.ry),c);
    };
    for(const x of [-.28,.28]){
      part(x,0,0,.042,.17,.20,dark);
      part(x,-.089,.099,.037,.23,.035,dark);
    }
    for(let k=0;k<4;k++)part(0,-.072+k*.049,.17,.69,.024,.044,timber[k%3]);
    for(let k=0;k<3;k++)part(0,-.089,.218+k*.039,.69,.030,.027,timber[(k+1)%3]);
    // Slatted cylindrical bin beside the seat, never in front of it.
    part(.69,.08,0,.100,.248,.100,dark,P.cyl8);
    for(let k=0;k<8;k++){
      const a=k*TAU/8;part(.69+.096*Math.cos(a),.08+.096*Math.sin(a),.024,.025,.202,.025,timber[k%3]);
    }
    part(.69,.08,.246,.111,.016,.111,dark,P.cyl12);
    part(.69,.08,.262,.069,.004,.069,C('#202923'),P.cyl8);
  }
}
// Park paths meet the long sidewalks at a right angle instead of running
// diagonally into rounded curb corners. This single plan controls paving
// and the keep-clear corridor for trunks. The pond gets a route on either
// side, with a connection to the existing footpath around its basin.
function parkWalkPlan(b) {
  const fr=frame(b.x,b.z,b.ang), hw=b.w/2,hd=b.d/2,pond=isMarketPondPlot(b);
  const at=(x,z)=>fr.p(x,z);
  const boulevard=side=>[-1,1].map(sx=>{
    // The east plot's northeast entry aligns with the last market
    // sidewalk before its end, not with the shoulder beyond it.
    const x=(b.x===61&&side<0&&sx>0)?3.14:sx*(hw-1.65);
    return [at(x,side*hd),at(x,side*(hd-.82)),at(x-sx*.50,side*(hd-1.40)),
      at(sx*(hw-3.10),side*(pond?2.55:1.95)),
      ...(pond?[at(sx*2.15,side*2.24),at(0,side*2.35)]:[at(0,0)])];
  });
  return [...boulevard(-1),...boulevard(1)];
}
function parkWalkNear(paths,x,z,r) {
  for(const line of paths)for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],dx=bx-ax,dz=bz-az;
    const f=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    if(Math.hypot(x-(ax+f*dx),z-(az+f*dz))<r)return true;
  }
  return false;
}
function buildVegetation(W) {
  for (const b of W.blocks) if (b.kind === 'park') {
    const fr = frame(b.x, b.z, b.ang), n = Math.round(b.w * b.d / 7);
    const pond=isMarketPondPlot(b), bays=parkHasBay(b), plan=W.walk?(b.parkWalks=parkWalkPlan(b)):null;
    for (let k = 0; k < n; k++) {
      const lx=rnd(-b.w/2+1,b.w/2-1),lz=rnd(-b.d/2+1,b.d/2-1);
      if(Math.abs(Math.abs(lx/b.w)-Math.abs(lz/b.d))<.06)continue;
      const [x,z]=fr.p(lx,lz);
      if(fbm(x*.3,z*.3)>.38) {
        const s=rnd(.75,1.15); // consume the original RNG draw even in the clear pond apron
        if(pond&&pondClear(x,z))continue; // keep the prior pond source's excluded locations
        // Stable local variety. Keep the original tree's colour/rotation draws
        // even when its visual slot is retired or replaced by a conifer.
        const variant=Math.floor(hash2(x*1.31,z*1.73)*7);
        const conifer=variant===1&&Math.abs(lx)>.9, retired=(bays&&parkBayClear(lx,lz)) || (plan&&parkWalkNear(plan,x,z,.91));
        const tones=['#647c44','#5c7849','#769653','#67875f','#80964e','#8e974e','#627b42'];
        addInst(W,'trees',{x,y:BLOCK_Y,z,s,parkTone:tones[variant],retiredParkTree:retired||conifer,
          sx:variant===4?.76:1.03,sy:W.walk?[.97,1.04,.89,1.02,1.11,.84,.76][variant]:variant===4?1.11:variant===6?.76:.94,sz:variant===4?.78:.98});
        if(conifer){
          let seat=retired?null:[x,z];
          if(W.walk&&retired){
            // Move the planned pine into a nearby safe bed instead of
            // losing the species where an accessible entrance replaces it.
            const offsets=[[0,.9],[0,-.9],[.95,0],[-.95,0],[1,1],[-1,1],[1,-1],[-1,-1]];
            for(const [dx,dz] of offsets){
              const u=lx+dx,v=lz+dz,pt=fr.p(u,v);
              if(Math.abs(u)>b.w/2-.82||Math.abs(v)>b.d/2-.82||
                 pond&&pondClear(...pt)||bays&&parkBayClear(u,v)||parkWalkNear(plan,...pt,1.06))continue;
              if(Object.entries(W.inst).some(([name,list])=>(name==='trees'||name==='pines')&&list.some(t=>!t.retiredParkTree&&Math.hypot(t.x-pt[0],t.z-pt[1])<.74)))continue;
              seat=pt;break;
            }
          }
          if(seat)addInst(W,'pines',{x:seat[0],y:BLOCK_Y,z:seat[1],s:s*.86,color:tones[variant],ry:k*.89});
        }
      }
    }
    if(pond)marketParkPond(W,b);
    if(bays)furnishParkBays(W,b,fr);
    for(let k=0;k<5;k++){
      const [x,z]=fr.p(rnd(-b.w/2+1,b.w/2-1),rnd(-b.d/2+1,b.d/2-1));
      const color=pick(PAL.car);
      if(!pond||!pondClear(x,z))addInst(W,'people',{x,y:BLOCK_Y,z,s:1,color,retiredFairPerson:bays&&parkBayClear(x-b.x,z-b.z)});
    }
  }
  const busy = occupancy(W);
  const residential=W.walk?(W.suburbN||[]).flatMap(b=>b.frontPaths||[]):[];
  const western=W.walk?(W.suburbW||[]).flatMap(b=>(b.frontPaths||[]).map(p=>[p.a,p.b])):[];
  // Preserve the RNG/placement of every unrelated plant.
  const offRoute=(x,z)=>{
    if(!W.walk)return W;
    if(z>=19.84&&z<=31.65&&COAST_PEDESTRIAN_X.some(k=>Math.abs(k-x)<.78))return sinkOf(W);
    if(residential.some(p=>Math.abs(p.a[0]-x)<.57&&z>=Math.min(p.a[1],p.b[1])-.22&&z<=Math.max(p.a[1],p.b[1])+.22))return sinkOf(W);
    // Unlike the north's axis-aligned frontage, the west is rotated with
    // the quay. A distance-to-segment envelope follows that rotation.
    if(parkWalkNear(western,x,z,.57))return sinkOf(W);
    return W;
  };
  for (let x = -126; x < 146; x += 2.1) for (let z = -84; z < 66; z += 2.1) {
    if ((x > 116 || x < -114) && (x + z) % 4.2 > 2.1) continue;
    const px = x + rnd(-.9, .9), pz = z + rnd(-.9, .9);
    if (busy(px, pz) || (W.low && (Math.round(x * 10) + Math.round(z * 10)) % 2)) continue;
    const d = fbm(px * .06 + 11, pz * .06 - 4), p = d > .54 ? .9 : d > .45 ? .45 : .08;
    if (!chance(p)) continue;
    // Filler plants must not block either lane or landing of the new
    // promenade crossings. Route through the sink to preserve RNG order.
    addInst(offRoute(px,pz), chance(d > .56 ? .45 : .2) ? 'pines' : 'trees', { x: px, y: LAND_Y, z: pz, s: rnd(.8, 1.25) });
    if (chance(.06)) addInst(offRoute(px+1,pz+.6), 'bushes', { x: px + 1, y: LAND_Y, z: pz + .6, s: rnd(.6, 1) });
  }
}

/* ------------------------------------------------------------------ road markings, crossings and cars */
// The raised Market Row plaza, from entrance to entrance. Use the exact
// footprint painted in buildDistricts, not the smaller story-set crop.
function marketRoadClear(mf, a, b, pad = 0, scale = 1) {
  if (!mf) return true;
  const local = ([x, z]) => {
    const dx = x / scale - mf.o[0], dz = z / scale - mf.o[1];
    return [dx * mf.U[0] + dz * mf.U[1], dx * mf.Wv[0] + dz * mf.Wv[1]];
  };
  const p = local(a), q = local(b), lo = [-1.5 - pad, -3.5 - pad], hi = [50.5 + pad, 3.5 + pad];
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 2; i++) {
    const d = q[i] - p[i];
    if (Math.abs(d) < 1e-8) { if (p[i] < lo[i] || p[i] > hi[i]) return true; continue; }
    const x = (lo[i] - p[i]) / d, y = (hi[i] - p[i]) / d;
    t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y));
    if (t0 > t1) return true;
  }
  return false;
}
// Attach a real shallow apron to the existing pavement instead of drawing a
// stripe to grass, adding a floating plane or raising the entire traffic lane.
function sidewalkLandings(W,d,at) {
  const half=.38;
  const result=[];
  const covers=(b,t,o)=>inPoly(...at(o,t),b.walkPts||b.pts);
  for(const [outer,sign] of [[d.lo,-1],[d.hi,1]]){
    const [x,z]=at(outer);
    const candidates=W.blocks.filter(b=>Math.abs(b.x-x)<b.w+b.d&&Math.abs(b.z-z)<b.w+b.d);
    const b=candidates.find(b=>[.38,.54,.70,.86,1.02].some(gap=>
      [-half,0,half].every(t=>covers(b,t,outer+sign*gap))));
    if(!b||covers(b,0,outer+sign*.1)) return null;
    const boundary=t=>{
      let a=0,e=1.08;
      if(!covers(b,t,outer+sign*e))return null;
      for(let i=0;i<11;i++){const m=(a+e)*.5;if(covers(b,t,outer+sign*m))e=m;else a=m;}
      return outer+sign*(a+e)*.5;
    };
    const edges=[boundary(-half),boundary(0),boundary(half)];
    if(edges.includes(null)||Math.max(...edges)-Math.min(...edges)>.27)return null;
    const toe=outer+sign*.13;
    if(edges.some(edge=>(edge-toe)*sign<.20))return null;
    // Reject other plates beside the toe, so we don't create a secondary
    // platform at a skewed junction or paint markings through a curve.
    if(candidates.some(k=>[-half,0,half].some(t=>covers(k,t,toe))))return null;
    if(!marketRoadClear(W.marketFrame,at(toe),at(edges[1]+sign*.07),half))return null;
    result.push({b,edges,sign,toe,half});
  }
  return result;
}
function buildSidewalkCrossing(W,d,at,ends,n,step) {
  const B=W.sidewalkRamps;
  const concrete=C('#c1b5a2'), wing=C('#b3a798'), base=C('#a99f90');
  const meta=[],warnings=[];
  for(const e of ends){
    const {sign,toe,edges,half}=e,plank=[-half,0,half];
    const heel=edges.map(v=>v+sign*.045);
    const at3=(t,o,y)=>{const [x,z]=at(o,t);return [x,y,z];};
    const tipY=LAND_Y+.002, topY=BLOCK_Y+.001;
    const tip=t=>at3(t,toe,tipY);
    const top=i=>at3(plank[i],heel[i],topY);
    const rampStart=B.p.length;
    for(let j=0;j<2;j++) B.quadF(tip(plank[j]),tip(plank[j+1]),top(j+1),top(j),concrete,base,[0,1,0]);
    const ramp=B.p.slice(rampStart);
    const warning=(t,f)=>{
      const h=t<0?lerp(heel[0],heel[1],1+t/half):lerp(heel[1],heel[2],t/half);
      const [x,z]=at(lerp(toe,h,f),t);
      // Sample the actual triangles, including the diagonal on a skewed apron.
      for(let j=0;j<ramp.length;j+=9){
        const [ax,ay,az,bx,by,bz,cx,cy,cz]=ramp.slice(j,j+9);
        const dx=bx-ax,dz=bz-az,ex=cx-ax,ez=cz-az,qx=x-ax,qz=z-az,det=dx*ez-dz*ex;
        const u=(qx*ez-qz*ex)/det,v=(dx*qz-dz*qx)/det;
        if(Math.min(u,v,1-u-v)>-1e-7)return [x,ay+(by-ay)*u+(cy-ay)*v,z];
      }
      return [x,lerp(tipY,topY,f),z];
    };
    warnings.push(warning);
    for(const i of [0,2]){
      const t=plank[i], o=heel[i], flank=t+Math.sign(t)*.16;
      const edge=at3(flank,edges[i]+sign*.035,topY);
      B.quadF(tip(t),at3(flank,toe+sign*.125,tipY),edge,top(i),wing,base,[0,1,0]);
    }
    meta.push({district:e.b.district,edge:at(edges[1]),toe:at(toe),walk:at(heel[1]+sign*.12),halfWidth:half});
  }
  const bars=Array.from({length:n},(_,k)=>{const [x,z]=at(d.lo+k*step);return {x,z,ux:d.ux,uz:d.uz};});
  (W.sidewalkCrossings ||= []).push({center:at((d.lo+d.hi)/2),ends:meta,marked:false,bars,warnings});
}
// A warm inset across each traversable ramp reads distinctly against the
// pale curb: nothing is added to the physical walking surface. Use the same
// tiled mark batch as the zebra lines; no texture, light or separate draw.
function paintTactileWarning(B,at) {
  const edge=C('#816e48'), tileLow=C('#b68d42'), tileHigh=C('#cca45a');
  const foot=C('#ad8140'), rim=C('#e3bb6c');
  const p=(t,f,up)=>{const a=at(t,f);a[1]+=up;return a;};
  const slab=(lo,hi,near,far,y,c0,c1)=>{
    // Split at the two ramp halves so the warning follows each slope.
    for(const [a,b] of [[lo,0],[0,hi]])B.quadF(
      p(a,near,y),p(b,near,y),p(b,far,y),p(a,far,y),c1,c0,[0,1,0]);
  };
  slab(-.31,.31,.25,.86,.0025,edge,edge);
  slab(-.285,.285,.28,.83,.004,tileLow,tileHigh);
  // Raised-looking ceramic studs, lit from their pale crowns. Two faces
  // per stud are enough at a walking camera. Max rise is under 2.2 cm
  // after world scaling and ignored by movement/height collision.
  for(const f of [.37,.55,.73])for(let j=-3;j<=3;j++){
    const t=j*.078,r=.023,w=.053;
    B.quadF(p(t-r,f,.006),p(t,f-w,.007),p(t+r,f,.006),p(t,f+w,.007),rim,foot,[0,1,0]);
  }
}
// Link planned park entrances to actual public pavement in the next
// district. Search only along a path's approach axis, and only across a
// short local street, never through a building plot or the market aisle.
function parkDistrictCrossings(W) {
  if(!W.walk)return;
  for(const b of W.parkStrip||[]){
    for(const [side,district] of [[-1,'market'],[1,'neon']]){
      const gates=b.parkWalks.filter(p=>Math.sign(p[0][1]-b.z)===side);
      for(const p of side<0?gates:gates.slice().reverse()){
        const [x,z]=p[0], at=(o,t=0)=>[x+t,z+side*o], half=.38;
        const covers=(b,t,o)=>inPoly(...at(o,t),b.walkPts||b.pts);
        if(![-half,0,half].every(t=>covers(b,t,0)))continue;
        const first=Array.from({length:53},(_,i)=>1.9+i*.075)
          .map(o=>[o,W.blocks.find(q=>q!==b&&covers(q,0,o))]).find(([,q])=>q);
        if(!first||first[1].district!==district)continue;
        const [far,other]=first;
        const boundary=(pred,t,a,e)=>{
          if(pred(t,a)||!pred(t,e))return null;
          for(let i=0;i<12;i++){const m=(a+e)*.5;if(pred(t,m))e=m;else a=m;}
          return (a+e)*.5;
        };
        const nearEdges=[-half,0,half].map(t=>boundary((t,o)=>covers(b,t,-o),t,-.65,.01))
          .map(o=>o===null?null:-o);
        const farEdges=[-half,0,half].map(t=>boundary((t,o)=>covers(other,t,o),t,far-.55,far+.55));
        if([...nearEdges,...farEdges].includes(null))continue;
        if(Math.max(...farEdges)-Math.min(...farEdges)>.16)continue;
        const lo=Math.max(...nearEdges)+.61,hi=Math.min(...farEdges)-.61;
        if(hi-lo<1.4||hi-lo>4.7)continue;
        const d={lo,hi,ux:1,uz:0},n=Math.floor((hi-lo)/.43)+1;
        if(!marketRoadClear(W.marketFrame,at(nearEdges[1]),at(farEdges[1]),half+.16))continue;
        buildSidewalkCrossing(W,d,at,[
          {sign:-1,toe:lo-.13,edges:nearEdges,half,b},
          {sign:1,toe:hi+.13,edges:farEdges,half,b:other}
        ],n,(hi-lo)/(n-1));
        W.sidewalkCrossings.at(-1).parkLink={park:b.x,district,gate:p[0]};
        break;
      }
    }
  }
}
// Use two marked legs of the actual boulevard; the clear paved refuge
// between them does not require stepping over the planted median curb.
function coastDistrictCrossings(W) {
  if(!W.walk)return;
  for(const x of COAST_PEDESTRIAN_X){
    const at=(z,w=0)=>[x+w,z];
    const hotel=W.hotels?.find(b=>[x-.55,x,x+.55].every(u=>inPoly(u,20.10,b.walkPts)));
    if(!hotel)continue;
    const near=hotel.z+hotel.d/2+.17,far=31.1,h=.38;
    buildSidewalkCrossing(W,{ux:1,uz:0,lo:21.22,hi:30.78},at,[
      {sign:-1,toe:near+.48,edges:[near,near,near],half:h,b:hotel},
      {sign:1,toe:far-.48,edges:[far,far,far],half:h,b:{district:'seafront'}}
    ],23,(30.78-21.22)/22);
    const c=W.sidewalkCrossings.at(-1);
    c.coastLink=x;
    c.bars=c.bars.filter(b=>Math.abs(b.z-26)>1.01);
  }
}
function marketOldTownCrossing(W) {
  if(!W.walk)return;
  // Between the backs of the two buildings, the outer sidewalks already
  // face one another. Keep the diagonal market alley and its stalls intact.
  const x=51.10, at=(z,w=0)=>[x+w,z], half=.38;
  const from=W.oldtown?.find(b=>b.j===2&&inPoly(x,-40.0,b.walkPts));
  const to=W.market?.find(b=>b.j===0&&inPoly(x,-33.7,b.walkPts));
  if(!from||!to)return;
  const level=(block,w,inside,outside)=>{
    const has=z=>inPoly(...at(z,w),block.walkPts);
    if(!has(inside)||has(outside))return null;
    for(let i=0;i<12;i++){const m=(inside+outside)*.5;if(has(m))inside=m;else outside=m;}
    return (inside+outside)*.5;
  };
  const a=[-half,0,half].map(w=>level(from,w,-40,-38.6));
  const b=[-half,0,half].map(w=>level(to,w,-33.7,-34.6));
  if([...a,...b].includes(null))return;
  const lo=Math.max(...a)+.60, hi=Math.min(...b)-.60;
  if(hi-lo<2||hi-lo>4.7||!marketRoadClear(W.marketFrame,at(lo),at(hi),.40))return;
  const n=Math.floor((hi-lo)/.45)+1;
  buildSidewalkCrossing(W,{ux:1,uz:0,lo,hi},at,[
    {sign:-1,toe:lo-.13,edges:a,half,b:from},
    {sign:1,toe:hi+.13,edges:b,half,b:to},
  ],n,(hi-lo)/(n-1));
  W.sidewalkCrossings.at(-1).oldTownMarketLink=true;
}
function buildTraffic(W) {
  const lc = C(PAL.line), y0 = LAND_Y + .012;
  const stripe = (cx, cz, dx, dz, len, wd, col = lc, y = y0) => {
    const nx = -dz * wd / 2, nz = dx * wd / 2, hx = dx * len / 2, hz = dz * len / 2;
    if (!marketRoadClear(W.marketFrame, [cx - hx, cz - hz], [cx + hx, cz + hz], wd / 2)) return;
    W.marks.quadF([cx - hx - nx, y, cz - hz - nz], [cx + hx - nx, y, cz + hz - nz], [cx + hx + nx, y, cz + hz + nz], [cx - hx + nx, y, cz - hz + nz], col, col, [0, 1, 0]);
  };
  const dashes = (a, b, off = 0, col = lc) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < .5) return; const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    for (let t = .5; t < L - .4; t += 1.6) stripe(a[0] + ux * (t + .4) + nx * off, a[1] + uz * (t + .4) + nz * off, ux, uz, .8, .11, col);
  };
  // free walk: the parked cars are hidden (street life is its own) and so are their lights (owner: "strange lights while you walk in
  // the night"); they go to the sink, so the random sequence and the rest of the town stay exactly the same
  const car = (x, z, ry) => { const clear = marketRoadClear(W.marketFrame, [x, z], [x, z], .8), D = clear ? W : sinkOf(W); addInst(D, 'cars', { x, y: LAND_Y, z, s: 1, ry, color: pick(PAL.car) }); if (W.NIGHT) { const L = W.walk ? sinkOf(W) : D, f = frame(x, z, ry), h = f.p(0, .62), t = f.p(0, -.6); glow(L, h[0], LAND_Y + .3, h[1], '#fff2c8', .9, .8); glow(L, t[0], LAND_Y + .3, t[1], '#ff3a2a', .6, .8); } };
  // grid districts: every street segment between or around blocks
  const zebras = []; // pedestrian crossings, drawn after every grid (see below)
  for (const g of W.grids || []) {
    const { def, blocks, at } = g, st = def.street, has = (i, j) => blocks.some(b => b.i === i && b.j === j);
    const seg = (u0, w0, u1, w1) => {
      const a = at(u0, w0), b = at(u1, w1), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
      W.streets.push({ a, b, w: st, district: def.name });
      if (st >= 3.6) dashes([a[0] + ux * 1.2, a[1] + uz * 1.2], [b[0] - ux * 1.2, b[1] - uz * 1.2]);
      if (st >= 2.9) for (const [e, s] of [[a, 1], [b, -1]]) zebras.push({ needsCurbs: def.name === 'market' || def.name === 'oldtown', cx: e[0] + ux * s * .55, cz: e[1] + uz * s * .55, ux, uz, nx, nz, n: Math.floor((st - .5) / .45) });
      if (st >= 2.9) { const n = def.name === 'downtown' ? rint(1, 3) : rint(0, 2); for (let k = 0; k < n; k++) { const t = rnd(.2, .8), dir = chance(.5) ? 1 : -1, off = dir * st / 4, x = lerp(a[0], b[0], t) + nx * off, z = lerp(a[1], b[1], t) + nz * off; car(x, z, Math.atan2(ux * dir, uz * dir)); } }
    };
    for (const b of blocks) {
      const right = blocks.find(k => k.i === b.i + 1 && k.j === b.j), down = blocks.find(k => k.i === b.i && k.j === b.j + 1);
      seg(right ? (b.u1 + right.u0) / 2 : b.u1 + st / 2, b.w0, right ? (b.u1 + right.u0) / 2 : b.u1 + st / 2, b.w1);
      if (!has(b.i - 1, b.j)) seg(b.u0 - st / 2, b.w0, b.u0 - st / 2, b.w1);
      seg(b.u0, down ? (b.w1 + down.w0) / 2 : b.w1 + st / 2, b.u1, down ? (b.w1 + down.w0) / 2 : b.w1 + st / 2);
      if (!has(b.i, b.j - 1)) seg(b.u0, b.w0 - st / 2, b.u1, b.w0 - st / 2);
    }
  }
  // Pedestrian crossings. Where two districts' streets run side by side and overlap (the Neon Strip and the park edge: two
  // 9 m streets 4.5 m apart), each drew its own crossing at the same junction, 0.3 m apart and interleaved: stepped, broken
  // stripes (owner 2026-11-25: "Broken cross road"). Crossings across the same road at the same junction become one,
  // evenly spaced over their joint width; a crossing on its own is drawn exactly as before.
  const joined = [];
  for (const z of zebras) {
    const half = (z.n - 1) / 2 * .45;
    const d = joined.find(d => { if (Math.abs(d.ux * z.ux + d.uz * z.uz) < .995) return false; const dx = z.cx - d.cx, dz = z.cz - d.cz, along = dx * d.ux + dz * d.uz, side = dx * d.nx + dz * d.nz; return Math.abs(along) < .6 && side - half < d.hi + .3 && side + half > d.lo - .3; });
    if (!d) { joined.push({ cx: z.cx, cz: z.cz, ux: z.ux, uz: z.uz, nx: z.nx, nz: z.nz, lo: -half, hi: half, along: 0, count: 1, needsCurbs: z.needsCurbs }); continue; }
    const dx = z.cx - d.cx, dz = z.cz - d.cz, side = dx * d.nx + dz * d.nz;
    d.lo = Math.min(d.lo, side - half); d.hi = Math.max(d.hi, side + half); d.along += dx * d.ux + dz * d.uz; d.count++; d.needsCurbs ||= z.needsCurbs;
  }
  // Remove orphaned stripes. In the two reviewed districts cross only
  // where both ends meet raised pavement; retain legacy verge connections
  // elsewhere, where a walkable shoulder is not always built as a plate.
  const pavement = (x, z) => W.blocks.some(b => Math.abs(x - b.x) < b.w + b.d && Math.abs(z - b.z) < b.w + b.d && inPoly(x, z, b.pts));
  parkDistrictCrossings(W);
  coastDistrictCrossings(W);
  marketOldTownCrossing(W);
  for (const d of joined) {
    const n = Math.round((d.hi - d.lo) / .45) + 1, step = n > 1 ? (d.hi - d.lo) / (n - 1) : 0, sh = d.along / d.count;
    if(n<2)continue;
    const across=(offset)=>(o,t=0)=>[d.cx+d.nx*o+d.ux*(sh+offset+t),d.cz+d.nz*o+d.uz*(sh+offset+t)];
    let at=across(0);
    if(W.walk){
      const [x,z]=at((d.lo+d.hi)/2);
      if(Math.abs(d.ux)>.95&&W.sidewalkCrossings?.some(c=>c.parkLink&&Math.abs(c.center[0]-x)<1.45&&Math.abs(c.center[1]-z)<.95))continue;
      // Move the whole crossing onto the adjacent straight curb, not just its
      // paint: the old stripes often ran along the edge of a rounded corner.
      let ends;
      for(const off of [0,.36,-.36,.66,-.66,.95,-.95,1.25,-1.25]){
        const candidate=across(off);
        if(pavement(...candidate((d.lo+d.hi)/2))||!marketRoadClear(W.marketFrame,candidate(d.lo),candidate(d.hi),.40))continue;
        ends=sidewalkLandings(W,d,candidate);
        if(ends){at=candidate;break;}
      }
      if(!ends)continue;
      buildSidewalkCrossing(W,d,at,ends,n,step);
      continue;
    }
    if(!marketRoadClear(W.marketFrame,at(d.lo),at(d.hi),.40))continue;
    const landing=(o,side)=>[.38,.65,.92].some(gap=>[-.35,0,.35].some(t=>pavement(...at(o+side*gap,t))));
    const left=landing(d.lo,-1),right=landing(d.hi,1);
    if((!left&&!right)||(d.needsCurbs&&(!left||!right))||pavement(...at((d.lo+d.hi)/2)))continue;
    for(let k=0;k<n;k++){const [x,z]=at(d.lo+k*step);stripe(x,z,d.ux,d.uz,.75,.22);}
  }
  // main roads
  for (const r of W.roads) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
      if (r.lanes) for (const o of r.lanes) dashes(a, b, o, o === 0 && r.w > 3.6 ? C(PAL.lineY) : lc);
      if (r.w >= 3) { // these cars drive: out along one lane and back along the other
        const off = r.w > 8 ? 3.6 : r.w / 4, A = [a[0] + ux * 1.5, a[1] + uz * 1.5], Bp = [Math.min(b[0], 114) === b[0] ? b[0] - ux * 1.5 : 114, b[1] - uz * 1.5], Lm = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]);
        if (Lm > 6) for (let t = rnd(1, 5); t < 2 * Lm; t += rnd(6, 12)) { const mv = { type: 'lane', a: A, b: Bp, off, speed: rnd(2.6, 3.8), s0: t }; const D = marketRoadClear(W.marketFrame, A, Bp, off + .85) ? W : sinkOf(W); addInst(D, 'cars', { x: 0, y: LAND_Y, z: 0, s: 1, ry: 0, color: pick(PAL.car), mv }); if (W.NIGHT) addInst(D, 'carlights', { x: 0, y: LAND_Y, z: 0, s: 1, ry: 0, mv }); }
        if (r.w > 8) for (const s0 of [4, 70]) addInst(W, 'trams', { x: 0, y: LAND_Y, z: 0, s: 1, ry: 0, mv: { type: 'lane', a: [30, a[1]], b: [112, b[1]], off: 1.25, speed: 2.4, s0 } });
      }
    }
  }
}

/* ------------------------------------------------------------------ instanced meshes */
function treeGeo(street) {
  const b = new Batch();
  if(street){
    const bark=C('#655138'), shades=['#a6b393','#dde6cb','#c4d0b0','#eef2de'].map(C);
    rod(b,[0,0,0],[.045,1.72,.025],.135,bark,P.cyl5);
    for(let i=0;i<5;i++){
      const a=i*TAU/5+.19, x=.56*Math.cos(a),z=.53*Math.sin(a),y=1.57+(i%3)*.15;
      rod(b,[.02,.74+i*.12,0],[x,y+.19,z],.055,shade(bark,1.12),P.cyl5);
      b.add(P.ico,M(x,y+.17,z,.55+(i%2)*.12,.47+(i%3)*.08,.51,a),shades[i%4]);
    }
    b.add(P.ico,M(-.11,2.24,.064,.58,.62,.60,.38),shades[3]);
    return b.geometry();
  }
  b.add(P.cyl5o, M(0, 0, 0, .14, 1.1, .14), C(PAL.trunk));
  b.add(P.ico, M(0, 1.7, 0, 1.0, .9, 1.0, .3), C('#ffffff'));
  b.add(P.ico, M(.3, 2.3, .1, .64, .56, .64, .9), C('#f2f2f2'));
  return b.geometry();
}
function bushGeo() { const b = new Batch(); b.add(P.ico, M(0, .25, 0, .7, .5, .7), C('#ffffff')); b.add(P.ico, M(.45, .2, .2, .45, .38, .45, .7), C('#eeeeee')); return b.geometry(); }
function pineGeo(street) {
  const b = new Batch();
  if(street){
    const wood=C('#80745e'), tints=['#99ae96','#acbca4','#c3d0be','#d0d9c5'].map(C);
    b.add(P.cyl5o,M(0,0,0,.115,1.09,.115),wood);
    // Open, irregular boughs keep the conifer readable as a conifer from the
    // street without the solid triangles of the old close silhouette.
    for(let layer=0;layer<4;layer++){
      for(let i=0;i<5;i++){
        const a=i*TAU/5+layer*.73,r=.72-layer*.147, x=Math.cos(a)*r,z=Math.sin(a)*r, y=.94+layer*.36;
        const L=[Math.cos(a+.48)*r*.60,y-.10,Math.sin(a+.48)*r*.60];
        const R=[Math.cos(a-.48)*r*.60,y-.10,Math.sin(a-.48)*r*.60];
        const center=[.025,y+.31,-.035],tip=[x,y-.015+(i%2)*.067,z];
        b.tri(center,L,tip,tints[(i+layer)%4]);b.tri(center,tip,R,tints[(i+layer+1)%4]);
        b.tri([0,y-.04,0],tip,L,tints[layer]);b.tri([0,y-.04,0],R,tip,tints[layer]);
      }
    }
    b.add(P.cone6o,M(.02,2.01,-.03,.23,.62,.24,.25),tints[3]);
    return b.geometry();
  }
  b.add(P.cyl5o, M(0, 0, 0, .12, .7, .12), C(PAL.trunk));
  b.add(P.cone6o, M(0, .5, 0, .9, 1.6, .9, .3), C('#ffffff'));
  b.add(P.cone6o, M(0, 1.35, 0, .68, 1.3, .68, .9), C('#f0f0f0'));
  return b.geometry();
}
function umbrellaGeo() { const b = new Batch(); b.add(P.cyl5, M(0, 0, 0, .03, 1.15, .03), C('#d8d2c6')); b.add(P.cone8, M(0, .92, 0, .66, .32, .66), C('#ffffff')); return b.geometry(); }
function personGeo() { const b = new Batch(); b.add(P.box, M(0, 0, 0, .17, .4, .12), C('#ffffff'), { ao: .5 }); b.add(P.box, M(0, .4, 0, .12, .13, .12), C('#f3dcc2')); return b.geometry(); }
function lampGeo() { const b = new Batch(), c = C('#3d434e'); b.add(P.cyl5, M(0, 0, 0, .05, 1.66, .05), c); b.add(P.box, M(0, 1.6, .2, .05, .05, .44), c); b.add(P.box, M(0, 1.53, .42, .16, .08, .26), c); return b.geometry(); }
function tramGeo() {
  const b = new Batch();
  b.add(P.box, M(0, .1, 0, .62, .2, 3.3), C('#2a2f3a'));
  b.add(P.box, M(0, .3, 0, .66, .34, 3.4), C('#e11d2e'));
  b.add(P.box, M(0, .64, 0, .67, .3, 3.3), C('#2c3644'));
  b.add(P.box, M(0, .94, 0, .66, .1, 3.4), C('#f6f1e6'));
  for (let k = -2; k <= 2; k++) b.add(P.box, M(0, .64, k * .66, .69, .3, .07), C('#f6f1e6'));
  b.add(P.box, M(0, 1.04, .5, .06, .3, .06), C('#3a3f48'));
  return b.geometry();
}
function carLightGeo() { const b = new Batch(); for (const x of [-.17, .17]) { b.add(P.box, M(x, .2, .56, .1, .08, .03), new THREE.Color(1, .95, .75)); b.add(P.box, M(x, .2, -.58, .1, .07, .03), new THREE.Color(1, .12, .08)); } b.add(P.box, M(0, .02, 1.5, .5, .01, 1.5), new THREE.Color(.22, .2, .13)); return b.geometry(); }
function birdGeo() { const b = new Batch(), w = C('#ffffff'), g = C('#dfe6ee'); for (const s of [-1, 1]) { b.tri([0, 0, .12], [s * .55, .08, -.1], [0, 0, -.14], w); b.tri([0, 0, .12], [0, 0, -.14], [s * .55, .08, -.1], g); } return b.geometry(); }
function carGeo() {
  const b = new Batch(), glass = C('#2c3644');
  b.add(P.box, M(0, .09, 0, .5, .25, 1.12), C('#ffffff'));
  b.add(P.box, M(0, .34, -.08, .44, .2, .6), glass);
  b.add(P.box, M(0, .54, -.08, .42, .03, .5), C('#ffffff'));
  b.add(P.box, M(0, 0, 0, .46, .1, 1.0), C('#1d1f24'));
  return b.geometry();
}
function hull(b, L, Bm, top, col, deckCol) {
  const st = [[-L / 2, .82], [-L / 6, 1], [L / 4, .85], [L / 2, 0]], P0 = (z, k, y) => [k * Bm / 2, y, z];
  for (let i = 0; i < st.length - 1; i++) {
    const [z0, w0] = st[i], [z1, w1] = st[i + 1];
    for (const s of [-1, 1]) b.quadF(P0(z0, s * w0 * .6, -.15), P0(z1, s * w1 * .6, -.15), P0(z1, s * w1, top), P0(z0, s * w0, top), col, shade(col, .85), [s, 0, 0]);
    b.quadF(P0(z0, -w0, top), P0(z1, -w1, top), P0(z1, w1, top), P0(z0, w0, top), deckCol, deckCol, [0, 1, 0]);
  }
  b.quadF(P0(-L / 2, -.82 * .6, -.15), P0(-L / 2, .82 * .6, -.15), P0(-L / 2, .82, top), P0(-L / 2, -.82, top), shade(col, .8), shade(col, .8), [0, 0, -1]);
}
// Sculpted nearshore fleet. Coordinates are in a boat's own frame: +Z is
// bow. Curved chines, raised gunwales and an inset cockpit stay legible
// using shared vertex colours, no textures, glass passes or loose props.
function marinaGeometry(B) {
  // Exact repeated-vertex compaction keeps shared colors & hard normals.
  // Mesh is still one draw; a Uint16 index saves upload and resident memory.
  const g=new THREE.BufferGeometry(),seen=new Map(),p=[],n=[],c=[],index=[];
  for(let i=0;i<B.p.length;i+=3){
    const x=B.p[i],y=B.p[i+1],z=B.p[i+2],a=B.n[i],b=B.n[i+1],d=B.n[i+2],r=B.c[i],q=B.c[i+1],l=B.c[i+2],E=1e6,R=Math.round;
    const key=R(x*E)+'/'+R(y*E)+'/'+R(z*E)+'/'+R(a*E)+'/'+R(b*E)+'/'+R(d*E)+'/'+R(r*E)+'/'+R(q*E)+'/'+R(l*E);
    let j=seen.get(key);
    if(j===undefined){j=p.length/3;seen.set(key,j);p.push(x,y,z);n.push(a,b,d);c.push(r,q,l);}
    index.push(j);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  g.setIndex(index);g.computeBoundingSphere();return g;
}
function marinaBeam(B,a,b,r,col) {
  // Tiny rails and rigging do not need hidden end caps or four full sides.
  const tube=P.marinaRail||(P.marinaRail=proto(new THREE.CylinderGeometry(1,1,1,3,1,true).translate(0,.5,0),true));
  B.add(tube,beamM(a,b,r*.64,r*.64),col);
}
function marinaTools(b, o) {
  const fr = frame(o.x, o.z, o.ry), dir = frame(0, 0, o.ry), s = o.s;
  const p = ([x, y, z]) => { const [u, v] = fr.p(x * s, z * s); return [u, y * s + o.y, v]; };
  const q = (a, d, e, f, ct, cb, n) => {
    const [u,v]=dir.p(n[0],n[2]);
    b.quadF(p(a),p(d),p(e),p(f),ct,cb,[u,n[1],v]);
  };
  const box = (x,y,z,w,h,l,col,ry=0,geo=P.box) => {
    const [u,j,v]=p([x,y,z]); b.add(geo,M(u,j,v,w*s,h*s,l*s,o.ry+ry),col);
  };
  const bar = (a,d,r,c) => {
    const u=p(a),v=p(d);
    marinaBeam(b,u,v,r*s,c);
  };
  return {p,q,box,bar};
}
function marinaHull(t, opt) {
  const half=opt.length/2, beam=opt.beam/2, rim=C('#f4ebd9'), line=C('#272f39');
  const deck=C(opt.deck), inner=shade(deck,.73), lower=C('#283645'), stripe=C(opt.stripe);
  const hullTop=C(opt.hull), hullBase=shade(hullTop,.74);
  // stations: z fraction, sheer half-width, deck lift; a raked stem,
  // clipped transom corners and softer width curves than an extruded V.
  const raw=[[-1,.70,.02],[-.94,.82,.006],[-.74,.95,0],[-.36,1,-.012],[.05,1,-.008],
    [.37,.93,.007],[.62,.77,.042],[.80,.57,.079],[.93,.30,.114],[1,.027,.137]];
  const st=raw.map(([z,w,dy])=>[z*half,w*beam,opt.top+dy]);
  const yA=-.165, yB=.048, yC=.104;
  const shell=(a,d,s)=>{
    const [z,w,y]=a,[zz,ww,yy]=d,face=[s,0,0];
    const u=(f,j,k)=>[s*w*f,j,z+(k||0)],v=(f,j,k)=>[s*ww*f,j,zz+(k||0)];
    t.q(u(.26,yA,-z*.13),v(.26,yA,-zz*.13),v(.78,yB),u(.78,yB),lower,shade(lower,.69),face);
    t.q(u(.78,yB),v(.78,yB),v(.87,yC),u(.87,yC),stripe,shade(stripe,.72),face);
    t.q(u(.87,yC),v(.87,yC),v(1,yy-.035),u(1,y-.035),hullTop,hullBase,face);
    t.q(u(1,y-.035),v(1,yy-.035),v(1,yy),u(1,y),line,line,face);
    t.q(u(1,y),v(1,yy),v(.925,yy),u(.925,y),rim,rim,[0,1,0]);
    t.q(u(.925,y),v(.925,yy),v(.89,yy-.082),u(.89,y-.082),rim,inner,[-s,0,0]);
    // The inset decking follows the sheer and forms a watertight liner.
    t.q(u(.89,y-.082),v(.89,yy-.082),v(0,yy-.082),u(0,y-.082),deck,deck,[0,1,0]);
  };
  // Quad heights on successive sections must use the respective sheer point.
  for(let i=0;i<st.length-1;i++)for(const s of [-1,1])shell(st[i],st[i+1],s);
  const [a,w,y]=st[0], end=st[st.length-1];
  const trans=(z,w,y,n)=>{
    t.q([-w*.26,yA,z*.87],[w*.26,yA,z*.87],[w*.78,yB,z],[-w*.78,yB,z],lower,shade(lower,.69),n);
    t.q([-w*.78,yB,z],[w*.78,yB,z],[w*.87,yC,z],[-w*.87,yC,z],stripe,shade(stripe,.72),n);
    t.q([-w*.87,yC,z],[w*.87,yC,z],[w,y,z],[-w,y,z],hullTop,hullBase,n);
  };
  trans(a,w,y,[0,0,-1]);trans(...end,[0,0,1]);
  for(const [i,[z,w,y]] of st.entries())if(i>0&&i<st.length-1){
    t.bar([-w*.86,y-.080,z],[w*.86,y-.080,z],.006,inner);
  }
  return st;
}
function marinaRail(t, st, from, to, up=.136) {
  const metal=C('#a7b9c0');
  for(const side of [-1,1]){
    let prev;
    for(let i=from;i<=to;i++){
      const [z,w,y]=st[i],a=[side*w*.89,y-.01,z],b=[a[0]*.97,y+up,z];
      if(i===from||i===to||i%2===0)t.bar(a,b,.016,metal);
      if(prev)t.bar(prev,b,.015,metal);
      prev=b;
    }
    if(to===st.length-1&&side===1){const [z,w,y]=st[to];t.bar([-w*.87,y+up,z],[w*.87,y+up,z],.015,metal);}
  }
}
function marinaMotorTop(t, type, fabric) {
  const trim=C('#ede7dc'), dark=C('#273b4a'), glass=C('#335976'), gleam=C('#6e9cad'), dash=C('#363e48');
  // Sloped fore glazing; side glass wraps around the upper deck, not a
  // sticker on a box. Thin pilasters mask the panel seams like window frames.
  const windscreen = (a,b,c,d)=>{
    t.q(a,b,c,d,gleam,glass,[0,0,1]);
    t.bar(a,b,.025,dash);t.bar(d,c,.025,trim);t.bar(a,d,.024,trim);t.bar(b,c,.024,trim);
    t.bar([(a[0]+b[0])/2,a[1],a[2]],[(d[0]+c[0])/2,d[1],d[2]],.022,trim);
  };
  if(type==='runabout'){
    t.box(0,.225,.25,.57,.10,.34,C('#ede3ce'));
    windscreen([-.297,.342,.40],[.297,.342,.40],[.243,.515,.285],[-.243,.515,.285]);
    for(const s of [-1,1]){
      t.q([s*.298,.343,.40],[s*.278,.343,.04],[s*.24,.45,.105],[s*.244,.516,.284],gleam,glass,[s,0,0]);
      t.bar([s*.244,.515,.285],[s*.24,.45,.105],.019,trim);
      t.box(s*.14,.24,-.12,.174,.095,.17,fabric);t.box(s*.14,.28,-.2,.18,.16,.062,fabric);
    }
    t.box(0,.242,-.63,.536,.075,.169,fabric);t.box(0,.275,-.709,.534,.10,.050,fabric);
    t.box(0,.12,-1.13,.20,.22,.19,dash);t.box(0,.31,-1.12,.191,.055,.18,dark);
  }else{
    const utility=type==='utility', base=utility?.34:.345, deck=.235;
    const c=utility?-.355:-.59, f=utility?.33:.46, h=utility?.71:.665, fTop=utility?.22:.05, x=utility?.28:.312;
    t.box(0,deck,(c+f)/2,base*2,utility?.163:.145,f-c,trim);
    windscreen([-base,h-.25,f],[base,h-.25,f],[x,h-.076,fTop],[-x,h-.076,fTop]);
    for(const s of [-1,1]){
      t.q([s*base,h-.25,f],[s*base,h-.25,c],[s*x,h-.076,c+.07],[s*x,h-.076,fTop],gleam,glass,[s,0,0]);
      t.bar([s*base,h-.25,c],[s*x,h-.076,c+.07],.028,trim);
      t.bar([s*base,h-.251,-.143],[s*x,h-.078,-.151],.025,trim);
    }
    t.q([base,h-.25,c],[-base,h-.25,c],[-x,h-.076,c+.07],[x,h-.076,c+.07],gleam,dark,[0,0,-1]);
    const roof=utility?C('#ddd1b6'):fabric;
    const z0=c+.015,z1=fTop+.105, w=x+.045;
    for(const s of [-1,1]){
      t.q([s*w*.86,h-.008,z0],[s*w*.86,h-.008,z1],[0,h+.035,z1-.035],[0,h+.035,z0+.035],roof,roof,[0,1,0]);
      t.q([s*w,h-.092,z0],[s*w,h-.092,z1],[s*w*.86,h-.008,z1],[s*w*.86,h-.008,z0],roof,shade(roof,.77),[s,0,0]);
    }
    t.q([-w,h-.091,z1],[w,h-.091,z1],[w*.86,h-.008,z1],[-w*.86,h-.008,z1],roof,trim,[0,0,1]);
    t.q([w,h-.091,z0],[-w,h-.091,z0],[-w*.86,h-.008,z0],[w*.86,h-.008,z0],roof,trim,[0,0,-1]);
    if(utility){
      t.box(0,h+.025,-.19,.08,.07,.09,trim);
      t.bar([0,h+.075,-.19],[0,h+.329,-.215],.015,dark);
      t.bar([-.116,h+.26,-.205],[.116,h+.26,-.205],.019,trim);
      t.box(-.19,.222,-.735,.24,.135,.25,C('#c69b61'));t.box(-.19,.35,-.735,.257,.032,.27,C('#e1c795'));
      t.box(.21,.222,-.739,.075,.082,.18,C('#c8653d'));t.box(.228,.29,-.732,.07,.22,.12,C('#eddfc6'));
    }else{
      t.box(0,.235,-.80,.49,.11,.19,fabric);
      t.box(0,.305,-.85,.49,.076,.079,trim);
    }
  }
}
function marinaSail(t, idx) {
  const mast=C('#bfccd2'), cable=C('#718596'), fabric=C(['#296170','#314b67','#a04f42','#2e716d','#35536a'][idx]);
  const H=[2.32,2.58,2.43,2.73,2.49][idx], z=.12, aft=-.84;
  t.box(0,.217,-.24,.38,.15,.63,C('#ece3ce'));
  t.box(0,.363,-.15,.30,.027,.29,C('#355463'));
  t.bar([0,.29,z],[0,H,z],.038,mast);
  t.bar([0,.68,z],[0,.66,aft],.029,mast);
  t.bar([0,H-.08,z],[0,.47,1.03],.012,cable);
  for(const x of [-.30,.30]){
    t.bar([0,H-.52,z],[x,.34,-.15],.012,cable);
    t.bar([0,H-.27,z],[x*.72,.36,-.91],.012,cable);
    t.bar([0,H-.75,z],[x*.58,H-.81,z],.021,mast);
  }
  if(idx===1||idx===3) {
    // Two imperfectly trimmed sails with a curved belly, stitched panel
    // shading and reinforcing strips, not a flat mirrored triangle.
    const make=(bottom,head,lo,hi,bend,colors)=>{
      const point=(u,v)=>{
        const chord=1-v, depth=Math.sin(Math.PI*u)*Math.sin(Math.PI*(v*.78+.14))*chord;
        return [depth*bend,lerp(bottom,head,v),lerp(z,lerp(lo,hi,u),chord)];
      };
      const across=3, rows=6;
      for(let i=0;i<rows;i++)for(let j=0;j<across;j++){
        const u=j/across,v=i/rows,U=(j+1)/across,V=(i+1)/rows;
        const a=point(u,v),b=point(U,v),d=point(U,V),c=point(u,V);
        const shadePanel=C(i===0||j===0?colors[1]:colors[i%2?0:2]);
        if(i===rows-1){
          // Non-degenerate stitched apex: separate each strip's cap into
          // a narrow band so the attached head row stays non-degenerate.
          d[2]=lerp(z,b[2],.065);c[2]=lerp(z,a[2],.065);
          d[0]+=.003;c[0]+=.003;
        }
        for(const s of [-1,1])t.q(a,b,d,c,shadePanel,shade(shadePanel,.93),[s,0,0]);
      }
    };
    make(.69,H-.115,-.79,z+.025,idx===1?.16:-.19,
      idx===1?['#f0e8d4','#a69270','#e8dfcd']:['#fcf1df','#b36e56','#eddfcd']);
    if(idx===3)make(.57,H-.44,z+.048,.99,.122,['#ece6da','#b98161','#dedbcc']);
  }else{
    // Furl the other boats into real canvas bags. Leaving all twelve
    // berths tied up with identical taut sails looked like a repeating decal.
    t.box(0,.663,-.32,.095,.092,.86,fabric);
    t.bar([.017,.752,-.718],[.017,.752,.072],.009,shade(fabric,1.35));
    t.bar([0,.44,.94],[0,1.81,.30],.058,C('#c9c5b1'));
  }
  t.bar([0,.27,-.72],[0,.457,-.79],.022,mast);
  t.bar([0,.457,-.79],[-.128,.45,-.71],.031,C('#7c624a'));
}
function authorMarina(m) {
  const B=m.art, steel=C('#555e62'), bolt=C('#a19b87'), rope=C('#b7a58d'), rubber=C('#2f3642');
  const deckTones=['#a8855e','#ad8d67','#9c7c57','#b19470','#a18462'];
  // Original fixed beam remains for collision and as a bottom stringer.
  // Small deck boards and pilings explain what the wood span is attached to.
  for(let j=0;j<56;j++){
    const z=41.096+j*.202,a=z-.0955,d=z+.0955,u=25.855,v=26.345,h=.544,w=.51,c=C(deckTones[(j*7+2)%5]);
    if(m.deck){
      const i = ((j*5 + Math.floor(j/8)*3)%8)/8;
      const lo=i+.001,hi=i+.124,white=C('#ffffff');
      m.deck.quadF([u,h,a],[u,h,d],[v,h,d],[v,h,a],white,white,[0,1,0],[0,lo,0,hi,1,hi,1,lo]);
    }else B.quadF([u,h,a],[u,h,d],[v,h,d],[v,h,a],c,c,[0,1,0]);
    B.quadF([u,w,a],[u,w,d],[u,h,d],[u,h,a],c,shade(c,.75),[-1,0,0]);
    B.quadF([v,w,a],[v,w,d],[v,h,d],[v,h,a],c,shade(c,.75),[1,0,0]);
  }
  for(const z of [41.13,43.38,45.61,47.83,50.04,52.31]){
    for(const x of [25.92,26.27]){
      B.add(P.cyl5o,M(x,-.24,z,.066,.918,.066),C('#655644'));
      B.add(P.cyl5,M(x,.59,z,.069,.065,.069),steel);
    }
  }
  const cleat = a => {
    const [x,y,z]=a;
    B.add(P.box,M(x,y-.032,z,.09,.025,.103),steel);
    marinaBeam(B,[x,y-.024,z-.033],[x,y+.014,z-.033],.021,steel);
    marinaBeam(B,[x,y-.024,z+.033],[x,y+.014,z+.033],.021,steel);
    marinaBeam(B,[x,y+.012,z-.068],[x,y+.012,z+.068],.025,bolt);
  };
  const tie=(boat,t,local,dx,dz,deckY=.586)=>{
    const a=t.p(local),b=[dx,deckY,boat.z+dz];
    cleat(a);cleat(b);
    const at=(i)=>[lerp(a[0],b[0],i),lerp(a[1],b[1],i)-Math.sin(Math.PI*i)*.083,
      lerp(a[2],b[2],i)+(.035*Math.sin(Math.PI*i))];
    const pts=[a,at(.29),at(.70),b];
    for(let k=1;k<pts.length;k++){
      const p=pts[k-1],q=pts[k],shift=(r,y,z)=>[r[0],r[1]+y,r[2]+z];
      B.quadF(shift(p,0,-.006),shift(q,0,-.006),shift(q,0,.006),shift(p,0,.006),rope,rope,[0,1,0]);
      B.quadF(shift(p,-.005,0),shift(q,-.005,0),shift(q,.005,0),shift(p,.005,0),rope,rope,[0,0,1]);
      B.quadF(shift(p,-.005,0),shift(q,-.005,0),shift(q,.005,0),shift(p,.005,0),rope,rope,[0,0,-1]);
    }
  };
  const motors=[
    ['cabin',2.26,.89,'#f2e9d9','#245c70','#426478','#b59a74'],
    ['utility',2.30,.91,'#ccd2b3','#407264','#efe3bf','#756f61'],
    ['runabout',2.31,.83,'#f6e9d4','#a84a44','#985e48','#bf997b'],
    ['cabin',2.29,.87,'#e9f0ec','#335b8c','#355e7f','#af9475'],
    ['utility',2.21,.90,'#e7dfc3','#a35639','#e1d9b7','#817d67'],
    ['runabout',2.27,.86,'#eceddd','#4b8886','#638c88','#bfa188'],
    ['cabin',2.30,.92,'#e8e4d7','#ac6d37','#3d6976','#ac9173'],
  ];
  for(const [i,o] of m.boats.entries()){
    const [type,length,beam,hull,stripe,upholstery,deck]=motors[i], t=marinaTools(B,o);
    const st=marinaHull(t,{length,beam,hull,stripe,top:type==='runabout'?.285:.328,deck});
    marinaRail(t,st,5,9,type==='utility'?.145:.12);
    if(type!=='runabout')marinaRail(t,st,1,2,.13);
    marinaMotorTop(t,type,C(upholstery));
    for(const side of [-1,1]){
      t.box(side*(beam/2+.008),.061,-.14,.046,.172,.046,rubber,0,P.cyl6);
      t.bar([side*(beam/2-.025),.3,-.14],[side*(beam/2+.008),.206,-.14],.011,rope);
    }
    tie(o,t,[0,.442,length*.446],25.919,i%2?.20:-.20);
    tie(o,t,[-.16,.312,-length*.441],23.039,i%2?-.24:.24,LAND_Y+.043);
  }
  for(const [i,o] of m.sailboats.entries()){
    const t=marinaTools(B,o), length=[2.28,2.35,2.26,2.4,2.3][i], stripe=['#417680','#8b5147','#31577b','#45817b','#aa7441'][i];
    const st=marinaHull(t,{length,beam:.76,top:.293,hull:i%2?'#eee9d5':'#e5ece9',stripe,deck:'#b79c77'});
    marinaRail(t,st,5,9,.105);marinaRail(t,st,0,2,.12);
    marinaSail(t,i);
    t.box(.387,.058,-.082,.042,.174,.042,rubber,0,P.cyl6);
    tie(o,t,[.137,.323,-length*.443],26.272,-.30);
    tie(o,t,[-.137,.323,-length*.443],26.272,.30);
  }
}
function boatGeo() { const b = new Batch(); hull(b, 2.3, .85, .32, C('#ffffff'), C('#d9c6a5')); b.add(P.box, M(0, .32, -.15, .6, .32, .75), C('#f6f6f2')); b.add(P.box, M(0, .48, .2, .58, .14, .04), C('#2c3644')); return b.geometry(); }
function sailGeo() {
  const b = new Batch(), sail = C('#fbfbf7'); hull(b, 2.4, .8, .3, C('#ffffff'), C('#cfb38a'));
  b.add(P.cyl5, M(0, .3, .15, .035, 2.6, .035), C('#c9ced6'));
  for (const d of [1, -1]) { b.quadF([0, .62, -.8], [0, .62, .1], [0, 2.75, .12], [0, 2.75, .1], sail, sail, [d, 0, 0]); b.quadF([0, .66, .22], [0, .66, .95], [0, 2.5, .2], [0, 2.5, .2], C('#f0eee6'), C('#f0eee6'), [d, 0, 0]); }
  return b.geometry();
}
function ferryGeo() {
  const b = new Batch(); hull(b, 5.4, 1.9, .55, C('#ffffff'), C('#9fb4c4'));
  b.add(P.box, M(0, .55, -.3, 1.6, .7, 3.4), C('#f6f6f2')); b.add(P.box, M(0, 1.25, -.6, 1.3, .55, 2), C('#f6f6f2'));
  for (const s of [-1, 1]) { b.add(P.box, M(s * .81, .8, -.3, .02, .25, 3.1), C('#2c3644')); b.add(P.box, M(s * .66, 1.45, -.6, .02, .2, 1.8), C('#2c3644')); }
  b.add(P.box, M(0, .53, 0, 1.75, .06, 4.8), C('#1d4f91')); b.add(P.cyl8, M(0, 1.8, -1.2, .2, .55, .2), C('#e11d2e'));
  return b.geometry();
}
function tugGeo() { const b = new Batch(); hull(b, 2.8, 1.1, .45, C('#c8452f'), C('#3a3f48')); b.add(P.box, M(0, .45, -.2, .8, .55, 1), C('#f4f2ec')); b.add(P.box, M(0, .85, -.05, .78, .12, .04), C('#2c3644')); b.add(P.cyl8, M(0, 1, -.5, .14, .5, .14), C('#1d2430')); return b.geometry(); }
function containerGeo() { return proto(new THREE.BoxGeometry(...CONTAINER_STOCK).translate(0, CONTAINER_STOCK[1]/2, 0)); }
function gondolaGeo() { const b = new Batch(); b.add(P.box, M(0, -.75, 0, .7, .55, .55), C('#ffffff')); b.add(P.box, M(0, -.2, 0, .78, .08, .62), C('#f4f4f4')); b.add(P.box, M(0, -.15, 0, .05, .2, .05), C('#555b66')); b.add(P.box, M(0, -.62, .28, .55, .22, .01), C('#2c3644')); return b.geometry(); }
function ribTexture() {
  const cv = canvas(64, 32), c = cv.getContext('2d'); c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 32);
  for (let x = 0; x < 64; x += 4) { c.fillStyle = '#c9c9c9'; c.fillRect(x, 0, 1.4, 32); }
  c.fillStyle = '#bdbdbd'; c.fillRect(0, 0, 64, 2); c.fillRect(0, 30, 64, 2);
  const t = texture(cv); t.repeat.set(2, 1); return t;
}
function palmGeo(street) {
  const b = new Batch(), trunk = C(PAL.palmTrunk), leaf = C(PAL.palmLeaf), leaf2 = C('#78bf4c');
  let x = 0, y = 0, z = 0;
  for (let k = 0; k < 4; k++) { const nx = x + .08 * k, ny = y + .78; b.add(P.cyl5o, M(x, y, z, .13 - k * .014, .8, .13 - k * .014, 0, 0, -.12 * k), shade(trunk, k % 2 ? .9 : 1)); x = nx; y = ny; }
  const top = [x, y, z];
  for (let k = 0; k < (street?10:7); k++) {
    const inner=street&&k>=7;
    const a = (inner?(k-7)/3*TAU+.67:k/7*TAU+.2), c = Math.cos(a), s = Math.sin(a), droop = k % 2 ? 1 : .8;
    const pts = inner?[[0,0],[.22,.35],[.55,.53],[.84,.46]]:
      [[0, 0], [.5, .24], [1.05, .05 * droop], [1.5, -.48 * droop]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [d0, h0] = pts[i], [d1, h1] = pts[i + 1], wd0 = .28 * Math.sin(Math.PI * (i / 3) + .3), wd1 = .28 * Math.sin(Math.PI * ((i + 1) / 3) + .3);
      const P0 = [top[0] + c * d0, top[1] + h0, top[2] + s * d0], P1 = [top[0] + c * d1, top[1] + h1, top[2] + s * d1];
      const px = -s, pz = c, col = k % 2 ? leaf : leaf2;
      const L0 = [P0[0] + px * wd0, P0[1] - .07, P0[2] + pz * wd0], L1 = [P1[0] + px * wd1, P1[1] - .07, P1[2] + pz * wd1], R0 = [P0[0] - px * wd0, P0[1] - .07, P0[2] - pz * wd0], R1 = [P1[0] - px * wd1, P1[1] - .07, P1[2] - pz * wd1];
      if(street){
        // Broad overlapping leaves are visible in silhouette from the street,
        // but preserve tip splits instead of drawing solid flat pennants.
        const blade=(u,v,lift=0)=>[lerp(P0[0],P1[0],u)+px*v,lerp(P0[1],P1[1],u)-.07*Math.abs(v)/.30+lift,lerp(P0[2],P1[2],u)+pz*v];
        const n=inner?2:3;
        for(let j=0;j<n;j++)for(const side of [-1,1]){
          const t=(j+.02)/n, e=(j+.88)/n, w=side*lerp(wd0,wd1,t)*(inner?1.02:1.32);
          const b0=blade(t,0),b1=blade(e,0);
          const edge=blade(lerp(t,e,.64),w*.67,.022),tip=blade(lerp(t,e,1.0),w);
          const color=shade(col,.87+.09*(j%3));
          b.quadF(b0,edge,tip,b1,color,color,[0,1,0]);
          b.quadF(b0,edge,tip,b1,shade(color,.73),shade(color,.73),[0,-1,0]);
        }
        if(i===0)rod(b,P0,P1,.012,shade(col,1.13),P.cyl5);
        continue;
      }
      b.quadF(L0, L1, P1, P0, col, col, [0, 1, 0]); b.quadF(P0, P1, R1, R0, col, col, [0, 1, 0]);
      b.quadF(L0, L1, P1, P0, shade(col, .65), shade(col, .65), [0, -1, 0]); b.quadF(P0, P1, R1, R0, shade(col, .65), shade(col, .65), [0, -1, 0]);
    }
  }
  if(street){
    const [x,y,z]=top;
    b.add(P.ico1,M(x,y-.115,z,.205,.255,.182,.45),C('#717539'));
    b.add(P.ico,M(x-.097,y-.175,z+.083,.060,.087,.060,-.25),C('#85684a'));
    b.add(P.ico,M(x+.071,y-.19,z+.104,.066,.094,.058,.22),C('#97754e'));
  }else b.add(P.box, M(top[0], top[1] - .3, top[2], .3, .3, .3, .5), C('#7a5a3a'));
  return b.geometry();
}
/** A moving sailboat's full swept footprint must fit in water, not
 * just its center at spawn. The checked disk has radius route + craft:
 * proximity queries are single build-time work, never frame-time tests. */
function boatClearance(W, x, z) {
  const signed = P => polyDist(x,z,P)*(inPoly(x,z,P)?-1:1);
  let d=signed(LAND);
  for(let j=0;j<COAST.length-1;j++){
    const [ax,az,type]=COAST[j], [bx,bz]=COAST[j+1];
    // Allow for the real wet ribbon (including its 12% lateral variation),
    // rock meshes and the overhang of the coping on the working quay.
    const margin={beach:8.52,rock:2.25,cliff:2.25,quay:.26}[type]||0;
    if(margin)d=Math.min(d,segDist(x,z,ax,az,bx,bz)-margin);
  }
  for(const poly of W.waterLand||[])d=Math.min(d,signed(poly));
  for(const [poly,band] of W.waterBeaches||[])d=Math.min(d,signed(poly)-band*1.12);
  for(const [u,v,r] of W.waterDiscs||[])d=Math.min(d,Math.hypot(x-u,z-v)-r);
  for(const [a,b,width] of W.boatNoGoSpans||[])d=Math.min(d,segDist(x,z,...a,...b)-width);
  // The working docks, East Quay slips and the pedestrian Tech platform are reserved for berthed craft.
  for(const [x0,z0,x1,z1] of [[23.12,40.8,29.0,52.72],[87,50.2,109,64.2],[97.4,36.0,100.6,50.5]]){
    const qx=Math.max(x0-x,0,x-x1),qz=Math.max(z0-z,0,z-z1);
    d=Math.min(d,qx||qz?Math.hypot(qx,qz):-Math.min(x-x0,x1-x,z-z0,z1-z));
  }
  return d;
}
function routeSailboat(W, spec, radius) {
  const base=spec.mv, cp=Math.cos(base.ph), sp=Math.sin(base.ph);
  // A circle enclosing the actual geometry at any heading, plus water
  // clearance. Both alpha changes and the rotating hull stay outside land.
  const reserve=radius*spec.s+.24;
  const from=(x,z,r)=>{
    const cx=x-cp*r,cz=z-sp*r,clearance=boatClearance(W,cx,cz)-r-reserve;
    return {cx,cz,r,clearance};
  };
  const original=from(spec.x,spec.z,base.r);
  if(original.clearance>=0)return original;
  let x=spec.x,z=spec.z;
  if(from(x,z,0).clearance<0){
    // Only for an authored spawn already in the bank: seek the nearest
    // safe water pocket deterministically, without rewinding random layout.
    let found=false;
    for(let ring=1;ring<=36&&!found;ring++)for(let j=0;j<32;j++){
      const a=j/32*TAU,u=x+Math.cos(a)*ring,v=z+Math.sin(a)*ring;
      if(from(u,v,0).clearance<.28)continue;
      x=u;z=v;found=true;break;
    }
    if(!found)return null;
  }
  let lo=0,hi=base.r;
  for(let i=0;i<21;i++){const mid=(lo+hi)*.5;if(from(x,z,mid).clearance>=0)lo=mid;else hi=mid;}
  return from(x,z,lo);
}
function buildInstances(W, add) { drain(instanceSteps(W, add)); }
function* instanceSteps(W, add) {
  const kinds = {
    trees: { geo: treeGeo, colors: PAL.leaf }, bushes: { geo: bushGeo, colors: PAL.leaf }, pines: { geo: pineGeo, colors: PAL.pine },
    palms: { geo: palmGeo, colors: ['#ffffff', '#f0f4e8', '#e8f0e0'] }, umbrellas: { geo: umbrellaGeo, shadow: false }, people: { geo: personGeo, shadow: false },
    trams: { geo: tramGeo }, birds: { geo: birdGeo, shadow: false, basic: true }, carlights: { geo: carLightGeo, shadow: false, basic: true },
    lamps: { geo: lampGeo }, cars: { geo: carGeo }, boats: { geo: boatGeo }, sailboats: { geo: sailGeo }, tugs: { geo: tugGeo }, ferries: { geo: ferryGeo },
    containers: { geo: containerGeo, map: true }
  };
  // movers get their own mesh per kind: they cast no shadow (the shadow map only refreshes when the view changes)
  for (const [k, def] of Object.entries(kinds)) for (const moving of [false, true]) {
    const seedList = (W.inst[k] || []).filter(o => !!o.mv === moving); if (!seedList.length) continue;
    const retire=o=>{
      if(!W.walk||!W.fairCirculation||!['trees','pines','bushes','palms'].includes(k))return false;
      const tent=W.fairTentEntrance;
      const tentClear=tent && Math.hypot(o.x-tent.x,o.z-tent.z)<tent.radius+.33;
      return tentClear||(k!=='palms'&&fairPaverField(o.x,o.z)>-.26);
    };
    yield* pause();
    const list=seedList.filter(o=>!o.retiredFairPerson&&!o.retiredParkTree&&!retire(o));
    if(!list.length){for(const o of seedList){if(o.ry==null)rnd(0,TAU);if((o.retiredParkTree||retire(o))&&def.colors)pick(def.colors);}continue;}
    const geo = def.geo(W.walk), mat = def.basic ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: !def.map, roughness: k === 'cars' ? .45 : .85, map: def.map ? ribTexture() : null });
    if (def.map) W.disposables.push(mat.map);
    const mesh = new THREE.InstancedMesh(geo, mat, list.length), col = new THREE.Color();
    const sailRadius=moving&&k==='sailboats'?
      geo.attributes.position.array.reduce((r,v,i,a)=>i%3===0?Math.max(r,Math.hypot(v,a[i+2])):r,0):0;
    let slot=0;
    seedList.forEach(o => {
      const angle = o.ry ?? rnd(0, TAU);
      if(o.retiredFairPerson)return;
      const baseColor=o.color||(def.colors?pick(def.colors):'#ffffff');
      if(o.retiredParkTree||retire(o))return;
      const i=slot++;
      const parkTree = k === 'trees' && o.parkArt ? W.art?.[o.parkArt]?.scene : null;
      if (parkTree) {
        const model = parkTree.clone(true);
        model.name = 'Old Town park tree'; model.position.set(o.x, o.y, o.z);
        model.rotation.y = angle; model.scale.setScalar(o.s); W.group.add(model);
      }
      // Keep the original list and transform RNG for collision/canopy. A zero matrix also
      // stops the near-tree dressing from creating a second tree at an authored site.
      mesh.setMatrixAt(i, parkTree ? new THREE.Matrix4().makeScale(0, 0, 0) : M(o.x, o.y, o.z, o.s * (o.sx || 1), o.s * (o.sy || 1), o.s * (o.sz || 1), angle));
      col.copy(C(o.parkTone || baseColor)); mesh.setColorAt(i, col);
      if (moving) {
        if (o.mv.type === 'orbit') {
          o.mv.cx=o.x-Math.cos(o.mv.ph)*o.mv.r; o.mv.cz=o.z-Math.sin(o.mv.ph)*o.mv.r;
          if(sailRadius)o.mv.waterRoute=routeSailboat(W,o,sailRadius);
        }
        W.movers.push({ mesh, i, o });
      }
    });
    mesh.name = k + (moving ? ' moving' : ''); if (moving) mesh.frustumCulled = false; add(mesh, def.shadow !== false && !moving, !def.basic);
    (W.instMeshes = W.instMeshes || {})[mesh.name] = { mesh, list };
  }
}
// Road cars in the overhead diorama turn between opposing lanes inside the
// existing endpoint span. A half ellipse connects the two straight tangents
// without the old instantaneous cross-road jump; retain the same cycle time.
function roadCarTurn(s, L, off) {
  const r = Math.min(Math.abs(off), L * .49);
  if (r <= 0) return null;
  if (s >= L - r && s <= L + r) {
    const a = (s - (L - r)) / (2 * r) * Math.PI;
    return { along: L - r + r * Math.sin(a), side: off * Math.cos(a), forward: r * Math.cos(a), lateral: -off * Math.sin(a) };
  }
  if (s <= r || s >= 2 * L - r) {
    const a = ((s <= r ? s + 2 * L : s) - (2 * L - r)) / (2 * r) * Math.PI;
    return { along: r - r * Math.sin(a), side: -off * Math.cos(a), forward: -r * Math.cos(a), lateral: off * Math.sin(a) };
  }
  return null;
}
/** Life: cars, tram, walkers, boats and birds follow simple lane or orbit paths; one matrix write each per frame. */
function buildMovers(W) {
  if (!W.movers.length) return;
  const meshes = [...new Set(W.movers.map(m => m.mesh))];
  const step = t => {
    for (const { mesh, i, o } of W.movers) {
      const m = o.mv; let x, z, ry, y = o.y;
      if (m.type === 'lane') {
        const dx = m.b[0] - m.a[0], dz = m.b[1] - m.a[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
        const s = (m.s0 + m.speed * t) % (2 * L);
        // Both body and matching night light instances use the same pose.
        // Street walkers, trams and every walking-map route retain old motion.
        const turn = !W.walk && (mesh.name === 'cars moving' || mesh.name === 'carlights moving') ? roadCarTurn(s, L, m.off) : null;
        if (turn) {
          x = m.a[0] + ux * turn.along + nx * turn.side; z = m.a[1] + uz * turn.along + nz * turn.side;
          ry = Math.atan2(ux * turn.forward + nx * turn.lateral, uz * turn.forward + nz * turn.lateral);
        } else if (s < L) { x = m.a[0] + ux * s + nx * m.off; z = m.a[1] + uz * s + nz * m.off; ry = Math.atan2(ux, uz); }
        else { const q = s - L; x = m.b[0] - ux * q - nx * m.off; z = m.b[1] - uz * q - nz * m.off; ry = Math.atan2(-ux, -uz); }
      } else {
        if(m.waterRoute===null){mesh.setMatrixAt(i,new THREE.Matrix4().makeScale(0,0,0));continue;}
        const a=m.ph+m.w*t,path=m.waterRoute||m;
        x=path.cx+Math.cos(a)*path.r; z=path.cz+Math.sin(a)*path.r;
        ry=Math.atan2(-Math.sin(a)*Math.sign(m.w),Math.cos(a)*Math.sign(m.w));
        if (m.bob) y += Math.sin(t * 1.3 + m.ph * 3) * m.bob;
      }
      const flap = m.bob ? .55 + .45 * Math.abs(Math.sin(t * 7 + m.ph * 5)) : 1;
      mesh.setMatrixAt(i, M(x, y, z, o.s * flap, o.s, o.s, ry));
    }
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  };
  step(0);
  if (!W.low) W.animated.push(step);
}
/** Soft pulsing beacon on the current chapter's landmark (gold light column and ground ring). */
function buildHalo(W, disposables) {
  const B = new Batch(), n = 20, c0 = new THREE.Color(.11, .08, .028), c1 = new THREE.Color(0, 0, 0);
  for (let k = 0; k < n; k++) {
    const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, p = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    B.quad(p(a0, 1, 0), p(a1, 1, 0), p(a1, 1.05, 1), p(a0, 1.05, 1), c1, c0);
    B.quad(p(a0, 1.02, .001), p(a1, 1.02, .001), p(a1, 1.9, .001), p(a0, 1.9, .001), c1, c0);
  }
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const mesh = new THREE.Mesh(B.geometry(), mat); mesh.name = 'current place halo'; mesh.visible = false; mesh.renderOrder = 6; mesh.frustumCulled = false;
  W.group.add(mesh); disposables.push(mesh.geometry, mat);
  const k0 = W.NIGHT ? 1.6 : 1;
  mat.color.setScalar(k0);
  W.animated.push(t => { if (mesh.visible) mat.color.setScalar(k0 * (.75 + .25 * Math.sin(t * 2.2))); });
  return { set(p) { mesh.visible = !!p; if (!p) return; const f = p.focus || { x: p.anchor.x, z: p.anchor.z }; mesh.position.set(p.anchor.x, 0, p.anchor.z); mesh.scale.set(5, Math.max(7, p.anchor.y + 3), 5); void f; } };
}

/* ------------------------------------------------------------------ painted ground */
function cityGroundPatterns(c) {
  const px=96, tile=(color,draw)=>{
    const cv=canvas(px,px),ctx=cv.getContext('2d'),r=mulberry(34811);
    ctx.fillStyle=color;ctx.fillRect(0,0,px,px);
    draw(ctx,r,px);return c.createPattern(cv,'repeat')||color;
  };
  const asphalt=tile('#4d5661',(ctx,r,n)=>{
    const stones=['rgba(29,31,35,.24)','rgba(200,196,174,.13)','rgba(133,141,144,.19)'];
    for(let k=0;k<980;k++) {ctx.fillStyle=stones[k%3];ctx.fillRect(Math.floor(r()*n),Math.floor(r()*n),1+(k%11===0),1);}
    // Uneven aggregate, not paver joints or repeating lane marks.
    for(let k=0;k<22;k++){ctx.fillStyle=k%2?'rgba(45,50,52,.13)':'rgba(144,143,131,.10)';ctx.fillRect(r()*n,r()*n,2+r()*6,1+r()*3);}
  });
  // Asphalt isn't reused or merely recolored here. Wide sawn concrete flags,
  // piers' slate-gray blocks, and seafront pavers have distinct joint rhythms.
  const flags=(base,colors,stepX,stepZ)=>tile(base,(ctx,r,n)=>{
    for(let row=0;row<n/stepZ;row++)for(let col=-1;col<n/stepX;col++){
      const x=col*stepX+(row%2)*stepX/2,y=row*stepZ;
      ctx.fillStyle=colors[Math.floor(r()*colors.length)];
      ctx.fillRect(x+1,y+1,stepX-2,stepZ-2);
      // The same bevel pattern wraps at the tile boundary.
      ctx.fillStyle='rgba(255,251,233,.22)';ctx.fillRect(x+1,y+1,stepX-2,1);
      ctx.fillStyle='rgba(83,77,68,.13)';ctx.fillRect(x+1,y+stepZ-2,stepX-2,1);
    }
    for(let k=0;k<340;k++){ctx.fillStyle=k%2?'rgba(103,99,87,.12)':'rgba(248,239,223,.19)';ctx.fillRect(r()*n,r()*n,1,1);}
  });
  const sidewalk=flags('#aba79d',['#d0cdc0','#c9c7bb','#d6d1c3','#c5c4b8'],12,8);
  const coastwalk=flags('#a9967d',['#d7c7a8','#d1bea1','#deceae','#cbbc9f'],8,6);
  const neonwalk=flags('#a39b99',['#c5bab6','#c0b6b3','#cbc1b8','#b7aeae'],12,8);
  const marketwalk=flags('#a89a81',['#d2c3a3','#c9bb9d','#c4b59b','#d6c3a6'],8,6);
  const oldtown=tile('#a59a8a',(ctx,r,n)=>{
    // Staggered, beveled limestone setts. Keep a full-width mortar channel so
    // the joints still read after the atlas is filtered at street camera height.
    const stone=['#c0b5a5','#b6aa98','#c9bcaa','#b0a390','#c1af9b'];
    for(let row=0;row<6;row++)for(let col=0;col<4;col++){
      const x=col*24+(row%2)*12,y=row*16,hue=stone[Math.floor(r()*stone.length)];
      const chip=.55+r()*.7;
      const joints=[ [x+1.4,y+1.5+chip], [x+2.5,y+1.5], [x+21.1,y+1.8],
        [x+22.4,y+3], [x+22.1,y+13.2], [x+20.8,y+14.1], [x+2.5,y+14], [x+1.2,y+12.7] ];
      for(const offset of (x+24>n?[0,-n]:[0])){
        ctx.fillStyle='rgba(80,67,55,.22)';ctx.fillRect(x+2+offset,y+3,21,12);
        ctx.fillStyle=hue;ctx.beginPath();
        joints.forEach(([xx,yy],i)=>i?ctx.lineTo(xx+offset,yy):ctx.moveTo(xx+offset,yy));
        ctx.closePath();ctx.fill();
        ctx.fillStyle='rgba(241,228,202,.38)';ctx.fillRect(x+3.4+offset,y+2.45,17.4,1.3);
        ctx.fillStyle='rgba(86,70,56,.26)';ctx.fillRect(x+3+offset,y+12.45,17.8,1.1);
      }
    }
    for(let k=0;k<245;k++){ctx.fillStyle=k%2?'rgba(104,91,71,.14)':'rgba(247,238,215,.21)';ctx.fillRect(r()*n,r()*n,1,1);}
  });
  const turf=(base,tones)=>tile(base,(ctx,r,n)=>{
    // Small unequal blades in several directions, not the mineral grain of the road.
    // Wrap every mark across the tile edge so a repeated tile has no visible seam.
    for(let k=0;k<760;k++){
      const x=r()*n,y=r()*n,h=.55+r()*1.65,d=(r()-.5)*1.6;
      ctx.strokeStyle=tones[k%tones.length];ctx.lineWidth=.34+r()*.24;
      for(const dx of (x<=2||x>=n-2?[0,x<n/2?n:-n]:[0]))
        for(const dy of (y<=3?[0,n]:[0])){
          ctx.beginPath();ctx.moveTo(x+dx,y+dy);ctx.lineTo(x+dx+d,y+dy-h);ctx.stroke();
        }
    }
  });
  const grass=turf('#83b458',['rgba(54,87,38,.25)','rgba(179,196,110,.24)','rgba(107,143,71,.34)']);
  const park=turf('#76aa51',['rgba(52,85,40,.28)','rgba(173,190,112,.21)','rgba(99,130,59,.32)']);
  const lawn=turf('#88b95e',['rgba(62,96,40,.22)','rgba(181,205,118,.25)','rgba(98,139,62,.24)']);
  return {asphalt,sidewalk,coastwalk,neonwalk,marketwalk,oldtown,grass,park,lawn};
}
function paintGround(W) {
  const PX = 2048, cv = canvas(PX, Math.round(PX * GROUND.h / GROUND.w)), c = cv.getContext('2d'), S = PX / GROUND.w;
  const X = x => (x - GROUND.x0) * S, Y = z => (z - GROUND.z0) * S;
  const path = pts => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.closePath(); };
  const line = (pts, w, col, dash) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.lineWidth = w * S; c.strokeStyle = col; c.lineJoin = 'round'; c.lineCap = 'round'; c.setLineDash(dash ? dash.map(v => v * S) : []); c.stroke(); c.setLineDash([]); };
  const r = mulberry(99);
  const pavement=W.walk?cityGroundPatterns(c):{asphalt:PAL.asphalt,sidewalk:PAL.pave,oldtown:PAL.pave,grass:PAL.grass,park:PAL.park,lawn:PAL.lawn};
  c.fillStyle = pavement.grass; c.fillRect(0, 0, cv.width, cv.height);
  for (let k = 0; k < 2600; k++) { c.globalAlpha = W.walk ? .11 : .22; c.fillStyle = r() < .5 ? PAL.grass2 : PAL.grass3; c.beginPath(); c.arc(r() * cv.width, r() * cv.height, 4 + r() * 22, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  // district asphalt: every block expanded by its street width
  for (const b of W.blocks) {
    const pts = roundRect(b.x, b.z, b.w + b.street * 2, b.d + b.street * 2, b.ang, 1.6);
    path(pts); c.fillStyle = pavement.asphalt; c.fill();
  }
  for (const rd of W.roads) if(!rd.pedestrianSpur)line(rd.pts, rd.w, pavement.asphalt);
  // block tops
  for (const b of W.blocks) {
    const surface=b.walkPts||b.pts;
    path(surface);
    if (b.kind === 'park' || b.kind === 'square' || b.district === 'suburb') {
      c.fillStyle=b.district==='suburb'?pavement.lawn:pavement.park;c.fill();
      if(b.kind==='park'||b.district==='suburb'){
        // Continuous public perimeter walking surface to meet the original
        // entrance walks. Keeps the interior lawn, trees and paths untouched.
        c.save();path(surface);c.clip();
        if(W.walk){c.strokeStyle='#a39f8c';c.lineWidth=1.54*S;c.stroke();}
        c.strokeStyle=W.walk?pavement.sidewalk:PAL.pave;
        c.lineWidth=(W.walk?1.42:b.district==='suburb'?.9:0)*S;
        if(W.walk||b.district==='suburb')c.stroke();
        for(const p of b.frontPaths||[])line([p.a,p.b],.58,'#9d927c');
        c.restore();
      }
    }else {
      c.fillStyle=b.district==='oldtown'?pavement.oldtown:!W.walk&&b.kind==='plaza'?PAL.plaza:
        W.walk&&b.district==='neon'?pavement.neonwalk:W.walk&&b.district==='market'?pavement.marketwalk:pavement.sidewalk;
      c.fill();
    }
    if (b.pools) for (const [px, pz, ang] of b.pools) { c.save(); c.translate(X(px), Y(pz)); c.rotate(-ang); c.fillStyle = '#e9e4da'; c.fillRect(-.8 * S, -.5 * S, 1.6 * S, 1 * S); c.fillStyle = '#4fc6e0'; c.fillRect(-.65 * S, -.36 * S, 1.3 * S, .72 * S); c.restore(); }
    if (b.kind === 'park') {
      c.save(); path(b.pts); c.clip();
      const fr = frame(b.x, b.z, b.ang);
      if(W.walk) {
        // Only the known Park Strip lawns: lay short turf wholly inside the
        // green parcels, before paving is drawn over it.
        const r=mulberry(Math.round(b.x*137+b.z*53));
        for(let i=0;i<260;i++){
          const x=(r()-.5)*(b.w-.2),z=(r()-.5)*(b.d-.2),[px,pz]=fr.p(x,z);
          const shade=['rgba(163,177,113,.27)','rgba(82,112,56,.20)','rgba(171,187,116,.25)'][i%3];
          c.beginPath();c.fillStyle=shade;c.ellipse(X(px),Y(pz),(.06+r()*.18)*S,(.045+r()*.09)*S,i*.29,0,TAU);c.fill();
        }
        if(parkHasBay(b))for(const side of [-1,1]){
          const pts=[fr.p(-.48,side*2.18),fr.p(1.18,side*2.18),fr.p(1.18,side*3.21),fr.p(-.48,side*3.21)];
          path(pts);c.fillStyle=pavement.sidewalk;c.fill();
        }
      }
      const paths=[[fr.p(-b.w/2,-b.d/2),fr.p(b.w/2,b.d/2)],[fr.p(-b.w/2,b.d/2),fr.p(b.w/2,-b.d/2)]];
      if(W.walk){
        // Same height as the sidewalk. A wide flush threshold receives the
        // path, then a narrow planting edge separates grass from real pavers.
        const walks=b.parkWalks;
        for(const route of walks)line(route,1.42,'#687356');
        for(const route of walks)line(route,1.24,'#a89e85');
        for(const route of walks)line(route,1.06,pavement.marketwalk);
        const edging=C('#ada48d'), light=C('#c3b69e');
        for(const route of walks){
          const [a,d]=route,dx=d[0]-a[0],dz=d[1]-a[1],l=Math.hypot(dx,dz),rx=-dz/l,rz=dx/l;
          const v=(k,offset)=>[a[0]+dx*k/l+rx*offset,BLOCK_Y+.007,a[1]+dz*k/l+rz*offset];
          // Close the seam across the entrance without covering the path.
          W.parkTrim.quadF(v(.16,-.65),v(.16,.65),v(.28,.65),v(.28,-.65),light,edging,[0,1,0]);
          line([a,d],1.20,pavement.sidewalk);
          // Physical-sized joints stay sharp on handhelds at ground level;
          // the city-wide atlas alone blurs fine joints near the camera.
          const stone=['#bbb3a0','#c4baa7','#afa895','#c9beaa'].map(C), stoneLen=.175, stoneWidth=.228;
          for(let row=0;row<4;row++){
            const k0=.31+row*stoneLen+.007,k1=.31+(row+1)*stoneLen-.007;
            for(let j=-1;j<5;j++){
              const offset=-.48+(j+(row%2)*.5)*stoneWidth;
              const l=Math.max(-.48,offset+.006),r=Math.min(.48,offset+stoneWidth-.006);
              if(r-l<.025)continue;
              const c=stone[(row*3+j+4)%stone.length];
              W.parkTrim.quadF(v(k0,l),v(k0,r),v(k1,r),v(k1,l),c,shade(c,.985),[0,1,0]);
            }
          }
        }
      }else for(const p of paths)line(p,.9,PAL.sandDry);
      c.restore();
    }
  }
  if (W.marketStreet) { path(W.marketStreet); c.fillStyle = '#e7d7bd'; c.fill(); }
  if (W.paint) for (const f of W.paint) f(c, X, Y, S, path, line, pavement);
  if (W.debugGrid) {
    c.font = `${3 * S}px sans-serif`; c.fillStyle = '#000';
    for (let x = -110; x <= 110; x += 10) { line([[x, -90], [x, 70]], x % 50 ? .12 : .35, 'rgba(0,0,0,.45)'); c.fillText(String(x), X(x) + 2, Y(-80)); }
    for (let z = -90; z <= 70; z += 10) { line([[-116, z], [116, z]], z % 50 ? .12 : .35, 'rgba(0,0,0,.45)'); c.fillText(String(z), X(-110), Y(z) - 2); }
  }
  return texture(cv, { clamp: true, aniso: 8 });
}

/* ------------------------------------------------------------------ signs atlas */
function nightSignGlowCount(s){return Math.max(1,Math.round(s.w/Math.max(.6,s.h*1.2)));}
function buildSigns(W, add, disposables) {
  if (!W.signs.length) return;
  const AW = 2048; let x = 0, y = 0, rowH = 0;
  for (const s of [...W.signs].sort((a, b) => b.ch - a.ch)) { if (x + s.cw > AW) { x = 0; y += rowH + 4; rowH = 0; } s.ax = x; s.ay = y; x += s.cw + 4; rowH = Math.max(rowH, s.ch); }
  const AH = W.anySize ? Math.ceil((y + rowH + 6) / 4) * 4 : Math.pow(2, Math.ceil(Math.log2(y + rowH + 6))); // only WebGL 1 needs a power of two (the sheet is half empty then)
  const cv = canvas(AW, AH), c = cv.getContext('2d');
  for (const s of W.signs) drawSign(c, s, W.NIGHT);
  const tex = texture(cv, { clamp: true, aniso: 8 }); disposables.push(tex);
  const pos = [], uv = [], nor = [];
  for (const s of W.signs) {
    const fr = frame(s.x, s.z, s.ry), hw = s.w / 2, off = s.board ? .025 : .015;
    const u0 = s.ax / AW, u1 = (s.ax + s.cw) / AW, v1 = 1 - s.ay / AH, v0 = 1 - (s.ay + s.ch) / AH;
    const a = fr.p(-hw, off), b = fr.p(hw, off);
    const q = [[a[0], s.y - s.h, a[1]], [b[0], s.y - s.h, b[1]], [b[0], s.y, b[1]], [a[0], s.y, a[1]]];
    pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    for (let k = 0; k < 6; k++) nor.push(Math.sin(s.ry), 0, Math.cos(s.ry));
    if (W.NIGHT) {
      // New Fair plaques belong to an isolated phase stream. The original manor’s
      // existing phase count remains in place so later non-Fair signs do not drift.
      for(let i=0;i<(s.legacyPhases||0);i++)R();
      const phase=s.fairFixture?fairDetailGlow:glow,n=nightSignGlowCount(s);
      for (let k = 0; k < n; k++) { const f = (k + .5) / n, p = fr.p(-hw + s.w * f, .3); phase(W, p[0], s.y - s.h / 2, p[1], s.glow || s.fg || '#ffffff', Math.max(s.h, s.w / n) * 2.1, .32); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mat = W.NIGHT
    ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    : new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, roughness: .6 });
  const mesh = add(new THREE.Mesh(geo, mat), false, !W.NIGHT); mesh.name = 'signs'; mesh.renderOrder = 4;
}

/* ------------------------------------------------------------------ night effects: glows, light pools, beams */
// Texture-free for street-level industrial light: a neutral, depth-tested falloff.
function groundLightFalloff() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 color; varying vec2 vPool; varying vec3 vTint; void main(){ vPool=uv; vTint=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vPool; varying vec3 vTint; void main(){ float a=1.0-smoothstep(0.0,1.0,length(vPool*2.0-1.0)); gl_FragColor=vec4(vTint,.27*a*a); }'
  });
}
function buildNightFx(W, add, disposables) {
  // light pools on the ground
  for (const [pools, dock] of [[W.pools, false], [W.dockPools, true]]) if (pools?.length) {
    const pos = [], uv = [], col = [];
    for (const p of pools) {
      const y = p.y + .03, r = p.r, rz = p.rz || p.r;
      const q = [[p.x - r, y, p.z - rz], [p.x + r, y, p.z - rz], [p.x + r, y, p.z + rz], [p.x - r, y, p.z + rz]];
      pos.push(...q[0], ...q[3], ...q[2], ...q[0], ...q[2], ...q[1]);
      uv.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0);
      for (let k = 0; k < 6; k++) col.push(p.c.r, p.c.g, p.c.b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    let mat;
    if (dock) mat = groundLightFalloff();
    else {
      const tex = radialTexture([[0, 'rgba(255,255,255,1)'], [.35, 'rgba(255,255,255,.55)'], [.7, 'rgba(255,255,255,.15)'], [1, 'rgba(255,255,255,0)']]); disposables.push(tex);
      mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false });
    }
    const m = add(new THREE.Mesh(geo, mat), false, false); m.name = dock ? 'dock work-light falloff' : 'light pools'; m.renderOrder = 3;
  }
  // light beams (stadium floodlights, searchlights): additive cones fading out
  if (W.beamList.length) {
    const B = new Batch(), seg = 10;
    for (const bm of W.beamList) {
      const a = bm.a, b = bm.b, d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); d.normalize();
      const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : UP).normalize(), v = new THREE.Vector3().crossVectors(d, u);
      const c0 = CS(bm.hex).multiplyScalar(bm.k), c1 = new THREE.Color(0, 0, 0);
      for (let k = 0; k < seg; k++) {
        const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, ring = (r, ang, base) => [base[0] + (u.x * Math.cos(ang) + v.x * Math.sin(ang)) * r, base[1] + (u.y * Math.cos(ang) + v.y * Math.sin(ang)) * r, base[2] + (u.z * Math.cos(ang) + v.z * Math.sin(ang)) * r];
        B.quad(ring(bm.r0, a0, a), ring(bm.r0, a1, a), ring(bm.r1, a1, b), ring(bm.r1, a0, b), c1, c0);
      }
      void L;
    }
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const m = add(new THREE.Mesh(B.geometry(), mat), false, false); m.name = 'light beams'; m.renderOrder = 6;
  }
  // lighthouse sweep
  if (W.lighthouse) {
    const [lx, ly, lz] = W.lighthouse, B = new Batch(), c0 = new THREE.Color(.13, .12, .075), c1 = new THREE.Color(0, 0, 0);
    for (const s of [1, -1]) for (let k = 0; k < 8; k++) { const a0 = k / 8 * TAU, a1 = (k + 1) / 8 * TAU; B.quad([s * .3, Math.cos(a0) * .25, Math.sin(a0) * .25], [s * .3, Math.cos(a1) * .25, Math.sin(a1) * .25], [s * 26, Math.cos(a1) * 2.2 - 1.2, Math.sin(a1) * 2.2], [s * 26, Math.cos(a0) * 2.2 - 1.2, Math.sin(a0) * 2.2], c1, c0); }
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const m = new THREE.Mesh(B.geometry(), mat); m.position.set(lx, ly, lz); m.rotation.y = .9; m.name = 'lighthouse beam'; m.renderOrder = 6;
    W.group.add(m); disposables.push(m.geometry, mat);
    W.animated.push(t => { m.rotation.y = .9 + t * .5; });
  }
  // glow sprites (one draw call)
  const g = W.glow; if (!g.p.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
  geo.setAttribute('gcolor', new THREE.Float32BufferAttribute(g.c, 3));
  geo.setAttribute('size', new THREE.Float32BufferAttribute(g.s, 1));
  geo.setAttribute('phase', new THREE.Float32BufferAttribute(g.ph, 1));
  const mat = glowMaterial(); W.glowMat = mat;
  const pts = new THREE.Points(geo, mat); pts.name = 'glows'; pts.frustumCulled = false; pts.renderOrder = 7;
  pts.matrixAutoUpdate = false; W.group.add(pts); disposables.push(geo, mat);
}

/** Optional visual details for the walk map.
 * Models are optional assets: cold/offline loads retain all original procedural scenery. */
function buildHarborArt(W) {
  const art = W.art;
  if (!art) return;
  const place = (gltf, name, x, y, z, scale, ry = 0, solid = false) => {
    if (!gltf?.scene) return null;
    const g = gltf.scene.clone(true); g.name = name; g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(scale);
    g.traverse(o => { if (o.isMesh) { o.castShadow = solid; o.receiveShadow = true; if (solid) o.userData.fwSolid = true; } });
    W.group.add(g); return g;
  };
  // Freestanding detailed boxes are swapped in by the quay LOD after
  // the single stock footprint has been baked into the walking grid.
  // Separate flight/glide and quay-side perching locations. Wings on this version are static.
  const gull = place(art.harborGull, 'Harbor gull — glide', -10, 3, 53, .34);
  if (gull) W.animated.push(t => { const a = t * .31; gull.position.set(-9 + 5 * Math.cos(a), 3.4 + .4 * Math.sin(a * 2), 54 + 3.3 * Math.sin(a)); gull.rotation.y = Math.atan2(-5 * Math.sin(a), 3.3 * Math.cos(a)); });
}

/* ------------------------------------------------------------------ the Ferris wheel (rotating) */
function buildWheel(W, solidMat, disposables, onArtReady) {
  const wh = W.wheel; if (!wh) return;
  const staticMat = solidMat.clone();
  let slab=null;
  if(W.walk) {
    // The authored concrete slab exceeds the old fallback support footprint.
    // Bake the same footprint before or after late art loads; keep the named
    // support unchanged as the reference used by the camera's local lift.
    const b=new Batch(), f=frame(wh.x,wh.z,wh.ry);
    b.add(P.box,M(wh.x,wh.floorY,wh.z,8.8,.42,6.6,wh.ry),C('#545259'));
    for(const x of [-3.85,3.85]) for(const z of [-1.21,1.21]){
      const [a,q]=f.p(x,z); b.add(P.box,M(a,wh.floorY+.305,q,1.42,.55,1.42,wh.ry),C('#4d4b53'));
    }
    slab=new THREE.Mesh(b.geometry(),staticMat);slab.name='Ferris wheel platform footprint';
    slab.userData.fwSolid=true;slab.castShadow=slab.receiveShadow=true;
    W.group.add(slab);disposables.push(slab.geometry);
  }
  const support = new THREE.Mesh(wh.support.geometry(), staticMat);
  support.name = 'Ferris wheel collision support'; support.userData.fwSolid = true;
  support.castShadow = support.receiveShadow = true; W.group.add(support);
  disposables.push(support.geometry, staticMat);
  const pivot = new THREE.Group(); pivot.position.set(wh.x, wh.y, wh.z); pivot.rotation.y = wh.ry; W.group.add(pivot);
  const rim = new THREE.Mesh(wh.geo.geometry(), solidMat); rim.castShadow = true; rim.receiveShadow = true; rim.name = 'ferris wheel'; pivot.add(rim); disposables.push(rim.geometry);
  const gm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), gg = gondolaGeo();
  const gond = new THREE.InstancedMesh(gg, gm, wh.N); gond.castShadow = true; gond.name = 'gondolas'; pivot.add(gond); disposables.push(gg, gm, gond);
  const cols = ['#e8473b', '#f2c14e', '#2fa59a', '#6b3fa0'];
  for (let k = 0; k < wh.N; k++) gond.setColorAt(k, C(cols[k % 4]));
  let rimGlow = null;
  if (W.NIGHT) {
    const p = [], c = [], s = [], ph = [], N2 = wh.N * 2;
    for (let k = 0; k < N2; k++) { const a = k / N2 * TAU, col = CS(wh.lightCol[k % 4]); p.push(Math.cos(a) * wh.R, Math.sin(a) * wh.R, .5); c.push(col.r, col.g, col.b); s.push(1.5); ph.push(k / N2); }
    for (let k = 0; k < wh.N; k++) { const a = k / wh.N * TAU, col = CS('#fff0c0'); for (const f of [.35, .7]) { p.push(Math.cos(a) * wh.R * f, Math.sin(a) * wh.R * f, .5); c.push(col.r * .7, col.g * .7, col.b * .7); s.push(.9); ph.push(f); } }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('gcolor', new THREE.Float32BufferAttribute(c, 3)); geo.setAttribute('size', new THREE.Float32BufferAttribute(s, 1)); geo.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
    const mat = W.glowMat || (W.glowMat = glowMaterial());
    rimGlow = new THREE.Points(geo, mat); rimGlow.name = 'wheel glows'; rimGlow.frustumCulled = false; rimGlow.renderOrder = 7; pivot.add(rimGlow); disposables.push(geo);
    const lb = new THREE.Mesh(spokeLights(wh), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); lb.name = 'wheel lights'; pivot.add(lb); disposables.push(lb.geometry, lb.material); W.wheelLights = lb;
  }
  const m4 = new THREE.Matrix4();
  const set = t => {
    const rot = t * .12; rim.rotation.z = rot; if (rimGlow) rimGlow.rotation.z = rot; if (W.wheelLights) W.wheelLights.rotation.z = rot;
    for (let k = 0; k < wh.N; k++) { const a = k / wh.N * TAU + rot; m4.makeTranslation(Math.cos(a) * wh.R, Math.sin(a) * wh.R, 0); gond.setMatrixAt(k, m4); }
    gond.instanceMatrix.needsUpdate = true;
  };
  let alive = true, authored = null, lastT = 0;
  const mount = bake => {
    if (!alive || authored || !bake?.scene || !window.MidnightPier) return;
    const frame = new THREE.Group(); frame.position.set(wh.x, wh.floorY, wh.z); frame.rotation.y = wh.ry;
    const next = window.MidnightPier.mount(bake, frame);
    if (!next) return;
    // Same fixed solid volume before and after. The device's depth pass substitutes
    // its own material, whereas the invisible support writes neither color nor depth.
    frame.traverse(o => { if (o.isMesh) o.userData.fwSolid = false; });
    authored = next; W.group.add(frame); authored.update(lastT);
    pivot.visible = false; staticMat.colorWrite = staticMat.depthWrite = false;
    support.castShadow = false; if(slab)slab.castShadow=false;
    try { onArtReady?.(); } catch (_) { /* the owning view may already be closed */ }
  };
  set(0);
  W.animated.push((t, dt, camera) => { lastT = t; if (authored) authored.update(t, camera); else set(t); });
  disposables.push({ dispose() { alive = false; if (authored) { const owner = authored.group.parent; authored.dispose(); W.group.remove(owner); } } });
  // This also runs in the Adventure overhead map, which does not build with W.art.
  // On a slow connection, upgrade the live view when the GLB resolves past prepare().
  const city = window.CityAssets;
  const cached = W.art?.ferrisWheel || city?.get?.('ferrisWheel');
  if (cached) mount(cached);
  if (!authored && city?.load && window.MidnightPier) city.load('ferrisWheel').then(mount).catch(() => {});
}
function spokeLights(wh) {
  const b = new Batch();
  for (let k = 0; k < wh.N; k++) { const a = k / wh.N * TAU; for (const s of [-.46, .46]) beam(b, [0, 0, s * .4], [Math.cos(a) * wh.R, Math.sin(a) * wh.R, s], .045, C(wh.lightCol[k % 4]).multiplyScalar(1.4)); }
  for (let k = 0; k < wh.N * 2; k++) { const a0 = k / (wh.N * 2) * TAU, a1 = (k + 1) / (wh.N * 2) * TAU; for (const s of [-.5, .5]) beam(b, [Math.cos(a0) * wh.R, Math.sin(a0) * wh.R, s], [Math.cos(a1) * wh.R, Math.sin(a1) * wh.R, s], .06, C('#fff0c0').multiplyScalar(1.3)); }
  return b.geometry();
}

root.GlorylandMap = { GRADES, SIGN_TEXT, gradeForChapter: n => ({ 1: 'morning', 2: 'evening', 3: 'night', 4: 'night', 5: 'night' })[n] || 'day', build, steps: buildSteps, LAND_Y, BLOCK_Y, PAL, marketRoadClear,
  // Building pieces for small street-scale story sets (adventure/story/story-sets.js). W = { solid: Batch, facade: { style: Batch({ uv, tint }) } }.
  kit: { pause, Batch, M, P, initProtos, groundLightFalloff, FACADE, paintFacades, facadeMaterial, building, awnings, frame, fairCanvas, fairChampionGallery, C, seed: s => { R = mulberry(s); } } };
})(typeof window !== 'undefined' ? window : globalThis);
