"""bpy: fit a generated garment mesh (Hunyuan3D-2mv from one reference picture) onto a rigged character.
The reference picture was made from an orthographic picture of the hand-built garment (proxy.py), so picture
pixels map straight to metres; the generated mesh is laid over that frame, warped (low frequency only, folds
kept) onto the hand-built garment, kept clear of the body, its end caps inside the body removed, then the
reference picture(s) are projected on as the texture.

fit.py cfg.json      keys: raw, ref, ref_back, frame (proxy json), body_blend, body (list), proxy (list), name, out, col,
                           tris, margin, leather (fill colour or null), rough, keep (optional python expr on P -> bool)
"""
import bpy, bmesh, sys, json, os, numpy as np, trimesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy import ndimage, sparse as sp
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
C = json.load(open(sys.argv[1])); FR = json.load(open(C['frame'])); cc = np.array(FR['c']); half = FR['half']
ss = lambda t, a, b: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
m = trimesh.load(C['raw'], force='mesh', process=False)
V = np.asarray(m.vertices, float); F = np.asarray(m.faces); V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
# biggest piece only
E = m.edges_unique; nc, lab = connected_components(sp.coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), shape=(len(V),) * 2), directed=False)
big = lab == np.argmax(np.bincount(lab)); idx = np.full(len(V), -1); idx[big] = np.arange(big.sum()); F = idx[F[big[F].all(1)]]; V = V[big]
# ---------- picture frame -> metres
ph = np.asarray(Image.open(C['ref']).convert('RGBA')).astype(np.float32) / 255; H_, W_ = ph.shape[:2]
ys, xs = np.nonzero(ph[..., 3] > 0.5); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
u = (V[:, 0] - V[:, 0].min()) / np.ptp(V[:, 0]); w = (V[:, 2] - V[:, 2].min()) / np.ptp(V[:, 2])
PX = x0 + u * (x1 - x0); PY = y1 - w * (y1 - y0)                       # picture coordinates of every vertex (kept through the warp)
sx = (x1 - x0) / W_ * 2 * half / np.ptp(V[:, 0]); sz = (y1 - y0) / H_ * 2 * half / np.ptp(V[:, 2])
X = cc[0] + (PX / W_ - 0.5) * 2 * half; Z = cc[2] + (0.5 - PY / H_) * 2 * half
Y = (V[:, 1] - V[:, 1].mean()) * 0.5 * (sx + sz)
P = np.stack([X, Y, Z], 1); print('generated mesh', len(V), 'verts', len(F), 'tris; scale x,z', round(sx, 3), round(sz, 3))

NOFIT = bool(C.get('no_fit'))
if NOFIT:
    P2, F2, PX2, PY2 = P, F, PX, PY
