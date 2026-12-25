/* Lean draw: a character is drawn from a quarter of its triangles, everything else keeps the full mesh.
 *
 * The body of every fighter is authored with ~61 k triangles and subdivided once at load (boxing-coach-v2.js meshFrom:
 * ~244 k triangles, 122 k vertices) so that sculpting, muscle relief, shoulder correctives and clothes are computed on a
 * smooth surface. On a phone screen those triangles are smaller than a pixel, and each one goes through the skinning
 * shader twice (picture and shadow). The vertices that carry the result are the authored ones, so while a renderer draws,
 * the mesh hands out a second geometry: the four children of each subdivided triangle joined back into it, with only the
 * vertices that are left (also a quarter of the graphics memory). Normals, colours, weights and relief are the values
 * computed on the full surface; only the midpoints are left out. Parts of the surface that were cut or are not a clean
 * group of four stay as they are, and a joined triangle keeps the midpoints its neighbours still use (no cracks), as well
 * as those that carry something of their own: the edge of a painted vest, a spot in the fur, a fold in the cloth.
 *
 *   LeanDraw.install(renderer)   wraps renderer.render; only wrapped renderers see the lean geometry
 *   LeanDraw.adopt(mesh)         the mesh takes part (own geometry, any later geometry, index or attribute change is followed)
 *   LeanDraw.join(index, color, position)  -> the joined index (typed array) or null when nothing can be joined; color and
 *                                position (attributes, optional) keep midpoints that differ from the middle of their edge
 *   LeanDraw.shadows(root)       parts too small or too thin to show in a shadow map (laces, stitches, eyes, whiskers) and fur locks stop casting
 *   LeanDraw.enabled = false     draws the full meshes again (QA; ?lean=0 in the address)
 * The scene's own onBeforeRender runs inside render(), before three reads a mesh, and places dress the fighters there
 * (ringless-venues.js). It sees the full meshes: dressed on a twin, the lion lost his whole skin on a phone, which gives the
 * twin's numbers up once they are uploaded (a dark mane lining and floating eyes where his face should be).
 *
 * A drawn geometry never changes its index: a new outfit makes a new twin (re-indexing a drawn body once made it vanish on an iPhone). */
