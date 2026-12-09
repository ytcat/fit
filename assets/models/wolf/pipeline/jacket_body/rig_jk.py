"""bpy: game version - decimate, cut mouth, blink morph, skeleton + skinning. Saves work/rig.blend. usage: rig.py [tris]"""
import bpy, bmesh, sys, numpy as np, math
from mathutils import Vector
W = '/home/user/wolf/ai/jk/'
TRIS = int(sys.argv[1]) if len(sys.argv) > 1 else 60000
XC = 0.018                                   # generated mesh is off-centre in x
bpy.ops.wm.open_mainfile(filepath=W + 'stage10.blend')
sc = bpy.context.scene
o = bpy.data.objects['body']; me = o.data; h7 = bpy.data.objects['head7']
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
for v in me.vertices:
    v.co.x += XC
for v in h7.data.vertices:
    v.co.x += XC
# ---------- the painted chain left lumps in the sculpt: relax them away (a real chain is added in dress_jk.py)
from PIL import Image as _PI
from scipy import ndimage as _ndi
_c0 = np.asarray(_PI.open(W + 'col_proj.png').convert('RGB'))[::-1].astype(np.float32) / 255; _TR = _c0.shape[0]
_gm = (_c0[..., 0] > _c0[..., 2] + 0.07) & (_c0[..., 1] > _c0[..., 2] + 0.03) & (_c0 @ np.array((.3, .59, .11), np.float32) > 0.22)
_gm = _ndi.binary_dilation(_gm, iterations=22)
_uv = np.zeros((len(me.vertices), 2)); _ul = me.uv_layers[0].data
for _l in me.loops:
    _uv[_l.vertex_index] = _ul[_l.index].uv[:]
_co = np.array([v.co[:] for v in me.vertices]); _ed = np.array([e.vertices[:] for e in me.edges])
_w = (_gm[np.clip((_uv[:, 1] * _TR).astype(int), 0, _TR - 1), np.clip((_uv[:, 0] * _TR).astype(int), 0, _TR - 1)] & (_co[:, 2] > 1.38) & (_co[:, 2] < 1.70) & (np.abs(_co[:, 0]) < 0.24) & (_co[:, 1] < 0.02)).astype(np.float32)
for _ in range(4):
    _a = np.zeros(len(_co)); _n = np.zeros(len(_co)); np.add.at(_a, _ed[:, 0], _w[_ed[:, 1]]); np.add.at(_a, _ed[:, 1], _w[_ed[:, 0]]); np.add.at(_n, _ed[:, 0], 1); np.add.at(_n, _ed[:, 1], 1); _w = np.maximum(_w, 0.7 * _a / np.maximum(_n, 1))
_P = _co.copy()
for _ in range(90):
    _acc = np.zeros_like(_P); _cnt = np.zeros(len(_P)); np.add.at(_acc, _ed[:, 0], _P[_ed[:, 1]]); np.add.at(_acc, _ed[:, 1], _P[_ed[:, 0]]); np.add.at(_cnt, _ed[:, 0], 1); np.add.at(_cnt, _ed[:, 1], 1)
    _P = _P + 0.5 * _w[:, None] * (_acc / np.maximum(_cnt, 1)[:, None] - _P)
for i, v in enumerate(me.vertices):
    v.co = Vector(_P[i])