else:
    # ---------- body and hand-built garment at rest
    bpy.ops.wm.open_mainfile(filepath=C['body_blend']); arm = bpy.data.objects.get('Armature')
    if arm: arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    def soup(names, drop=()):
        Vs, Fs = [], []
        for n in names:
            ob = bpy.data.objects.get(n)
            if ob is None: continue
            gi = {g.index for g in ob.vertex_groups if g.name.startswith(tuple(drop))} if drop else set()
            bad = {v.index for v in ob.data.vertices if sum(g.weight for g in v.groups if g.group in gi) > 0.5} if gi else set()
            b = len(Vs); Vs += [(ob.matrix_world @ v.co)[:] for v in ob.data.vertices]; Fs += [[b + i for i in p.vertices] for p in ob.data.polygons if not (bad and any(i in bad for i in p.vertices))]
        return np.array(Vs), Fs
    BV, BF = soup(C['body'], C.get('body_drop', ()))
    if C.get('proxy_blend'):
        bpy.ops.wm.open_mainfile(filepath=C['proxy_blend']); a_ = bpy.data.objects.get('Armature')
        if a_: a_.data.pose_position = 'REST'
        bpy.context.view_layer.update()
    QV, QF = soup(C['proxy'])
    bvh = BVHTree.FromPolygons(BV.tolist(), BF); qvh = BVHTree.FromPolygons(QV.tolist(), QF)
    P[:, 1] += 0.5 * (QV[:, 1].min() + QV[:, 1].max()) - 0.5 * (P[:, 1].min() + P[:, 1].max())
    Ed = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
    A = sp.coo_matrix((np.ones(len(Ed) * 2), (np.r_[Ed[:, 0], Ed[:, 1]], np.r_[Ed[:, 1], Ed[:, 0]])), shape=(len(P),) * 2).tocsr()
    deg = np.asarray(A.sum(1)).ravel(); deg[deg == 0] = 1; Dinv = sp.diags(1 / deg); S = Dinv @ A
    def smooth(f, it, wgt=None):
        if wgt is None:
            for _ in range(it): f = 0.5 * f + 0.5 * (S @ f)
            return f
        num = f * wgt[:, None]; den = wgt.copy()
        for _ in range(it):
            num = 0.5 * num + 0.5 * (S @ num); den = 0.5 * den + 0.5 * (S @ den)
        return num / np.maximum(den, 1e-9)[:, None]
    def nearest(tree, P):
        L = np.zeros((len(P), 3)); N = np.zeros((len(P), 3)); D = np.zeros(len(P))
        for i, p in enumerate(P):
            loc, nor, k, d = tree.find_nearest(Vector(p))
            L[i] = loc; N[i] = nor; D[i] = d
        return L, N, D
    def vnormals(P):
        n = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        for k in range(3): np.add.at(n, F[:, k], fn)
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    # ---------- low-frequency warp onto the hand-built garment (the folds ride along)
    def lattice_field(P, d, wgt, cell, sig):
        """smooth 3D displacement field: weighted mean on a coarse grid, blurred, read back trilinearly"""
        lo = P.min(0) - 2 * cell; n = np.ceil((P.max(0) + 2 * cell - lo) / cell).astype(int) + 1; g = (P - lo) / cell; i0 = np.floor(g).astype(int); f = g - i0
        num = np.zeros((*n, 3)); den = np.zeros(n)
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    w8 = wgt * np.where(dx, f[:, 0], 1 - f[:, 0]) * np.where(dy, f[:, 1], 1 - f[:, 1]) * np.where(dz, f[:, 2], 1 - f[:, 2])
                    np.add.at(num, (i0[:, 0] + dx, i0[:, 1] + dy, i0[:, 2] + dz), d * w8[:, None]); np.add.at(den, (i0[:, 0] + dx, i0[:, 1] + dy, i0[:, 2] + dz), w8)
        num = ndimage.gaussian_filter(num, (sig, sig, sig, 0)); den = ndimage.gaussian_filter(den, sig); fld = num / np.maximum(den, 1e-9)[..., None]
        return np.stack([ndimage.map_coordinates(fld[..., c], g.T, order=1, mode='nearest') for c in range(3)], 1)
    for it, (cell, sig, reach) in enumerate(C.get('warp', ((0.08, 1.6, 0.25), (0.06, 1.4, 0.15), (0.05, 1.2, 0.10), (0.04, 1.2, 0.07)))):
        L, N, D = nearest(qvh, P); wgt = (D < reach).astype(float) * (1 - 0.8 * ss(D, reach * 0.5, reach)) + 1e-4
        P = P + 0.9 * lattice_field(P, L - P, wgt, cell, sig); print('warp', it, 'median gap to hand-built', np.median(D).round(4), 'p90', np.percentile(D, 90).round(4))
    # ---------- keep clear of the body; end caps that lie inside the body go
    MARG = C.get('margin', 0.008)
    OUT0 = C.get('out0', 0.0)
    def state(P):
        L, N, D = nearest(bvh, P); sd = ((P - L) * N).sum(1); out = (vnormals(P) * N).sum(1); return N, sd, out
    for it in range(6):
        N, sd, out = state(P); outer = (out > OUT0) | bool(C.get('push_all')); need = np.clip(MARG - sd, 0, 0.2) * outer
        if it < 3:      # whole regions move together first, so the folds are kept
            P = P + 1.25 * lattice_field(P, need[:, None] * N, outer.astype(float) + 1e-4, 0.03, 1.0)
        else:
            P = P + (0.7 * need[:, None] * N + 0.3 * smooth(need[:, None] * N, 4))
        print('push', it, 'outer verts under the margin', int((need > 0.002).sum()))
    if C.get('relax'):      # places where two layers of the garment were pressed into each other: melt the ragged ridge
        mk = eval(C['relax'], {'P': P, 'np': np, 'gn': vnormals(P)})
        for _ in range(C.get('relax_it', 80)):
            P[mk] = (0.5 * P + 0.5 * (S @ P))[mk]
        print('relaxed', int(mk.sum()), 'vertices', flush=True)
    N, sd, out = state(P)
    cap = ((sd < -0.004) & (out <= OUT0)) | (sd < -0.02)
    if C.get('keep'):
        cap |= ~eval(C['keep'], {'P': P, 'np': np})
    print('cap / inside vertices removed', int(cap.sum()), 'of', len(P), '; still closer than margin', int(((sd < MARG * 0.6) & ~cap).sum()))
    keepf = ~cap[F].any(1); F2 = F[keepf]
    # biggest pieces only (drop crumbs under 1.5 % of the faces)
    Ef = np.unique(np.sort(np.concatenate([F2[:, [0, 1]], F2[:, [1, 2]], F2[:, [2, 0]]]), 1), axis=0)
    nc, lab = connected_components(sp.coo_matrix((np.ones(len(Ef)), (Ef[:, 0], Ef[:, 1])), shape=(len(P),) * 2), directed=False)
    cnt = np.bincount(lab[F2[:, 0]], minlength=nc); F2 = F2[cnt[lab[F2[:, 0]]] > 0.015 * len(F2)]
    used = np.unique(F2); idx = np.full(len(P), -1); idx[used] = np.arange(len(used)); F2 = idx[F2]; P2 = P[used]; PX2 = PX[used]; PY2 = PY[used]
