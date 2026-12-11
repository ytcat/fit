"""Referee v4: python3 build.py -- out.glb   (bpy as a module, CPU)
MakeHuman heavy body (body4) + the rhino head cut from the stage-B mesh, bridged by a thick neck, a black collar ring,
a painted referee uniform (pinstripe short-sleeve shirt, grey skin forearms, navy gloves, black trousers/belt/shoes),
the game armature (hips, spine, head, clav/upper/fore/hand, thigh/shin/foot) with MakeHuman skin weights.
Output: Y-up glTF, metres, facing +Z (the game's convention, same as export_rig.py)."""
import bpy, bmesh, sys, os, math, numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body4
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = A[0] if A else 'ref4.glb'
E = lambda k, d: float(os.environ.get(k, d))
HEAD_SRC = os.environ.get('HEAD_SRC', '/home/user/dockcrew/work/referee3b/final.glb')
HS = E('HS', .70)        # head scale
HZ = E('HZ', .085)       # head-loop height above the body cut loop
HY = E('HY', -.025)      # head forward offset (front is -y)
ZCUT = E('ZCUT', 1.47)   # body neck cut
HCUT = E('HCUT', 1.585)  # head cut in the stage-B mesh
TEX = int(E('TEX', 2048))
ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))

bpy.ops.wm.read_factory_settings(use_empty=True)
B = body4.build(E('MUSCLE', .7), E('WEIGHT', 1.3))
P, F, W, jp = B['P'], B['F'], B['W'], B['jp']
nv = len(P)
# ---------------- body mesh (body faces below the neck cut)
cen = np.array([P[f].mean(0) for f in F])
keep = ~((cen[:, 2] > ZCUT) & (np.abs(cen[:, 0]) < .14))
F2 = [f for f, k in zip(F, keep) if k]; FT2 = [t_ for t_, k in zip(B['FT'], keep) if k]; VT = np.array(B['VT'])
used = np.zeros(nv, bool); used[np.concatenate([np.array(f) for f in F2])] = True
remap = -np.ones(nv, int); remap[used] = np.arange(used.sum())
bm = bmesh.new(); vs = [bm.verts.new(p) for p in P[used]]; bm.verts.ensure_lookup_table()
for f in F2: bm.faces.new([vs[remap[i]] for i in f])
me = bpy.data.meshes.new('referee'); bm.to_mesh(me); bm.free()
body = bpy.data.objects.new('referee', me); bpy.context.scene.collection.objects.link(body)
Pu = P[used]
lab = {k: B[k][used].astype(float) for k in ('t', 'armw', 'glove_w', 'skin_w', 'footw')}
Wu = {k: v[used] for k, v in W.items()}
src_tag = me.attributes.new('src', 'INT', 'POINT'); src_tag.data.foreach_set('value', np.zeros(len(Pu), np.int32))

# ---------------- head from the stage-B mesh
bpy.ops.import_scene.gltf(filepath=HEAD_SRC)
ho = max((o for o in bpy.context.scene.objects if o.type == 'MESH' and o is not body), key=lambda o: len(o.data.vertices))
for o in list(bpy.context.scene.objects):
    if o.type == 'MESH' and o not in (ho, body): bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT'); ho.select_set(True); bpy.context.view_layer.objects.active = ho
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.context.scene.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)
hb = bmesh.new(); hb.from_mesh(ho.data); bmesh.ops.remove_doubles(hb, verts=hb.verts, dist=1e-5); bmesh.ops.remove_doubles(hb, verts=hb.verts, dist=E('HMERGE', .004)); bmesh.ops.dissolve_degenerate(hb, dist=E('DEGEN', 2e-4), edges=hb.edges); bmesh.ops.recalc_face_normals(hb, faces=hb.faces)
bmesh.ops.delete(hb, geom=[f for f in hb.faces if min(v.co.z for v in f.verts) < HCUT], context='FACES')
bmesh.ops.delete(hb, geom=[v for v in hb.verts if not v.link_faces], context='VERTS')
# keep the largest connected piece
hb.verts.ensure_lookup_table(); seen = set(); comps = []
for v in hb.verts:
    if v.index in seen: continue
    st = [v]; c = []; seen.add(v.index)
    while st:
        x = st.pop(); c.append(x)
        for e in x.link_edges:
            y = e.other_vert(x)
            if y.index not in seen: seen.add(y.index); st.append(y)
    comps.append(c)
comps.sort(key=len)
for c in comps[:-1]: bmesh.ops.delete(hb, geom=c, context='VERTS')
# unfold creases: faces pointing against their neighbours are folds; relax their vertices until none are left
for _it in range(int(E('UNFOLD', 6))):
    hb.faces.ensure_lookup_table(); hb.normal_update(); bad = set()
    for f in hb.faces:
        nbn = [g.normal for e in f.edges for g in e.link_faces if g is not f]
        if nbn and f.normal.dot(sum(nbn, Vector()) / len(nbn)) < .25: bad.update(f.verts)
    if not bad: break
    ring = set(bad)
    for v in bad: ring.update(e.other_vert(v) for e in v.link_edges)
    for _k in range(8):
        new = {v: sum((e.other_vert(v).co for e in v.link_edges), Vector()) / max(len(v.link_edges), 1) for v in ring if not v.is_boundary}
        for v, c in new.items(): v.co = v.co.lerp(c, .5)
    print('unfold pass', _it, 'fold verts', len(bad))
