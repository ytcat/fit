"""bpy: dressed lion = generated body (one piece) + v7 head (mouth, morphs, eyes) + v7 tail + v7 hands, on the v7 skeleton and clips.
usage: assemble_lj.py look      -> <look>/asm.blend"""
import bpy, bmesh, numpy as np, sys, os, time
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
look = sys.argv[-1]; D = f'/home/user/lion/ai/lj/{look}/'; t0 = time.time()
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
KEEP = {'test': ['Lion_Gloves'], 'wraps': ['Lion_Hands', 'Lion_Bands'], 'street': ['Lion_Hands', 'Lion_Bands'], 'ring': ['Lion_Gloves']}[look]
SRC = {'test': ['Lion_Arms', 'Lion_Shorts'], 'wraps': ['Lion_Arms', 'Lion_Pants'], 'street': ['Lion_Hoodie', 'Lion_Jeans', 'Lion_Sneakers'], 'ring': ['Lion_Arms', 'Lion_Shorts']}[look]
XCUT = {'test': 0.33, 'ring': 0.33, 'wraps': 0.325, 'street': 0.33}[look]
RAD = {'test': 0.105, 'ring': 0.105, 'wraps': 0.095, 'street': 0.095}[look]
WRIST = {'test': -0.09, 'wraps': -0.04, 'street': -0.035, 'ring': -0.09}[look]
bpy.ops.wm.open_mainfile(filepath='/home/user/lion/ai/work/anim.blend')
sc = bpy.context.scene; arm = bpy.data.objects['Armature']
arm.animation_data.action = None
for pb in arm.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
lion = bpy.data.objects['Lion']
for k in lion.data.shape_keys.key_blocks: k.value = 0
BONES = [b.name for b in arm.data.bones]

def mesh_arrays(me):
    co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    E = np.zeros(len(me.edges) * 2, int); me.edges.foreach_get('vertices', E); return co, E.reshape(-1, 2)

# ---------- weight source: full v7 body + the v7 garments of this look
srcs = []
for n in ['Lion'] + SRC:
    s = bpy.data.objects[n]; c = s.copy(); c.data = s.data.copy(); c.name = 'ws_' + n; sc.collection.objects.link(c)
    if c.data.shape_keys: c.shape_key_clear()
    c.modifiers.clear(); c.parent = None; srcs.append(c)
bpy.ops.object.select_all(action='DESELECT')
for c in srcs: c.select_set(True)
bpy.context.view_layer.objects.active = srcs[0]; bpy.ops.object.join(); wsrc = srcs[0]; wsrc.name = 'wsrc'
for n in ['Lion_Arms', 'Lion_Hoodie', 'Lion_Jeans', 'Lion_Pants', 'Lion_Shorts', 'Lion_Sneakers', 'Lion_Top', 'Lion_Hands', 'Lion_Bands', 'Lion_Gloves']:
    if n not in KEEP and n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n])

# ---------- generated body
with bpy.data.libraries.load(D + 'stage.blend') as (a, b):
    b.objects = ['body', 'hi']
body, hi = b.objects
for o in (body, hi): sc.collection.objects.link(o)
bme = body.data
def smooth_band(ob, it):
    co, E = mesh_arrays(ob.data)
    ax = np.abs(co[:, 0])
    w = np.zeros(len(co))
    if look == 'wraps':   # track pants: ragged hip flaps and sharp pleats -> soft cotton folds
        w = np.maximum(w, ss(co[:, 2], 0.42, 0.52) * (1 - ss(co[:, 2], 1.10, 1.16)) * (1 - ss(ax, 0.33, 0.36)))
    # mane-to-shoulder edge of the generated body (jagged shards under the v7 mane)
    w = np.maximum(w, ss(co[:, 2], 1.36, 1.42) * (1 - ss(co[:, 2], 1.62, 1.66)) * ss(ax, 0.10, 0.14) * (1 - ss(ax, 0.30, 0.33)))
    deg = np.zeros(len(co)); np.add.at(deg, E[:, 0], 1); np.add.at(deg, E[:, 1], 1)
    for _ in range(it):
        acc = np.zeros_like(co); np.add.at(acc, E[:, 0], co[E[:, 1]]); np.add.at(acc, E[:, 1], co[E[:, 0]])
        co = co + (0.5 * w)[:, None] * (acc / np.maximum(deg, 1)[:, None] - co)
    ob.data.vertices.foreach_set('co', co.ravel()); ob.data.update(); print('hip band smoothed', ob.name, int((w > 0.01).sum()))
