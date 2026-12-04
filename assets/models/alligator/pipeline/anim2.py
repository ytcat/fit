"""bpy: retarget the game's lion boxing solver motion (work/lion_motion.json) onto the alligator rig, add face clips,
export GLB/FBX, optional check renders.   usage: anim2.py out.glb [render_dir]"""
import bpy, sys, os, math, json
from mathutils import Euler, Quaternion, Vector
W = '/home/user/alligator/ai/work/'
OUT = os.path.abspath(sys.argv[1]); RDIR = sys.argv[2] if len(sys.argv) > 2 else None
bpy.ops.wm.open_mainfile(filepath=W + 'rig.blend')
sc = bpy.context.scene; sc.render.fps = 30
arm = bpy.data.objects['Armature']; o = bpy.data.objects['Alligator']
for im in bpy.data.images:
    if im.filepath and os.path.basename(im.filepath) == 'col.png':
        im.filepath = W + 'col_sharp.png'; im.reload(); print('sharpened colour map in use')
# ---- fists: the generated hand is one fused open slab. Cut it off past the wrist and fit a modelled fist:
# palm block + four curled fingers (3 phalanges each) + knuckles + thumb across the fingers, fused by a voxel remesh,
# scaly skin material "hands" (tileable work/hand_skin.png + hand_nrm.png), skinned 100% to the Hand bone.
import bmesh
KC = float(os.environ.get('KC', .03)); FS = float(os.environ.get('FS', 1.12))
sm = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - e0) / (e1 - e0))))
hm = bpy.data.materials.new('hands'); hm.use_nodes = True; nt = hm.node_tree
bs = nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = .62
ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(W + 'hand_skin.png'); nt.links.new(ti.outputs['Color'], bs.inputs['Base Color'])
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(W + 'hand_nrm.png'); tn.image.colorspace_settings.name = 'Non-Color'
nm_ = nt.nodes.new('ShaderNodeNormalMap'); nm_.inputs['Strength'].default_value = 1.0; nt.links.new(tn.outputs['Color'], nm_.inputs['Color']); nt.links.new(nm_.outputs['Normal'], bs.inputs['Normal'])


wm = bpy.data.materials.new('wraps'); wm.use_nodes = True; nt = wm.node_tree
wb = nt.nodes['Principled BSDF']; wb.inputs['Roughness'].default_value = .9
ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(W + 'wrap_band.png'); nt.links.new(ti.outputs['Color'], wb.inputs['Base Color'])
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(W + 'wrap_nrm.png'); tn.image.colorspace_settings.name = 'Non-Color'
nm_ = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs['Color'], nm_.inputs['Color']); nt.links.new(nm_.outputs['Normal'], wb.inputs['Normal'])
WRAPX = float(os.environ.get('WRAPX', .034))


def capsule(bm, A, B, r):
    ax = (B - A); L = ax.length; ax = ax.normalized() if L > 1e-6 else Vector((0, 1, 0))
    for v in bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)['verts']:
        n = v.co.copy(); v.co = (A + B) / 2 + n * r + ax * (L / 2) * (1 if n.dot(ax) > 0 else -1)


def block(bm, c, rad, npow=3.0):
    for v in bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)['verts']:
        w = v.co.normalized(); k = (abs(w.x) ** npow + abs(w.y) ** npow + abs(w.z) ** npow) ** (-1 / npow)
        v.co = c + Vector((rad[0] * w.x, rad[1] * w.y, rad[2] * w.z)) * k