hb.to_mesh(ho.data); hb.free()
print('head verts', len(ho.data.vertices), 'pieces dropped', len(comps) - 1)

def boundary_loops(bmx):
    edges = [e for e in bmx.edges if e.is_boundary]; adj = {}
    for e in edges:
        for v in e.verts: adj.setdefault(v, []).append(e)
    used_e = set(); loops = []
    for e0 in edges:
        if e0 in used_e: continue
        loop = []; e = e0; v = e0.verts[0]
        while e not in used_e:
            used_e.add(e); loop.append(v); v = e.other_vert(v)
            nxt = [x for x in adj[v] if x not in used_e]
            if not nxt: break
            e = nxt[0]
        loops.append(loop)
    return sorted(loops, key=len, reverse=True)

_hb = bmesh.new(); _hb.from_mesh(ho.data); _L = boundary_loops(_hb)[0]; _li = np.array([v.index for v in _L]); _hb.free()
_P = np.array([v.co[:] for v in ho.data.vertices])
for _k in range(int(E('RIMSM', 20))):     # smooth the cut rim along the loop (no zig-zag)
    _P[_li] = .5 * _P[_li] + .25 * (np.roll(_P[_li], 1, 0) + np.roll(_P[_li], -1, 0))
for v, q in zip(ho.data.vertices, _P): v.co = q
# smooth the head's lower band (old collar folds left ledges there)
_hb = bmesh.new(); _hb.from_mesh(ho.data); _hb.verts.ensure_lookup_table()
_nb = [np.array([e.other_vert(v).index for e in v.link_edges]) for v in _hb.verts]; _bd = np.array([v.is_boundary for v in _hb.verts]); _hb.free()
_P = np.array([v.co[:] for v in ho.data.vertices]); _w = (1 - ss(HCUT + E('HSMZ', .09), HCUT + E('HSMZ', .09) + .04, _P[:, 2])) * ~_bd
_ix = np.where(_w > 0)[0]
for _k in range(int(E('HSMIT', 30))):
    _avg = np.array([_P[_nb[i]].mean(0) for i in _ix]); _l = .5 if _k % 2 == 0 else -.53
    _P[_ix] += _l * _w[_ix, None] * (_avg - _P[_ix])
for v, q in zip(ho.data.vertices, _P): v.co = q
# place the head: its cut loop centre over the body cut loop
hb = bmesh.new(); hb.from_mesh(ho.data); _all = boundary_loops(hb); hl = _all[0]
print('HEADLOOPS', [(len(L), round(float(np.mean([v.co.z for v in L])), 3)) for L in _all[:12]], len(_all))
ch = np.mean([v.co[:] for v in hl], 0); hb.free()
bb = bmesh.new(); bb.from_mesh(me); bl = [L for L in boundary_loops(bb) if np.mean([v.co.z for v in L]) > ZCUT - .05][0]
cb = np.mean([v.co[:] for v in bl], 0); bb.free()
tgt = np.array([0, cb[1] + HY, cb[2] + HZ])
th_ = math.radians(E('HPITCH', 10)); Rx = np.array([[1, 0, 0], [0, math.cos(th_), -math.sin(th_)], [0, math.sin(th_), math.cos(th_)]])
for v in ho.data.vertices: v.co = Vector(Rx @ ((np.array(v.co[:]) - ch) * HS) + tgt)
print('body loop', len(bl), cb.round(3), 'head loop', len(hl), ch.round(3), '->', tgt.round(3))
hmat = ho.data.materials[0]; hmat.name = 'rhino_head'
nh = len(ho.data.vertices)
hs = ho.data.attributes.new('src', 'INT', 'POINT'); hs.data.foreach_set('value', np.ones(nh, np.int32))

# ---------------- join and bridge the two loops into a neck
bpy.ops.object.select_all(action='DESELECT'); ho.select_set(True); body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
me = body.data; nb0 = len(Pu)
bpy.ops.object.mode_set(mode='EDIT'); bmj = bmesh.from_edit_mesh(me)
for e in bmj.edges: e.select_set(False)
for v in bmj.verts: v.select_set(False)
loops = boundary_loops(bmj)
def mz(L): return np.mean([v.co.z for v in L])
lb = [L for L in loops if all(v.index < nb0 for v in L) and abs(mz(L) - cb[2]) < .06][0]
lh = [L for L in loops if all(v.index >= nb0 for v in L)][0]
for L in (lb, lh):
    for i, v in enumerate(L):
        for e in v.link_edges:
            if e.is_boundary and e.other_vert(v) in L: e.select_set(True)
