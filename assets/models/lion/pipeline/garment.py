"""Cut garments: lofted tubes fitted around the convex outline of the body, so cloth hangs straight between the
high points instead of copying the muscles.  Used by dress.py."""
import bpy, numpy as np
from scipy.spatial import ConvexHull, cKDTree
from scipy.ndimage import gaussian_filter1d, gaussian_filter

NT = 48


EXTRA = []          # other skinned objects that are part of the body surface (e.g. shorts that were split off it)


def body_arrays(body):
    names = [g.name for g in body.vertex_groups]; Ps = []; Ws = []
    for ob in [body] + EXTRA:
        me = ob.data; n = len(me.vertices); loc = [g.name for g in ob.vertex_groups]
        Wo = np.zeros((n, len(names)), np.float32)
        for v in me.vertices:
            for g in v.groups:
                if loc[g.group] in names:
                    Wo[v.index, names.index(loc[g.group])] = g.weight
        Ps.append(np.array([v.co[:] for v in me.vertices])); Ws.append(Wo)
    P = np.concatenate(Ps); Wm = np.concatenate(Ws)
    def ws(*pre):
        idx = [i for i, nm in enumerate(names) if any(nm.startswith(p) for p in pre)]
        return Wm[:, idx].sum(1)
    return P, Wm, names, ws


def hull_r(pts, c, th):
    """radius of the convex outline of pts (2d) seen from c along the angles th"""
    if len(pts) < 4:
        return np.full(len(th), np.nan)
    try:
        H = pts[ConvexHull(pts).vertices] - c
    except Exception:
        return np.full(len(th), np.nan)
    A = H; B = np.roll(H, -1, 0); d = np.stack([np.cos(th), np.sin(th)], 1); r = np.full(len(th), np.nan)
    for a, b in zip(A, B):
        e = b - a; den = d[:, 0] * e[1] - d[:, 1] * e[0]
        with np.errstate(divide='ignore', invalid='ignore'):
            t = (a[0] * e[1] - a[1] * e[0]) / den; s = (a[0] * d[:, 1] - a[1] * d[:, 0]) / den
        ok = (t > 0) & (s >= -1e-6) & (s <= 1 + 1e-6)
        r = np.where(ok & (np.isnan(r) | (t > r)), t, r)
    return r


def fill(R):
    """fill missing rows / cells from neighbours"""
    R = R.copy()
    for j in range(R.shape[1]):
        col = R[:, j]; ok = ~np.isnan(col)
        if ok.any():
            R[:, j] = np.interp(np.arange(len(col)), np.nonzero(ok)[0], col[ok])
    return R


def fit(R0, margin, sz, st):
    """smooth outline that never comes closer to the body than `margin`"""
    R = R0 + margin
    S = gaussian_filter(R, (sz, st), mode=('nearest', 'wrap'))
    for _ in range(6):
        S = np.maximum(S, R); S = gaussian_filter(S, (sz * 0.5, st * 0.5), mode=('nearest', 'wrap'))
    return np.maximum(S, R - 0.004)


def loft(name, rings, material, closed=True, vflip=False, uscale=1.0, vscale=1.0):
    rings = np.asarray(rings); nr_, nt, _ = rings.shape; verts = rings.reshape(-1, 3).tolist(); faces = []
    for i in range(nr_ - 1):
        for j in range(nt if closed else nt - 1):
            a = i * nt + j; b = i * nt + (j + 1) % nt; faces.append((a, b, b + nt, a + nt))
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); m.update()
    ul = m.uv_layers.new(name='UVMap')
    seg = np.linalg.norm(np.diff(rings, axis=0), axis=2).mean(1); vv = np.r_[0, np.cumsum(seg)]
    per = np.linalg.norm(rings - np.roll(rings, -1, 1), axis=2).sum(1).mean()
    for p in m.polygons:
        i = p.vertices[0] // nt; j = p.vertices[0] % nt
        uvq = [(j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1)]
        for li, (jj, ii) in zip(p.loop_indices, uvq):
            ul.data[li].uv = (jj / nt * per * uscale, vv[ii] * vscale)
        p.use_smooth = True
    ob = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(ob); m.materials.append(material)
    return ob


