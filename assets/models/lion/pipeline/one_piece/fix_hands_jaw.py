"""bpy helpers used by game_build_lj.py:
 smooth_finger_weights(arm, hands): the v7 mitten hand had rigid finger segments (Fingers2 almost unweighted) ->
   torn, self-crossing fists; re-weights fingers and thumb with blended joints along each bone chain.
 blend_jaw_seam(lion): the lower jaw read as a pasted oval (darker rim + AO rim on the Jaw-weight boundary) ->
   blends colour / AO / normal across the seam on the mesh and writes the change back into the head textures."""
import bpy, numpy as np
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def smooth_finger_weights(arm, ob, b=0.010):
    me = ob.data; co = np.array([v.co[:] for v in me.vertices]); names = [g.name for g in ob.vertex_groups]
    gi = {n: i for i, n in enumerate(names)}
    for sd in ('L', 'R'):
        for n in ('Fingers1', 'Fingers2', 'Fingers3', 'Thumb1', 'Thumb2', 'Hand'):
            if n + '.' + sd not in gi: ob.vertex_groups.new(name=n + '.' + sd)
    names = [g.name for g in ob.vertex_groups]; gi = {n: i for i, n in enumerate(names)}
    B = {n: arm.data.bones[n] for n in names if n in arm.data.bones}
    nchg = 0
    for v in me.vertices:
        if not v.groups: continue
        dom = names[max(v.groups, key=lambda g: g.weight).group]
        sd = dom[-1]
        if not (dom.startswith('Hand') or dom.startswith('Fingers') or dom.startswith('Thumb')): continue
        p = np.array(v.co[:])
        t1 = B['Thumb1.' + sd]; th = np.array(t1.head_local); td = np.array(B['Thumb2.' + sd].tail_local) - th
        L = np.linalg.norm(td); td /= L; s_t = (p - th) @ td; r_t = np.linalg.norm((p - th) - s_t * td)
        if dom.startswith('Thumb') or (dom.startswith('Hand') and s_t > 0 and r_t < 0.022):
            L1 = t1.length
            a0 = ss(s_t, -b, b); a1 = ss(s_t, L1 - b, L1 + b)
            w = {'Hand.' + sd: 1 - a0, 'Thumb1.' + sd: a0 - a1, 'Thumb2.' + sd: a1}
        else:
            f1 = B['Fingers1.' + sd]; j0 = np.array(f1.head_local); fd = np.array(B['Fingers3.' + sd].tail_local) - j0; fl = np.linalg.norm(fd); fd /= fl
            s = (p - j0) @ fd
            if s < -0.02: continue
            l1 = f1.length; l2 = l1 + B['Fingers2.' + sd].length
            a0 = ss(s, -b, b); a1 = ss(s, l1 - b, l1 + b); a2 = ss(s, l2 - 0.8 * b, l2 + 0.8 * b)
            w = {'Hand.' + sd: 1 - a0, 'Fingers1.' + sd: a0 - a1, 'Fingers2.' + sd: a1 - a2, 'Fingers3.' + sd: a2}
        for g in list(v.groups):
            n = names[g.group]
            if n.startswith(('Hand', 'Fingers', 'Thumb')): ob.vertex_groups[g.group].remove([v.index])
        for n, x in w.items():
            if x > 1e-3: ob.vertex_groups[gi[n]].add([v.index], float(x), 'REPLACE')
        nchg += 1
    print('finger weights blended', nchg)

def _raster(img, tris_uv, vals, chans):
    R = img.size[0]; px = np.asarray(img.pixels[:], np.float32).reshape(R, R, 4)
    acc = np.zeros((R, R, len(chans)), np.float32); wsum = np.zeros((R, R), np.float32)
    for (a, b_, c), (va, vb, vc) in zip(tris_uv, vals):
        P = np.array([a, b_, c]) * R - 0.5
        x0, y0 = np.floor(P.min(0)).astype(int) - 1; x1, y1 = np.ceil(P.max(0)).astype(int) + 1
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, R - 1), min(y1, R - 1)
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        T = np.array([[P[0, 0] - P[2, 0], P[1, 0] - P[2, 0]], [P[0, 1] - P[2, 1], P[1, 1] - P[2, 1]]])
        if abs(np.linalg.det(T)) < 1e-9: continue
        Ti = np.linalg.inv(T); d = np.stack([X - P[2, 0], Y - P[2, 1]], -1) @ Ti.T
        l = np.concatenate([d, 1 - d.sum(-1, keepdims=True)], -1)
        inside = (l > -0.2).all(-1)   # a little past the edge too (bilinear sampling, bake margin)
        lc = np.clip(l, 0, 1); lc /= lc.sum(-1, keepdims=True)
        val = lc[..., 0:1] * va + lc[..., 1:2] * vb + lc[..., 2:3] * vc
        acc[Y[inside], X[inside]] += val[inside]; wsum[Y[inside], X[inside]] += 1
    m = wsum > 0; d = np.zeros_like(acc); d[m] = acc[m] / wsum[m, None]
    for k, ch in enumerate(chans): px[..., ch] = np.clip(px[..., ch] + d[..., k], 0, 1)
    img.pixels.foreach_set(px.ravel()); return int(m.sum())

