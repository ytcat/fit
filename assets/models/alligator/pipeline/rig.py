"""bpy: game version - decimate, cut mouth, blink morph, skeleton + skinning. Saves work/rig.blend. usage: rig.py [tris]"""
import bpy, bmesh, sys, numpy as np, math
from mathutils import Vector
W = '/home/user/alligator/ai/work/'
TRIS = int(sys.argv[1]) if len(sys.argv) > 1 else 60000
XC = 0.083                                   # generated mesh is off-centre in x
bpy.ops.wm.open_mainfile(filepath=W + 'stage.blend')
sc = bpy.context.scene
o = bpy.data.objects['body']; me = o.data
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
for v in me.vertices:
    v.co.x += XC
_eyes = [Vector((sg * 0.095, -0.41, 1.95)) for sg in (1, -1)]
dg = o.vertex_groups.new(name='dec')
keep = [v.index for v in me.vertices if min((v.co - c).length for c in _eyes) < 0.07 or (v.co.y < -0.27 and 1.74 < v.co.z < 1.90)]
dg.add([v.index for v in me.vertices], 1.0, 'REPLACE'); dg.add(keep, 0.0, 'REPLACE')
d = o.modifiers.new('d', 'DECIMATE'); d.ratio = TRIS / len(me.polygons); d.vertex_group = 'dec'; d.vertex_group_factor = 1000.0; bpy.ops.object.modifier_apply(modifier='d')
o.vertex_groups.clear()
print('decimated', len(me.polygons))

# ---------- materials ----------
mat = me.materials[0]; mat.name = 'alligator'; nt = mat.node_tree; nt.nodes.clear()
bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], outn.inputs['Surface'])
ci = bpy.data.images.load(W + 'col.png'); oi = bpy.data.images.load(W + 'orm.png'); oi.colorspace_settings.name = 'Non-Color'
ni = bpy.data.images.load(W + 'nrm.png'); ni.colorspace_settings.name = 'Non-Color'
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = ci; to = nt.nodes.new('ShaderNodeTexImage'); to.image = oi; tnn = nt.nodes.new('ShaderNodeTexImage'); tnn.image = ni
sep = nt.nodes.new('ShaderNodeSeparateColor'); nm = nt.nodes.new('ShaderNodeNormalMap')
nt.links.new(tc.outputs['Color'], bs.inputs['Base Color']); nt.links.new(to.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])
nt.links.new(tnn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat'); g.nodes.new('NodeGroupInput')
grp = nt.nodes.new('ShaderNodeGroup'); grp.node_tree = g; nt.links.new(sep.outputs['Red'], grp.inputs['Occlusion'])
mm = bpy.data.materials.new('mouth'); mm.use_nodes = True
mb = mm.node_tree.nodes['Principled BSDF']; mb.inputs['Base Color'].default_value = (0.30, 0.07, 0.07, 1); mb.inputs['Roughness'].default_value = 0.45
me.materials.append(mm)

# ---------- mouth cut ----------
P0 = Vector((0, -0.50, 1.817)); PN = Vector((0, -0.025, 0.41)).normalized()      # mouth plane (from the side-view teeth line)
HINGE_Y = -0.30
EYES = [Vector((s * 0.095, -0.41, 1.95)) for s in (1, -1)]
bm = bmesh.new(); bm.from_mesh(me)
reg = [f for f in bm.faces if f.calc_center_median().y < HINGE_Y and 1.70 < f.calc_center_median().z < 1.93]
geom = list({e for f in reg for e in f.edges}) + list({v for f in reg for v in f.verts}) + reg
r = bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=P0, plane_no=PN, clear_inner=False, clear_outer=False)
cut = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
print('cut edges', len(cut))
bmesh.ops.split_edges(bm, edges=cut)
bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table(); bm.faces.ensure_lookup_table()
sd = lambda p: (p - P0).dot(PN)
lower_v, upper_v = set(), set()
for f in bm.faces:
    c = f.calc_center_median()
    if c.y < HINGE_Y + 0.02 and 1.66 < c.z < 1.95:
        (lower_v if sd(c) < 0 else upper_v).update(v.index for v in f.verts)