kill = set(); parts = []
for S in 'LR':
    hb = arm.data.bones['Hand.' + S]; M = hb.matrix_local.copy(); Mi = M.inverted(); gi = o.vertex_groups['Hand.' + S].index
    sel = [(v.index, Mi @ v.co) for v in o.data.vertices if any(g.group == gi and g.weight > 0 for g in v.groups)]
    kill.update(i for i, c in sel if c.y > KC and c.length < .30)
    for i, c in sel:                                   # square off the ragged cut edge onto the wrist plane
        if KC - .014 < c.y <= KC and c.length < .30:
            d = M @ Vector((c.x, KC, c.z)) - o.data.vertices[i].co
            for kb in o.data.shape_keys.key_blocks:
                kb.data[i].co = kb.data[i].co + d
            o.data.vertices[i].co = o.data.vertices[i].co + d
    ring = [c for i, c in sel if KC - .025 < c.y <= KC]; rc = sum(ring, Vector()) / len(ring)
    R3 = M.to_3x3()
    p = (1 if (R3 @ Vector((1, 0, 0))).x < 0 else -1) * (1 if S == 'L' else -1)     # +1: palm on local +x
    t = 1 if (R3 @ Vector((0, 0, 1))).y < 0 else -1                                  # +1: thumb on local +z (front at rest)
    V = lambda x, y, z: Vector((rc.x + p * x * FS, KC - .03 + y * FS, rc.z + t * z * FS))
    bm = bmesh.new()
    block(bm, V(0, .062, 0), (.040 * FS, .064 * FS, .082 * FS))                      # palm / back of hand
    for z, ky, r in ((.060, .112, .0215), (.020, .119, .0228), (-.020, .115, .0212), (-.058, .104, .0185)):
        r *= FS; K = V(-.020, ky, z); P1 = V(.040, ky + .010, z); P2 = V(.050, ky - .044, z); P3 = V(.024, ky - .058, z)
        capsule(bm, K, K, r * 1.16); capsule(bm, K, P1, r); capsule(bm, P1, P2, r * .95); capsule(bm, P2, P3, r * .86)
    T0, T1, T2 = V(.004, .040, .078), V(.044, .090, .084), V(.070, .112, .030)
    capsule(bm, T0, T0, .030 * FS); capsule(bm, T0, T1, .026 * FS); capsule(bm, T1, T2, .0225 * FS); capsule(bm, T2, V(.071, .110, .004), .019 * FS)
    for v in bm.verts:
        v.co = M @ v.co
    me = bpy.data.meshes.new('fist' + S); bm.to_mesh(me); bm.free()
    fo = bpy.data.objects.new('fist' + S, me); sc.collection.objects.link(fo); bpy.ops.object.select_all(action='DESELECT'); fo.select_set(True); bpy.context.view_layer.objects.active = fo
    md = fo.modifiers.new('r', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = .0035; md.use_smooth_shade = True; bpy.ops.object.modifier_apply(modifier='r')
    md = fo.modifiers.new('s', 'SMOOTH'); md.factor = .5; md.iterations = 3; bpy.ops.object.modifier_apply(modifier='s')
    md = fo.modifiers.new('d', 'DECIMATE'); md.ratio = 2600 / max(1, len(fo.data.polygons) * 2); bpy.ops.object.modifier_apply(modifier='d')
    me = fo.data; me.materials.append(hm); me.materials.append(wm)
    # hand wraps: everything on the back-of-hand side of a clean cut plane (back of hand, knuckles, front of the
    # first finger joints, thumb base) is bandage; the curled finger ends and thumb tip stay skin
    pc = M @ V(WRAPX, 0, 0); pn = (R3 @ Vector((p, 0, 0))).normalized()
    b2 = bmesh.new(); b2.from_mesh(me); bmesh.ops.bisect_plane(b2, geom=b2.verts[:] + b2.edges[:] + b2.faces[:], plane_co=pc, plane_no=pn, dist=1e-5)
    for f in b2.faces:
        f.material_index = 1 if (f.calc_center_median() - pc).dot(pn) < 0 else 0
    b2.to_mesh(me); b2.free()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=.11); bpy.ops.object.mode_set(mode='OBJECT')
    uvd = me.uv_layers.active.data
    for pl in me.polygons:
        if pl.material_index == 1:
            for li in pl.loop_indices:
                c = Mi @ me.vertices[me.loops[li].vertex_index].co; ang = math.atan2(c.z - rc.z, p * (c.x - rc.x) - .01)
                uvd[li].uv = (ang / (2 * math.pi) * 3.0, (c.y + .10 * ang * .03) / .105)
    for pl in me.polygons:
        pl.use_smooth = True
    fo.vertex_groups.new(name='Hand.' + S).add(list(range(len(me.vertices))), 1.0, 'REPLACE'); parts.append(fo)
bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[bm.verts[i] for i in kill], context='VERTS')
dl = bm.verts.layers.deform.active; hg = {o.vertex_groups['Hand.L'].index, o.vertex_groups['Hand.R'].index}; uvl = bm.loops.layers.uv.active
hh = [arm.data.bones['Hand.L'].head_local, arm.data.bones['Hand.R'].head_local]
be = [e for e in bm.edges if e.is_boundary and min((e.verts[0].co - h).length for h in hh) < .16]
nf = []                                                          # cap the wrist cut (fan, no new vertices) so no hole shows
for S in 'LR':
    hbn = arm.data.bones['Hand.' + S]; ax = (hbn.tail_local - hbn.head_local).normalized()
    es = [e for e in be if (e.verts[0].co - hbn.head_local).length < .16]
    if not es:
        continue
    v0 = es[0].verts[0]
    for e in es:
        if v0 in e.verts:
            continue
        try:
            f = bm.faces.new((v0, e.verts[0], e.verts[1]))
        except ValueError:
            continue
        f.normal_update()
        if f.normal.dot(ax) < 0:
            f.normal_flip()
        nf.append(f)
