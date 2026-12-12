"""bpy: transplant the realistic wolf v7 head onto the jacket body at the neck.
reads jk/stage.blend (jacket body, 300k) + work/stage.blend (v7 wolf), writes jk/stage9.blend with
'body' (jacket body, head removed above the neck) and 'head7' (v7 head, lower band conformed under the jacket body's neck),
and jk/col_h.png (v7 texture regraded to the near-black fur of the picture).  usage: head_tx.py"""
import bpy, bmesh, numpy as np, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy import ndimage
W = '/home/user/wolf/ai/jk/'; V7 = '/home/user/wolf/ai/work/'
XC = 0.018                                   # jacket body is off-centre in x in stage space
T = np.array((-XC, 0.006, -0.020))            # v7 eye (0.051,-0.178,1.815) -> jacket eye (0.050,-0.172,1.795)
P0 = np.array((0.0, -0.10, 1.64)); NV = np.array((0.0, -0.08, 0.25)); NV /= np.linalg.norm(NV)   # neck cut plane (x independent)
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

bpy.ops.wm.open_mainfile(filepath=W + 'stage.blend')
sc = bpy.context.scene; o = bpy.data.objects['body']; me = o.data
with bpy.data.libraries.load(V7 + 'stage.blend') as (src, dst):
    dst.objects = ['body']
h7 = dst.objects[0]; h7.name = 'head7'; h7.data = h7.data.copy(); h7.data.name = 'head7'; sc.collection.objects.link(h7)

def dist_plane(P):
    q = P.copy(); q[:, 0] += XC                               # plane in centred coordinates
    return (q - P0) @ NV

# ---------- v7: keep the head above the cut
SCL = 1.08; PIV = np.array((-XC, -0.03, 1.68))            # the picture's head is bigger than v7's: scale about the neck
xf = lambda P: (P + T - PIV) * SCL + PIV
import json; json.dump({'T': T.tolist(), 'SCL': SCL, 'PIV': (PIV + np.array((XC, 0, 0))).tolist()}, open(W + 'head_xf.json', 'w'))
m7 = h7.data; c7 = xf(np.array([v.co[:] for v in m7.vertices]))
d7 = dist_plane(c7); keep7 = (d7 > -0.035 + 0.065 * ss(c7[:, 1], -0.02, 0.05)) & (np.abs(c7[:, 0] + XC) < 0.22)
bm = bmesh.new(); bm.from_mesh(m7)
bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(~keep7)[0]], context='VERTS')
# drop small islands left behind (bits of shoulder)
bm.verts.ensure_lookup_table(); seen = set(); comps = []
for v in bm.verts:
    if v in seen: continue
    st = [v]; comp = []; seen.add(v)
    while st:
        x = st.pop(); comp.append(x)
        for e in x.link_edges:
            y = e.other_vert(x)
            if y not in seen: seen.add(y); st.append(y)
    comps.append(comp)
comps.sort(key=len)
bmesh.ops.delete(bm, geom=[v for c in comps[:-1] for v in c], context='VERTS')
bm.to_mesh(m7); bm.free(); m7.update()
print('head7 verts', len(m7.vertices), 'faces', len(m7.polygons), 'islands dropped', len(comps) - 1)

# ---------- conform the lower band of the v7 head just under the jacket body's surface
cb = np.array([v.co[:] for v in me.vertices]); fb = [list(p.vertices) for p in me.polygons]
bvh = BVHTree.FromPolygons(cb.tolist(), fb)
c7 = xf(np.array([v.co[:] for v in m7.vertices])); d7 = dist_plane(c7)
bk = ss(c7[:, 1], 0.0, 0.06); wc = (1 - ss(d7, 0.012 + 0.04 * bk, 0.05 + 0.05 * bk)) * ss(c7[:, 1], -0.175, -0.125)
# move along the v7 normal (smooth field: no folds), to just under the jacket body's surface
for i, v in enumerate(m7.vertices):
    v.co = Vector(c7[i])
m7.update(); n7 = np.array([v.normal[:] for v in m7.vertices]); E7 = np.array([e.vertices[:] for e in m7.edges])
for _ in range(6):
    acc = np.zeros_like(n7); np.add.at(acc, E7[:, 0], n7[E7[:, 1]]); np.add.at(acc, E7[:, 1], n7[E7[:, 0]]); n7 = n7 + 0.5 * acc / np.maximum(np.linalg.norm(acc, axis=1, keepdims=True), 1e-9); n7 /= np.linalg.norm(n7, axis=1, keepdims=True)
