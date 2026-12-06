# UV-space rasteriser: per-texel object position + normal for the faces of one material (rest pose, Blender coords)
import numpy as np
def raster(me, mat_index, R):
    me.calc_loop_triangles()
    P = np.array([v.co[:] for v in me.vertices]); Nv = np.array([v.normal[:] for v in me.vertices])
    uv = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    pos = np.zeros((R, R, 3)); nrm = np.zeros((R, R, 3)); cov = np.zeros((R, R), bool)
    for lt in me.loop_triangles:
        if lt.material_index != mat_index: continue
        t = np.array(lt.loops); vi = np.array(lt.vertices)
        q = uv[t] * R - 0.5
        x0, y0 = np.floor(q.min(0)).astype(int); x1, y1 = np.ceil(q.max(0)).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, R - 1), min(y1, R - 1)
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        a, b, c = q; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-12: continue
        w0 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / d
        w1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / d
        w2 = 1 - w0 - w1; m = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
        if not m.any(): continue
        W = np.stack([w0[m], w1[m], w2[m]], 1)
        pos[ys[m], xs[m]] = W @ P[vi]; nrm[ys[m], xs[m]] = W @ Nv[vi]; cov[ys[m], xs[m]] = True
    # dilate a few texels so bilinear lookups at seams see data
    for _ in range(4):
        sh = [(1, 0), (-1, 0), (0, 1), (0, -1)]; nc = cov.copy()
        for dy, dx in sh:
            s = np.roll(np.roll(cov, dy, 0), dx, 1) & ~nc
            pos[s] = np.roll(np.roll(pos, dy, 0), dx, 1)[s]; nrm[s] = np.roll(np.roll(nrm, dy, 0), dx, 1)[s]; nc |= s
        cov = nc
    nrm /= np.maximum(np.linalg.norm(nrm, axis=-1, keepdims=True), 1e-6)
    return pos, nrm, cov  # row 0 = uv v 0 (bottom of image)