nf0 = len(bmj.faces); bmesh.update_edit_mesh(me)
bpy.ops.mesh.bridge_edge_loops(number_cuts=int(E('NCUTS', 6)), interpolation='LINEAR', smoothness=E('SMOOTH', 0.0), profile_shape_factor=E('PROF', 0.0))
bpy.ops.object.mode_set(mode='OBJECT')
me = body.data; nv_all = len(me.vertices); print('neck faces', len(me.polygons) - nf0, 'new verts', nv_all - nb0 - nh)
V = np.array([v.co[:] for v in me.vertices])
src = np.zeros(nv_all, int); me.attributes['src'].data.foreach_get('value', src) if len(me.attributes['src'].data) == nv_all else None
src = np.r_[np.zeros(nb0, int), np.ones(nh, int), 2 * np.ones(nv_all - nb0 - nh, int)]
# neck shape: thick, a little fuller at the front (dewlap) -- push new verts outward from the neck axis
neck = src == 2
zb_, zh_ = cb[2], tgt[2]
HLp = V[src == 1]; HLp = HLp[HLp[:, 2] < tgt[2] + .06]
def _ang(Q, c): return np.arctan2(Q[:, 0] - c[0], Q[:, 1] - c[1])
_bins = np.linspace(-np.pi, np.pi, 73); _ah = _ang(HLp, tgt[:2]); _zl = np.array([HLp[(_ah >= _bins[i]) & (_ah < _bins[i + 1]), 2].min() if ((_ah >= _bins[i]) & (_ah < _bins[i + 1])).any() else np.nan for i in range(72)])
_ok = ~np.isnan(_zl); _bc = (_bins[:-1] + _bins[1:]) / 2; _zl = np.interp(_bc, _bc[_ok], _zl[_ok], period=2 * np.pi)
zl = np.interp(_ang(V[neck], tgt[:2]), _bc, _zl, period=2 * np.pi)
f = np.clip((V[neck, 2] - zb_) / np.maximum(zl - zb_, 1e-3), 0, 1)
axis = np.c_[np.zeros(neck.sum()), cb[1] + (tgt[1] - cb[1]) * f]
d = V[neck, :2] - axis; V[neck, :2] = axis + d * (1 + E('NECKFAT', .10) * np.sin(np.pi * f) * (1 - ss(.35, .75, f)))[:, None]
bmn = bmesh.new(); bmn.from_mesh(me); bmn.verts.ensure_lookup_table()
nbr = [np.array([e.other_vert(v).index for e in v.link_edges]) for v in bmn.verts]; bmn.free()
ni = np.where(neck)[0]
for _ in range(int(E('NECKSM', 12))):
    V[ni] += .5 * (np.array([V[nbr[i]].mean(0) for i in ni]) - V[ni])
print('NECKZ tube z range', V[ni, 2].min().round(3), V[ni, 2].max().round(3), 'head loop z', np.array([v.co.z for v in me.vertices])[src == 1].min().round(3), tgt.round(3))
for v, q in zip(me.vertices, V): v.co = q
# ---------------- collar: Blender modelling tools -- an open tube shrink-wrapped onto the neck, Solidify for thickness, Subdivision to round it
CZ0, CZ1 = cb[2] - .022, cb[2] + E('COLLARH', .035)
# duplicate the neck-band faces of the body, straighten their edges, push out and give them thickness (Solidify)
cbm = bmesh.new(); cbm.from_mesh(me); cbm.faces.ensure_lookup_table()
def _keep(f):
    c_ = f.calc_center_median()
    return CZ0 - .01 < c_.z < CZ1 + .01 and abs(c_.x) < .22 and math.hypot(c_.x, c_.y - cb[1]) < E('COLR', .2) and src[f.verts[0].index] in (0, 2)
dele = [f for f in cbm.faces if not _keep(f)]
bmesh.ops.delete(cbm, geom=dele, context='FACES'); bmesh.ops.delete(cbm, geom=[v for v in cbm.verts if not v.link_faces], context='VERTS')
cme = bpy.data.meshes.new('collar'); cbm.to_mesh(cme); cbm.free()
col_o = bpy.data.objects.new('collar', cme); bpy.context.scene.collection.objects.link(col_o)
for v in cme.vertices:                      # flatten the band's top and bottom edges
    v.co.z = min(max(v.co.z, CZ0), CZ1)