dsp = np.zeros(len(c7))
for i in np.nonzero(wc > 1e-3)[0]:
    p = Vector(c7[i]); n = Vector(n7[i]); best = None
    for sgn in (1, -1):
        h = bvh.ray_cast(p, n * sgn, 0.07)
        if h[0] is not None and (best is None or h[3] < abs(best)):
            best = h[3] * sgn
    if best is not None:
        dsp[i] = best - 0.003
# smooth the displacement over the mesh so neighbouring vertices move alike
has = (dsp != 0).astype(float)
for _ in range(8):
    a1 = np.zeros(len(c7)); a2 = np.zeros(len(c7)); np.add.at(a1, E7[:, 0], dsp[E7[:, 1]]); np.add.at(a1, E7[:, 1], dsp[E7[:, 0]]); np.add.at(a2, E7[:, 0], has[E7[:, 1]]); np.add.at(a2, E7[:, 1], has[E7[:, 0]])
    dsp = np.where(a2 > 0, 0.5 * dsp + 0.5 * a1 / np.maximum(a2, 1e-9) * (has > 0), dsp)
nmove = int((wc > 1e-3).sum())
nout = 0
for i, v in enumerate(m7.vertices):
    p = c7[i] + n7[i] * dsp[i] * wc[i]
    if wc[i] > 0.3:                                    # anything of the old v7 neck still outside the jacket body goes under it
        q, n, _, _ = bvh.find_nearest(Vector(p))
        if q is not None and (Vector(p) - q).dot(n) > -0.007:
            p = np.array(q) - np.array(n) * 0.008; nout += 1
    v.co = Vector(p)
print('pushed under', nout)
m7.update(); print('conformed', nmove, 'head7 verts')

# ---------- jacket body: remove the old head (fur only near the cut, everything deep inside the new head)
lab = np.load(W + 'lab.npy'); R = lab.shape[0]
uv = np.zeros((len(cb), 2)); ul = me.uv_layers[0].data
for l in me.loops:
    uv[l.vertex_index] = ul[l.index].uv[:]
lv = lab[np.clip((uv[:, 1] * R).astype(int), 0, R - 1), np.clip((uv[:, 0] * R).astype(int), 0, R - 1)]
db = dist_plane(cb)
c7n = np.array([v.co[:] for v in m7.vertices]); bvh7 = BVHTree.FromPolygons(c7n.tolist(), [list(p.vertices) for p in m7.polygons])
inside = np.zeros(len(cb), bool); cand = np.nonzero((db > 0.015) & (db < 0.14) & (np.abs(cb[:, 0] + XC) < 0.27))[0]
for i in cand:
    q, n, _, dd = bvh7.find_nearest(Vector(cb[i]))
    if q is not None and (Vector(cb[i]) - q).dot(n) < 0.006:
        inside[i] = True
dmin = 0.022 + 0.07 * ss(cb[:, 1], -0.02, 0.05)
dele = (np.abs(cb[:, 0] + XC) < 0.27) & (((db > dmin) & (lv != 0) & inside & (np.abs(cb[:, 0] + XC) < 0.17)) | (db > 0.14) | ((db > np.maximum(0.10, dmin)) & inside))
E = np.array([e.vertices[:] for e in me.edges])
for _ in range(4):                                             # majority vote: no pin holes, no lone survivors
    acc = np.zeros(len(cb)); cnt = np.zeros(len(cb)); np.add.at(acc, E[:, 0], dele[E[:, 1]]); np.add.at(acc, E[:, 1], dele[E[:, 0]]); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1)
    fr = acc / np.maximum(cnt, 1); dele = np.where(fr > 0.6, True, np.where(fr < 0.4, False, dele)) & (db > 0.015)