caps = {}
for side in (1, -1):
    be = [e for e in bm.edges if e.is_boundary and all(abs(sd(v.co)) < 1e-4 for v in e.verts) and (sd(e.link_faces[0].calc_center_median()) > 0) == (side > 0)]
    vs = list({v for e in be for v in e.verts})
    cen = sum((v.co for v in vs), Vector()) / len(vs)
    cv = bm.verts.new(cen + PN * (0.012 * side))        # palate / floor slightly domed away from the gap
    newf = []
    for e in be:
        try:
            newf.append(bm.faces.new((cv, e.verts[0], e.verts[1])))
        except ValueError:
            pass
    ends = sorted(vs, key=lambda v: -v.co.y)[:40]
    a = max(ends, key=lambda v: v.co.x); b = min(ends, key=lambda v: v.co.x)
    try:
        newf.append(bm.faces.new((cv, a, b)))
    except ValueError:
        pass
    for f in newf:
        f.material_index = 1; f.smooth = True
    caps[side] = (cv, newf); print('cap', side, len(be), 'edges, hinge x', round(a.co.x, 3), round(b.co.x, 3), 'y', round(a.co.y, 3))
bm.verts.index_update()
lower_v.add(caps[-1][0].index); upper_v.add(caps[1][0].index)
cap_faces = set(f for s in caps for f in caps[s][1])
# local refinement around the eyes so the blink has vertices to move
ee = [e for e in bm.edges if any((0.5 * (e.verts[0].co + e.verts[1].co) - c).length < 0.065 for c in EYES)]
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
bm.faces.ensure_lookup_table()
other = [f for f in bm.faces if f.material_index == 0]
bmesh.ops.recalc_face_normals(bm, faces=other)
# cap normals: upper cap faces look down (-PN), lower look up (+PN)
for f in bm.faces:
    if f.material_index == 1:
        up = f.normal.dot(PN) > 0
        is_upper = sd(f.calc_center_median()) > 0
        if up == is_upper:
            f.normal_flip()
lower_idx = np.zeros(len(bm.verts), bool); upper_idx = np.zeros(len(bm.verts), bool)
lay = bm.verts.layers.int.new('jawside')
bm.verts.ensure_lookup_table()
bm.to_mesh(me); bm.free(); me.update()
print('tris after cut', len(me.polygons), 'verts', len(me.vertices))
co = np.array([v.co[:] for v in me.vertices])
# re-derive jaw side geometrically from faces (indices changed by subdivide)
low = np.zeros(len(co), bool); upp = np.zeros(len(co), bool)
for p in me.polygons:
    c = Vector(p.center)
    if c.y < HINGE_Y + 0.02 and 1.66 < c.z < 1.95:
        (low if (sd(c) < 0) else upp)[list(p.vertices)] = True
low &= ~upp | (np.abs((co - np.array(P0)) @ np.array(PN)) < 1e-4)
# vertices exactly on the plane belong to the side of their non-cap faces
onpl = np.abs((co - np.array(P0)) @ np.array(PN)) < 1e-4
side_acc = np.zeros(len(co))
for p in me.polygons:
    if p.material_index == 0:
        s = 1 if sd(Vector(p.center)) > 0 else -1
        for vi in p.vertices:
            if onpl[vi]:
                side_acc[vi] += s
for p in me.polygons:           # cap centre vertices
    if p.material_index == 1:
        for vi in p.vertices:
            if not onpl[vi]:
                side_acc[vi] = 1 if sd(Vector(me.vertices[vi].co)) > 0 else -1; onpl[vi] = True
low[onpl] = side_acc[onpl] < 0; upp[onpl] = side_acc[onpl] > 0

# ---------- blink morph ----------
o.shape_key_add(name='Basis'); kb = o.shape_key_add(name='Blink'); kb.value = 0
nv = np.array([v.normal[:] for v in me.vertices])
RT, RL, RO = 0.016, 0.030, 0.050
moved = 0
for c in EYES:
    i0 = np.argmin(np.linalg.norm(co - np.array(c), axis=1)); e = co[i0]; n = nv[np.linalg.norm(co - e, axis=1) < 0.03].mean(0); n /= np.linalg.norm(n)
    u = np.array((0, 0, 1.0)) - n * n[2]; u /= np.linalg.norm(u); v = np.cross(n, u)
    dl = co - e; t = dl @ u; s = np.abs(dl @ v); near = (np.linalg.norm(dl, axis=1) < 0.075) & (co[:, 2] > 1.85)
    t2 = np.where(t < -RT, t, np.where(t < RT, -RT + (t + RT) * 0.06, -RT + 0.12 * RT + (t - RT) * (RO + RT - 0.12 * RT) / (RO - RT)))
    t2 = np.where(t > RO, t, t2)
    w = np.clip((RO - s) / (RO - RL), 0, 1); w = w * w * (3 - 2 * w)
    disp = ((t2 - t) * w)[:, None] * u[None]
    for i in np.nonzero(near & (np.abs(t2 - t) * w > 1e-5))[0]:
        kb.data[i].co = Vector(co[i] + disp[i]); moved += 1
    print('eye at', e.round(3), 'normal', n.round(2))