sm = col_o.modifiers.new('smooth', 'SMOOTH'); sm.factor = .5; sm.iterations = 4; sm.use_x = sm.use_y = True; sm.use_z = False
dsp = col_o.modifiers.new('push', 'DISPLACE'); dsp.strength = E('COLOFF', .005); dsp.mid_level = 0; dsp.direction = 'NORMAL'
so = col_o.modifiers.new('thick', 'SOLIDIFY'); so.thickness = .006; so.offset = 1; so.use_rim = True
sd = col_o.modifiers.new('sub', 'SUBSURF'); sd.levels = 1
bpy.ops.object.select_all(action='DESELECT'); col_o.select_set(True); bpy.context.view_layer.objects.active = col_o
for m_ in list(col_o.modifiers): bpy.ops.object.modifier_apply(modifier=m_.name)
nv_all = len(me.vertices)
bpy.ops.object.select_all(action='DESELECT'); col_o.select_set(True); body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.join(); me = body.data
nv_all2 = len(me.vertices); src = np.r_[src, 3 * np.ones(nv_all2 - nv_all, int)]
V = np.array([v.co[:] for v in me.vertices]); print('collar verts', nv_all2 - nv_all)
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
if me.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear(); print('custom normals cleared')
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(E('SMANG', 50)), keep_sharp_edges=False)
# ---------------- materials: body (painted uniform) + head (stage-B texture)
me.materials.clear()
bmat = bpy.data.materials.new('uniform'); bmat.use_nodes = True; me.materials.append(bmat); me.materials.append(hmat)
pv = np.array([[v for v in p.vertices] for p in me.polygons], dtype=object)
for p in me.polygons: p.material_index = 1 if all(src[v] == 1 for v in p.vertices) else 0
_odd = [p.index for p in me.polygons if p.material_index == 0 and V[list(p.vertices), 2].mean() > tgt[2] + .04]
print('ODD uniform faces on the head', len(_odd), [V[list(me.polygons[i].vertices)].mean(0).round(3).tolist() for i in _odd[:5]], [[int(src[v]) for v in me.polygons[i].vertices] for i in _odd[:5]])
# UVs: keep the head's own; new smart-project layer for the rest, then merge per loop
huv = me.uv_layers[0]
H_UV = np.zeros((len(me.loops), 2)); huv.data.foreach_get('uv', H_UV.ravel())
bpy.ops.object.mode_set(mode='EDIT'); bmx = bmesh.from_edit_mesh(me)
for f in bmx.faces: f.select_set(f.material_index == 0 and f.index >= len(F2))
bmesh.update_edit_mesh(me)
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.004, area_weight=0.0, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
S_UV = np.zeros((len(me.loops), 2)); me.uv_layers[0].data.foreach_get('uv', S_UV.ravel())
mi = np.array([p.material_index for p in me.polygons]); lp = np.zeros(len(me.loops), int)
for p in me.polygons: lp[p.loop_start:p.loop_start + p.loop_total] = p.index
S_UV = S_UV * .15 + [.85, 0]          # neck + collar: a corner square
MH_UV = np.zeros_like(S_UV)
for i, t_ in enumerate(FT2):
    p = me.polygons[i]; assert p.loop_total == len(t_)
    MH_UV[p.loop_start:p.loop_start + p.loop_total] = VT[list(t_)] * .85 + [0, .15]
U = np.where((mi[lp] == 1)[:, None], H_UV, np.where((lp < len(F2))[:, None], MH_UV, S_UV))
# neck tube -> head material, UV of the nearest head-rim vertex (skin); collar -> one black texel block of the uniform map
from scipy.spatial import cKDTree
lvx = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', lvx)
hloops = np.where(mi[lp] == 1)[0]; hv_uv = {}
for li in hloops: hv_uv.setdefault(lvx[li], H_UV[li])
rim = np.array([v for v in hv_uv if V[v, 2] < tgt[2] + .03]); kd = cKDTree(V[rim])
_back = [v for v in rim if V[v, 1] > tgt[1] + .03 and abs(V[v, 0]) < .05]; NECK_UV = hv_uv[_back[len(_back) // 2]] if (_back and not os.environ.get('NECKRIM')) else None
for p in me.polygons:
    vs = list(p.vertices); sv = src[vs]
    if (sv == 3).all():
        U[p.loop_start:p.loop_start + p.loop_total] = (.925, .075)
    elif (sv == 2).any() and not (sv == 3).any() and not (sv == 0).any():
        p.material_index = 1
        for li in range(p.loop_start, p.loop_start + p.loop_total): U[li] = NECK_UV if NECK_UV is not None else hv_uv[rim[kd.query(V[lvx[li]])[1]]]
mi = np.array([p.material_index for p in me.polygons])
me.uv_layers[0].data.foreach_set('uv', U.ravel())

# ---------------- paint the uniform
lv = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', lv)
N = np.zeros((len(V), 3)); me.vertices.foreach_get('normal', N.ravel())
# per-vertex labels on the joined mesh
def ext(a, fill): return np.r_[a, np.full(len(V) - len(a), fill, dtype=a.dtype)]
L = {k: ext(v, 0.) for k, v in lab.items()}
headgrey = None
try:
    img = [n for n in hmat.node_tree.nodes if n.type == 'TEX_IMAGE'][0].image
    px = np.array(img.pixels[:]).reshape(img.size[1], img.size[0], 4)
    hv = np.where(src == 1)[0]; hl_ = np.where(np.isin(lv, hv))[0]
    uvh = H_UV[hl_]; s_ = px[(uvh[:, 1] * (img.size[1] - 1)).astype(int).clip(0, img.size[1] - 1), (uvh[:, 0] * (img.size[0] - 1)).astype(int).clip(0, img.size[0] - 1), :3]
    lum = s_.mean(1); headgrey = np.median(s_[(lum > np.percentile(lum, 30)) & (lum < np.percentile(lum, 70))], 0)
except Exception as ex: print('head colour', ex)
if headgrey is None: headgrey = np.array([.42, .41, .40])
headgrey = headgrey * E('HEADMUL', .62)
print('skin colour', headgrey.round(3))
zb = B['zb']
def hash3(p, s):
    q = np.floor(p * s); h = np.sin(q @ np.array([12.9898, 78.233, 37.719])) * 43758.5453; return h - np.floor(h)
def vnoise(p, s):
    p = p * s; i = np.floor(p); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                c = i + np.array([dx, dy, dz]); h = np.sin(c @ np.array([12.9898, 78.233, 37.719])) * 43758.5453; h = h - np.floor(h)
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2]); r = r + w * h
    return r
ARMAX = {}
for mh, sd in (('L', 1), ('R', -1)):
    A0 = jp('upperarm01.' + mh, 'head'); A1 = jp('lowerarm01.' + mh, 'head'); u = (A1 - A0) / np.linalg.norm(A1 - A0)
    e1 = np.cross(u, [0, 1, 0]); e1 /= np.linalg.norm(e1); e2 = np.cross(u, e1); ARMAX[sd] = (A0, e1, e2)