# kept vertices near the cut: a smooth taper onto the new head over 4 cm of surface (the old neck fur becomes a mane that blends in)
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
bnd = np.zeros(len(cb), bool); bnd[E[dele[E[:, 0]], 1]] = True; bnd[E[dele[E[:, 1]], 0]] = True; bnd &= ~dele
keepv = ~dele; ke = E[keepv[E[:, 0]] & keepv[E[:, 1]]]; wl = np.linalg.norm(cb[ke[:, 0]] - cb[ke[:, 1]], axis=1)
Gk = coo_matrix((np.r_[wl, wl], (np.r_[ke[:, 0], ke[:, 1]], np.r_[ke[:, 1], ke[:, 0]])), shape=(len(cb), len(cb))).tocsr()
gd = dijkstra(Gk, indices=np.nonzero(bnd)[0], min_only=True, limit=0.05)
zone = np.isfinite(gd) & keepv & (lv != 0) & (db > -0.02)
disp = np.zeros_like(cb)
for i in np.nonzero(zone)[0]:
    q, n, _, _ = bvh7.find_nearest(Vector(cb[i]))
    if q is None: continue
    off = (Vector(cb[i]) - q).dot(n)
    if off > 0.002:
        disp[i] = (np.array(q) + np.array(n) * 0.002) - cb[i]
for _ in range(12):
    acc = np.zeros_like(disp); cnt = np.zeros(len(cb)); zz = zone.astype(float)
    np.add.at(acc, E[:, 0], disp[E[:, 1]] * zz[E[:, 1], None]); np.add.at(acc, E[:, 1], disp[E[:, 0]] * zz[E[:, 0], None]); np.add.at(cnt, E[:, 0], zz[E[:, 1]]); np.add.at(cnt, E[:, 1], zz[E[:, 0]])
    disp = np.where(zone[:, None], 0.5 * disp + 0.5 * acc / np.maximum(cnt, 1)[:, None], 0)
wt = np.where(zone, 1 - ss(np.nan_to_num(gd, nan=1.0, posinf=1.0), 0.0, 0.04), 0.0)
for i in np.nonzero(wt > 1e-3)[0]:
    me.vertices[i].co = Vector(cb[i] + disp[i] * wt[i])
print('mane taper on', int((wt > 1e-3).sum()), 'verts')
# relax the old fur lumps and any folded triangles in the mane / neck fur that stays
P = np.array([v.co[:] for v in me.vertices]); sm = (~dele) & (((lv != 0) & (db > -0.03)) | ((cb[:, 1] > 0.06) & (db > -0.11))) & (np.abs(cb[:, 0] + XC) < 0.27) & (cb[:, 2] > 1.50)
smw = sm.astype(float)
for _ in range(3):
    a1 = np.zeros(len(P)); a2 = np.zeros(len(P)); np.add.at(a1, E[:, 0], smw[E[:, 1]]); np.add.at(a1, E[:, 1], smw[E[:, 0]]); np.add.at(a2, E[:, 0], 1); np.add.at(a2, E[:, 1], 1); smw = np.minimum(smw, a1 / np.maximum(a2, 1))
for _ in range(40):
    acc = np.zeros_like(P); cnt = np.zeros(len(P)); np.add.at(acc, E[:, 0], P[E[:, 1]]); np.add.at(acc, E[:, 1], P[E[:, 0]]); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1)
    P = P + 0.5 * smw[:, None] * (acc / np.maximum(cnt, 1)[:, None] - P)
for i in np.nonzero(smw > 0)[0]:
    me.vertices[i].co = Vector(P[i])
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(dele)[0]], context='VERTS')
bm.verts.ensure_lookup_table(); seen = set(); comps = []
for v in bm.verts:
    if v in seen: continue
    st = [v]; comp = []; seen.add(v)
    while st:
        x = st.pop(); comp.append(x)
        for e in x.link_edges:
            y = e.other_vert(x)
            if y not in seen: seen.add(y); st.append(y)
    comps.append(comp)
comps.sort(key=len)
small = [v for c in comps[:-1] for v in c]
bmesh.ops.delete(bm, geom=small, context='VERTS')
nf = bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=40)
uvl_ = bm.loops.layers.uv.active
for f_ in nf['faces']:                                   # filled holes: zero UV area (a point on a neighbouring face), never a sliver across the atlas
    v0 = f_.verts[0]; ref = next((l[uvl_].uv.copy() for l in v0.link_loops if l.face not in nf['faces']), None)
    if ref is not None:
        for l in f_.loops: l[uvl_].uv = ref