(() => {
  'use strict';
  if (typeof THREE === 'undefined') return;
  let drawing = 0, epoch = 0, painter = null; // epoch: graphics contexts lost so far
  const entries = new WeakMap(); // full geometry -> its lean twin
  const api = { enabled: !/[?&]lean=0(?:&|$)/.test(window.location?.search || ''), minTriangles: 6000 };

  /** The four children of a subdivided triangle (a,ab,ca)(ab,b,bc)(ca,bc,c)(ab,bc,ca), written one after the other, joined. */
  api.paint = .03; api.fold = .003; // linear colour; metres
  api.join = function (src, color, position) {
    const C = color?.array, cs = color?.itemSize, X = position?.array, own = (m, a, b) => {
      if (C) for (let k = 0; k < 3; k++) if (Math.abs(C[m * cs + k] - (C[a * cs + k] + C[b * cs + k]) * .5) > api.paint) return 1;
      if (X) { let d = 0; for (let k = 0; k < 3; k++) { const e = X[m * 3 + k] - (X[a * 3 + k] + X[b * 3 + k]) * .5; d += e * e; } if (d > api.fold * api.fold) return 1; }
      return 0;
    };
    const n = src.length; let top = 0; for (let i = 0; i < n; i++) if (src[i] > top) top = src[i];
    const at = new Uint32Array(Math.floor(n / 12)), keep = new Uint8Array(top + 1); let quads = 0, cut = 0;
    for (let i = 0; i < n;) {
      if (i + 12 <= n && src[i + 1] === src[i + 3] && src[i + 1] === src[i + 9] && src[i + 2] === src[i + 6] && src[i + 2] === src[i + 11] && src[i + 5] === src[i + 7] && src[i + 5] === src[i + 10]) {
        const a = src[i], b = src[i + 4], c = src[i + 8]; at[quads++] = i; keep[a] = keep[b] = keep[c] = 1;
        if (C || X) { const ab = src[i + 1], bc = src[i + 5], ca = src[i + 2]; if (own(ab, a, b)) keep[ab] = 1; if (own(bc, b, c)) keep[bc] = 1; if (own(ca, c, a)) keep[ca] = 1; }
        i += 12;
      } else { keep[src[i]] = keep[src[i + 1]] = keep[src[i + 2]] = 1; cut += 3; i += 3; }
    }
    if (quads * 9 < n * .25) return null;
    const out = new Uint32Array(n); let o = 0; const put = (a, b, c) => { out[o++] = a; out[o++] = b; out[o++] = c; };
    let q = 0;
    for (let i = 0; i < n;) {
      if (q < quads && at[q] === i) {
        q++; const a = src[i], ab = src[i + 1], ca = src[i + 2], b = src[i + 4], bc = src[i + 5], c = src[i + 8]; i += 12;
        const x = keep[ab], y = keep[bc], z = keep[ca], sum = x + y + z;
        if (!sum) put(a, b, c);
        else if (sum === 3) { put(a, ab, ca); put(ab, b, bc); put(ca, bc, c); put(ab, bc, ca); }
        else if (sum === 1) { if (x) { put(a, ab, c); put(ab, b, c); } else if (y) { put(b, bc, a); put(bc, c, a); } else { put(c, ca, b); put(ca, a, b); } }
        else if (!z) { put(ab, b, bc); put(a, ab, bc); put(a, bc, c); }
        else if (!x) { put(bc, c, ca); put(b, bc, ca); put(b, ca, a); }
        else { put(ca, a, ab); put(c, ca, ab); put(c, ab, b); }
      } else { put(src[i], src[i + 1], src[i + 2]); i += 3; }
    }
    return out.slice(0, o);
  };

  const usable = g => g.index && g.index.count >= api.minTriangles * 3 && !g.groups.length && !g.isInstancedBufferGeometry && g.drawRange.start === 0 && g.drawRange.count === Infinity && !Object.keys(g.morphAttributes).length;

  function build(e, g) {
    e.out?.dispose(); e.out = null; e.index = g.index; e.version = g.index.version; e.from = {}; e.builds++;
    const color = g.attributes.color, position = g.attributes.position; e.color = color; e.painted = color?.version;
    const plain = a => a && !a.isInterleavedBufferAttribute && !a.normalized ? a : null, joined = api.join(g.index.array, plain(color), plain(position)); if (!joined) return;
    const n = g.attributes.position.count, used = new Uint8Array(n); for (const i of joined) used[i] = 1;
    let count = 0, last = 0; for (let i = 0; i < n; i++) if (used[i]) { count++; last = i; }
    e.vertices = last + 1; e.map = null;
    if (e.vertices > count * 1.15) { // scattered: the vertices that are left move together (otherwise they lead the arrays already)
      const to = new Uint32Array(n); e.map = new Uint32Array(count); let k = 0;
      for (let i = 0; i < n; i++) if (used[i]) { e.map[k] = i; to[i] = k++; }
      for (let i = 0; i < joined.length; i++) joined[i] = to[joined[i]]; e.vertices = count;
    }
    const out = e.out = new THREE.BufferGeometry(); out.name = g.name; out.userData = g.userData;
    out.setIndex(new THREE.BufferAttribute(e.vertices < 65536 ? new Uint16Array(joined) : joined, 1));
  }
  // A phone gives up the page's copy of what was gathered for a twin once it is uploaded (4.8 MB a fighter): it can be gathered again
  // from the full mesh, for a restored graphics context or when the numbers change.
  function drop() { this.array = this.array.subarray(0, 0).slice(); }
  const light = b => { if (window.GpuOnly?.small()) b.onUpload(drop); return b; };
  function gather(e, a, into) { // the values of the vertices that are left
    const s = a.itemSize, m = e.map, src = a.array, dst = into?.length ? into : new src.constructor(m.length * s);
    for (let k = 0, o = 0; k < m.length; k++) for (let c = m[k] * s, q = 0; q < s; q++) dst[o++] = src[c + q];
    return dst;
  }
  function twin(g) {
    if (!usable(g)) return g;
    let e = entries.get(g);
    if (!e) { entries.set(g, e = { out: null, index: null, version: -1, from: {}, builds: 0 }); g.addEventListener('dispose', () => { e.out?.dispose(); e.out = null; e.index = null; }); }
    if (e.index !== g.index || e.version !== g.index.version || (e.builds < 12 && (e.color !== g.attributes.color || e.painted !== g.attributes.color?.version))) build(e, g);
    const out = e.out; if (!out) return g;
    if (e.epoch !== epoch || e.painter !== painter) { // a restored context uploads everything again, and so does a second renderer (then the copies stay)
      if (e.map && e.painter) for (const name in e.from) { const f = e.from[name]; if (!f.b.array.length) f.b.array = gather(e, f.a); if (e.painter !== painter) f.b.onUpload(() => {}); }
      e.epoch = epoch; e.painter = painter;
    }
    for (const name in g.attributes) {
      const a = g.attributes[name], f = e.from[name]; if (f && f.a === a && f.v === a.version) continue;
      if (a.isInterleavedBufferAttribute) { out.dispose(); e.out = null; return g; }
      if (f && f.a === a) { if (e.map) { f.b.array = gather(e, a, f.b.array); f.b.onUpload(() => {}); } f.b.needsUpdate = true; f.v = a.version; continue; }
      const b = new THREE.BufferAttribute(e.map ? gather(e, a) : a.array.subarray(0, e.vertices * a.itemSize), a.itemSize, a.normalized); b.usage = a.usage; if (e.map) light(b);
      out.setAttribute(name, b); e.from[name] = { a, b, v: a.version };
    }
    for (const name in e.from) if (!g.attributes[name]) { out.deleteAttribute(name); delete e.from[name]; }
    out.boundingSphere = g.boundingSphere; out.boundingBox = g.boundingBox;
    return out;
  }

  api.adopt = function (mesh) {
    let full = mesh.geometry;
    Object.defineProperty(mesh, 'geometry', { configurable: true, enumerable: true, get() { return drawing && api.enabled ? twin(full) : full; }, set(g) { full = g; } });
    return mesh;
  };
  api.install = function (renderer) {
    const render = renderer.render;
    renderer.render = function (...a) {
      const was = drawing, scene = a[0], hook = scene?.isScene ? scene.onBeforeRender : null, own = hook && Object.prototype.hasOwnProperty.call(scene, 'onBeforeRender');
      const back = () => { if (own) scene.onBeforeRender = hook; else delete scene.onBeforeRender; };
      const before = hook && function (...x) { back(); drawing = 0; try { return hook.apply(this, x); } finally { drawing = was + 1; painter = renderer; } };
      if (hook) scene.onBeforeRender = before;
      drawing = was + 1; painter = this;
      try { return render.apply(this, a); } finally { drawing = was; if (hook && scene.onBeforeRender === before) back(); } // a lost context: three never called it
    };
    renderer.domElement?.addEventListener?.('webglcontextrestored', () => { epoch++; });
    return renderer;
  };
  const box = new THREE.Vector3(), scale = new THREE.Vector3();
  api.shadows = function (root) { // a texel of the fight's shadow map is ~6 mm; these parts lie on a surface that casts the same shadow
    root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.castShadow || !o.geometry.attributes.position?.count) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.geometry.boundingBox.getSize(box).multiply(o.getWorldScale(scale));
      const [thin, middle, long] = box.toArray().map(Math.abs).sort((a, b) => a - b);
      if (long < .075 || middle < .045 || thin < .004 || /stitch|seam|laces|fur|ruff/i.test(o.name)) o.castShadow = false;
    });
    return root;
  };
  window.LeanDraw = api;
})();