print('pieces kept', len(P2), len(F2), flush=True)
# ---------- object
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
me = bpy.data.meshes.new(C['name']); me.from_pydata(P2.tolist(), [], F2.tolist()); me.update()
ob = bpy.data.objects.new(C['name'], me); sc.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
# picture coordinates as a vertex attribute so they survive the decimation
la = me.attributes.new('pic', 'FLOAT_VECTOR', 'POINT'); la.data.foreach_set('vector', np.stack([PX2, PY2, np.zeros(len(PX2))], 1).ravel())
dm = ob.modifiers.new('d', 'DECIMATE'); dm.ratio = min(1.0, C.get('tris', 45000) / max(1, len(me.polygons))); bpy.ops.object.modifier_apply(modifier='d')
print('decimated', len(me.polygons), flush=True)
bm = bmesh.new(); bm.from_mesh(me)
for _ in range(4):
    ears = [f for f in bm.faces if sum(e.is_boundary for e in f.edges) >= 2]
    if not ears: break
    bmesh.ops.delete(bm, geom=ears, context='FACES')
print('ears done', flush=True)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
print('loose done', sum(e.is_boundary for e in bm.edges), flush=True)
for _ in range(12):
    new = {}
    for v in bm.verts:
        if v.is_boundary:
            nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb) == 2: new[v] = v.co * 0.5 + (nb[0].co + nb[1].co) * 0.25
    for v, c in new.items(): v.co = c