smooth_band(body, 24); smooth_band(hi, 60)
if look == 'wraps':   # hanging side flap of the track pants: a thin sheet off the outer leg -> delete it, the leg wall behind stays
    bme.update(); co_, _ = mesh_arrays(bme); nr_ = np.array([v.normal[:] for v in bme.vertices])
    bvf = BVHTree.FromPolygons(co_.tolist(), [list(p.vertices) for p in bme.polygons]); th = np.full(len(co_), 9.0)
    for i in np.nonzero((co_[:, 2] > 0.3) & (co_[:, 2] < 1.15) & (np.abs(co_[:, 0]) > 0.2))[0]:
        h = bvf.ray_cast(Vector(co_[i] - nr_[i] * 0.001), Vector(-nr_[i]), 0.05)
        if h[0] is not None: th[i] = h[3]
    thin = th < 0.015
    bmf = bmesh.new(); bmf.from_mesh(bme); bmf.faces.ensure_lookup_table()
    kill = [f for f in bmf.faces if sum(thin[v.index] for v in f.verts) >= 2]
    bmesh.ops.delete(bmf, geom=kill, context='FACES'); bmesh.ops.delete(bmf, geom=[v for v in bmf.verts if not v.link_faces], context='VERTS')
    bmf.to_mesh(bme); bmf.free(); bme.update(); print('pants flap faces removed', len(kill))

# normal: full-resolution generated shape baked into the low body (tangent space)
RN = 2048
nimg = bpy.data.images.new('body_nrm', RN, RN, alpha=False); nimg.colorspace_settings.name = 'Non-Color'
mat = bme.materials[0]; mat.name = 'lion_body'; nt = mat.node_tree
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nimg; nt.nodes.active = tn
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
sc.render.bake.use_selected_to_active = True; sc.render.bake.cage_extrusion = 0.01; sc.render.bake.max_ray_distance = 0.03; sc.render.bake.margin = 8
for p in hi.data.polygons: p.use_smooth = True
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT'); nimg.filepath_raw = D + 'nrm.png'; nimg.file_format = 'PNG'
if look == 'wraps':
    md = np.load(D + 'maps.npz'); mp = md['pos'].reshape(-1, 3); cl = np.asarray(bpy.data.images.load(D + 'col.png').pixels[:], np.float32).reshape(-1, 4)[:, :3]
    pw = (mp[:, 2] > 0.14) * (mp[:, 2] < 1.16) * ((cl[:, 0] - cl[:, 2]) < 0.05) * (cl @ np.array((.3, .59, .11)) < 0.30) * md['valid'].reshape(-1)
    from scipy import ndimage as _nd
    pw = _nd.gaussian_filter(pw.reshape(RN, RN).astype(np.float32), 3).reshape(-1) * 0.9
    px = np.asarray(nimg.pixels[:], np.float32).reshape(-1, 4); px[:, :3] = px[:, :3] * (1 - pw[:, None]) + np.array((0.5, 0.5, 1.0))[None] * pw[:, None]
    nimg.pixels.foreach_set(px.ravel()); print('pants normals flattened', int((pw > 0.3).sum()))
nimg.save()
sc.render.bake.use_selected_to_active = False
bpy.data.objects.remove(hi); print('normal baked', round(time.time() - t0))