print('small holes filled', len(nf['faces']))
bm.to_mesh(me); bm.free(); me.update()
print('body verts removed', int(dele.sum()), 'plus islands', len(small), '-> faces', len(me.polygons))

# ---------- regrade the v7 texture: luminance histogram matched to the picture's fur, nearly neutral, eyes kept amber
col = np.asarray(Image.open(V7 + 'col_g.png').convert('RGB'))[::-1].astype(np.float32) / 255; RT = col.shape[0]
col = np.stack([ndimage.gaussian_filter(col[..., c], 1.0) for c in range(3)], -1)
mp = np.load(V7 + 'maps.npz'); pos = mp['pos']; val = mp['valid']
if pos.shape[0] != RT:
    raise SystemExit('size mismatch')
head = val & (pos[..., 2] > 1.35) & (np.abs(pos[..., 0]) < 0.3)
L = col @ np.array((.3, .59, .11), np.float32); sat = col.max(-1) - col.min(-1)
eye = head & (sat > 0.18) & (col[..., 0] > col[..., 2] + 0.15) & (pos[..., 1] < -0.12) & (pos[..., 2] > 1.76) & (pos[..., 2] < 1.86)
eye = ndimage.binary_dilation(eye, iterations=2)
pic = np.asarray(Image.open(W + 'hi_front.png').convert('RGB')).astype(np.float32) / 255
reg = pic[150:520, 820:1110].reshape(-1, 3); rl = reg @ np.array((.3, .59, .11), np.float32)
reg_ok = (rl > 0.03) & ((reg.max(1) - reg.min(1)) < 0.08)
qs = np.linspace(0, 1, 257); tq = np.quantile(rl[reg_ok], qs)
fur = head & ~eye
sq = np.quantile(L[fur], qs)
Ln = np.interp(L, sq, tq); _md = float(np.median(Ln[fur])); Ln = _md + 0.72 * (Ln - _md)
tint = np.array((1.0, 1.0, 1.03), np.float32)
out = col.copy()
g = Ln[..., None] * tint * 0.85 + (col / np.maximum(L[..., None], 1e-3) * Ln[..., None]) * 0.15
out[fur] = g[fur]
out[eye] = col[eye] * np.array((0.80, 0.70, 0.55), np.float32)
Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(W + 'col_h.png')
orm7 = np.asarray(Image.open(V7 + 'orm.png').convert('RGB')).copy(); orm7[..., 1] = np.maximum(orm7[..., 1], 184); orm7[..., 2] = 0
Image.fromarray(orm7).save(W + 'orm_h.png')
print('head texture regraded; picture fur quantiles', tq[[32, 128, 224]].round(3), 'v7', sq[[32, 128, 224]].round(3))

# material for head7 with the v7 orm / nrm
mat = bpy.data.materials.new('wolf_head'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], outn.inputs['Surface'])
ci = bpy.data.images.load(W + 'col_h.png'); oi = bpy.data.images.load(W + 'orm_h.png'); oi.colorspace_settings.name = 'Non-Color'
ni = bpy.data.images.load(V7 + 'nrm.png'); ni.colorspace_settings.name = 'Non-Color'
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = ci; to = nt.nodes.new('ShaderNodeTexImage'); to.image = oi; tnn = nt.nodes.new('ShaderNodeTexImage'); tnn.image = ni
sep = nt.nodes.new('ShaderNodeSeparateColor'); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.8
nt.links.new(tc.outputs['Color'], bs.inputs['Base Color']); nt.links.new(to.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])
nt.links.new(tnn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
m7.materials.clear(); m7.materials.append(mat)
for p in m7.polygons: p.material_index = 0; p.use_smooth = True
bm_ = me.materials[0]; nt_ = bm_.node_tree; nt_.nodes.clear()
b_ = nt_.nodes.new('ShaderNodeBsdfPrincipled'); o_ = nt_.nodes.new('ShaderNodeOutputMaterial'); nt_.links.new(b_.outputs[0], o_.inputs['Surface'])
t_ = nt_.nodes.new('ShaderNodeTexImage'); t_.image = bpy.data.images.load(W + 'col.png'); nt_.links.new(t_.outputs['Color'], b_.inputs['Base Color']); b_.inputs['Roughness'].default_value = 0.45
bpy.ops.wm.save_as_mainfile(filepath=W + 'stage9.blend'); print('saved stage9')