for f in nf:
    for lp in f.loops:
        src = [l for l in lp.vert.link_loops if l.face not in nf]
        if src:
            lp[uvl].uv = src[0][uvl].uv
    f.smooth = True
print('wrist caps', len(nf), 'from', len(be), 'edges')
bm.normal_update(); bm.to_mesh(o.data); bm.free()
bpy.ops.object.select_all(action='DESELECT')
for fo in parts:
    fo.select_set(True)
o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
o = bpy.data.objects['Alligator']; print('fists fitted, cut', len(kill), 'verts; tris', sum(len(p.vertices) - 2 for p in o.data.polygons), 'keys', [k.name for k in o.data.shape_keys.key_blocks], 'uv', [u.name for u in o.data.uv_layers])
FISTB = {}
for pb in arm.pose.bones:
    pb.rotation_mode = 'QUATERNION'
R = math.radians
BONES = arm.data.bones
REST = {b.name: b.matrix_local.to_quaternion() for b in BONES}
ORDER = []


def walk(b):
    ORDER.append(b.name)
    for c in b.children:
        walk(c)


walk(BONES['Hips'])
PARENT = {b.name: (b.parent.name if b.parent else None) for b in BONES}
LION = json.load(open(W + 'lion_motion.json'))
# three.js (Y up, +Z forward) -> Blender armature (Z up, -Y forward)
cq = lambda a: Quaternion((a[0], a[1], -a[3], a[2]))
cv = lambda a: Vector((a[0], -a[2], a[1]))
# lion joint -> alligator bone.  The lion's "L" joints sit at x < 0, which is the alligator's .R side.
MAP = {'hips': 'Hips', 'spine': 'Spine', 'chest': 'Chest', 'neck': 'Neck', 'head': 'Head'}
LREST = {}
for ls, s, mine in (('L', -1, 'R'), ('R', 1, 'L')):
    MAP['arm' + ls] = 'UpperArm.' + mine; LREST['UpperArm.' + mine] = Vector((s * .24, 0, -.26))
    MAP['elbow' + ls] = 'Forearm.' + mine; LREST['Forearm.' + mine] = Vector((s * .11, 0, -.29))
    MAP['hand' + ls] = 'Hand.' + mine; LREST['Hand.' + mine] = Vector((0, 0, -1))
    MAP['thigh' + ls] = 'UpLeg.' + mine; LREST['UpLeg.' + mine] = Vector((s * .03, 0, -.43))
    MAP['knee' + ls] = 'LowLeg.' + mine; LREST['LowLeg.' + mine] = Vector((s * .01, 0, -.44))
    MAP['foot' + ls] = 'Foot.' + mine; LREST['Foot.' + mine] = Vector((0, -.215, -.102))
SRC = {v: k for k, v in MAP.items()}
ALIGN = {}
for n, ld in LREST.items():
    b = BONES[n]; md = (b.tail_local - b.head_local).normalized()
    ALIGN[n] = md.rotation_difference(ld.normalized())
HIP_REST = Vector((0, .99, 0)); HSCALE = BONES['Hips'].head_local.z / .99


def yaw_of(qw):
    f = qw @ Vector((0, -1, 0)); return math.atan2(f.x, -f.y)


HEAD = {b.name: b.head_local.copy() for b in BONES}
CHILD = {'UpperArm': 'Forearm', 'Forearm': 'Hand', 'UpLeg': 'LowLeg', 'LowLeg': 'Foot'}
LEN = lambda a, b: (HEAD[b] - HEAD[a]).length
ARM_R = (LEN('UpperArm.L', 'Forearm.L') + LEN('Forearm.L', 'Hand.L')) / (Vector((.24, .26)).length + Vector((.11, .29)).length)
FOOT_X = abs(HEAD['Foot.L'].x) / .19
LSIDE = {'L': 'R', 'R': 'L'}   # my side -> lion side
SNR = float(os.environ.get('SNR', .31))
SH_AIM = float(os.environ.get('SH_AIM', .22)); HAND_UP = float(os.environ.get('HAND_UP', 0))