SLV = B['sleeve_t']
def colour(p, n, k):
    """p: (m,3) points, n normals, k per-point interpolated fields -> sRGB colour, roughness"""
    m = len(p); x, y, z = p.T
    t, armw, glw, footw, kind = k['t'], k['armw'], k['glove_w'], k['footw'], k['kind']
    glove = glw > .5; shoe = (footw > .5) & ~glove
    skin = (armw > .5) & (t > SLV) & ~glove
    neckskin = (kind == 2) | (kind == 1) | ((kind == 0) & (z > CZ1 - .006) & (np.abs(x) < .2) & (armw < .5)); collar = kind == 3
    belt = (np.abs(z - zb) < .019) & ~(armw > .5) & ~glove & ~shoe
    upper = (z > zb) & ~skin & ~glove & ~shoe & ~belt
    trous = ~upper & ~skin & ~glove & ~shoe & ~belt
    c = np.zeros((m, 3)); r = np.full(m, .8)
    # shirt: light blue with thin darker pinstripes (vertical on the torso, along the sleeve on the arms)
    base = np.array(SHIRT) * (1 - .04 * vnoise(p, 9))[:, None]
    coord = np.arctan2(x, -y) * .17
    for sd in (1, -1):
        A0, e1, e2 = ARMAX[sd]; q = p - A0; ca = np.arctan2(q @ e2, q @ e1) * .055
        sl = (armw > .5) & (np.sign(x) == sd); coord = np.where(sl, ca, coord)
    fr = (coord / STRP) % 1; stripe = np.clip(1 - np.abs(fr - .5) / .06, 0, 1)
    cs = base * (1 - STRC * stripe)[:, None]
    hem = (armw > .5) & (t > SLV - .04)
    cs = np.where(hem[:, None], np.array([.05, .05, .06]), cs)
    # badge on the left chest (+x): navy disc, gold ring, white star
    bc = np.array([.095, 0, 1.33]); bd = np.hypot(x - bc[0], z - bc[2])
    front = (y < -.04) & (armw < .5)
    ang_ = np.arctan2(z - bc[2], x - bc[0]); star = bd < .011 * (.55 + .45 * np.cos(5 * (ang_ - np.pi / 2)))
    badge = np.where((bd < .017)[:, None], np.where(star[:, None], [.92, .92, .90], [.08, .10, .22]), [.80, .64, .22])
    cs = np.where((front & (bd < .022))[:, None], badge, cs)
    plack = (np.abs(x) < .0035) & (y < 0) & (armw < .5)
    cs = np.where(plack[:, None], cs * .82, cs)
    c = np.where(upper[:, None], cs, c); r = np.where(upper, .82, r)
    ct = np.array([.075, .075, .085]) * (1 - .10 * vnoise(p, 14))[:, None]
    c = np.where(trous[:, None], ct, c); r = np.where(trous, .86, r)
    buckle = belt & (np.abs(x) < .02) & (y < 0) & (np.abs(z - zb) < .014)
    c = np.where(belt[:, None], np.array([.035, .035, .04]), c); r = np.where(belt, .45, r)
    c = np.where(buckle[:, None], np.array([.55, .55, .53]), c); r = np.where(buckle, .3, r)
    c = np.where(shoe[:, None], np.array([.03, .03, .035]), c); r = np.where(shoe, .30, r)
    cg = np.array([.07, .09, .17]) * (1 - .1 * vnoise(p, 30))[:, None]
    c = np.where(glove[:, None], cg, c); r = np.where(glove, .55, r)
    wr = vnoise(p, 40) * .6 + vnoise(p, 110) * .4
    ck = headgrey[None] * (.88 + .2 * wr)[:, None]
    sk = skin | neckskin
    c = np.where(sk[:, None], ck, c); r = np.where(sk, .72, r)
    c = np.where(collar[:, None], np.array([.04, .04, .045]) * (1 + .35 * (np.abs(((z * 500) % 1) - .5) < .2))[:, None], c); r = np.where(collar, .9, r)
    return c, r
SHIRT = [float(v) for v in os.environ.get('SHIRT', '.64,.72,.83').split(',')]; STRP = E('STRP', .016); STRC = E('STRC', .28)
# rasterise the body-material triangles into the texture
tri = []
for p in me.polygons:
    if p.material_index: continue
    ls = list(range(p.loop_start, p.loop_start + p.loop_total))
    for i in range(1, len(ls) - 1): tri.append((ls[0], ls[i], ls[i + 1]))