def recalc(ob):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(ob.data); bm.free(); ob.data.update()


def skin(ob, arm, P, Wm, names, sub, allow, k=8, smooth=6):
    """weights from the nearest body surface inside `sub`, restricted to the bones in `allow`, then smoothed over the cloth"""
    idx = np.nonzero(sub)[0]; tree = cKDTree(P[idx]); Q = np.array([v.co[:] for v in ob.data.vertices])
    d, nn = tree.query(Q, k=k); w = 1.0 / (d + 0.01) ** 2; w /= w.sum(1, keepdims=True)
    G = (Wm[idx][nn] * w[..., None]).sum(1)
    keep = np.array([any(nm.startswith(a) for a in allow) for nm in names]); G[:, ~keep] = 0
    E = np.array([e.vertices[:] for e in ob.data.edges]); cnt = np.zeros(len(Q)); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1); cnt = np.maximum(cnt, 1)[:, None]
    for _ in range(smooth):
        acc = np.zeros_like(G); np.add.at(acc, E[:, 0], G[E[:, 1]]); np.add.at(acc, E[:, 1], G[E[:, 0]]); G = 0.5 * G + 0.5 * acc / cnt
    G /= np.maximum(G.sum(1, keepdims=True), 1e-6)
    for g in list(ob.vertex_groups):
        ob.vertex_groups.remove(g)
    for bi, nm in enumerate(names):
        if keep[bi] and G[:, bi].max() > 0.01 and nm in arm.data.bones:
            vg = ob.vertex_groups.new(name=nm)
            for vi in np.nonzero(G[:, bi] > 0.01)[0]:
                vg.add([int(vi)], float(G[vi, bi]), 'REPLACE')
    ob.parent = arm
    if not any(m.type == 'ARMATURE' for m in ob.modifiers):
        ob.modifiers.new('Armature', 'ARMATURE').object = arm


def thicken(ob, t=0.005):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    sm = ob.modifiers.new('s', 'SOLIDIFY'); sm.thickness = t; sm.offset = -1; sm.use_rim = True; sm.use_rim_only = True
    bpy.ops.object.modifier_apply(modifier='s')


def join(a, b):
    bpy.ops.object.select_all(action='DESELECT'); b.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.join()


def torso_rings(P, sel_fn, z0, z1, n, margin, sz=2.0, st=2.0):
    """horizontal rings around the convex outline of the selected body points; returns zs, centres, radii (n x NT)"""
    zs = np.linspace(z0, z1, n); th = np.linspace(0, 2 * np.pi, NT, endpoint=False); dz = abs(z1 - z0) / (n - 1) * 0.75 + 0.006
    C = np.zeros((n, 2)); R = np.full((n, NT), np.nan)
    for i, z in enumerate(zs):
        m = sel_fn(z) & (np.abs(P[:, 2] - z) < dz); q = P[m][:, :2]
        if len(q) < 6:
            C[i] = np.nan; continue
        C[i] = (q.min(0) + q.max(0)) / 2; C[i, 0] = 0.0
    ok = ~np.isnan(C[:, 1]); C[:, 1] = np.interp(np.arange(n), np.nonzero(ok)[0], C[ok, 1]); C[:, 0] = 0; C[:, 1] = gaussian_filter1d(C[:, 1], 2.0, mode='nearest')
    for i, z in enumerate(zs):
        m = sel_fn(z) & (np.abs(P[:, 2] - z) < dz); q = P[m][:, :2]
        if len(q) >= 6:
            R[i] = hull_r(q, C[i], th)
    R = fill(R); mg = margin(zs)[:, None] if callable(margin) else margin
    return zs, C, fit(R, mg, sz, st), th


def rings_xyz(zs, C, R, th):
    return np.stack([C[:, None, 0] + R * np.cos(th)[None], C[:, None, 1] + R * np.sin(th)[None], np.repeat(zs[:, None], len(th), 1)], -1)