def blend_jaw_seam(ob, img_col, img_orm, img_nrm, rings=4, iters=12):
    me = ob.data; gi = {g.name: g.index for g in ob.vertex_groups}; nv = len(me.vertices)
    wj = np.zeros(nv)
    for v in me.vertices:
        for g in v.groups:
            if g.group == gi['Jaw']: wj[v.index] = g.weight
    E = np.array([e.vertices[:] for e in me.edges])
    def nbmean(x, mask=None):
        a = np.zeros_like(x); c = np.zeros(len(x))
        np.add.at(a, E[:, 0], x[E[:, 1]]); np.add.at(a, E[:, 1], x[E[:, 0]]); np.add.at(c, E[:, 0], 1); np.add.at(c, E[:, 1], 1)
        return a / np.maximum(c, 1)[:, None] if x.ndim == 2 else a / np.maximum(c, 1)
    li_head = [i for i, m in enumerate(me.materials) if m and m.name != 'mouth']
    headv = np.zeros(nv, bool)
    for p in me.polygons:
        if p.material_index in li_head: headv[list(p.vertices)] = True
    seam = (wj > 0.03) & (wj < 0.97) & headv
    band = seam.astype(float)
    for _ in range(rings): band = np.maximum(band, nbmean(band) * 0.85)
    band = np.clip(band * 1.2, 0, 1) * headv
    # per-vertex texture values (mean over the vertex's loops)
    R = img_col.size[0]; col = np.asarray(img_col.pixels[:], np.float32).reshape(R, R, 4)
    orm = np.asarray(img_orm.pixels[:], np.float32).reshape(R, R, 4); nrm = np.asarray(img_nrm.pixels[:], np.float32).reshape(R, R, 4)
    uv = me.uv_layers.active.data; vc = np.zeros((nv, 3)); va = np.zeros((nv, 1)); vn = np.zeros((nv, 3)); cnt = np.zeros(nv)
    for p in me.polygons:
        if p.material_index not in li_head: continue
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index
            u, v = uv[li].uv; x = min(R - 1, max(0, int(u * R))); y = min(R - 1, max(0, int(v * R)))
            vc[vi] += col[y, x, :3]; va[vi] += orm[y, x, 0]; vn[vi] += nrm[y, x, :3]; cnt[vi] += 1
    m = cnt > 0; vc[m] /= cnt[m, None]; va[m] /= cnt[m, None]; vn[m] /= cnt[m, None]
    sc_ = vc.copy(); sa = va.copy()
    for _ in range(iters):
        sc_ = np.where(band[:, None] > 0, 0.5 * sc_ + 0.5 * nbmean(sc_), sc_)
        sa = np.where(band[:, None] > 0, 0.5 * sa + 0.5 * nbmean(sa), sa)
    outside_ao = np.percentile(va[m & (band == 0) & (wj < 0.03)], 60)
    dcol = (sc_ - vc) * band[:, None]
    dao = (np.maximum(sa, outside_ao) - va) * band[:, None]
    dn = (np.array([0.5, 0.5, 1.0]) - vn) * (0.6 * band)[:, None]
    tris = []; vals_c = []; vals_a = []; vals_n = []
    me.calc_loop_triangles()
    for lt in me.loop_triangles:
        if lt.material_index not in li_head: continue
        vs = lt.vertices
        if band[list(vs)].max() <= 0.01: continue
        tris.append([tuple(uv[l].uv) for l in lt.loops])
        vals_c.append([dcol[i] for i in vs]); vals_a.append([dao[i] for i in vs]); vals_n.append([dn[i] for i in vs])
    n1 = _raster(img_col, tris, vals_c, (0, 1, 2)); _raster(img_orm, tris, vals_a, (0,)); _raster(img_nrm, tris, vals_n, (0, 1, 2))
    print('jaw seam blended: seam verts', int(seam.sum()), 'band verts', int((band > 0.01).sum()), 'texels', n1)