tri = np.array(tri); print("tris", len(tri), "U", U.min(0), U.max(0), np.isnan(U).sum())
kind = src.copy()
VL = {**L, 'kind': kind}
img_c = np.zeros((TEX, TEX, 3)); img_r = np.full((TEX, TEX), .8); filled = np.zeros((TEX, TEX), bool)
uvp = U * TEX - .5
for chunk in np.array_split(np.arange(len(tri)), 40):
    allp = []; alls = []
    for ti in chunk:
        a, b, c3 = tri[ti]; ua, ub, uc = uvp[a], uvp[b], uvp[c3]
        x0, y0 = np.floor(np.minimum(np.minimum(ua, ub), uc)).astype(int) - 1; x1, y1 = np.ceil(np.maximum(np.maximum(ua, ub), uc)).astype(int) + 1
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, TEX - 1), min(y1, TEX - 1)
        if x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); q = np.c_[gx.ravel(), gy.ravel()].astype(float)
        T = np.array([ub - ua, uc - ua]).T; det = np.linalg.det(T)
        if abs(det) < 1e-9: continue
        l12 = np.linalg.solve(T, (q - ua).T).T; l0 = 1 - l12.sum(1); bc3 = np.c_[l0, l12]
        ok = (bc3 > -.02 * 1).all(1)       # slight dilation
        if not ok.any(): continue
        bc3 = bc3[ok]; q = q[ok].astype(int)
        vi = lv[[a, b, c3]]
        allp.append((q, bc3, vi))
    if not allp: continue
    Q = np.concatenate([x[0] for x in allp]); BC = np.concatenate([x[1] for x in allp]); VI = np.concatenate([np.repeat(x[2][None], len(x[0]), 0) for x in allp])
    pos = (V[VI] * BC[:, :, None]).sum(1); nor = (N[VI] * BC[:, :, None]).sum(1)
    kk = {}
    for k_, arr in VL.items():
        vals = arr[VI]
        kk[k_] = vals[np.arange(len(vals)), BC.argmax(1)] if k_ == 'kind' else (vals * BC).sum(1)
    cc, rr = colour(pos, nor, kk); print("cc", cc.mean(0).round(3), {k_: (v.mean() if v.dtype==bool else 0) for k_, v in kk.items()}) if chunk[0]==0 else None
    img_c[Q[:, 1], Q[:, 0]] = cc; img_r[Q[:, 1], Q[:, 0]] = rr; filled[Q[:, 1], Q[:, 0]] = True
# bleed into empty texels
if os.environ.get('UVCHECK'):
    cen = []; uvc = []; fi = []
    for p in me.polygons:
        if p.material_index: continue
        ls = list(range(p.loop_start, p.loop_start + p.loop_total)); cen.append(V[lv[ls]].mean(0)); uvc.append(U[ls].mean(0)); fi.append(p.index)
    cen = np.array(cen); uvc = np.array(uvc); q = np.clip((uvc * TEX).astype(int), 0, TEX - 1)
    got = img_c[q[:, 1], q[:, 0]]; unf = ~filled[q[:, 1], q[:, 0]]
    print('UVCHECK unfilled centroids', unf.sum(), cen[unf][:10].round(3).tolist())
    for j in np.where(unf)[0][:3]:
        p = me.polygons[fi[j]]; ls = list(range(p.loop_start, p.loop_start + p.loop_total)); print('UVCHECK face', fi[j], p.loop_total, (U[ls] * TEX).round(1).tolist(), [ti for ti in range(len(tri)) if tri[ti][0] in ls][:3])
    m = (np.abs(cen[:, 0]) > .17) & (cen[:, 2] > 1.0) & (cen[:, 2] < 1.32) & (got.mean(1) > .5)
    print('UVCHECK bright arm faces', m.sum(), cen[m][:10].round(3).tolist(), uvc[m][:5].round(4).tolist())
from scipy import ndimage
idx = ndimage.distance_transform_edt(~filled, return_distances=False, return_indices=True)
cs_ = int(.15 * TEX) + 2; img_c[:cs_, TEX - cs_:] = (.04, .04, .045); img_r[:cs_, TEX - cs_:] = .9; filled[:cs_, TEX - cs_:] = True
print("filled", filled.mean()); img_c = img_c[idx[0], idx[1]]; img_r = img_r[idx[0], idx[1]]
def mkimg(name, rgb):
    from PIL import Image
    fp = os.path.abspath(os.path.splitext(OUT)[0] + '_' + name + '.png')
    Image.fromarray((np.clip(rgb[::-1], 0, 1) * 255 + .5).astype(np.uint8)).save(fp)
    im = bpy.data.images.load(fp); im.colorspace_settings.name = 'sRGB' if name == 'uniform_col' else 'Non-Color'; return im
ic = mkimg('uniform_col', img_c); orm = np.stack([np.ones_like(img_r), img_r, np.zeros_like(img_r)], -1); ir = mkimg('uniform_orm', orm)
nt = bmat.node_tree; bs = nt.nodes['Principled BSDF']
t1 = nt.nodes.new('ShaderNodeTexImage'); t1.image = ic; nt.links.new(t1.outputs['Color'], bs.inputs['Base Color'])
t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = ir; sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t2.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])
for n in hmat.node_tree.nodes:
    if n.type == 'TEX_IMAGE' and n.image and max(n.image.size) > 2048: n.image.scale(2048, 2048)
if os.environ.get('NONRM'):
    for l in list(hmat.node_tree.links):
        if l.to_socket.name == 'Normal' or l.to_node.type == 'NORMAL_MAP': hmat.node_tree.links.remove(l)
hci = None
for l in hmat.node_tree.links:
    if l.to_socket.name == 'Base Color' and l.from_node.type == 'TEX_IMAGE': hci = l.from_node
