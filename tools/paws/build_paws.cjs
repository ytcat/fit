#!/usr/bin/env node
// Bakes every paw shape of adventure/story/paws.js into assets/characters/paws/<species>-<bare|wraps>.bin.gz, so no phone
// has to work the shapes out (0.4-0.8 s of blocked page per shape on a fast desktop). Run again after any change to the shapes,
// looks or budgets in paws.js:   node tools/paws/build_paws.cjs [--check]
// --check: builds and compares with the files, writes nothing (tests/paws-baked.test.cjs samples the same thing quickly).
// File (little endian): u32 header length, JSON header { v, species, wraps, shapes: { <shape>: { full, lod } } }, then the streams.
// A part: n vertices, m index values, o offset of its streams, lo / hi of the positions, stats. Streams in order, each 2-byte
// aligned: positions u16 x3 (lo..hi, error under 3 um), normals i16 x3 (/2047), index u16 (difference to the value before),
// base u8 x3 (square root), palm weight u8, streak u8 (/170), gloss u8.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), ROOT = path.join(__dirname, '..', '..');
global.THREE = require(path.join(ROOT, 'assets/vendor/three.min.js')); const Paws = require(path.join(ROOT, 'adventure/story/paws.js'));
function encode(d) {
  const n = d.pos.length / 3, m = d.idx.length, lo = [9, 9, 9], hi = [-9, -9, -9]; if (n > 65535) throw Error('too many vertices');
  for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], d.pos[i]); hi[i % 3] = Math.max(hi[i % 3], d.pos[i]); }
  const size = n * 12 + m * 2 + n * 6 + (n & 1) * 6, b = Buffer.alloc(size), u16 = v => (v < 0 ? 0 : v > 65535 ? 65535 : Math.round(v)), u8 = v => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v)); let o = 0;
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++, o += 2) b.writeUInt16LE(u16((d.pos[i * 3 + k] - lo[k]) / (hi[k] - lo[k]) * 65535), o);
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++, o += 2) b.writeInt16LE(Math.round(d.nor[i * 3 + k] * 2047), o);
  for (let i = 0, last = 0; i < m; i++, o += 2) { b.writeUInt16LE((d.idx[i] - last) & 65535, o); last = d.idx[i]; }
  const pad = () => { o += o & 1; };
  for (let k = 0; k < 3; k++) { for (let i = 0; i < n; i++) b[o++] = u8(Math.sqrt(Math.max(0, d.base[i * 3 + k])) * 255); pad(); }
  for (let i = 0; i < n; i++) b[o++] = u8(d.coatW[i] * 255); pad();
  for (let i = 0; i < n; i++) { if (d.streak[i * 3] !== d.streak[i * 3 + 1] || d.streak[i * 3] !== d.streak[i * 3 + 2] || d.streak[i * 3] > 1.5) throw Error('streak'); b[o++] = u8(d.streak[i * 3] * 170); } pad();
  for (let i = 0; i < n; i++) b[o++] = u8(d.gloss[i] * 255); pad();
  if (o !== size) throw Error('size ' + o + ' ' + size); return { part: { n, m, lo, hi, nSkin: d.nSkin, claws: d.claws, stats: { ...d.stats, ms: undefined } }, b };
}
const dir = path.join(ROOT, 'assets/characters/paws'), check = process.argv.includes('--check'); let total = 0, bad = 0; fs.mkdirSync(dir, { recursive: true });
for (const species of Paws.species) for (const wraps of [false, true]) {
  const head = { v: 1, species, wraps, shapes: {} }, body = []; let off = 0;
  for (const shape of Paws.shapes) { const d = Paws.build(species, shape, 'L', { wraps }), s = head.shapes[shape] = {}; for (const [k, x] of [['full', d], ['lod', d.lod]]) { const { part, b } = encode(x); part.o = off; off += b.length; s[k] = part; body.push(b); } }
  let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]); const len = Buffer.alloc(4); len.writeUInt32LE(h.length);
  const gz = zlib.gzipSync(Buffer.concat([len, h, ...body]), { level: 9 }), f = path.join(dir, species + (wraps ? '-wraps' : '-bare') + '.bin.gz'); total += gz.length;
  if (check) { const same = fs.existsSync(f) && zlib.gunzipSync(fs.readFileSync(f)).equals(zlib.gunzipSync(gz)); if (!same) { bad++; console.log('differs', path.basename(f)); } }
  else { fs.writeFileSync(f, gz); console.log(path.basename(f), (off / 1024).toFixed(0) + ' KB raw', (gz.length / 1024).toFixed(0) + ' KB'); }
}
console.log('total', (total / 1048576).toFixed(2) + ' MB'); if (bad) process.exit(1);