# ---------- head: v7 above a tilted neck plane; body inside the v7 head removed
P0 = np.array((0.0, 0.0, 1.585)); NV = np.array((0.0, -0.22, 1.0)); NV /= np.linalg.norm(NV)
dist_plane = lambda P: (P - P0) @ NV
lme = lion.data; c7, E7 = mesh_arrays(lme)
gi = {g.name: g.index for g in lion.vertex_groups}
W7 = np.zeros((len(c7), len(gi)), np.float32)
for v in lme.vertices:
    for g in v.groups: W7[v.index, g.group] = g.weight
tailw = sum(W7[:, gi['Tail%d' % i]] for i in range(1, 6))
d7 = dist_plane(c7)
keep7 = (d7 > -0.035 + 0.05 * ss(c7[:, 1], -0.02, 0.08)) & (np.abs(c7[:, 0]) < 0.30)
keept = (tailw > 0.12) & (c7[:, 2] < 1.08) & (c7[:, 1] > 0.10)
cb, Eb = mesh_arrays(bme); fb = [list(p.vertices) for p in bme.polygons]
bvh = BVHTree.FromPolygons(cb.tolist(), fb)
# conform the lower band of the v7 head just under the generated body surface
lme.update(); n7 = np.array([v.normal[:] for v in lme.vertices])
wc = (1 - ss(d7, 0.012 + 0.04 * ss(c7[:, 1], 0.0, 0.06), 0.05 + 0.05 * ss(c7[:, 1], 0.0, 0.06))) * keep7
wc = np.maximum(wc, ss(np.abs(c7[:, 0]), 0.24, 0.295) * (1 - ss(d7, 0.06, 0.14)) * keep7)
if look == 'street': wc = np.maximum(wc, (1 - ss(d7, 0.05, 0.11)) * keep7)   # tuck the mane's lower edge under the hoodie collar
dsp = np.zeros(len(c7))
for i in np.nonzero(wc > 1e-3)[0]:
    p = Vector(c7[i]); n = Vector(n7[i]); best = None
    for sgn in (1, -1):
        h = bvh.ray_cast(p, n * sgn, 0.07)
        if h[0] is not None and (best is None or h[3] < abs(best)): best = h[3] * sgn
    if best is not None: dsp[i] = best - 0.004
has = (dsp != 0).astype(float)
for _ in range(8):
    a1 = np.zeros(len(c7)); a2 = np.zeros(len(c7)); np.add.at(a1, E7[:, 0], dsp[E7[:, 1]]); np.add.at(a1, E7[:, 1], dsp[E7[:, 0]]); np.add.at(a2, E7[:, 0], has[E7[:, 1]]); np.add.at(a2, E7[:, 1], has[E7[:, 0]])
    dsp = np.where(a2 > 0, 0.5 * dsp + 0.5 * a1 / np.maximum(a2, 1e-9) * (has > 0), dsp)
newc = c7 + n7 * (dsp * wc)[:, None]
nout = 0
for i in np.nonzero(wc > 0.3)[0]:
    q, n, _, _ = bvh.find_nearest(Vector(newc[i]))
    if q is not None and (Vector(newc[i]) - q).dot(n) > -0.006:
        newc[i] = np.array(q) - np.array(n) * 0.007; nout += 1
delta = newc - c7
for kb in lme.shape_keys.key_blocks:                 # same offset on every shape key (morphs keep their deltas)
    kc = np.zeros(len(c7) * 3); kb.data.foreach_get('co', kc); kb.data.foreach_set('co', (kc.reshape(-1, 3) + delta).ravel())