me.update(); print('chain lumps relaxed on', int((_w > 0.3).sum()), 'verts')
for p in me.polygons: p.use_smooth = True
hi = o.copy(); hi.data = me.copy(); hi.name = 'hi'; sc.collection.objects.link(hi)
import os
EYE = eval(os.environ.get('EYE', '(0.051, -0.178, 1.815)'))
_eyes = [Vector((sg * EYE[0], EYE[1], EYE[2])) for sg in (1, -1)]
dg = o.vertex_groups.new(name='dec')
keep = [v.index for v in me.vertices if min((v.co - c).length for c in _eyes) < 0.07 or (v.co.y < -0.13 and 1.60 < v.co.z < 1.92 and abs(v.co.x) < 0.14)]
dg.add([v.index for v in me.vertices], 1.0, 'REPLACE'); dg.add(keep, 0.0, 'REPLACE')
d = o.modifiers.new('d', 'DECIMATE'); d.ratio = TRIS / len(me.polygons); d.vertex_group = 'dec'; d.vertex_group_factor = 1000.0; bpy.ops.object.modifier_apply(modifier='d')
o.vertex_groups.clear()
print('decimated', len(me.polygons))
# ---------- bake the full-resolution shape + leather / seam relief (height map) into the decimated body's normal map
for p in me.polygons: p.use_smooth = True
BUMP = float(os.environ.get('BUMP', 0.003))
_h = np.load(W + 'h10.npy'); _R = _h.shape[0]
himg = bpy.data.images.new('h', _R, _R, alpha=False, float_buffer=True); himg.colorspace_settings.name = 'Non-Color'
_buf = np.ones((_R, _R, 4), np.float32); _buf[..., :3] = _h[..., None]; himg.pixels.foreach_set(_buf.ravel())
hm = bpy.data.materials.new('hi'); hm.use_nodes = True; _nt = hm.node_tree; _bs = _nt.nodes['Principled BSDF']
_ht = _nt.nodes.new('ShaderNodeTexImage'); _ht.image = himg; _ht.interpolation = 'Cubic'
_bp = _nt.nodes.new('ShaderNodeBump'); _bp.inputs['Distance'].default_value = BUMP
_nt.links.new(_ht.outputs['Color'], _bp.inputs['Height']); _nt.links.new(_bp.outputs['Normal'], _bs.inputs['Normal'])
hi.data.materials.clear(); hi.data.materials.append(hm)
_lm = me.materials[0]; _ln = _lm.node_tree
nimg = bpy.data.images.new('nrm9', _R, _R, alpha=False); nimg.colorspace_settings.name = 'Non-Color'
_tn = _ln.nodes.new('ShaderNodeTexImage'); _tn.image = nimg; _ln.nodes.active = _tn
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
sc.render.bake.use_selected_to_active = True; sc.render.bake.cage_extrusion = 0.012; sc.render.bake.max_ray_distance = 0.03
sc.render.bake.margin = 8; sc.render.bake.use_clear = True
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o
import time as _t; _t0 = _t.time()
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
nimg.filepath_raw = W + 'nrm9.png'; nimg.file_format = 'PNG'; nimg.save(); print('baked high->low normal', round(_t.time() - _t0), 's')
bpy.data.objects.remove(hi)
# ORM: AO from the bakes, roughness / metal from texfix9
from PIL import ImageFilter as _IF
_ao = np.load(W + 'maps.npz')['ao']
_ao = np.asarray(_PI.fromarray((np.clip(_ao, 0, 1) * 255).astype(np.uint8)).resize((_R, _R), _PI.BICUBIC).filter(_IF.GaussianBlur(_R / 1024)), np.float32) / 255
_r = np.load(W + 'r10.npy'); _m = np.load(W + 'm.npy') if os.path.exists(W + 'm.npy') else np.zeros_like(_r)
_PI.fromarray((np.clip(np.stack([0.35 + 0.65 * _ao, _r, _m], -1), 0, 1) * 255 + 0.5).astype(np.uint8)[::-1]).save(W + 'orm.png')
SOFT_Z = 1.52; SOFT_IT = int(os.environ.get('SOFT_IT', 0)); exec(open('/home/user/lion/ai/soften.py').read())

