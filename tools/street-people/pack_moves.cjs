/* pack_moves.cjs <lion pack folder (rig.json, clips/*.glb)> <out.json> : the few moves of the street people, taken from the lion's own clips as the difference
 * from his rest pose, so that every body on the same skeleton can carry them. Needs only three.js r128 from the repo. */
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '../..'), T = globalThis.THREE = require(path.join(root, 'assets/vendor/three.min.js')); globalThis.window = globalThis.self = globalThis;
require('vm').runInThisContext(fs.readFileSync(path.join(root, 'assets/vendor/meshopt-decoder.js'), 'utf8')); const MO = globalThis.MeshoptDecoder;
const [, , IN, OUT] = process.argv, L = JSON.parse(fs.readFileSync(IN + '/rig.json')), M = {}, rest = {};
L.bones.forEach((n, i) => { const m = L.M[i]; M[n] = new T.Matrix4().set(...m[0], ...m[1], ...m[2], 0, 0, 0, 1); });
for (const n of L.bones) { const p = L.par[L.bones.indexOf(n)], m = p ? M[p].clone().invert().multiply(M[n]) : M[n].clone(); rest[n] = new T.Quaternion().setFromRotationMatrix(m); }
rest.Hips.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2)); const hipL = M.Hips.elements[14];
const SKIP = /^(Eye|Jaw|Tongue|Ear|Fingers|Thumb|Index|Ring|Little|Mane|Skirt)|Twist|Elbow|Deltoid|Scap|_Mid|_Upper|Breath|Knee|Glute|Butt|Belly|Pec|Lat/i, LIST = { walk: ['move_walk', 32], stand: ['move_stand', 0], talk: ['move_talk', 0], listen: ['move_listen', 0], sit: ['move_sit', 0] }, FPS = 10;
(async () => {
  await MO.ready; const out = { note: 'own moves of the workshop lion, as turns from his rest pose; see README.md', fps: FPS, bones: null, clips: {}, data: '' }, all = [];
  for (const k in LIST) {
    const [f, n0] = LIST[k], b = fs.readFileSync(IN + '/clips/' + f + '.glb'), jl = b.readUInt32LE(12), J = JSON.parse(b.slice(20, 20 + jl)), bin = b.slice(28 + jl), views = {};
    const view = i => { if (views[i]) return views[i]; const v = J.bufferViews[i], e = v.extensions?.EXT_meshopt_compression || v.extensions?.KHR_meshopt_compression; if (!e) return views[i] = { d: bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), s: v.byteStride }; const t = new Uint8Array(e.count * e.byteStride); MO.decodeGltfBuffer(t, e.count, e.byteStride, bin.slice(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength), e.mode, e.filter); return views[i] = { d: Buffer.from(t.buffer), s: e.byteStride }; };
    const acc = i => { const a = J.accessors[i], c = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], [C, z, k] = { 5126: [Float32Array, 4, 1], 5122: [Int16Array, 2, 32767], 5120: [Int8Array, 1, 127] }[a.componentType], v = view(a.bufferView), s = v.s || c * z, o = new Float32Array(a.count * c); for (let q = 0; q < a.count; q++) for (let j = 0; j < c; j++) { const at = (a.byteOffset || 0) + q * s + j * z; o[q * c + j] = z === 4 ? v.d.readFloatLE(at) : z === 2 ? v.d.readInt16LE(at) / k : v.d.readInt8(at) / k; } return o; };
    const A = J.animations[0], dur = Math.max(...A.samplers.map(s => J.accessors[s.input].max[0])), tr = {};
    for (const c of A.channels) { const s = A.samplers[c.sampler], raw = J.nodes[c.target.node].name, n = L.bones.find(x => x.replace('.', '') === raw.replace('.', '')); if (!n || SKIP.test(n)) continue; const C = c.target.path === 'rotation' ? T.QuaternionLinearInterpolant : T.LinearInterpolant; if (c.target.path === 'rotation') tr[n] = new C(acc(s.input), acc(s.output), 4); else if (n === 'Hips' && c.target.path === 'translation') tr.hip = new C(acc(s.input), acc(s.output), 3); }
    const names = Object.keys(tr).filter(n => n !== 'hip'); out.bones ||= names; for (const n of out.bones) if (!tr[n]) console.log(k, 'has no', n);
    const n = n0 || Math.round(dur * FPS), start = all.length, hip = []; const q = new T.Quaternion(), d = new T.Quaternion(), I = new T.Quaternion(); for (let i = 0; i < n; i++) { const t = i / n * dur; hip.push(...Array.from(tr.hip.evaluate(t)).map(x => +(x / hipL).toFixed(5))); for (const b of out.bones) { d.identity(); if (tr[b]) { q.fromArray(tr[b].evaluate(t)).normalize(); d.copy(rest[b]).invert().multiply(q); if (/^Tail/.test(b)) d.slerp(I, .55); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); } all.push(d.x, d.y, d.z); } }
    out.clips[k] = { at: start, n, sec: +dur.toFixed(4), hip };
    console.log(k, 'sec', dur.toFixed(2), 'frames', n);
  }
  out.data = Buffer.from(Int16Array.from(all, x => Math.round(x * 32767)).buffer).toString('base64'); fs.writeFileSync(OUT, JSON.stringify(out)); console.log(out.bones.length, 'bones', out.bones.join(' '), fs.statSync(OUT).size);
})();