def blend_chin(ob, img_col, img_orm, width=0.02, tuck=1.0, img_nrm=None):
    """The chin is a separate floating shell (Jaw-weighted island): its free rim read as a pasted oval.
    Rim ring is pulled onto the face behind it (all shape keys alike) and its colour/AO fade into the fur
    behind it over `width` metres."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import dijkstra
    me = ob.data; gi = {g.name: g.index for g in ob.vertex_groups}; nv = len(me.vertices)
    wj = np.zeros(nv)
    for v in me.vertices:
        for g in v.groups:
            if g.group == gi['Jaw']: wj[v.index] = g.weight
    co = np.array([v.co[:] for v in me.vertices])
    li_head = [i for i, m in enumerate(me.materials) if m and m.name != 'mouth']
    shellf = [p for p in me.polygons if p.material_index in li_head and wj[list(p.vertices)].min() > 0.7]
    sv = np.zeros(nv, bool)
    for p in shellf: sv[list(p.vertices)] = True
    ecount = {}
    for p in shellf:
        for ek in p.edge_keys: ecount[ek] = ecount.get(ek, 0) + 1
    bnd = np.zeros(nv, bool)
    for (a, b), c in ecount.items():
        if c == 1: bnd[a] = bnd[b] = True
    E = np.array([ek for ek in ecount]); L = np.linalg.norm(co[E[:, 0]] - co[E[:, 1]], axis=1)
    G = coo_matrix((np.r_[L, L], (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(nv, nv)).tocsr()
    d = dijkstra(G, indices=np.nonzero(bnd)[0], min_only=True)
    f = (1 - ss(d, 0.0, width)) * sv; f[~np.isfinite(d)] = 0
    nr = np.array([v.normal[:] for v in me.vertices])
    fn = np.maximum(ss(-nr[:, 2], 0.15, 0.65), ss(np.abs(nr[:, 0]), 0.5, 0.85)) * sv   # underside and sides of the chin -> fur
    f = np.maximum(f, fn)
    E2 = np.array([e.vertices[:] for e in me.edges])
    for _ in range(3):
        a_ = np.zeros(nv); c_ = np.zeros(nv); np.add.at(a_, E2[:, 0], f[E2[:, 1]]); np.add.at(a_, E2[:, 1], f[E2[:, 0]]); np.add.at(c_, E2[:, 0], 1); np.add.at(c_, E2[:, 1], 1)
        f = np.where(sv, 0.5 * f + 0.5 * a_ / np.maximum(c_, 1), f)
    other = [p for p in me.polygons if p.material_index in li_head and wj[list(p.vertices)].min() <= 0.7 and wj[list(p.vertices)].max() < 0.7]
    bvh = BVHTree.FromPolygons(co.tolist(), [list(p.vertices) for p in other])
    ov = np.zeros(nv, bool)
    for p in other: ov[list(p.vertices)] = True
    oidx = np.nonzero(ov)[0]
    from scipy.spatial import cKDTree
    kd = cKDTree(co[oidx])
    # geometry: pull the rim onto the face behind it
    ft = (1 - ss(d, 0.0, width)) * sv; ft[~np.isfinite(d)] = 0
    delta = np.zeros((nv, 3)); idx = np.nonzero(f > 0.01)[0]
    for i in np.nonzero(ft > 0.01)[0]:
        q, n, _, dd = bvh.find_nearest(Vector(co[i]))
        if q is None: continue
        dv = (np.array(q) - co[i]) * ft[i] * tuck; ln = np.linalg.norm(dv)
        if ln > 0.02: dv *= 0.02 / ln
        delta[i] = dv
    # sink the chin's sides/underside into the mane behind it so its outline is covered by fur, not a hard oval
    nsink = 0
    for i in np.nonzero(fn > 0.05)[0]:
        h = bvh.ray_cast(Vector(co[i] + nr[i] * 0.001), Vector(-nr[i]), 0.035)
        if h[0] is None: continue
        dv = (np.array(h[0]) + np.array(nr[i]) * -0.002 - co[i]) * fn[i]
        if np.linalg.norm(dv) > np.linalg.norm(delta[i]): delta[i] = dv; nsink += 1
    print('chin verts sunk into the mane', nsink)
    if me.shape_keys:
        for kb in me.shape_keys.key_blocks:
            kc = np.zeros(nv * 3); kb.data.foreach_get('co', kc); kb.data.foreach_set('co', (kc.reshape(-1, 3) + delta).ravel())
    me.vertices.foreach_set('co', (co + delta).ravel()); me.update()
    # texture: fade the rim into the colour of the fur right behind it
    R = img_col.size[0]; col = np.asarray(img_col.pixels[:], np.float32).reshape(R, R, 4); orm = np.asarray(img_orm.pixels[:], np.float32).reshape(R, R, 4)
    uv = me.uv_layers.active.data; vc = np.zeros((nv, 3)); va = np.zeros((nv, 1)); cnt = np.zeros(nv)
    for p in me.polygons:
        if p.material_index not in li_head: continue
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index; u, v = uv[li].uv; x = min(R - 1, max(0, int(u * R))); y = min(R - 1, max(0, int(v * R)))
            vc[vi] += col[y, x, :3]; va[vi] += orm[y, x, 0]; cnt[vi] += 1
    m = cnt > 0; vc[m] /= cnt[m, None]; va[m] /= cnt[m, None]
    _, nn = kd.query(co[idx], k=6)
    tgt = np.zeros((nv, 3)); tga = np.zeros((nv, 1))
    zmin = co[sv, 2].min(); cy = co[sv, 1].mean()
    zmax = co[sv, 2].max(); under = m & ov & (co[:, 2] > zmin) & (co[:, 2] < zmax) & (np.abs(co[:, 0]) > 0.075) & (np.abs(co[:, 0]) < 0.15) & (co[:, 1] < cy + 0.04)   # front mane beside the chin
    mane = np.median(vc[under], 0); mao = np.median(va[under], 0)
    loc = vc.copy(); Es = E
    for _ in range(6):
        a_ = np.zeros_like(loc); c_ = np.zeros(nv); np.add.at(a_, Es[:, 0], loc[Es[:, 1]]); np.add.at(a_, Es[:, 1], loc[Es[:, 0]]); np.add.at(c_, Es[:, 0], 1); np.add.at(c_, Es[:, 1], 1)
        loc = np.where(sv[:, None], 0.5 * loc + 0.5 * a_ / np.maximum(c_, 1)[:, None], loc)
    tgt[idx] = vc[idx] + (mane[None] - loc[idx]); tga[idx] = np.maximum(va[idx], mao)
    print('chin -> mane colour', np.round(mane, 3), 'from', int(under.sum()))
    dcol = (tgt - vc) * (0.9 * f)[:, None]; dao = (tga - va) * f[:, None]
    tris = []; vals_c = []; vals_a = []
    me.calc_loop_triangles()
    for lt in me.loop_triangles:
        if lt.material_index not in li_head: continue
        vs = list(lt.vertices)
        if f[vs].max() <= 0.01: continue
        tris.append([tuple(uv[l].uv) for l in lt.loops]); vals_c.append([dcol[i] for i in vs]); vals_a.append([dao[i] for i in vs])
    n1 = _raster(img_col, tris, vals_c, (0, 1, 2)); _raster(img_orm, tris, vals_a, (0,))
    if img_nrm is not None:
        Rn = img_nrm.size[0]; nm = np.asarray(img_nrm.pixels[:], np.float32).reshape(Rn, Rn, 4); vn = np.zeros((nv, 3)); cn = np.zeros(nv)
        for p in me.polygons:
            if p.material_index not in li_head or not sv[list(p.vertices)].any(): continue
            for li in p.loop_indices:
                vi = me.loops[li].vertex_index; u, v = uv[li].uv; vn[vi] += nm[min(Rn - 1, int(v * Rn)), min(Rn - 1, int(u * Rn)), :3]; cn[vi] += 1
        vn[cn > 0] /= cn[cn > 0, None]; g = np.clip(f * 1.5, 0, 1) * sv
        dn = (np.array([0.5, 0.5, 1.0]) - vn) * g[:, None] * (cn > 0)[:, None]
        _raster(img_nrm, tris, [[dn[i] for i in lt_] for lt_ in [list(lt.vertices) for lt in me.loop_triangles if lt.material_index in li_head and f[list(lt.vertices)].max() > 0.01]], (0, 1, 2))
    print('chin shell faces', len(shellf), 'rim verts', int(bnd.sum()), 'faded verts', len(idx), 'max tuck', round(float(np.linalg.norm(delta, axis=1).max()), 4), 'texels', n1)