if hci is not None:
    from PIL import Image
    im0 = hci.image; w_, h_ = im0.size; a = np.array(im0.pixels[:]).reshape(h_, w_, 4)[::-1, :, :3] * E('HEADMUL', .62)
    BAND = E('BAND', .07); ZT = tgt[2]; HB = []
    for p_ in me.polygons:
        if p_.material_index != 1: continue
        vi_ = list(p_.vertices)
        if V[vi_, 2].min() > ZT + E('OUTZ', .25): continue
        ls = list(range(p_.loop_start, p_.loop_start + p_.loop_total))
        for i in range(1, len(ls) - 1):
            tl = [ls[0], ls[i], ls[i + 1]]; uu = U[tl] * [w_, h_] - .5
            x0, y0 = np.floor(uu.min(0)).astype(int) - 1; x1, y1 = np.ceil(uu.max(0)).astype(int) + 1
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w_ - 1), min(y1, h_ - 1)
            if x1 < x0 or y1 < y0: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); q = np.c_[gx.ravel(), gy.ravel()].astype(float)
            T = np.array([uu[1] - uu[0], uu[2] - uu[0]]).T
            if abs(np.linalg.det(T)) < 1e-9: continue
            l12 = np.linalg.solve(T, (q - uu[0]).T).T; bc3 = np.c_[1 - l12.sum(1), l12]; ok = (bc3 > -.05).all(1)
            if not ok.any(): continue
            q = q[ok].astype(int); bc3 = bc3[ok]; pos = bc3 @ V[lv[tl]]
            wgt = 1 - ss(ZT + BAND - .025, ZT + BAND, pos[:, 2])
            rows = h_ - 1 - q[:, 1]; cur = a[rows, q[:, 0]]; lum = cur.mean(1); sl = headgrey.mean()
            out_ = (lum > sl * E('OUTL', 1.22)) | (cur[:, 2] - cur[:, 0] > .035) | (lum < sl * .45)
            wgt = np.maximum(wgt, out_ * (1 - ss(ZT + E('OUTZ', .25) - .02, ZT + E('OUTZ', .25), pos[:, 2])))
            nz = (vnoise(pos, 40) * .6 + vnoise(pos, 110) * .4)
            sk = headgrey[None] * (.88 + .2 * nz)[:, None]
            rows = h_ - 1 - q[:, 1]
            a[rows, q[:, 0]] = a[rows, q[:, 0]] * (1 - wgt[:, None]) + sk * wgt[:, None]
            NB = E('NBAND', .10); HB.append((np.c_[(q[:, 0] + .5) / w_, (q[:, 1] + .5) / h_], 1 - ss(ZT + NB - .03, ZT + NB, pos[:, 2])))
    from scipy import ndimage
    def coverage(w_, h_):
        cov = np.zeros((h_, w_), bool)
        for p_ in me.polygons:
            if p_.material_index != 1: continue
            ls = list(range(p_.loop_start, p_.loop_start + p_.loop_total))
            for i in range(1, len(ls) - 1):
                tl = [ls[0], ls[i], ls[i + 1]]; uu = U[tl] * [w_, h_] - .5
                x0, y0 = np.floor(uu.min(0)).astype(int); x1, y1 = np.ceil(uu.max(0)).astype(int)
                x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w_ - 1), min(y1, h_ - 1)
                if x1 < x0 or y1 < y0: continue
                gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); q = np.c_[gx.ravel(), gy.ravel()].astype(float)
                T = np.array([uu[1] - uu[0], uu[2] - uu[0]]).T
                if abs(np.linalg.det(T)) < 1e-12: cov[int(np.clip(uu[:, 1].mean(), 0, h_ - 1)), int(np.clip(uu[:, 0].mean(), 0, w_ - 1))] = True; continue
                l12 = np.linalg.solve(T, (q - uu[0]).T).T; bc3 = np.c_[1 - l12.sum(1), l12]; ok = (bc3 > -.01).all(1)
                q = q[ok].astype(int); cov[q[:, 1], q[:, 0]] = True
        return cov
    cov = coverage(w_, h_)
    covr = cov[::-1]
    gidx = ndimage.distance_transform_edt(~covr, return_distances=False, return_indices=True)
    import cv2
    lum_ = a.mean(2); sat_ = a.max(2) - a.min(2); sl_ = headgrey.mean()
    spec = covr & (lum_ > sl_ * E('SPECL', 1.30)) & (sat_ < .12)
    lab_, nl_ = ndimage.label(spec); sz_ = ndimage.sum(spec, lab_, range(1, nl_ + 1))
    small = np.isin(lab_, 1 + np.where(sz_ < E('SPECN', 900))[0])
    small = ndimage.binary_dilation(small, iterations=3) & covr
    a8 = (np.clip(a, 0, 1) * 255).astype(np.uint8)
    a = cv2.inpaint(a8, small.astype(np.uint8), 6, cv2.INPAINT_TELEA).astype(float) / 255
    print('head specks inpainted', int(small.sum()), 'px in', int((sz_ < E('SPECN', 900)).sum()), 'spots')
    a = a[gidx[0], gidx[1]]; print('head gutters filled', (~covr).mean().round(3))
    fp = os.path.abspath(os.path.splitext(OUT)[0] + '_head_col.png'); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(fp)
    hci.image = bpy.data.images.load(fp)
    print('head texture darkened', a.mean())
    huv_ = np.concatenate([x[0] for x in HB]); hw_ = np.concatenate([x[1] for x in HB])
    for nd in hmat.node_tree.nodes:
        if nd.type != 'TEX_IMAGE' or nd.name == hci.name or nd.image is None or 'head_col' in nd.image.name: continue
        im = nd.image; w2, h2 = im.size; px2 = np.array(im.pixels[:]).reshape(h2, w2, 4)[::-1, :, :3].copy()
        cc_ = np.clip((huv_[:, 0] * w2).astype(int), 0, w2 - 1); rr_ = np.clip(h2 - 1 - (huv_[:, 1] * h2).astype(int), 0, h2 - 1)
        isn = 'nrm' in im.name or 'orm' not in im.name and px2[..., 2].mean() > .7
        tgt_c = np.array([.5, .5, 1.]) if isn else np.r_[1., np.median(px2[rr_, cc_, 1]), np.median(px2[rr_, cc_, 2])]
        px2[rr_, cc_] = px2[rr_, cc_] * (1 - hw_[:, None]) + tgt_c * hw_[:, None]
        cv2_ = coverage(w2, h2)[::-1]; gi2 = ndimage.distance_transform_edt(~cv2_, return_distances=False, return_indices=True); px2 = px2[gi2[0], gi2[1]]
        print('head', im.name, 'size', w2, h2, 'gutters filled')
        fp2 = os.path.abspath(os.path.splitext(OUT)[0] + '_head_' + ('nrm' if isn else 'orm') + '.png'); Image.fromarray((np.clip(px2, 0, 1) * 255 + .5).astype(np.uint8)).save(fp2)
        nim = bpy.data.images.load(fp2); nim.colorspace_settings.name = 'Non-Color'; nd.image = nim; print('head', 'nrm' if isn else 'orm', 'band flattened', (hw_ > .5).sum())