lme.vertices.foreach_set('co', newc.ravel()); lme.update()
print('v7 band conformed', int((wc > 1e-3).sum()), 'pushed under', nout)
# delete everything of v7 that is not head or tail (edit mode keeps the shape keys)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = lion; lion.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
dele7 = ~(keep7 | keept)
for v in lme.vertices: v.select = bool(dele7[v.index])
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT')
print('v7 piece faces', len(lme.polygons))
# body: remove what lies inside the v7 head
hc, _ = mesh_arrays(lme)
headf = [list(p.vertices) for p in lme.polygons if hc[list(p.vertices), 2].min() > 1.3]
bvh7 = BVHTree.FromPolygons(hc.tolist(), headf)
db = dist_plane(cb)
NEAR = 0.03
dele = np.zeros(len(cb), bool)
for i in np.nonzero((db > 0.012) & (np.abs(cb[:, 0]) < 0.32))[0]:
    q, n, _, dd = bvh7.find_nearest(Vector(cb[i]))
    if q is None: continue
    off = (Vector(cb[i]) - q).dot(n)
    if off < 0.006 or (db[i] > 0.04 and dd < NEAR): dele[i] = True
    if look == 'street' and db[i] > 0.03 and cb[i, 1] < 0.0 and abs(cb[i, 0]) < 0.17: dele[i] = True   # generated mane in front of the face
for _ in range(4):
    acc = np.zeros(len(cb)); cnt = np.zeros(len(cb)); np.add.at(acc, Eb[:, 0], dele[Eb[:, 1]]); np.add.at(acc, Eb[:, 1], dele[Eb[:, 0]]); np.add.at(cnt, Eb[:, 0], 1); np.add.at(cnt, Eb[:, 1], 1)
    fr = acc / np.maximum(cnt, 1); dele = np.where(fr > 0.6, True, np.where(fr < 0.4, False, dele)) & (db > 0.012)
# hands: cut the generated forearm at the wrist (the v7 hand pieces reach 5 cm up into it)
for sd in ('L', 'R'):
    bn = arm.data.bones['Hand.' + sd]; H = np.array(bn.head_local); dr = np.array(bn.tail_local) - H; dr /= np.linalg.norm(dr)
    rel = cb - H; pr = rel @ dr; rad = np.linalg.norm(rel - pr[:, None] * dr[None], axis=1)
    sg = 1 if sd == 'L' else -1
    dele |= (pr > WRIST) & (pr < 0.40) & (rad < 0.22) & (cb[:, 0] * sg > XCUT)
bm = bmesh.new(); bm.from_mesh(bme); bm.verts.ensure_lookup_table()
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
comps.sort(key=len); bmesh.ops.delete(bm, geom=[v for c in comps[:-1] for v in c], context='VERTS')
nf = bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=24)
uvl = bm.loops.layers.uv.active
for f_ in nf['faces']:
    ref = next((l[uvl].uv.copy() for l in f_.verts[0].link_loops if l.face not in nf['faces']), None)
    if ref is not None:
        for l in f_.loops: l[uvl].uv = ref
bm.to_mesh(bme); bm.free(); bme.update()
print('body removed', int(dele.sum()), 'islands', len(comps) - 1, 'holes filled', len(nf['faces']), 'faces', len(bme.polygons))

# ---------- skin weights: transferred from the v7 body and garments, smoothed, then cleaned by surface distance from the wrists
for n in BONES: body.vertex_groups.new(name=n)
dt = body.modifiers.new('dt', 'DATA_TRANSFER'); dt.object = wsrc; dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}
dt.vert_mapping = 'POLYINTERP_NEAREST'; dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.modifier_apply(modifier='dt')
bpy.data.objects.remove(wsrc)
co, E = mesh_arrays(bme); NB = len(BONES); bi = {n: i for i, n in enumerate(BONES)}
Wt = np.zeros((len(co), NB), np.float32)
for v in bme.vertices:
    for g in v.groups: Wt[v.index, g.group] += g.weight
Wt[:, bi['Head']] += Wt[:, bi['Jaw']]; Wt[:, bi['Jaw']] = 0
for i, n in enumerate(BONES):                         # no left weights on the right side and vice versa
    if n.endswith('.L'): Wt[co[:, 0] < -0.03, i] = 0
    if n.endswith('.R'): Wt[co[:, 0] > 0.03, i] = 0