def limb_rings(P, sub, path, n, margin, rmin=0.0, sz=1.5, st=3.0, ext=(0.0, 0.0)):
    """rings perpendicular to a bone path (list of points); radius = convex outline of the limb + margin"""
    path = np.asarray(path, float); seg = np.linalg.norm(np.diff(path, axis=0), axis=1); L = np.r_[0, np.cumsum(seg)]
    ts = np.linspace(-ext[0], L[-1] + ext[1], n)
    def at(t):
        t_ = np.clip(t, 0, L[-1]); k = min(np.searchsorted(L, t_, side='right') - 1, len(seg) - 1); d = (path[k + 1] - path[k]) / seg[k]
        return path[k] + d * (t - L[k]), d
    cen = np.array([at(t)[0] for t in ts]); dirs = np.array([at(t)[1] for t in ts]); dirs = gaussian_filter1d(dirs, 2.0, axis=0, mode='nearest'); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    th = np.linspace(0, 2 * np.pi, NT, endpoint=False); R = np.full((n, NT), np.nan); U = np.zeros((n, 3)); V = np.zeros((n, 3)); Q = P[sub]
    ref = np.array((0.0, -1.0, 0.0)); step = (ts[1] - ts[0]) * 0.75 + 0.004
    for i in range(n):
        d = dirs[i]; u = ref - d * ref.dot(d); u /= np.linalg.norm(u); v = np.cross(d, u); U[i] = u; V[i] = v
        rel = Q - cen[i]; h = rel @ d; m = np.abs(h) < step; q = np.stack([rel[m] @ u, rel[m] @ v], 1); q = q[np.linalg.norm(q, axis=1) < 0.30]
        if len(q) >= 6:
            R[i] = hull_r(q, np.zeros(2), th)
    R = fill(R); R = np.nan_to_num(R, nan=0.08); mg = margin(ts / L[-1])[:, None] if callable(margin) else margin
    R = np.maximum(fit(R, mg, sz, st), rmin)
    X = cen[:, None] + R[..., None] * (np.cos(th)[None, :, None] * U[:, None] + np.sin(th)[None, :, None] * V[:, None])
    return X, ts / L[-1]


def bone(arm, n):
    b = arm.data.bones[n]; return np.array(b.head_local[:]), np.array(b.tail_local[:])