def two_bone(A, T, l1, l2, pole):
    d = T - A; dist = max(abs(l1 - l2) * 1.02, min(d.length, (l1 + l2) * .998)); u = d.normalized()
    a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist); h = math.sqrt(max(0, l1 * l1 - a * a))
    pp = pole - u * pole.dot(u)
    pp = pp.normalized() if pp.length > 1e-5 else Vector((0, -1, 0))
    K = A + u * a + pp * h
    return K, A + u * dist


def solve(frame, extra=None, yaws=None, k=0):
    """returns {bone: basis quaternion}, hips location (bone space).
    Rotations come from the lion; legs and arms are then IK-corrected so ankles and wrists land on the lion's own
    (scaled) positions: feet stay planted and step exactly where the lion's do."""
    Wd = {}; basis = {}; pos = {}; forced = {}
    P3 = lambda j: Vector(frame[j][4:7])
    dh = cv((P3('hips') - HIP_REST) * HSCALE)
    # head / snout capsule in armature space, to keep the fists clear of the long jaw
    cp = HEAD['Hips'] + dh; chain = ['Hips', 'Spine', 'Chest', 'Neck', 'Head']
    for a_, b_ in zip(chain, chain[1:]):
        cp = cp + (cq(frame[SRC[a_]]) @ REST[a_]) @ (REST[a_].inverted() @ (HEAD[b_] - HEAD[a_]))
    hq = cq(frame['head']); SN0 = cp + hq @ (Vector((0, -.34, 1.86)) - HEAD['Head']); SN1 = cp + hq @ (Vector((0, -.74, 1.80)) - HEAD['Head'])
    for n in ORDER:
        p = PARENT[n]; rel = (REST[p].inverted() @ REST[n]) if p else REST[n]
        Pw = Wd[p] if p else Quaternion()
        pos[n] = (pos[p] + Wd[p] @ (REST[p].inverted() @ (HEAD[n] - HEAD[p]))) if p else HEAD[n] + dh
        base, _, side = n.partition('.')
        if n in SRC:
            Wn = cq(frame[SRC[n]]) @ (ALIGN[n] @ REST[n] if n in ALIGN else REST[n])
        else:
            b = FISTB[n].copy() if n in FISTB else Quaternion()
            if extra and n in extra:
                B = REST[n]; b = B.inverted() @ extra[n] @ B
            Wn = Pw @ rel @ b
        if base == 'Hand':
            Wn = Pw @ rel                                     # straight, locked wrist: the fist follows the forearm
        if base == 'Shoulder':
            ls = LSIDE[side]; v = cv(P3('hand' + ls) - P3('arm' + ls))
            c = 'UpperArm.' + side; cur = Wn @ (REST[n].inverted() @ (HEAD[c] - HEAD[n]))
            Wn = Quaternion().slerp(cur.rotation_difference(v), SH_AIM) @ Wn
        if base in ('UpperArm', 'UpLeg'):
            ls = LSIDE[side]; c1 = CHILD[base] + '.' + side; c2 = CHILD[CHILD[base]] + '.' + side
            if base == 'UpLeg':
                f = P3('foot' + ls)
                T = Vector((f.x * FOOT_X, HEAD[c2].y - f.z * HSCALE, HEAD[c2].z + (f.y - .12) * HSCALE))
                pole = cv(P3('knee' + ls) - P3('thigh' + ls))
            else:
                T = pos[n] + cv(P3('hand' + ls) - P3('arm' + ls)) * ARM_R + Vector((0, 0, HAND_UP))
                pole = cv(P3('elbow' + ls) - P3('arm' + ls))
                sa = SN1 - SN0; tt = max(0, min(1, (T - SN0).dot(sa) / sa.length_squared)); cpt = SN0 + sa * tt; dv = T - cpt
                if dv.length < SNR:
                    sd = 1 if side == 'L' else -1; dv = dv + Vector((sd * .08, 0, -.05))     # prefer out to its own side and down
                    T = cpt + dv.normalized() * (SNR - (SNR - min(SNR, dv.length)) * .15) if dv.length > 1e-4 else T
            K, T2 = two_bone(pos[n], T, LEN(n, c1), LEN(c1, c2), pole)
            cur = Wn @ (REST[n].inverted() @ (HEAD[c1] - HEAD[n])); Wn = cur.rotation_difference(K - pos[n]) @ Wn
            Wl = cq(frame[SRC[c1]]) @ ALIGN[c1] @ REST[c1]
            cur = Wl @ (REST[c1].inverted() @ (HEAD[c2] - HEAD[c1])); forced[c1] = cur.rotation_difference(T2 - K) @ Wl
        if n in forced:
            Wn = forced[n]
        basis[n] = rel.inverted() @ Pw.inverted() @ Wn
        Wd[n] = Wn
    solve.pos = pos
    loc = BONES['Hips'].matrix_local.to_3x3().inverted() @ dh
    return basis, loc