# ---------------- armature
arm = bpy.data.armatures.new('rig'); ao = bpy.data.objects.new('rig', arm); bpy.context.scene.collection.objects.link(ao)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT'); eb = arm.edit_bones
def bone(n, a, b, par=None, conn=False):
    x = eb.new(n); x.head = Vector(a); x.tail = Vector(b)
    if par: x.parent = eb[par]; x.use_connect = conn
    return x
H = V[:, 2].max()
hipc = (jp('upperleg01.L', 'head') + jp('upperleg01.R', 'head')) / 2
neckb = np.array([0, cb[1], cb[2] - .02])
bone('hips', hipc + [0, 0, -.02], jp('spine03', 'head'))
bone('spine', jp('spine03', 'head'), neckb, 'hips', True)
bone('head', neckb, np.array([0, tgt[1], H]), 'spine', True)
for mh, k in (('R', 'L'), ('L', 'R')):          # game L is -x = MakeHuman .R
    sh = jp('upperarm01.' + mh, 'head'); el = jp('lowerarm01.' + mh, 'head'); wr = jp('wrist.' + mh, 'head')
    bone('clav' + k, jp('clavicle.' + mh, 'head'), sh, 'spine')
    bone('upper' + k, sh, el, 'clav' + k, True); bone('fore' + k, el, wr, 'upper' + k, True)
    bone('hand' + k, wr, wr + (wr - el) / np.linalg.norm(wr - el) * .09, 'fore' + k, True)
    hp = jp('upperleg01.' + mh, 'head'); kn = jp('lowerleg01.' + mh, 'head'); an = jp('foot.' + mh, 'head')
    bone('thigh' + k, hp, kn, 'hips'); bone('shin' + k, kn, an, 'thigh' + k, True)
    bone('foot' + k, an, an + np.array([0, -.13, -.035]), 'shin' + k, True)
bpy.ops.object.mode_set(mode='OBJECT')
# weights
G = {n: np.zeros(len(V)) for n in ['hips', 'spine', 'head'] + [b + s for b in ('clav', 'upper', 'fore', 'hand', 'thigh', 'shin', 'foot') for s in 'LR']}
for n, w in Wu.items():
    if n in G: G[n][:nb0] += w
G['head'][src == 1] = 1
fz = np.clip((V[:, 2] - cb[2]) / max(tgt[2] - cb[2], 1e-6), 0, 1)
G['head'][src == 2] = ss(0, 1, fz[src == 2]); G['spine'][src == 2] = 1 - G['head'][src == 2]
G['spine'][src == 3] = 1 - .25 * ss(cb[2], CZ1, V[src == 3, 2]); G['head'][src == 3] = .25 * ss(cb[2], CZ1, V[src == 3, 2])
# smooth the clavicle into the shoulder: a little of upper's weight near the shoulder top goes to clav
tot = sum(G.values()); tot[tot == 0] = 1
for n in G: G[n] /= tot
for n, w in G.items():
    g = body.vertex_groups.new(name=n); nz = np.where(w > .002)[0]
    for i in nz: g.add([int(i)], float(w[i]), 'REPLACE')
mod = body.modifiers.new('arm', 'ARMATURE'); mod.object = ao; body.parent = ao
print('verts', len(V), 'faces', len(me.polygons), 'height', H.round(3))
np.save(os.path.splitext(OUT)[0] + '_src.npy', src); np.savez(os.path.splitext(OUT)[0] + '_dbg.npz', V=V, src=src, U=U, lv=lv, tgt=tgt)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', use_selection=True, export_skins=True, export_animations=False,
                          export_image_format='JPEG', export_yup=True, export_apply=False)
print('exported', OUT, os.path.getsize(OUT))
