/* The same result as three.js r128, without small objects per triangle: smooth normals for plain float geometry. Fighters,
 * clothes, the town and loaded models all go through it. Anything unusual (interleaved, quantised) still uses three's own. */
(() => {
  const proto = THREE.BufferGeometry.prototype, original = proto.computeVertexNormals;
  const plain = a => a && a.isBufferAttribute && !a.isInterleavedBufferAttribute && a.itemSize === 3 && !a.normalized && a.array instanceof Float32Array;
  proto.computeVertexNormals = function () {
    const P = this.attributes.position, had = this.attributes.normal, index = this.index;
    if (!plain(P) || (had && (!plain(had) || had.count !== P.count)) || (index && !ArrayBuffer.isView(index.array))) return original.call(this);
    const p = P.array, N = had || new THREE.BufferAttribute(new Float32Array(P.count * 3), 3), n = N.array, idx = index ? index.array : null, m = index ? index.count : P.count;
    if (had) n.fill(0); else this.setAttribute('normal', N);
    if (idx) for (let t = 0; t + 2 < m; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, bx = p[b], by = p[b + 1], bz = p[b + 2], ux = p[c] - bx, uy = p[c + 1] - by, uz = p[c + 2] - bz, vx = p[a] - bx, vy = p[a + 1] - by, vz = p[a + 2] - bz;
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      if (a === b || b === c || a === c) continue; // a triangle without area adds nothing
      n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
    } else for (let a = 0; a + 8 < m * 3; a += 9) {
      const b = a + 3, c = a + 6, bx = p[b], by = p[b + 1], bz = p[b + 2], ux = p[c] - bx, uy = p[c + 1] - by, uz = p[c + 2] - bz, vx = p[a] - bx, vy = p[a + 1] - by, vz = p[a + 2] - bz;
      n[a] = n[b] = n[c] = uy * vz - uz * vy; n[a + 1] = n[b + 1] = n[c + 1] = uz * vx - ux * vz; n[a + 2] = n[b + 2] = n[c + 2] = ux * vy - uy * vx;
    }
    for (let i = 0; i < n.length; i += 3) { const x = n[i], y = n[i + 1], z = n[i + 2], s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); n[i] = x * s; n[i + 1] = y * s; n[i + 2] = z * s; }
    N.needsUpdate = true;
  };
})();
