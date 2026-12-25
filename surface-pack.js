/* The fighters' skins and the ring equipment as packed numbers (assets/models/*.bin.gz, made by tools/surfaces/pack_surfaces.cjs
 * from the .json files beside them, which stay the source). 17 MB of JSON text held the page while it was read and parsed and
 * was a 5 MB download at best; the same numbers packed are smaller and open in a few milliseconds.
 *   SurfacePack.url(jsonUrl) -> the packed file's address, or the .json itself where a browser cannot unpack gzip
 *   SurfacePack.read(response) -> Promise of the same object as response.json(): every number exactly equal (skins as Float64Array
 *     and equipment as Float32Array, the index as Uint16Array instead of plain lists).
 * File (little endian, gzip): u32 header length, JSON header { v, meta, parts: [{ at: ['body', 'position'], n, stride, digits, bytes,
 * f32 }] }, then every part: per component, the difference of each whole number (value * 10^digits) to the one before, zigzag, low
 * bytes first, one plane of n / stride bytes after the other. */
((root) => {
  const can = () => typeof DecompressionStream === 'function' && typeof Response === 'function';
  // written out in full: the page builders look for file names in the code
  const PACKS = {
    './assets/models/coach-surface-v2.json': './assets/models/coach-surface-v2.bin.gz?v=1',
    './assets/models/rabbit-surface-r78.json': './assets/models/rabbit-surface-r78.bin.gz?v=1',
    './assets/models/equipment-surfaces-r76.json': './assets/models/equipment-surfaces-r76.bin.gz?v=1'
  };
  const url = u => can() && PACKS[String(u).split('?')[0]] || u;
  function decode(buffer) {
    const all = new Uint8Array(buffer), len = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + len)));
    if (head.v !== 1) throw Error('surface pack version');
    const out = { ...head.meta }; let o = 4 + len;
    for (const p of head.parts) {
      const { n, stride, bytes } = p, m = n / stride, scale = 10 ** p.digits, a = p.digits ? p.f32 ? new Float32Array(n) : new Float64Array(n) : new Uint16Array(n);
      for (let k = 0; k < stride; k++, o += m * bytes) {
        const A = all.subarray(o, o + m), B = all.subarray(o + m, o + 2 * m), C = bytes > 2 ? all.subarray(o + 2 * m, o + 3 * m) : null; let v = 0;
        if (C) for (let i = 0, j = k; i < m; i++, j += stride) { const z = A[i] | B[i] << 8 | C[i] << 16; v += (z >>> 1) ^ -(z & 1); a[j] = v / scale; }
        else for (let i = 0, j = k; i < m; i++, j += stride) { const z = A[i] | B[i] << 8; v += (z >>> 1) ^ -(z & 1); a[j] = v / scale; }
      }
      (out[p.at[0]] ||= {})[p.at[1]] = a;
    }
    if (o !== all.length) throw Error('surface pack length');
    return out;
  }
  async function read(response) {
    const b = await response.arrayBuffer(), u = new Uint8Array(b);
    if (u[0] !== 0x1f || u[1] !== 0x8b) return decode(b); // a server may have unpacked it already
    return decode(await new Response(new Response(u).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  root.SurfacePack = { url, urls: Object.values(PACKS), read, decode, packed: u => /\.bin\.gz(\?|$)/.test(u) };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SurfacePack;
})(typeof window !== 'undefined' ? window : globalThis);
