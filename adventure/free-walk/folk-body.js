/* Townsfolk of the morning run: seven light bodies (one draw call each) that Puppet moves like the lion.
 *   const folk = await Folk.load({ renderer, url: 'folk.json' })   or   { renderer, json: <object or text> }
 *   const b = folk.make('baker')      ids: kid baker porter flower paper old runner (Folk.ids). Same person twice: make() again, the picture and the mesh are shared.
 *   const p = new Puppet(b, moves)    p.write(pose), then b.update(dt)  (or b.after(null, null, seconds) as with a CastBody)
 *   b.hand = { L, R } : relaxed open point fist ; b.smile 0..1 ; b.mouth 0..1 (open) ; b.blink() ; b.say(seconds) lips move ; b.wag 0..1 the tail
 *   b.height : metres from sole to skull (the lion is about 2.05) ; b.fill.value : share of own colour in the dark ; b.dispose() ; folk.dispose()
 * Outside as LionBody: group, bone, inv, rest, rig, meshes, material, geometry. Metres, y up, faces +z, his left is +x. */
(() => {
  'use strict';
  const T = THREE, D = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const IDS = ['kid', 'baker', 'porter', 'flower', 'paper', 'old', 'runner'], CURL = { relaxed: .30, open: -.10, point: .30, fist: 1 };
  function geometry(j) {
    const n = j.n, g = new T.BufferGeometry(), p = new Int16Array(D(j.pos)), P = new Float32Array(n * 3), c = new Uint8Array(D(j.col)), C = new Float32Array(n * 3), u = new Uint16Array(D(j.uv)), U = new Float32Array(n * 2), a = new Uint8Array(D(j.ji)), w = new Uint8Array(D(j.jw)), A = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
    for (let i = 0; i < n * 3; i++) { P[i] = p[i] / 12000; C[i] = (c[i] / 255) ** 2; }
    for (let i = 0; i < n; i++) { if (i < j.nuv) { U[i * 2] = u[i * 2] / 65535; U[i * 2 + 1] = u[i * 2 + 1] / 65535; } else { U[i * 2] = j.white[0]; U[i * 2 + 1] = j.white[1]; } for (let k = 0; k < 3; k++) A[i * 4 + k] = a[i * 3 + k]; W[i * 4] = w[i * 2]; W[i * 4 + 1] = w[i * 2 + 1]; W[i * 4 + 2] = 255 - w[i * 2] - w[i * 2 + 1]; }
    const nor = new Int8Array(D(j.nor)), N = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N[i * 4 + k] = nor[i * 3 + k];
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(N, 4), 3, 0, true)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new T.BufferAttribute(A, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(D(j.ix)), 1));
    g.morphAttributes.position = [j.blink, j.smile].map(m => { const v = new Uint16Array(D(m.v)), d = new Int8Array(D(m.d)), o = new Float32Array(n * 3); v.forEach((q, i) => { for (let k = 0; k < 3; k++) o[q * 3 + k] = d[i * 3 + k] * m.k; }); return new T.BufferAttribute(o, 3); }); g.morphTargetsRelative = true;
    g.boundingSphere = new T.Sphere(V(0, j.height * .5, 0), j.height); return g;
  }
  class FolkBody {
    constructor(id, j, geo, map, home) {
      this.id = id; this.home = home; this.height = j.height; this.group = new T.Group(); this.group.name = 'folk: ' + id; this.bone = {}; this.inv = {}; this.rest = {}; this.rig = { id, bones: [], height: j.height, skull: j.height }; this.fill = { value: .02 }; this.scale = 1; const at = {}, inv = [];
      for (const [n, p, x] of j.rest) { const b = new T.Bone(); at[n] = V(...x); b.name = n; b.position.copy(at[n]); if (p) b.position.sub(at[p]); (p ? this.bone[p] : this.group).add(b); this.bone[n] = b; this.inv[n] = new T.Matrix4().makeTranslation(-x[0], -x[1], -x[2]); inv.push(this.inv[n].clone()); this.rest[n] = { q: new T.Quaternion(), p: b.position.clone() }; this.rig.bones.push({ name: n, parent: p }); }
      // Puppet takes the elbow of a body whose arms rest at its sides the other way round (half a turn of the arm about itself): told here, so that sleeves do not wring
      for (const s of 'LR') for (const [n, m] of [['UpperArm.' + s, 'Forearm.' + s], ['Forearm.' + s, 'Hand.' + s]]) { const d = at[m].clone().sub(at[n]).normalize(); this.inv[n] = new T.Matrix4().compose(at[n], new T.Quaternion().setFromAxisAngle(d, Math.PI), V(1, 1, 1)).invert(); }
      const m = this.material = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: .84, metalness: 0, side: T.DoubleSide, skinning: true, morphTargets: true }); m.name = 'folk'; m.onBeforeCompile = sh => { sh.uniforms.folkFill = this.fill; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float folkFill;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*folkFill;'); }; m.customProgramCacheKey = () => 'folk';
      this.geometry = geo; const o = this.mesh = new T.SkinnedMesh(geo, m); o.name = id; o.bind(new T.Skeleton(j.rest.map(r => this.bone[r[0]]), inv), new T.Matrix4()); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.morphTargetInfluences = [0, 0]; this.group.add(o); this.meshes = [o];
      this.hand = { L: 'relaxed', R: 'relaxed' }; this.curl = { L: .3, R: .3 }; this.smile = 0; this.mouth = 0; this.wag = .4; this.t = (id.length * 7.31 + home.made * 1.7) % 9; this.next = this.t + 1 + this.t % 2; this.bl = -9; this.sm = 0; this.mo = 0; this.talk = 0; this.axis = {}; for (const s of 'LR') this.axis[s] = at['Index1.' + s].clone().sub(at['Little1.' + s]).normalize().multiplyScalar(s === 'L' ? -1 : 1); home.made++; this._last = null;
    }
    blink() { this.bl = this.t; }
    /** Lips move for so many seconds. */
    say(sec) { this.talk = sec; return sec; }
    update(dt) {
      dt = Math.min(dt, .1); this.t += dt; const t = this.t, I = this.mesh.morphTargetInfluences, k = 1 - Math.exp(-dt * 9); if (t > this.next) { this.bl = t; this.next = t + 1.8 + ((t * 7.77) % 1) * 3; } const u = t - this.bl; I[0] = u < .07 ? sm(u / .07) : u < .1 ? 1 : 1 - sm((u - .1) / .16);
      this.sm += (this.smile - this.sm) * k; I[1] = this.sm; if (this.talk > 0) this.talk -= dt; const want = Math.max(this.mouth, this.talk > 0 ? .28 + .28 * Math.sin(t * 21) + .2 * Math.sin(t * 13) : 0); this.mo += (want - this.mo) * (1 - Math.exp(-dt * 22)); this.bone.Jaw.rotation.x = .36 * clamp(this.mo);
      const q = Math.PI / 180; for (const s of 'LR') { const g = CURL[this.hand[s]] ?? this.hand[s] ?? .3; this.curl[s] += ((+g) - this.curl[s]) * (1 - Math.exp(-dt * 16)); const c = this.curl[s]; this.bone['Fingers1.' + s].quaternion.setFromAxisAngle(this.axis[s], c * 78 * q); this.bone['Fingers2.' + s].quaternion.setFromAxisAngle(this.axis[s], c * 88 * q); }
      const w = this.wag; this.bone.Tail1.rotation.set(.18 + .10 * Math.sin(t * 6.1) * w, .32 * Math.sin(t * 7.3) * w, .22 * Math.sin(t * 7.3 - .4) * w); this.bone.Tail3.rotation.set(.12 * Math.sin(t * 6.1 - 1) * w, .3 * Math.sin(t * 7.3 - 1.1) * w, .35 * Math.sin(t * 7.3 - 1.3) * w);
    }
    after(rig, M, now) { this.update(now === undefined ? 1 / 60 : this._last === null ? 0 : Math.max(0, now - this._last)); if (now !== undefined) this._last = now; }
    refresh() { this.group.updateMatrixWorld(true); }
    stats() { return { triangles: this.geometry.index.count / 3, calls: 1, points: this.geometry.attributes.position.count, bones: this.mesh.skeleton.bones.length }; }
    /** The material and bones go; mesh data and picture stay with the folk set until folk.dispose(). */
    dispose() { this.group.parent?.remove(this.group); this.material.dispose(); this.mesh.skeleton.dispose(); }
  }
  class Set_ {
    constructor(j, map) { this.j = j; this.map = map; this.geo = {}; this.made = 0; this.ids = Object.keys(j.folk); }
    make(id) { const j = this.j.folk[id]; if (!j) throw Error('Folk: nobody called ' + id); j.white = this.j.white; return new FolkBody(id, j, this.geo[id] ||= geometry(j), this.map, this); }
    dispose() { for (const g of Object.values(this.geo)) g.dispose(); this.map.dispose(); this.geo = {}; }
  }
  window.Folk = { ids: IDS, Body: FolkBody, async load(o = {}) {
    let j = o.json; if (!j) { const r = await fetch(o.url || 'folk.json'); if (!r.ok) throw Error('Folk: ' + r.status); j = await r.json(); } else if (typeof j === 'string') j = JSON.parse(j);
    const url = URL.createObjectURL(new Blob([D(j.picture)], { type: 'image/webp' })), map = await new Promise((ok, no) => new T.TextureLoader().load(url, ok, undefined, () => no(Error('Folk: picture')))); URL.revokeObjectURL(url); map.encoding = T.sRGBEncoding; map.flipY = false; map.anisotropy = Math.min(4, o.renderer?.capabilities?.getMaxAnisotropy?.() || 1); return new Set_(j, map);
  } };
})();