def new_action(name):
    arm.animation_data_create(); act = bpy.data.actions.new(name); arm.animation_data.action = act; return act


def push(name, act, start=1):
    arm.animation_data.action = None
    tr = arm.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, start, act); st.name = name; tr.mute = True


def set_pose(basis, loc, frame=None, prev=None):
    for n, qb in basis.items():
        pb = arm.pose.bones[n]
        if prev is not None and n in prev and prev[n].dot(qb) < 0:
            qb = -qb
        pb.rotation_quaternion = qb
        if prev is not None:
            prev[n] = qb.copy()
        if frame is not None:
            pb.keyframe_insert('rotation_quaternion', frame=frame)
    hp = arm.pose.bones['Hips']; hp.location = loc
    if frame is not None:
        hp.keyframe_insert('location', frame=frame)


def tail_extra(frames, k):
    """tail drags behind the hips: counter-rotates the hip yaw with a lag that grows down the chain, plus a slow sway"""
    ex = {}
    for i in range(1, 7):
        lag = int(round(1.6 * i)); kk = max(0, k - lag)
        y = yaw_of(cq(frames[kk]['hips'])); y0 = yaw_of(cq(frames[0]['hips']))
        a = -(y - y0) * (0.30 if i <= 3 else 0.16) + math.radians(2.2) * math.sin(2 * math.pi * (k / max(1, len(frames) - 1)) - 0.7 * i)
        ex['Tail%d' % i] = Quaternion((0, 0, 1), a)
    return ex


POSES = {}
for name, frames in LION['clips'].items():
    act = new_action(name); prev = {}
    for k, fr in enumerate(frames):
        basis, loc = solve(fr, tail_extra(frames, k))
        set_pose(basis, loc, k + 1, prev)
    push(name, act)
    POSES[name] = frames
print('retargeted', len(POSES), 'clips')
for nm in ('Guard_Idle', 'Jab', 'Cross', 'Hook', 'Block'):
    fr = POSES[nm]; tr = []
    for k in range(len(fr)):
        solve(fr[k]); tr.append((solve.pos['Foot.L'].copy(), solve.pos['Foot.R'].copy(), solve.pos['Hand.R'].copy(), solve.pos['Hips'].copy()))
    rng = lambda i, ax: max(t[i][ax] for t in tr) - min(t[i][ax] for t in tr)
    print(nm, 'footL move xyz %.3f %.3f %.3f | footR %.3f %.3f %.3f | leadhand reach %.3f | hips drop %.3f' % (rng(0, 0), rng(0, 1), rng(0, 2), rng(1, 0), rng(1, 1), rng(1, 2), rng(2, 1), rng(3, 2)))
solve(POSES['Guard_Idle'][0]); print('guard hand R', tuple(round(v, 2) for v in solve.pos['Hand.R']), 'head', tuple(round(v, 2) for v in solve.pos['Head']), 'shoulder', tuple(round(v, 2) for v in solve.pos['UpperArm.R']))


def q(name, x=0, y=0, z=0):
    B = REST[name]; return B.inverted() @ Euler((R(x), R(y), R(z)), 'XYZ').to_quaternion() @ B


def keyed(name, keys):
    act = new_action(name); prev = {}
    for f, pose in keys:
        basis = {n: q(n, *pose.get(n, (0, 0, 0))) for n in ORDER}
        set_pose(basis, Vector((0, 0, 0)), f, prev)
    push(name, act)


RESTP = {}
keyed('Idle_Stand', [(1, RESTP), (30, {'Chest': (1.5, 0, 0), 'Head': (-1, 0, 0), 'Tail2': (0, 0, 5), 'Tail3': (0, 0, 6), 'Tail4': (0, 0, 6)}), (60, RESTP),
                     (90, {'Chest': (1.5, 0, 0), 'Head': (-1, 0, 0), 'Tail2': (0, 0, -5), 'Tail3': (0, 0, -6), 'Tail4': (0, 0, -6)}), (120, RESTP)])