# ---------- materials ----------
mat = me.materials[0]; mat.name = 'wolf'; nt = mat.node_tree; nt.nodes.clear()
bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], outn.inputs['Surface'])
ci = bpy.data.images.load(W + 'col10.png'); oi = bpy.data.images.load(W + 'orm.png'); oi.colorspace_settings.name = 'Non-Color'
ni = bpy.data.images.load(W + 'nrm9.png'); ni.colorspace_settings.name = 'Non-Color'
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = ci; to = nt.nodes.new('ShaderNodeTexImage'); to.image = oi; tnn = nt.nodes.new('ShaderNodeTexImage'); tnn.image = ni
sep = nt.nodes.new('ShaderNodeSeparateColor'); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0
nt.links.new(tc.outputs['Color'], bs.inputs['Base Color']); nt.links.new(to.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])
nt.links.new(tnn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat'); g.nodes.new('NodeGroupInput')
grp = nt.nodes.new('ShaderNodeGroup'); grp.node_tree = g; nt.links.new(sep.outputs['Red'], grp.inputs['Occlusion'])
mm = bpy.data.materials.new('mouth'); mm.use_nodes = True
mb = mm.node_tree.nodes['Principled BSDF']; mb.inputs['Base Color'].default_value = (0.30, 0.07, 0.07, 1); mb.inputs['Roughness'].default_value = 0.45
me.materials.append(mm)
# ---------- join the transplanted v7 head (material slot 2)
if h7.data.uv_layers[0].name != me.uv_layers[0].name:
    h7.data.uv_layers[0].name = me.uv_layers[0].name
bpy.ops.object.select_all(action='DESELECT'); h7.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.object.join(); me = o.data
HEADMAT = [m.name for m in me.materials].index('wolf_head'); print('joined head, material slot', HEADMAT, 'faces', len(me.polygons))


# ---------- mouth atlas texture ----------
from PIL import Image as PImage
_rng = np.random.default_rng(3); _T = 512
_bands = [((0.012, 0.010, 0.012), (0.50, 0.20, 0.21)),      # 0 lip (black) -> gum
          ((0.10, 0.025, 0.03), (0.56, 0.24, 0.25)),      # 1 palate / floor
          ((0.02, 0.004, 0.005), (0.20, 0.05, 0.06)),      # 2 throat
          ((0.55, 0.17, 0.21), (0.90, 0.46, 0.50)),      # 3 tongue
          ((0.62, 0.50, 0.32), (0.97, 0.95, 0.88))]      # 4 teeth (root -> tip)
_im = np.zeros((_T, _T, 3), np.float32); _vv = np.linspace(0, 1, _T)[:, None, None]
for _b, (_c0, _c1) in enumerate(_bands):
    _x0, _x1 = int(_b * _T / 5), int((_b + 1) * _T / 5)
    _im[:, _x0:_x1] = np.array(_c0) * (1 - _vv) + np.array(_c1) * _vv
_im += _rng.normal(0, 0.012, (_T, _T, 1)).astype(np.float32)
PImage.fromarray((np.clip(_im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)[::-1]).save(W + 'mouth.png')
mtx = mm.node_tree.nodes.new('ShaderNodeTexImage'); mtx.image = bpy.data.images.load(W + 'mouth.png')
mm.node_tree.links.new(mtx.outputs['Color'], mb.inputs['Base Color']); mb.inputs['Roughness'].default_value = 0.28
mm.use_backface_culling = False


def MUV(band, v):
    return ((band + 0.5) / 5.0, float(np.clip(v, 0.02, 0.98)))


# ---------- mouth cut along the real lip line ----------
KY = np.array(eval(os.environ.get('KY', '[-0.32, -0.284, -0.26, -0.23, -0.20, -0.175]')))
KZ = np.array(eval(os.environ.get('KZ', '[1.716, 1.716, 1.712, 1.708, 1.706, 1.706]')))
HINGE_Y = float(KY[-1]); PIVOT = Vector((0, -0.110, 1.696))
EYES = _eyes
UP = Vector((0, 0, 1))
fz = lambda y: float(np.interp(y, KY, KZ))
sd = lambda p: p.z - fz(p.y)
bm = bmesh.new(); bm.from_mesh(me)


def region(ya, yb):
    fs = [f for f in bm.faces if ya < f.calc_center_median().y < yb and abs(sd(f.calc_center_median())) < 0.05]
    return list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts}) + fs


for y in list(KY[1:]):
    bmesh.ops.bisect_plane(bm, geom=region(y - 0.03, y + 0.03), dist=1e-6, plane_co=(0, float(y), 0), plane_no=(0, 1, 0), clear_inner=False, clear_outer=False)