wl = np.linalg.norm(co[E[:, 0]] - co[E[:, 1]], axis=1)
G = coo_matrix((np.r_[wl, wl], (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(len(co), len(co))).tocsr()
GEO = {}
for sd, sg in (('L', 1), ('R', -1)):
    bn = arm.data.bones['Hand.' + sd]; H = np.array(bn.head_local)
    dh = np.linalg.norm(co - H, axis=1); dh[co[:, 0] * (1 if sd == 'L' else -1) < 0.2] = 9
    seeds = np.nonzero(dh < dh.min() + 0.03)[0]; print('wrist seeds', sd, len(seeds), round(float(dh.min()), 3))
    GEO[sd] = dijkstra(G, indices=seeds, min_only=True, limit=2.0)
LIM = {'Hand': 0.20, 'Forearm': 0.42, 'UpperArm': 0.80}
dmin = np.minimum(GEO['L'], GEO['R'])
for i, n in enumerate(BONES):
    base, _, sd = n.partition('.')
    if base in LIM:
        Wt[GEO[sd] > LIM[base], i] = 0
    elif base in ('Hips', 'Spine', 'Chest', 'UpLeg', 'LowLeg', 'Foot', 'Neck', 'Head') or base.startswith('Tail'):
        Wt[dmin < 0.24, i] = 0
for _ in range(3):
    acc = Wt.copy(); cnt = np.ones(len(co), np.float32)
    np.add.at(acc, E[:, 0], Wt[E[:, 1]]); np.add.at(acc, E[:, 1], Wt[E[:, 0]]); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1)
    Wt = acc / cnt[:, None]
empty = Wt.sum(1) < 1e-4
Wt[empty & (dmin < 0.3)] = 0
for sd in ('L', 'R'):
    Wt[empty & (GEO[sd] < 0.3), bi['Forearm.' + sd]] = 1
Wt[Wt.sum(1) < 1e-4, bi['Hips']] = 1
top = np.argsort(-Wt, 1)[:, :4]
body.vertex_groups.clear()
for n in BONES: body.vertex_groups.new(name=n)
for i in range(len(co)):
    ws = Wt[i, top[i]]; ws = ws / ws.sum()
    for k, w in zip(top[i], ws):
        if w > 0.01: body.vertex_groups[int(k)].add([i], float(w), 'REPLACE')
body.parent = arm; md = body.modifiers.new('Armature', 'ARMATURE'); md.object = arm
body.name = 'Lion_Body'; bme.name = 'Lion_Body'
print('weights done', round(time.time() - t0))

# ---------- body material
nt.nodes.clear()
bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); on = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], on.inputs['Surface'])
def tex(path, nc):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path)
    if nc: t.image.colorspace_settings.name = 'Non-Color'
    return t
tc = tex(D + 'col.png', False); to = tex(D + 'orm.png', True); tnn = nt.nodes.new('ShaderNodeTexImage'); tnn.image = nimg
sep = nt.nodes.new('ShaderNodeSeparateColor'); nm = nt.nodes.new('ShaderNodeNormalMap')
nt.links.new(tc.outputs['Color'], bs.inputs['Base Color']); nt.links.new(to.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bs.inputs['Roughness']); nt.links.new(tnn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
bs.inputs['Metallic'].default_value = 0.0
g = bpy.data.node_groups.get('glTF Material Output')
if g:
    grp = nt.nodes.new('ShaderNodeGroup'); grp.node_tree = g; nt.links.new(sep.outputs['Red'], grp.inputs[0])

# ---------- head + tail on their own 2048 atlas (baked from the v7 4096 atlas)
lm = bpy.data.materials['lion']; ln = lm.node_tree
old = lme.uv_layers[0]; old.name = 'UVMap'; new = lme.uv_layers.new(name='UVHead')
for i in range(len(new.data)): new.data[i].uv = old.data[i].uv
li = [m.name for m in lme.materials].index('lion')
lme.uv_layers.active = new
bpy.ops.object.select_all(action='DESELECT'); lion.select_set(True); bpy.context.view_layer.objects.active = lion
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
for p in lme.polygons: p.select = p.material_index == li
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=0.004, area_weight=0.0); bpy.ops.object.mode_set(mode='OBJECT')
uvn = ln.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'UVMap'
for n in ln.nodes:
    if n.type == 'TEX_IMAGE': ln.links.new(uvn.outputs['UV'], n.inputs['Vector'])
    if n.type == 'NORMAL_MAP': n.uv_map = 'UVMap'