tk = []
for f, a, h in ((1, 0, 0), (4, 16, 2), (7, 4, 0), (10, 20, -2), (14, 6, 1), (17, 24, 3), (21, 3, 0), (24, 14, -2), (28, 18, 1), (32, 2, 0), (36, 10, 2), (40, 0, 0)):
    tk.append((f, {'Jaw': (a * 0.9, 0, 0), 'Head': (-a * 0.28 + h, 0, h * 1.5), 'Neck': (-a * 0.08, 0, 0)}))
keyed('Talk', tk)
ROAR = {'Jaw': (30, 0, 0), 'Head': (-20, 0, 0), 'Neck': (-9, 0, 0), 'Chest': (-5, 0, 0)}
keyed('Roar', [(1, RESTP), (4, {'Jaw': (3, 0, 0), 'Head': (4, 0, 0)}), (11, ROAR), (30, {'Jaw': (27, 0, 0), 'Head': (-18, 0, 4), 'Neck': (-9, 0, 0), 'Chest': (-5, 0, 0)}), (42, RESTP)])
set_pose({n: Quaternion() for n in ORDER}, Vector((0, 0, 0)))
key = o.data.shape_keys; key.animation_data_create()
act = bpy.data.actions.new('Blink'); key.animation_data.action = act
kb = key.key_blocks['Blink']
for f, v in ((1, 0), (3, 1), (5, 1), (9, 0)):
    kb.value = v; kb.keyframe_insert('value', frame=f)
key.animation_data.action = None
tr = key.animation_data.nla_tracks.new(); tr.name = 'Blink'; tr.strips.new('Blink', 1, act); tr.mute = True
kb.value = 0
bpy.ops.wm.save_as_mainfile(filepath=W + 'anim.blend')
if RDIR:
    os.makedirs(RDIR, exist_ok=True)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16; sc.render.resolution_x = sc.render.resolution_y = 480
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.8, 0.8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (R(55), 0, R(-35)); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 62
    fl = bpy.data.meshes.new('fl'); fl.from_pydata([(-4, -4, 0), (4, -4, 0), (4, 4, 0), (-4, 4, 0)], [], [(0, 1, 2, 3)]); flo = bpy.data.objects.new('fl', fl); sc.collection.objects.link(flo)

    def shot(tag, clipname, frac, loc, tgt):
        fr = POSES[clipname]; k = int(round(frac * (len(fr) - 1)))
        basis, l = solve(fr[k], tail_extra(fr, k)); set_pose(basis, l)
        cam.location = loc; d = Vector(tgt) - Vector(loc); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(RDIR, tag + '.png'); bpy.ops.render.render(write_still=True)
    F = ((2.4, -5.2, 1.5), (0, -0.2, 1.0)); S = ((-5.6, -0.6, 1.3), (0, -0.3, 1.0))
    for tag, c, fr in (('guard', 'Guard_Idle', 0), ('jab', 'Jab', .40), ('cross', 'Cross', .42)):
        shot(tag + '_f', c, fr, *F); shot(tag + '_s', c, fr, *S)
    cam.data.lens = 110
    shot('fist_a', 'Guard_Idle', 0, (-1.1, -2.6, 1.75), (-0.05, -0.5, 1.6)); shot('fist_b', 'Jab', .40, (-2.6, -1.0, 1.7), (-0.2, -0.9, 1.6)); shot('fist_c', 'Guard_Idle', 0, (1.6, -2.2, 1.9), (0.1, -0.5, 1.6)); shot('fist_d', 'Jab', .40, (-0.6, -3.4, 1.9), (-0.2, -0.9, 1.6)); shot('fist_e', 'Cross', .42, (2.4, -1.6, 1.8), (0.1, -0.8, 1.55))
    set_pose({n: Quaternion() for n in ORDER}, Vector((0, 0, 0)))
    bpy.data.objects.remove(flo)
    if os.environ.get('POSEONLY'):
        sys.exit()
for ob in list(bpy.data.objects):
    if ob.type in ('LIGHT', 'CAMERA'):
        bpy.data.objects.remove(ob)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_morph=True, export_skins=True, export_frame_range=False, export_force_sampling=True)
print('exported glb', os.path.getsize(OUT) / 1e6, 'MB')
try:
    bpy.ops.export_scene.fbx(filepath=OUT[:-4] + '.fbx', add_leaf_bones=False, bake_anim=True, bake_anim_use_nla_strips=True, bake_anim_use_all_actions=False, path_mode='COPY', embed_textures=True)
    print('exported fbx', os.path.getsize(OUT[:-4] + '.fbx') / 1e6, 'MB')
except Exception as ex:
    print('fbx export failed', ex)