print('relaxed', flush=True)
bm.to_mesh(me); bm.free(); me.update()
for p in me.polygons: p.use_smooth = True
print('edges cleaned', flush=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=0.003); bpy.ops.object.mode_set(mode='OBJECT')
print('uv done', flush=True)
# ---------- texture: bake position / normal / picture coordinates into UV space, then sample the pictures
R_ = 2048; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
mat = bpy.data.materials.new(C['name'].lower()); mat.use_nodes = True; me.materials.append(mat); nt = mat.node_tree; nt.nodes.clear()
em = nt.nodes.new('ShaderNodeEmission'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0], outn.inputs['Surface'])
geo = nt.nodes.new('ShaderNodeNewGeometry'); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'pic'; tn = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tn
sc.render.bake.margin = 0; sc.render.bake.use_clear = True; maps = {}
for key, sock in (('pos', geo.outputs['Position']), ('nrm', geo.outputs['Normal']), ('pic', at.outputs['Vector'])):
    img = bpy.data.images.new(key, R_, R_, alpha=True, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; tn.image = img
    for l in list(nt.links):
        if l.to_node == em: nt.links.remove(l)
    nt.links.new(sock, em.inputs['Color'])
    bpy.ops.object.bake(type='EMIT'); a = np.empty(R_ * R_ * 4, np.float32); img.pixels.foreach_get(a); maps[key] = a.reshape(R_, R_, 4)
valid = maps['pos'][..., 3] > 0.5; nrm = maps['nrm'][..., :3]; pic = maps['pic'][..., :2]; pos = maps['pos'][..., :3]
from scipy.ndimage import map_coordinates
def samp(img, px, py):
    return np.stack([map_coordinates(img[..., c], [py, px], order=1, mode='nearest') for c in range(3)], -1)
def bleed(im):
    i = ndimage.distance_transform_edt(ndimage.binary_erosion(im[..., 3] > 0.5, iterations=3) == 0, return_distances=False, return_indices=True); return im[i[0], i[1]]
def tame(im):
    # the picture's broad studio highlights are flattened (the renderer adds its own); fine detail (zip, seams, grain) stays
    kn = C.get('knee')
    if kn:
        L = ndimage.gaussian_filter(im[..., :3].mean(-1), 9); im[..., :3] *= np.where(L > kn, (kn + (L - kn) * 0.3) / np.maximum(L, 1e-6), 1.0)[..., None]
    return im
ph = tame(bleed(ph)); front = samp(ph, pic[..., 0], pic[..., 1]); wf = ss(-nrm[..., 1], 0.10, 0.40)
if C.get('ref_back'):
    pb = np.asarray(Image.open(C['ref_back']).convert('RGBA')).astype(np.float32) / 255
    yb, xb = np.nonzero(pb[..., 3] > 0.5); bx0, bx1, by0, by1 = xb.min(), xb.max() + 1, yb.min(), yb.max() + 1
    # the back picture is seen from behind: x is mirrored; same garment box as the front one
    pb = tame(bleed(pb)); back = samp(pb, (W_ - pic[..., 0]) * pb.shape[1] / W_, pic[..., 1] * pb.shape[0] / H_); wb = ss(nrm[..., 1], 0.10, 0.40)
else:
    back = front; wb = ss(nrm[..., 1], 0.10, 0.40) * 0
# everything that faces neither picture: colour spread in 3D from the well-seen texels, plus grain
good = valid & ((wf > 0.9) | (wb > 0.9)); base = np.where(wf[..., None] >= wb[..., None], front, back)
gi = np.nonzero(good.ravel())[0]; rng = np.random.default_rng(3); gi = gi[rng.random(len(gi)) < min(1.0, 60000 / max(1, len(gi)))]
kd = cKDTree(pos.reshape(-1, 3)[gi]); side = valid & ((wf + wb) < 0.999); si = np.nonzero(side.ravel())[0]
dd, nn = kd.query(pos.reshape(-1, 3)[si], k=24); wk = 1 / (dd + 0.01) ** 2; fillc = (base.reshape(-1, 3)[gi][nn] * wk[..., None]).sum(1) / wk.sum(1, keepdims=True)
fill = np.zeros_like(front); fill.reshape(-1, 3)[si] = fillc
grain = ndimage.gaussian_filter(rng.random((R_, R_)).astype(np.float32), 1.0); grain = (grain - grain.mean()) / grain.std()
fill *= (1 + C.get('grain', 0.07) * grain[..., None])
wsd = np.clip(1 - wf - wb, 0, 1)[..., None]; col = front * wf[..., None] + back * wb[..., None] + fill * wsd
col /= np.maximum(wf[..., None] + wb[..., None] + wsd, 1e-6)
_i = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True); col = col[_i[0], _i[1]]
col = col ** C.get('gamma', 1.0) * C.get('gain', 1.0)
if C.get('cap'):       # studio highlights and specks from the picture read as printed on: the cloth keeps one colour, and of the picture only
    # the local shading (seams, stitching, small folds) limited to cap; the broad light and dark zones are divided out, specks are removed by a median
    _l = col.mean(-1); _vf = valid.astype(np.float32); _l = np.minimum(_l, ndimage.median_filter(_l, 11) * 1.06)
    _lb = ndimage.gaussian_filter(_l * _vf, 28) / np.maximum(ndimage.gaussian_filter(_vf, 28), 1e-3); _md = np.median(col[valid], 0)
    col = _md[None, None] * np.clip(_l / np.maximum(_lb, 1e-3), 2 - C['cap'] - 0.25, C['cap'])[..., None]