def upper(arm, body, name, material, hem=1.03, neck=1.565, margin=0.028, cuff=0.90, open_front=False, rib=True, armz=None, hood=True, collar=0.0, scoop=0.0):
    """hoodie / jacket: straight body from the shoulders to the hem, set-in sleeves, ribbed hem and cuffs"""
    P, Wm, names, ws = body_arrays(body); armw = ws('UpperArm', 'Forearm', 'Hand', 'Fingers', 'Thumb'); headw = ws('Head', 'Jaw'); tailw = ws('Tail'); neckw = ws('Neck')
    sh, _ = bone(arm, 'UpperArm.L'); armz = armz or sh[2] - 0.10
    base = (tailw < 0.3) & (headw < 0.5)
    def sel(z):
        return base & ((armw < 0.3) | (P[:, 2] > armz)) & ((np.abs(P[:, 0]) < sh[0] + 0.02) | (P[:, 2] > armz))
    n = 44
    def mg(zs):
        return margin * np.ones_like(zs)
    zs, C, R, th = torso_rings(P, sel, hem, neck, n, mg, sz=3.2, st=2.4)
    # neck: from the top of the shoulders the cloth closes in to a round neckline
    zt = sh[2] + 0.045; nk = (P[:, 2] > neck - 0.03) & (P[:, 2] < neck + 0.03) & (ws('Neck', 'Chest', 'Spine') > 0.5)
    rn = max(0.105, float(np.percentile(np.linalg.norm(P[nk][:, :2] - C[-1], axis=1), 60)) if nk.sum() > 10 else 0.12) + 0.02
    for i in range(n):
        if zs[i] > zt:
            t = ((zs[i] - zt) / (neck - zt)); t = t * t * (3 - 2 * t); R[i] = R[i] * (1 - t) + np.minimum(R[i], rn * (1.0 + 0.25 * np.abs(np.cos(th)))) * t
    _, _, R2, _ = torso_rings(P, lambda z: base & ((armw < 0.3) | (P[:, 2] > armz + 0.04)), hem, neck, n, 0.016, sz=1.5, st=1.5)
    hi_ = zs > zt - 0.03; R[hi_] = np.maximum(R[hi_], R2[hi_]); R[hi_] = gaussian_filter(R[hi_], (0.8, 2.5), mode=('nearest', 'wrap'))
    # straight side seam: below the chest the body never narrows more than a gentle taper
    wid = R.max(1); k = int(np.argmax(zs > armz - 0.08)); floor = R[k] * 0.93
    for i in range(k):
        R[i] = np.maximum(R[i], floor * (0.95 if zs[i] > hem + 0.05 else 0.90 if rib else 0.95))
    R = gaussian_filter(R, (1.2, 1.0), mode=('nearest', 'wrap'))
    X = rings_xyz(zs, C, R, th)
    if scoop:                                                 # neckline: low in front, rising over the shoulders to the back of the neck
        wv = np.clip((1 + np.sin(th)) / 2 + 0.25 * np.abs(np.cos(th)), 0, 1) ** 0.7; X[..., 2] = np.minimum(X[..., 2], (neck - scoop + scoop * wv)[None])
    if collar:                                                # stand collar / rolled neck edge
        top = X[-1].copy(); cc = top.mean(0); X = np.concatenate([X, (cc + (top - cc) * 0.96 + (0, 0, collar * 0.5))[None], (cc + (top - cc) * 0.98 + (0, 0, collar))[None]])
    if open_front:                                            # jacket: open down the front, the two edges folded back a little
        j0 = int(np.argmin(np.abs(th - 1.5 * np.pi))); X = np.roll(X, -j0, axis=1); gap = 3
        Xo = X[:, gap:NT - gap + 1].copy(); cc = X.mean(1)
        for e, s in ((0, 1), (-1, -1)):
            Xo[:, e, 1] -= 0.012; Xo[:, e, 0] += s * 0.006
        Bd = loft(name, Xo, material, closed=False)
    else:
        Bd = loft(name, X, material)
    parts = []
    for S, sg in (('L', 1), ('R', -1)):
        a0, a1 = bone(arm, 'UpperArm.' + S); f0, f1 = bone(arm, 'Forearm.' + S)
        sub = (armw > 0.5) & (P[:, 0] * sg > 0)
        start = a0 + np.array((-sg * 0.11, 0, -0.035))
        end = f0 + (f1 - f0) * cuff
        def smg(t):
            return margin * (1.3 - 0.5 * np.minimum(t / 0.5, 1)) - (0.012 * np.exp(-((t - 1) / 0.05) ** 2) if rib else 0)
        Xs, t = limb_rings(P, sub, [start, a0 + (a1 - a0) * 0.15, a1, end], 30, smg, sz=3.0, st=4.0)
        # soft folds at the elbow and above the cuff
        cen = Xs.mean(1, keepdims=True); fold = 1 + 0.03 * np.exp(-((t - 0.60) / 0.07) ** 2) * (1 + np.sin(t * 140)) + (0.05 * np.exp(-((t - 0.90) / 0.05) ** 2) if rib else 0)
        Xs = cen + (Xs - cen) * fold[:, None, None]
        if sg < 0:
            Xs = Xs[:, ::-1]
        sl = loft('_sl' + S, Xs, material); recalc(sl); thicken(sl, 0.006)
        skin(sl, arm, P, Wm, names, (armw > 0.35) & (P[:, 0] * sg > 0), ['Shoulder', 'UpperArm', 'Forearm']); parts.append(sl)
    if hood:
        zc = neck - 0.045; ch = C[-4]; yb = ch[1] + R[-4].max() * 0.55; pts = []
        for i, a in enumerate(np.linspace(0, np.pi, 9)):
            rr = 0.105 * np.sin(a) + 0.012; zc_ = zc - 0.075 * np.cos(a) - 0.02; yc = yb + 0.045 * np.sin(a) + 0.03
            t2 = np.linspace(0, 2 * np.pi, 20, endpoint=False); pts.append(np.stack([1.55 * rr * np.cos(t2), yc + 0.50 * rr * np.sin(t2) + 0.02, zc_ + 0.25 * rr * np.sin(t2)], 1))
        join(Bd, loft('_hood', pts, material))
    recalc(Bd); thicken(Bd, 0.006)
    skin(Bd, arm, P, Wm, names, base & (ws('UpLeg', 'LowLeg', 'Foot') < 0.5) & (armw < 0.5), ['Hips', 'Spine', 'Chest', 'Neck', 'Shoulder'])
    for p in parts:
        join(Bd, p)
    return Bd