cut = []
for i in range(len(KY) - 1):
    dy, dz = KY[i + 1] - KY[i], KZ[i + 1] - KZ[i]
    r = bmesh.ops.bisect_plane(bm, geom=region(KY[i], KY[i + 1]), dist=1e-6, plane_co=(0, float(KY[i]), float(KZ[i])), plane_no=Vector((0, -dz, dy)).normalized(), clear_inner=False, clear_outer=False)
    cut += [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
cut = [e for e in set(cut) if e.is_valid and all(abs(sd(v.co)) < 2e-4 for v in e.verts) and max(v.co.y for v in e.verts) <= HINGE_Y + 1e-5]
print('cut edges', len(cut))
bmesh.ops.split_edges(bm, edges=cut)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
bm.to_mesh(me); bm.free(); me.update()

# ---------- skeleton ----------
import json as _js
J = {k: (tuple(v[0]), tuple(v[1]), v[2]) for k, v in _js.load(open(W + 'joints.json')).items()}
ad = bpy.data.armatures.new('Armature'); arm = bpy.data.objects.new('Armature', ad); sc.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for n, (h, t, p) in J.items():
    b = ad.edit_bones.new(n); b.head = h; b.tail = t; b.roll = 0
for n, (h, t, p) in J.items():
    if p:
        ad.edit_bones[n].parent = ad.edit_bones[p]
        ad.edit_bones[n].use_connect = (Vector(J[p][1]) - Vector(h)).length < 1e-4
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
try:
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
except Exception as ex:
    print('auto weights exception', ex)
co = np.array([v.co[:] for v in me.vertices])
ok = len(o.vertex_groups) > 0 and sum(1 for v in me.vertices if len(v.groups) > 0) > 0.98 * len(me.vertices)
print('bone heat ok:', ok)
if not ok:
    # fallback: distance-to-bone weights + graph smoothing
    o.vertex_groups.clear()
    if o.parent != arm:
        o.parent = arm
    if not any(m.type == 'ARMATURE' for m in o.modifiers):
        o.modifiers.new('Armature', 'ARMATURE').object = arm
    names = list(J.keys()); A = np.array([J[n][0] for n in names]); B = np.array([J[n][1] for n in names])
    Wt = np.zeros((len(co), len(names)), np.float32)
    for k in range(len(names)):
        ab = B[k] - A[k]; tt = np.clip(((co - A[k]) @ ab) / (ab @ ab), 0, 1); dist = np.linalg.norm(co - (A[k] + tt[:, None] * ab), axis=1)
        Wt[:, k] = 1.0 / (dist + 0.01) ** 4
    # arms never follow legs/hips and vice versa
    armk = [i for i, n in enumerate(names) if n.split('.')[0] in ('UpperArm', 'Forearm', 'Hand')]
    bodyk = [i for i, n in enumerate(names) if n.split('.')[0] in ('Hips', 'UpLeg', 'LowLeg', 'Spine', 'Tail1', 'Tail2')]
    isarm = (np.abs(co[:, 0]) > 0.30) & (co[:, 2] < 1.45) & (co[:, 2] > 0.75)
    Wt[np.ix_(isarm, bodyk)] = 0; Wt[np.ix_(~isarm & (co[:, 2] < 1.30), armk)] = 0
    for side, sgn in (('L', 1), ('R', -1)):
        wrong = [i for i, n in enumerate(names) if n.endswith('.' + side)]
        Wt[np.ix_(co[:, 0] * sgn < -0.03, wrong)] = 0
    Wt /= Wt.sum(1, keepdims=True)
    ed = np.array([e.vertices[:] for e in me.edges])
    for _ in range(12):
        acc = Wt.copy(); cnt = np.ones(len(co), np.float32)
        np.add.at(acc, ed[:, 0], Wt[ed[:, 1]]); np.add.at(acc, ed[:, 1], Wt[ed[:, 0]]); np.add.at(cnt, ed[:, 0], 1); np.add.at(cnt, ed[:, 1], 1)
        Wt = acc / cnt[:, None]
    top = np.argsort(-Wt, 1)[:, :4]
    for k, n in enumerate(names):
        o.vertex_groups.new(name=n)
    for i in range(len(co)):
        ws = Wt[i, top[i]]; ws = ws / ws.sum()
        for k, w in zip(top[i], ws):
            if w > 0.01:
                o.vertex_groups[names[k]].add([i], float(w), 'REPLACE')

# ---------- jaw / head weights in the snout ----------
co = np.array([v.co[:] for v in me.vertices])
SD = co[:, 2] - np.interp(co[:, 1], KY, KZ)
low = np.zeros(len(co), bool); upp = np.zeros(len(co), bool)
for p in me.polygons:
    c = Vector(p.center)
    if c.y < -0.15 and 1.64 < c.z < 1.80 and abs(c.x) < 0.10:
        (low if sd(c) < 0 else upp)[list(p.vertices)] = True
both = low & upp
vg = {g.name: g for g in o.vertex_groups}
ji, hi = vg['Jaw'].index, vg['Head'].index
for i in np.nonzero(low | upp)[0]:
    y = co[i, 1]; t = float(np.clip((-0.175 - y) / 0.05, 0, 1)); t = t * t * (3 - 2 * t)
    wj = t * (0.5 if both[i] else (1.0 if low[i] else 0.0))
    blend = float(np.clip((-0.15 - y) / 0.04, 0, 1))
    old = {g.group: g.weight for g in me.vertices[i].groups}
    for gi, w in old.items():
        o.vertex_groups[gi].add([int(i)], w * (1 - blend), 'REPLACE')
    oj = old.get(ji, 0) if low[i] else 0.0
    vg['Jaw'].add([int(i)], wj * blend + oj * (1 - blend), 'REPLACE')
    vg['Head'].add([int(i)], (1 - wj) * blend + (old.get(hi, 0) + old.get(ji, 0) - oj) * (1 - blend), 'REPLACE')
for v in me.vertices:          # bone heat leaks jaw weight onto the upper head (eyes, snout top): give it back to the head
    if not low[v.index]:
        w = {g.group: g.weight for g in v.groups}
        if w.get(ji, 0) > 0:
            vg['Head'].add([v.index], w.get(hi, 0) + w[ji], 'REPLACE'); vg['Jaw'].remove([v.index])

# ---------- weight hygiene: gloves hang next to the hips, bone heat bleeds across the gap.
# Use distance along the surface from each glove tip: body vertices near a glove in space are far from it on the surface.
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
_co = np.array([v.co[:] for v in me.vertices]); _ed = np.array([e.vertices[:] for e in me.edges])
_w = np.linalg.norm(_co[_ed[:, 0]] - _co[_ed[:, 1]], axis=1)
_G = coo_matrix((np.r_[_w, _w], (np.r_[_ed[:, 0], _ed[:, 1]], np.r_[_ed[:, 1], _ed[:, 0]])), shape=(len(_co), len(_co))).tocsr()
GEO = {}
for sdn, sg in (('L', 1), ('R', -1)):
    cand = np.nonzero((_co[:, 0] * sg > 0.33) & (_co[:, 2] < 1.0) & (_co[:, 2] > 0.70))[0]; seed = cand[np.argmin(_co[cand, 2])]
    GEO[sdn] = dijkstra(_G, indices=int(seed)); print('geo seed', sdn, _co[seed].round(3), 'shoulder top dist', GEO[sdn][np.argmin(np.linalg.norm(_co - np.array((sg * 0.28, 0.11, 1.60)), axis=1))].round(3))
gname = {g.index: g.name for g in o.vertex_groups}
LIM = {'Hand': 0.50, 'Forearm': 0.70, 'UpperArm': 1.10}
nfix = 0
for v in me.vertices:
    ws = {g.group: g.weight for g in v.groups}; bad = []
    dmin = min(GEO['L'][v.index], GEO['R'][v.index])
    for gi, w in ws.items():
        base, _, sdn = gname[gi].partition('.')
        if base in LIM and GEO[sdn][v.index] > LIM[base]:
            bad.append(gi)
        elif dmin < 0.42 and (base in ('Hips', 'Spine', 'UpLeg', 'LowLeg', 'Foot', 'Chest') or base.startswith('Tail')):
            bad.append(gi)
        elif base in LIM and GEO[sdn][v.index] > min(GEO['L'][v.index], GEO['R'][v.index]) + 0.3:
            bad.append(gi)                      # other side's arm
    if not bad:
        continue
    keep = {gi: w for gi, w in ws.items() if gi not in bad}; tot = sum(keep.values())
    for gi in bad:
        o.vertex_groups[gi].remove([v.index])
    if tot < 1e-4:
        sdn = 'L' if GEO['L'][v.index] < GEO['R'][v.index] else 'R'
        o.vertex_groups['Hand.' + sdn if dmin < 0.42 else 'Hips'].add([v.index], 1.0, 'REPLACE')
    else:
        for gi, w in keep.items():
            o.vertex_groups[gi].add([v.index], w / tot, 'REPLACE')
    nfix += 1
print('weight fixes', nfix)

# ---------- mouth interior: gums, palate, floor, throat, tongue, teeth ----------
bm = bmesh.new(); bm.from_mesh(me)
dl = bm.verts.layers.deform.verify(); uvl = bm.loops.layers.uv.verify()
bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table()
Y_TIP = min(v.co.y for v in bm.verts if 1.66 < v.co.z < 1.74 and abs(v.co.x) < 0.04)


def NV(p, bone):
    # bone: an index, or a lip vertex whose weights the new vertex takes (so the lining follows its lip at the mouth corner)
    v = bm.verts.new(p)
    if isinstance(bone, int):
        v[dl][bone] = 1.0
    elif isinstance(bone, float):      # jaw share (the tongue root stays with the head, like the skin around it)
        v[dl][ji] = bone; v[dl][hi] = 1.0 - bone
    else:
        for k_, w_ in bone[dl].items():
            v[dl][k_] = w_
    return v


def NF(vs, band, vvals, want):
    vs = list(vs)
    if len(set(vs)) < 3:
        return
    vv = [vvals[i] for i, x in enumerate(vs) if x not in vs[:i]]; vs = [x for i, x in enumerate(vs) if x not in vs[:i]]
    try:
        f = bm.faces.new(vs)
    except ValueError:
        return
    f.normal_update()
    if f.normal.dot(want) < 0:
        f.normal_flip(); 
    f.material_index = 1; f.smooth = True
    m = {x: val for x, val in zip(vs, vv)}
    for l in f.loops:
        l[uvl].uv = MUV(band, m[l.vert])


chains = {}
for side in (1, -1):
    be = [e for e in bm.edges if e.is_boundary and all(abs(sd(v.co)) < 3e-4 for v in e.verts) and (sd(e.link_faces[0].calc_center_median()) > 0) == (side > 0)]
    adj = {}
    for e in be:
        a, b = e.verts; adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
    ends = [v for v, n in adj.items() if len(n) == 1]
    best = []
    for st in ends:
        ch = [st]; prev = None
        while True:
            nx = [n for n in adj[ch[-1]] if n is not prev and n not in ch[-3:]]
            if not nx:
                break
            prev = ch[-1]; ch.append(nx[0])
            if len(ch) > len(adj) + 5:
                break
        if len(ch) > len(best):
            best = ch
    if best[0].co.x < best[-1].co.x:
        best.reverse()                      # start at +x hinge end
    chains[side] = best; print('lip chain', side, len(best), 'of', len(adj), 'ends', len(ends), [round(c, 3) for c in best[0].co], [round(c, 3) for c in best[-1].co])


def inward(p):
    c = Vector((0, min(max(p.y, Y_TIP + 0.045), HINGE_Y + 0.05), p.z)); d = c - p; d.z = 0
    L = d.length; return (d / L if L > 1e-6 else Vector((0, 1, 0))), L


back = {}
tooth_sites = {}
for side in (1, -1):
    bone = hi if side > 0 else ji
    ch = chains[side]; N = len(ch)
    DEPTH = 0.022 if side > 0 else 0.005
    r0 = ch; FL = 1.0 if side > 0 else 0.62; J = 7; R = [[] for _ in range(J + 1)]
    # one continuous vault: a thin gum shelf behind the lip, then J rings rising smoothly to the midline
    for v in ch:
        p = v.co; d, L = inward(p); k = float(np.clip(L / 0.035, 0, 1))
        hfade = float(np.clip((HINGE_Y - p.y) / 0.03, 0.25, 1)); o0 = min(0.013, 0.40 * L)
        for j in range(J + 1):
            t = j / J; R[j].append(NV(p + d * (o0 + (0.94 * L - o0) * t) + UP * (side * DEPTH * 1.25 * k * hfade * float(np.sin(0.5 * np.pi * t) ** 0.8)), v))
    r1, r2, r3 = R[0], R[1], R[J]
    want_c = lambda a: (inward(a.co)[0] * 0.6 - UP * side).normalized()
    dk = lambda v: float(np.clip((HINGE_Y + 0.03 - v.co.y) / 0.24, 0.2, 1))
    for k in range(N - 1):
        NF((r0[k], r0[k + 1], R[0][k + 1], R[0][k]), 0, (0.03, 0.03, 0.45, 0.45), -UP * side)
        NF((R[0][k], R[0][k + 1], R[1][k + 1], R[1][k]), 0, (0.45, 0.45, 0.95, 0.95), want_c(R[0][k]))
        for j in range(1, J):
            va = (0.95 - 0.45 * (j - 1) / (J - 1)) * FL; vb = (0.95 - 0.45 * j / (J - 1)) * FL
            fa = lambda v, q: q * (1 - (1 - dk(v)) * min(1.0, (j - 1) / 2.0)); fb = lambda v, q: q * (1 - (1 - dk(v)) * min(1.0, j / 2.0))
            NF((R[j][k], R[j][k + 1], R[j + 1][k + 1], R[j + 1][k]), 1, (fa(R[j][k], va), fa(R[j][k + 1], va), fb(R[j + 1][k + 1], vb), fb(R[j + 1][k], vb)), want_c(R[j][k]))
    for k in range(N // 2):
        a, b, c, d_ = r3[k], r3[k + 1], r3[N - 2 - k], r3[N - 1 - k]
        dark = lambda v: 0.5 * FL * dk(v)
        NF((a, b, c, d_), 1, (dark(a), dark(b), dark(c), dark(d_)), -UP * side)
    back[side] = [r0[0]] + [R[j][0] for j in range(J + 1)] + [R[j][N - 1] for j in range(J, -1, -1)] + [r0[N - 1]]
    # tooth sites: resample the lip chain by arc length
    P = np.array([v.co[:] for v in ch]); seg = np.linalg.norm(np.diff(P, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
    SP = 0.0125
    sv = np.arange(0.02 + (0 if side > 0 else SP / 2), s[-1] - 0.02, SP)
    tooth_sites[side] = [(Vector(np.array([np.interp(x, s, P[:, j]) for j in range(3)])), x / s[-1]) for x in sv]
# throat: joins the back edges of palate and floor
ub, lb = back[1], back[-1]
for k in range(len(ub) - 1):
    NF((ub[k], ub[k + 1], lb[k + 1], lb[k]), 2, (0.5, 0.5, 0.2, 0.2), Vector((0, -1, 0)))
# tongue (broad, flat, attached to the floor like a real alligator's)
lowP = np.array([v.co[:] for v in chains[-1]]); o_ = np.argsort(lowP[:, 1]); hw_y = lowP[o_, 1]; hw_x = np.abs(lowP[o_, 0])
hwf = lambda y: float(np.interp(y, hw_y, np.maximum.accumulate(hw_x)))
ys = np.linspace(HINGE_Y + 0.02, Y_TIP + 0.034, 18); rings = []; KT = 14
JW = lambda y: max(0.001, min(0.999, (lambda t: t * t * (3 - 2 * t))(float(np.clip((-0.175 - y) / 0.05, 0, 1)))))
for i, y in enumerate(ys):
    t = i / (len(ys) - 1); taper = float(np.clip(np.sin(0.5 * np.pi * (1 - t) / 0.22), 0.0, 1.0) ** 0.6) if t > 0.78 else 1.0
    w = max(0.004, min(0.034, (hwf(y) - 0.016) * 0.80) * max(taper, 0.12)); h = (0.019 - 0.008 * t) * max(taper, 0.25)
    zf = fz(y) - 0.005 * 1.25 * float(np.clip((HINGE_Y - y) / 0.03, 0.25, 1)) - 0.003
    ring = []
    for a in np.linspace(0, np.pi, KT + 1):
        groove = 1 - 0.14 * np.exp(-((a - np.pi / 2) / 0.22) ** 2) * (1 - t * 0.5)
        ring.append(NV(Vector((w * np.cos(a) * (1 + 0.10 * np.sin(a)), y, zf + h * (np.sin(a) ** 0.8) * groove)), float(JW(y))))
    rings.append(ring)
for i in range(len(rings) - 1):
    for k in range(KT):
        a, b, c, d_ = rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k]
        cen = (a.co + c.co) / 2; want = Vector((cen.x, 0, 0.03)).normalized()
        sh = lambda v: 0.35 + 0.6 * float(np.clip((v.co.z - (fz(v.co.y) - 0.035)) / 0.02, 0, 1))
        NF((a, b, c, d_), 3, (sh(a), sh(b), sh(c), sh(d_)), want)
tipc = NV(sum((v.co for v in rings[-1]), Vector()) / (KT + 1) + Vector((0, -0.003, 0)), ji)
for k in range(KT):
    NF((rings[-1][k], rings[-1][k + 1], tipc), 3, (0.6, 0.6, 0.6), Vector((0, -1, 0.3)).normalized())
# teeth: cones rooted in the gum shelf just inside the lip, pointing into the gap, slightly inward
ntooth = 0
for side in (1, -1):
    bone = hi if side > 0 else ji
    for n, (p, u) in enumerate(tooth_sites[side]):
        bone = min(chains[side], key=lambda q: (q.co - p).length_squared)
        d, L = inward(p)
        if L < 0.012 or p.y > HINGE_Y - 0.035:      # no teeth in the stretching corner of the mouth
            continue
        can = float(np.exp(-((abs(u - 0.5) - (0.105 if side > 0 else 0.075)) / 0.022) ** 2))   # canines either side of the incisors
        big = 0.6 + 1.5 * can
        h = (0.0125 if side > 0 else 0.0105) * big * (0.95 + 0.1 * np.cos(37 * abs(u - 0.5)))
        rad = 0.0034 + 0.16 * h
        base = p + d * min(0.0105, 0.45 * L) + UP * (side * 0.0035)
        ax = (-UP * side + d * 0.22).normalized()
        t1 = ax.cross(Vector((0.3, 0.9, 0.1))).normalized(); t2 = ax.cross(t1)
        K = 7
        rb = [NV(base + (t1 * np.cos(a) + t2 * np.sin(a)) * rad, bone) for a in np.linspace(0, 2 * np.pi, K, endpoint=False)]
        rm = [NV(base + ax * (h * 0.55) + d * (h * 0.04) + (t1 * np.cos(a) + t2 * np.sin(a)) * rad * 0.62, bone) for a in np.linspace(0, 2 * np.pi, K, endpoint=False)]
        tip = NV(base + ax * h + d * (h * 0.12), bone)
        for k in range(K):
            k2 = (k + 1) % K
            wdir = (rb[k].co + rb[k2].co) / 2 - base
            NF((rb[k], rb[k2], rm[k2], rm[k]), 4, (0.05, 0.05, 0.6, 0.6), wdir.normalized())
            NF((rm[k], rm[k2], tip), 4, (0.6, 0.6, 0.97), wdir.normalized())
        ntooth += 1
print('teeth', ntooth)
CORN = [tuple(chains[1][0].co), tuple(chains[1][-1].co)]
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
bm.to_mesh(me); bm.free(); me.validate(); me.update()
co = np.array([v.co[:] for v in me.vertices])
print('tris with mouth', len(me.polygons), 'mouth tris', sum(1 for p in me.polygons if p.material_index == 1))

LID = (0.0243, 0.0162); LIDFUR = (0.055, 1.775); LIDUV = 0.25
FRIEND = {'smile': 0.6, 'inner': 0.1, 'wide': 0.6, 'browup': 0.4, 'scale': 0.8}
exec(open(W + 'face_jk.py').read())


o.name = 'Wolf'
for p in me.polygons:
    p.use_smooth = True
bpy.ops.wm.save_as_mainfile(filepath=W + 'rig.blend')
print('saved rig', len(me.polygons), 'tris', len(arm.data.bones), 'bones')
