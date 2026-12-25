#!/usr/bin/env node
// Packs the skins and the ring equipment (assets/models/*.json) for surface-pack.js, and reads every file back to prove that each
// number is exactly the one in the JSON. Run again after any change to one of the .json files:
//   node tools/surfaces/pack_surfaces.cjs [--check]      (--check writes nothing; tests/surface-pack.test.cjs runs it)
// Left out of the packs because nothing reads them any more: coach-surface-v2's own "shorts" and "glove".
const fs = require('fs'), path = require('path'), zlib = require('zlib'), ROOT = path.join(__dirname, '..', '..'), SP = require(path.join(ROOT, 'surface-pack.js'));
const FILES = { 'coach-surface-v2': { f32: false, skip: ['shorts', 'glove'] }, 'rabbit-surface-r78': { f32: false }, 'equipment-surfaces-r76': { f32: true } };
const STRIDE = { position: 3, normal: 3, uv: 2, index: 3, armBlend: 1 }, check = process.argv.includes('--check'); let bad = 0;
for (const [name, o] of Object.entries(FILES)) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/models', name + '.json'))), head = { v: 1, meta: {}, parts: [] }, body = [];
  for (const [k, v] of Object.entries(data)) {
    if (o.skip?.includes(k)) continue; if (typeof v !== 'object') { head.meta[k] = v; continue; }
    for (const [q, list] of Object.entries(v)) {
      const stride = STRIDE[q], n = list.length, m = n / stride; if (!stride || m % 1) throw Error(name + ' ' + k + ' ' + q);
      let digits = 0; if (q !== 'index') for (digits = 1; digits < 8 && !list.every(x => Math.round(x * 10 ** digits) / 10 ** digits === x); digits++);
      if (digits > 7 || (q === 'index' && !list.every(x => Number.isInteger(x) && x >= 0 && x < 65536))) throw Error('not whole ' + k + ' ' + q);
      const z = new Uint32Array(n); let most = 0, at = 0;
      for (let c = 0; c < stride; c++) { let last = 0; for (let i = c; i < n; i += stride) { const w = Math.round(list[i] * 10 ** digits), d = w - last; last = w; most = Math.max(most, z[at++] = d < 0 ? -2 * d - 1 : 2 * d); } }
      const bytes = most < 65536 ? 2 : 3; if (most >= 1 << 24) throw Error('too far apart');
      const b = Buffer.alloc(n * bytes); for (let c = 0; c < stride; c++) for (let i = 0; i < m; i++) for (let y = 0; y < bytes; y++) b[(c * bytes + y) * m + i] = z[c * m + i] >>> 8 * y;
      head.parts.push({ at: [k, q], n, stride, digits, bytes, f32: o.f32 || undefined }); body.push(b);
    }
  }
  const h = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4); len.writeUInt32LE(h.length);
  const raw = Buffer.concat([len, h, ...body]), f = path.join(ROOT, 'assets/models', name + '.bin.gz');
  if (!check) fs.writeFileSync(f, zlib.gzipSync(raw, { level: 9 }));
  const file = fs.readFileSync(f), u = zlib.gunzipSync(file), t = process.hrtime.bigint(), back = SP.decode(u.buffer.slice(u.byteOffset, u.byteOffset + u.length)), ms = Number(process.hrtime.bigint() - t) / 1e6;
  let count = 0; const same = Object.entries(data).every(([k, v]) => o.skip?.includes(k) || (typeof v !== 'object' ? back[k] === v : Object.entries(v).every(([q, list]) => { const a = back[k][q]; count += list.length; return a.length === list.length && list.every((x, i) => a[i] === (o.f32 && q !== 'index' ? Math.fround(x) : x)); })));
  if (!same) { bad++; console.log('DIFFERS', name); }
  console.log(name, count, 'numbers', same ? 'all equal' : '', (fs.statSync(path.join(ROOT, 'assets/models', name + '.json')).size / 1e6).toFixed(2) + ' MB json ->', (file.length / 1e6).toFixed(2) + ' MB, decoded in', ms.toFixed(0) + ' ms');
}
if (bad) process.exit(1);
