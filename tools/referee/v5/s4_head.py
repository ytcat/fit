"""Stage 4 (Blender): rhino head cut on a slanted plane (Bisect), back of the head rounded (Cast modifier on a vertex group),
bridged to the MakeHuman neck (Bridge Edge Loops + Smooth on the neck group), black knit collar band (duplicated band + Solidify)."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
L = np.load(os.path.splitext(os.path.abspath(IN))[0] + '_lvl.npz'); zneck = float(L['zneck'])
sc = bpy.context.scene
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def loops_of(bm):
    out, seen = [], set()
    for e in bm.edges:
        if not e.is_boundary or e.index in seen: continue
        L_, v0, e0 = [], e.verts[0], e
        while True:
            seen.add(e0.index); L_.append(v0); v1 = e0.other_vert(v0)
            nxt = [x for x in v1.link_edges if x.is_boundary and x.index not in seen]
            if not nxt: break
            v0, e0 = v1, nxt[0]
        out.append(L_)
    return sorted(out, key=len, reverse=True)
print('neck joints z', round(jp('neck01', 'head')[2], 3), round(jp('neck01', 'tail')[2], 3), 'zneck', round(zneck, 3))
# ---- body: cut the human head off at the neck
zcut = zneck + E('NECKCUT', .045)
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > zcut], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(body.data); bm.free()
# ---- head: import, weld, slanted cut, keep the main piece
bpy.ops.import_scene.gltf(filepath=E and os.environ.get('HEAD_SRC', 'referee3b.glb'))
ho = [o for o in bpy.context.selected_objects if o.type == 'MESH'][0]; ho.name = 'head'
activate(ho); bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(sc.objects):
    if o.type == 'EMPTY': bpy.data.objects.remove(o)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5)
fz, bz = E('CUTF', 1.555), E('CUTB', 1.70)                        # cut height under the chin / at the nape
pn = Vector((0, -(bz - fz), .52)).normalized()
bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.bisect(plane_co=(0, -.25, fz), plane_no=pn, clear_inner=True)
bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
bm = bmesh.new(); bm.from_mesh(ho.data); bm.verts.ensure_lookup_table()
# keep the largest connected piece
lab = {}; comp = []
for v in bm.verts:
    if v.index in lab: continue
    st_ = [v]; lab[v.index] = len(comp); c = [v]
    while st_:
        u = st_.pop()
        for e in u.link_edges:
            w = e.other_vert(u)
            if w.index not in lab: lab[w.index] = len(comp); st_.append(w); c.append(w)
    comp.append(c)
big = max(range(len(comp)), key=lambda i: len(comp[i]))
bmesh.ops.delete(bm, geom=[v for i, c in enumerate(comp) if i != big for v in c], context='VERTS')
bm.to_mesh(ho.data); bm.free(); print('head pieces', len(comp))
# ---- round the back of the head: Cast (sphere) on a vertex group that fades in toward the nape
H = np.array([v.co[:] for v in ho.data.vertices])
cz = E('CASTZ', 1.74); cy = E('CASTY', .02)
wgt = np.clip((H[:, 1] - E('CASTY0', .14)) / .12, 0, 1) * np.clip((E('CASTZ1', 1.90) - H[:, 2]) / .10, 0, 1)
g = ho.vertex_groups.new(name='nape')
for i in np.where(wgt > 0)[0]: g.add([int(i)], float(wgt[i]), 'REPLACE')
emp = bpy.data.objects.new('castc', None); sc.collection.objects.link(emp); emp.location = (0, cy, cz)
ca = ho.modifiers.new('round', 'CAST'); ca.cast_type = 'SPHERE'; ca.factor = E('CAST', .35); ca.vertex_group = 'nape'; ca.object = emp; ca.use_x = ca.use_y = ca.use_z = True
ca.size = E('CASTR', .26); ca.radius = 0; ca.use_transform = True
apply_all(ho); bpy.data.objects.remove(emp)
# ---- scale and place the head over the neck
bm = bmesh.new(); bm.from_mesh(ho.data); hl = loops_of(bm)[0]; ch = np.mean([v.co[:] for v in hl], 0); bm.free()
bb = bmesh.new(); bb.from_mesh(body.data); bl = [L_ for L_ in loops_of(bb) if np.mean([v.co.z for v in L_]) > zcut - .03][0]; cb = np.mean([v.co[:] for v in bl], 0); bb.free()
HS = E('HS', .74); tgt = Vector((0, cb[1] + E('HY', -.02), cb[2] + E('HZ', .14)))
ho.matrix_world = Matrix.Translation(tgt) @ Matrix.Rotation(math.radians(E('HPITCH', 6)), 4, 'X') @ Matrix.Scale(HS, 4) @ Matrix.Translation(-Vector(ch))
activate(ho); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
print('body loop', len(bl), np.round(cb, 3), 'head loop', len(hl), np.round(ch, 3), '->', tuple(round(a, 3) for a in tgt))
# ---- neck: extrude the head's rim down to an ellipse under the collar (same vertex count every ring), loop cuts, Smooth
nb_keep = zneck + E('NECKLOW', .005)
bm = bmesh.new(); bm.from_mesh(body.data)                 # the body's own neck goes (hidden inside the new neck)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > nb_keep], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(body.data); bm.free()
BV = np.array([v.co[:] for v in body.data.vertices]); nk = BV[np.abs(BV[:, 2] - nb_keep) < .01]
ncx, ncy = 0.0, nk[:, 1].mean(); nrx = np.abs(nk[:, 0]).max() * E('NECKRX', .95); nry = (nk[:, 1].max() - nk[:, 1].min()) / 2 * E('NECKRY', 1.05)
hmat = ho.data.materials[0]; hmat.name = 'rhino_head'
skin = bpy.data.materials.new('skin'); ho.data.materials.append(skin)
activate(ho); bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(ho.data)
rim = loops_of(bm)[0]; nh0 = len(bm.verts); nf0 = len(bm.faces)
zb_ = nb_keep - E('NECKDOWN', .015)
hc = np.mean([v.co[:] for v in rim], 0)
ring = [bm.verts.new((ncx + nrx * math.sin(a_), ncy - nry * math.cos(a_), zb_)) for a_ in [math.atan2(v.co.x - hc[0], -(v.co.y - hc[1])) for v in rim]]
for i in range(len(ring)): bm.edges.new((ring[i], ring[(i + 1) % len(ring)]))
for e in bm.edges: e.select_set(False)
for v in bm.verts: v.select_set(False)
for L_ in (rim, ring):
    for i in range(len(L_)):
        e = bm.edges.get((L_[i], L_[(i + 1) % len(L_)]))
        if e: e.select_set(True)
bmesh.update_edit_mesh(ho.data)
bpy.ops.mesh.bridge_edge_loops(number_cuts=int(E('NECKCUTS', 8)), interpolation='SURFACE', smoothness=E('NECKSMOOTH', 1.0), profile_shape_factor=E('NECKPROF', -.25))
bm = bmesh.from_edit_mesh(ho.data); bm.faces.ensure_lookup_table()
# neck faces keep the head material, all at one UV point whose texel is the head's typical skin tone (no stretched streaks)
uvl = bm.loops.layers.uv.active
img = [n for n in ho.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.name.startswith('col')][0].image
iw, ih = img.size; IP = np.array(img.pixels[:]).reshape(ih, iw, 4)[:, :, :3]
ruv = []
for v in rim:
    l_ = [l for l in v.link_loops if l.face.index < nf0]
    if l_: ruv.append(l_[0][uvl].uv[:])
ruv = np.array(ruv); rc = IP[np.clip((ruv[:, 1] * ih).astype(int), 0, ih - 1), np.clip((ruv[:, 0] * iw).astype(int), 0, iw - 1)]
best = ruv[np.argmin(np.linalg.norm(rc - np.median(rc, 0), axis=1))]
for f in bm.faces[nf0:]:
    f.material_index = 0
    for l in f.loops: l[uvl].uv = best
print('neck uv', best.round(3), 'rim colour', np.median(rc, 0).round(3))
bmesh.update_edit_mesh(ho.data); bpy.ops.object.mode_set(mode='OBJECT')
H = np.array([v.co[:] for v in ho.data.vertices]); isneck = np.zeros(len(H), bool); isneck[nh0:] = True
rimi = np.array([v.index for v in rim]) if False else None
gw = isneck * 1.0
g = ho.vertex_groups.new(name='necksm')
for i in np.where(gw > 0)[0]: g.add([int(i)], float(gw[i]), 'REPLACE')
sm = ho.modifiers.new('neck', 'SMOOTH'); sm.factor = .5; sm.iterations = int(E('NECKSM', 4)); sm.vertex_group = 'necksm'
apply_all(ho)
nb0 = len(body.data.vertices); nh = len(ho.data.vertices)
body.data.materials.clear(); body.data.materials.append(hmat); body.data.materials.append(skin)
for p in body.data.polygons: p.material_index = 1
activate(body); ho.select_set(True); bpy.ops.object.join(); me = body.data
src = np.r_[np.zeros(nb0, int), np.where(isneck, 2, 1)]
print('neck ellipse', round(nrx, 3), round(nry, 3), 'z', round(zb_, 3), 'rim verts', len(rim))
# ---- collar: a clean ring fitted to the neck base (Blender: circle -> extrude up -> Solidify -> Subdivision), black knit
sh = bpy.data.objects['shirt']; SP = np.array([v.co[:] for v in sh.data.vertices])
top = SP[SP[:, 2] > SP[:, 2].max() - .012]            # the shirt's neck opening
ccx, ccy = top[:, 0].mean(), top[:, 1].mean(); rx = np.percentile(np.abs(top[:, 0] - ccx), 95); ry = np.percentile(np.abs(top[:, 1] - ccy), 95)
z0 = top[:, 2].min() - E('COLD', .012); h = E('COLH', .032)
BV = np.array([v.co[:] for v in body.data.vertices]); nk = BV[(np.abs(BV[:, 2] - (z0 + h)) < .008) & (src[:len(BV)] == 0)]
nx = np.percentile(np.abs(nk[:, 0] - ccx), 95) + .006; ny = np.percentile(np.abs(nk[:, 1] - ccy), 95) + .006
N = 48; CV = []
for k, f_ in enumerate((0, .55, 1)):
    zz = z0 + h * f_; ax_ = (rx + .004) * (1 - f_) + nx * f_; ay_ = (ry + .004) * (1 - f_) + ny * f_
    for i in range(N):
        a_ = 2 * math.pi * i / N; CV.append((ccx + ax_ * math.sin(a_), ccy - ay_ * math.cos(a_), zz))
CF = [(k * N + i, k * N + (i + 1) % N, (k + 1) * N + (i + 1) % N, (k + 1) * N + i) for k in range(2) for i in range(N)]
cme = bpy.data.meshes.new('collar'); cme.from_pydata(CV, [], CF); col = bpy.data.objects.new('collar', cme); sc.collection.objects.link(col)
o_ = col.modifiers.new('thick', 'SOLIDIFY'); o_.thickness = .007; o_.offset = 1; o_.use_rim = True
u_ = col.modifiers.new('sub', 'SUBSURF'); u_.levels = 2
apply_all(col); bpy.ops.object.shade_smooth()
print('collar ring', round(rx, 3), round(ry, 3), round(z0, 3))
mt = bpy.data.materials.new('collar'); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.02, .02, .022, 1); col.data.materials.append(mt)
activate(body); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50))
if body.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
sk = skin.node_tree.nodes['Principled BSDF'] if skin.use_nodes else None
skin.use_nodes = True; skin.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.30, .30, .28, 1)
np.save(os.path.splitext(OUT)[0] + '_src.npy', src)
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', zneck=zneck, zcut=zcut, cb=cb, tgt=np.array(tgt), zb=float(L['zb']) if 'zb' in L else 0)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, {o.name: len(o.data.vertices) for o in sc.objects if o.type == 'MESH'})