if C.get('grain_all'): # fine grain over the whole surface (leather)
    _g = ndimage.gaussian_filter(np.random.default_rng(5).random((R_, R_)).astype(np.float32), 0.8); _g = (_g - _g.mean()) / _g.std()
    _g2 = ndimage.gaussian_filter(np.random.default_rng(6).random((R_, R_)).astype(np.float32), 3.0); _g2 = (_g2 - _g2.mean()) / _g2.std()
    col = col * (1 + C['grain_all'] * (_g + 0.6 * _g2))[..., None]
if C.get('mono'):      # a one-colour garment: stray coloured texels (label, what showed inside the hood) take the cloth colour
    _mx = col.max(-1); _sat = (_mx - col.min(-1)) / np.maximum(_mx, 1e-3); _md = np.median(col[valid], 0); _t = _sat > 0.16
    col[_t] = _md * np.clip(col[_t].mean(-1, keepdims=True) / _md.mean(), 0.75, 1.15)
if C.get('even_back'):      # the generated back picture carried a label and blotches: the back keeps the cloth colour and only half of the picture's shading
    _l = col.mean(-1); _lb = ndimage.gaussian_filter(np.where(valid, _l, 0), 25) / np.maximum(ndimage.gaussian_filter(valid.astype(np.float32), 25), 1e-3)
    _md = np.median(col[valid], 0); _a = ss(nrm[..., 1], 0.0, 0.35)[..., None]
    col = col * (1 - _a) + (_md[None, None] * np.clip(1 + 0.3 * (_l / np.maximum(_lb, 1e-3) - 1), 0.94, 1.06)[..., None]) * _a
if C.get('stripe'):    # one pale stripe down the outside of each leg (it faces neither picture)
    _w = C['stripe']; _z0, _z1 = np.quantile(pos[valid][:, 2], [0.07, 0.90])
    for _s in (-1, 1):
        _o = valid & (nrm[..., 0] * _s > 0.55) & (pos[..., 0] * _s > 0) & (pos[..., 2] > _z0) & (pos[..., 2] < _z1)
        _zb = np.clip(((pos[..., 2] - _z0) / (_z1 - _z0) * 24).astype(int), 0, 23); _yc = np.zeros(24, np.float32)
        for _k in range(24):
            _q = _o & (_zb == _k) & (nrm[..., 0] * _s > 0.9); _yc[_k] = np.median(pos[_q][:, 1]) if _q.sum() > 20 else np.nan
        _g = np.isfinite(_yc); _yc = np.interp(np.arange(24), np.arange(24)[_g], _yc[_g]); _yc = ndimage.gaussian_filter1d(_yc, 2, mode='nearest')
        _d = np.abs(pos[..., 1] - _yc[_zb]); _a = (1 - ss(_d, _w * 0.8, _w * 1.2)) * _o
        col = col * (1 - _a[..., None]) + np.array([0.86, 0.86, 0.84], np.float32) * _a[..., None]
if C.get('lining'):    # the pale inside of the waistband shows in the picture: make it the cloth's own dark colour
    _t = (col[..., 0] > 1.08 * col[..., 2]) & (col.mean(-1) > 0.25) & eval(C['lining'], {'pos': pos, 'np': np}); col[_t] = np.median(col[valid & ~_t], 0) * 0.55
if C.get('tint'):     # colour cast on the cloth only: pale threads and metal keep their own colour
    _l = ss(col.mean(-1, keepdims=True), 0.38, 0.62); col = col * (np.array(C['tint'], np.float32)[None, None] * (1 - _l) + _l)
Image.fromarray((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)[::-1]).save(C['col'])
nt.nodes.clear(); bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], outn.inputs['Surface'])
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = bpy.data.images.load(C['col']); nt.links.new(tc.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = C.get('rough', 0.5)
mat.use_backface_culling = False; me.attributes.remove(me.attributes['pic'])
ob['generated'] = 1; me.name = C['name']
bpy.ops.wm.save_as_mainfile(filepath=C['out']); print('saved', C['out'], len(me.polygons), 'tris', 'bbox', np.array([v.co[:] for v in me.vertices]).min(0).round(3), np.array([v.co[:] for v in me.vertices]).max(0).round(3))