print('blink verts', moved)

# ---------- skeleton ----------
J = {
    'Hips': ((0, -0.12, 1.02), (0, -0.12, 1.20), None),
    'Spine': ((0, -0.12, 1.20), (0, -0.12, 1.38), 'Hips'),
    'Chest': ((0, -0.12, 1.38), (0, -0.10, 1.58), 'Spine'),
    'Neck': ((0, -0.10, 1.58), (0, -0.15, 1.72), 'Chest'),
    'Head': ((0, -0.15, 1.72), (0, -0.25, 1.98), 'Neck'),
    'Jaw': ((0, -0.29, 1.83), (0, -0.68, 1.79), 'Head'),
}
for s, n in ((1, 'L'), (-1, 'R')):
    J['Shoulder.' + n] = ((s * 0.10, -0.10, 1.55), (s * 0.36, -0.10, 1.53), 'Chest')
    J['UpperArm.' + n] = ((s * 0.38, -0.10, 1.50), (s * 0.44, -0.17, 1.19), 'Shoulder.' + n)
    J['Forearm.' + n] = ((s * 0.44, -0.17, 1.19), (s * 0.445, -0.255, 0.93), 'UpperArm.' + n)
    J['Hand.' + n] = ((s * 0.445, -0.255, 0.93), (s * 0.435, -0.275, 0.76), 'Forearm.' + n)
    J['UpLeg.' + n] = ((s * 0.20, -0.14, 0.98), (s * 0.20, -0.17, 0.55), 'Hips')
    J['LowLeg.' + n] = ((s * 0.20, -0.17, 0.55), (s * 0.20, -0.13, 0.12), 'UpLeg.' + n)
    J['Foot.' + n] = ((s * 0.20, -0.13, 0.12), (s * 0.20, -0.40, 0.03), 'LowLeg.' + n)
TAIL = [(0, 0.05, 1.0), (0.02, 0.12, 0.75), (0.04, 0.20, 0.50), (0.08, 0.32, 0.27), (0.20, 0.45, 0.12), (0.38, 0.58, 0.07), (0.56, 0.71, 0.04)]
for i in range(6):
    J['Tail%d' % (i + 1)] = (TAIL[i], TAIL[i + 1], 'Hips' if i == 0 else 'Tail%d' % i)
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
    isarm = (np.abs(co[:, 0]) > 0.34) & (co[:, 2] < 1.42) & (co[:, 2] > 0.7)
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
# jaw / head override in the snout
vg = {g.name: g for g in o.vertex_groups}
snout = np.nonzero(low | upp)[0]
for i in snout:
    y = co[i, 1]; t = np.clip((HINGE_Y - y) / 0.10, 0, 1); wj = float(t * t * (3 - 2 * t)) if low[i] else 0.0
    blend = float(np.clip((HINGE_Y + 0.02 - y) / 0.06, 0, 1))        # fade the override in behind the hinge
    if blend <= 0:
        continue
    old = {g.group: g.weight for g in me.vertices[i].groups}
    for gi, w in old.items():
        o.vertex_groups[gi].add([int(i)], w * (1 - blend), 'REPLACE')
    vg['Jaw'].add([int(i)], wj * blend + (old.get(vg['Jaw'].index, 0) * (1 - blend) if low[i] else 0), 'REPLACE')
    vg['Head'].add([int(i)], (1 - wj) * blend + old.get(vg['Head'].index, 0) * (1 - blend), 'REPLACE')
ji, hi = vg['Jaw'].index, vg['Head'].index
for v in me.vertices:          # bone heat leaks jaw weight onto the upper head (eyes, snout top): give it back to the head
    if not low[v.index]:
        w = {g.group: g.weight for g in v.groups}
        if w.get(ji, 0) > 0:
            vg['Head'].add([v.index], w.get(hi, 0) + w[ji], 'REPLACE'); vg['Jaw'].remove([v.index])
o.name = 'Alligator'
for p in me.polygons:
    p.use_smooth = True
bpy.ops.wm.save_as_mainfile(filepath=W + 'rig.blend')
print('saved rig', len(me.polygons), 'tris', len(arm.data.bones), 'bones', 'jaw verts', int(low.sum()))