def trousers(arm, body, name, material, top=1.215, bot=0.13, margin=0.014, straight=0.92, cuffed=False, taper=1.0):
    """two legs cut straight from the hip to the ankle, meeting on the centre seam"""
    P, Wm, names, ws = body_arrays(body); armw = ws('UpperArm', 'Forearm', 'Hand', 'Fingers', 'Thumb'); tailw = ws('Tail')
    low = (armw < 0.2) & (tailw < 0.3) & (P[:, 2] < top + 0.06)
    knee = bone(arm, 'LowLeg.L')[0][2] + 0.06; zs = np.linspace(top, bot, 46); th = np.linspace(0, 2 * np.pi, NT, endpoint=False); dz = (top - bot) / 45 * 0.75 + 0.006
    Ob = None
    JJ = np.array([((np.abs(P[:, 0]) < 0.012) & low & (np.abs(P[:, 2] - z) < dz)).sum() > 3 for z in zs]); JJ[:int(np.nonzero(JJ)[0].max()) + 1] = True      # joined down to the crotch
    for S, sg in (('L', 1), ('R', -1)):
        C = np.zeros((len(zs), 2)); R = np.full((len(zs), NT), np.nan); Qs = []; J = []
        for i, z in enumerate(zs):
            m = low & (np.abs(P[:, 2] - z) < dz); q = P[m][:, :2].copy(); q[:, 0] *= sg
            inner = q[q[:, 0] <= 0.0]; q = q[q[:, 0] > 0]
            J.append(bool(JJ[i]))
            if J[-1] and len(inner) > 3:                              # still joined to the other leg here: close the outline on the centre plane
                q = np.r_[q, np.stack([np.zeros(len(inner)), inner[:, 1]], 1)]
            Qs.append(q); C[i] = (q.min(0) + q.max(0)) / 2 if len(q) >= 6 else np.nan
        for a in (0, 1):
            ok = ~np.isnan(C[:, a]); C[:, a] = gaussian_filter1d(np.interp(np.arange(len(zs)), np.nonzero(ok)[0], C[ok, a]), 1.5, mode='nearest')
        for i, q in enumerate(Qs):
            if len(q) >= 6:
                R[i] = hull_r(q, C[i], th)
        R0 = fill(R); R = fit(R0, margin, 1.6, 1.6)
        # straight cut: below the widest part of the thigh the leg keeps most of its width
        kmax = int(np.argmin(np.abs(zs - knee))); ref = R[kmax]
        for i in range(kmax, len(zs)):
            t = (i - kmax) / (len(zs) - 1 - kmax); R[i] = np.maximum(R[i], ref * (straight - (straight - straight * taper) * t) - 0.0)
        R = gaussian_filter(R, (2.0, 0.5), mode=('nearest', 'wrap'))
        if cuffed:
            R[-4:] *= np.array((0.97, 0.90, 0.84, 0.82))[:, None]
        R = np.maximum(gaussian_filter(R, (1.0, 1.0), mode=('nearest', 'wrap')), R0 + min(margin, 0.009))
        X = rings_xyz(zs, C, R, th); X0 = rings_xyz(zs, C, R0, th); X[..., 0] = np.where(X0[..., 0] < (np.where(np.array(J), 0.02, 0.0) + np.where(np.arange(len(zs)) < 7, 0.03, 0.0))[:, None], 0.0, np.maximum(X[..., 0], 0.0)) * sg
        if sg < 0:
            X = X[:, ::-1]
        ob = loft(name if Ob is None else '_leg', X, material)
        if Ob is None:
            Ob = ob
        else:
            join(Ob, ob)
    recalc(Ob); thicken(Ob, 0.005)
    skin(Ob, arm, P, Wm, names, low, ['Hips', 'Spine', 'UpLeg', 'LowLeg', 'Foot'])
    return Ob