outn = [n for n in ln.nodes if n.type == 'OUTPUT_MATERIAL'][0]; bsdf = [n for n in ln.nodes if n.type == 'BSDF_PRINCIPLED'][0]
em = ln.nodes.new('ShaderNodeEmission')
target = ln.nodes.new('ShaderNodeTexImage'); ln.nodes.active = target
mm = [m for m in lme.materials if m.name != 'lion']
for m in mm:                       # bake only the lion material: give the others an inactive image node too
    t_ = m.node_tree.nodes.new('ShaderNodeTexImage'); t_.image = bpy.data.images.new('dummy', 8, 8); m.node_tree.nodes.active = t_
srcimg = {n.image.name: n for n in ln.nodes if n.type == 'TEX_IMAGE' and n.image}
res = {}
for key, imgname, nc in (('col', 'col_g2.png', False), ('orm', 'orm.png', True)):
    im = bpy.data.images.new('head_' + key, 2048, 2048, alpha=False); im.colorspace_settings.name = 'Non-Color' if nc else 'sRGB'
    target.image = im; ln.links.new(srcimg[imgname].outputs['Color'], em.inputs['Color']); ln.links.new(em.outputs[0], outn.inputs['Surface'])
    sc.render.bake.margin = 6; bpy.ops.object.bake(type='EMIT'); res[key] = im
im = bpy.data.images.new('head_nrm', 2048, 2048, alpha=False); im.colorspace_settings.name = 'Non-Color'; target.image = im
ln.links.new(bsdf.outputs[0], outn.inputs['Surface']); bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', uv_layer='UVHead'); res['nrm'] = im
for k, im in res.items():
    im.filepath_raw = D + 'head_%s.png' % k; im.file_format = 'PNG'; im.save()
lme.uv_layers.remove(lme.uv_layers['UVMap']); lme.uv_layers['UVHead'].name = 'UVMap'
for m in mm:
    for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.name.startswith('dummy')]: m.node_tree.nodes.remove(n)
ln.nodes.clear()
bs = ln.nodes.new('ShaderNodeBsdfPrincipled'); on = ln.nodes.new('ShaderNodeOutputMaterial'); ln.links.new(bs.outputs[0], on.inputs['Surface'])
tc = ln.nodes.new('ShaderNodeTexImage'); tc.image = res['col']; to = ln.nodes.new('ShaderNodeTexImage'); to.image = res['orm']; tq = ln.nodes.new('ShaderNodeTexImage'); tq.image = res['nrm']
sep = ln.nodes.new('ShaderNodeSeparateColor'); nm = ln.nodes.new('ShaderNodeNormalMap')
ln.links.new(tc.outputs['Color'], bs.inputs['Base Color']); ln.links.new(to.outputs['Color'], sep.inputs['Color']); ln.links.new(sep.outputs['Green'], bs.inputs['Roughness'])
ln.links.new(sep.outputs['Blue'], bs.inputs['Metallic']); ln.links.new(tq.outputs['Color'], nm.inputs['Color']); ln.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
if g:
    grp = ln.nodes.new('ShaderNodeGroup'); grp.node_tree = g; ln.links.new(sep.outputs['Red'], grp.inputs[0])
lm.name = 'lion_head'
print('head atlas baked', round(time.time() - t0))
for o in list(bpy.data.objects):
    if o.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath=D + 'asm.blend'); print('saved asm', look, round(time.time() - t0))
