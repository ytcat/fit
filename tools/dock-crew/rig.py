"""bpy: give a worker GLB an arm rig (spine, shoulders, upper arms, forearms, hands; automatic weights) and pose it.
rig.py in.glb out.blend   -> saves the rigged scene; pose(name) sets: idle | clapA | clapB | cheer (import and call from atlas.py).
Joints are measured on the mesh: the hands are the lowest separate side parts, the arm line runs up the outer edge to the shoulder."""
import bpy, sys, os, math, numpy as np
from mathutils import Vector, Matrix

def measure(o):
    P = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices]); H = P[:, 2].max()
    J = {}
    for s in (-1, 1):
        side = P[np.sign(P[:, 0]) == s]
        # hand: the lowest side part that stands clear of the legs
        zs = np.arange(0.30 * H, 0.55 * H, 0.01 * H); hz = None
        for z in zs:
            m = (side[:, 2] > z) & (side[:, 2] < z + 0.02 * H)
            if m.sum() < 20: continue
            xs = np.sort(np.abs(side[m, 0])); g = np.diff(xs)
            if (g > 0.012 * H).any(): hz = z; break
        hz = hz if hz is not None else 0.40 * H
        def ring(z, w=0.03 * H):
            m = (side[:, 2] > z - w) & (side[:, 2] < z + w); q = side[m]; out = np.abs(q[:, 0]).max()
            a = q[np.abs(q[:, 0]) > out - 0.075 * H * 0.5]; return np.array([s * (out - 0.03 * H), a[:, 1].mean(), z])
        wr = ring(hz + 0.06 * H); el = ring(0.59 * H); sh = ring(0.765 * H); sh[0] = s * (abs(sh[0]) - 0.025 * H)
        hd = ring(hz + 0.01 * H)
        gaps = []   # where the hand stands clear of the leg: (z, |x| of the gap) per slice, from the fingertips up to the wrist
        for z in np.arange(0.25 * H, wr[2], 0.01 * H):
            m = (side[:, 2] > z) & (side[:, 2] < z + 0.01 * H)
            if m.sum() < 10: continue
            xs = np.sort(np.abs(side[m, 0])); g = np.diff(xs); i = np.argmax(g)
            if g[i] > 0.008 * H and xs[i + 1] > 0.10 * H: gaps.append((z, 0.5 * (xs[i] + xs[i + 1])))
        J[s] = dict(sh=sh, el=el, wr=wr, hd=hd, gaps=np.array(gaps) if gaps else np.zeros((0, 2)))
    J['H'] = H; J['neck'] = np.array([0, np.mean([J[s]['sh'][1] for s in (-1, 1)]), 0.80 * H])
    return J

def build(o, J):
    H = J['H']; arm = bpy.data.armatures.new('rig'); ao = bpy.data.objects.new('rig', arm); bpy.context.scene.collection.objects.link(ao)
    bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT'); eb = arm.edit_bones
    def bone(n, a, b, par=None, conn=False):
        x = eb.new(n); x.head = Vector(a); x.tail = Vector(b)
        if par: x.parent = eb[par]; x.use_connect = conn
        return x
    bone('hips', (0, J['neck'][1], 0.50 * H), (0, J['neck'][1], 0.62 * H))
    bone('spine', (0, J['neck'][1], 0.62 * H), J['neck'], 'hips', True)
    bone('head', J['neck'], (0, J['neck'][1], H), 'spine', True)
    for s, k in ((-1, 'L'), (1, 'R')):
        j = J[s]; bone('clav' + k, J['neck'] - np.array([0, 0, 0.03 * H]), j['sh'], 'spine')
        bone('upper' + k, j['sh'], j['el'], 'clav' + k, True); bone('fore' + k, j['el'], j['wr'], 'upper' + k, True)
        bone('hand' + k, j['wr'], j['wr'] + (j['wr'] - j['el']) * 0.45, 'fore' + k, True)
    # thighs keep the legs still
    for s, k in ((-1, 'L'), (1, 'R')):
        bone('thigh' + k, (s * 0.09 * H, J['neck'][1], 0.50 * H), (s * 0.09 * H, J['neck'][1], 0.03 * H), 'hips')
    bpy.ops.object.mode_set(mode='OBJECT')
    for m in [x for x in bpy.context.scene.objects if x.type == 'MESH']:
        bpy.ops.object.select_all(action='DESELECT'); m.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
        if m == o: bpy.ops.object.parent_set(type='ARMATURE_NAME'); weigh(o, ao, J)
    return ao

def weigh(o, ao, J):
    """Distance weights: arm bones take only what lies inside the arm (radius ~7 cm), the rest goes to the trunk and legs."""
    H = J['H']; P = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices])
    segs = {b.name: (np.array(ao.matrix_world @ b.head_local), np.array(ao.matrix_world @ b.tail_local)) for b in ao.data.bones}
    def dist(n):
        a, b = segs[n]; ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1); c = a + t[:, None] * ab; return np.linalg.norm(P - c, axis=1), P[:, 0] - c[:, 0]
    DD = {n: dist(n) for n in segs}; D = {n: v[0] for n, v in DD.items()}; DX = {n: v[1] for n, v in DD.items()}
    R0, R1 = float(os.environ.get('ARM_R0', 0.085)) * H / 1.9, float(os.environ.get('ARM_R1', 0.125)) * H / 1.9
    out = {}
    for k in 'LR':
        arm = ['upper' + k, 'fore' + k, 'hand' + k]; dm = np.min([D[n] for n in arm], 0)
        s = np.sign(J[-1 if k == 'L' else 1]['sh'][0]); side = np.sign(P[:, 0]) == s
        aw = np.clip((R1 - dm) / (R1 - R0), 0, 1) * side
        near = np.argmin([D[n] for n in arm], 0); off = s * np.choose(near, [DX[n] for n in arm])   # how far inward of the arm's axis
        RIN = np.where(near == 2, float(os.environ.get('HAND_RIN', 0.075)), float(os.environ.get('ARM_RIN', 0.045))) * H / 1.9
        aw *= np.clip((off + RIN + 0.02 * H / 1.9) / (0.02 * H / 1.9), 0, 1)                          # the body beside the arm stays put
        aw *= np.clip((P[:, 2] - (J[-1 if k == 'L' else 1]['hd'][2] - 0.12 * H)) / (0.02 * H), 0, 1)  # nothing below the hand
        inv = np.array([1 / (D[n] ** 4 + 1e-9) for n in arm]); inv /= inv.sum(0)
        g = J[-1 if k == 'L' else 1]['gaps']
        if len(g):   # below the wrist, everything beyond the hand-leg gap is the hand
            gx = np.interp(P[:, 2], g[:, 0], g[:, 1], left=np.inf, right=np.inf)
            gx = np.where(P[:, 2] < g[0, 0], g[0, 1], gx)   # below the lowest measured slice: the fingertips, same line
            hand = side & (np.abs(P[:, 0]) > gx) & (P[:, 2] >= g[0, 0] - 0.06 * H) & (P[:, 2] <= g[-1, 0] + 0.01 * H)
            aw = np.where(hand, 1.0, aw); inv[:, hand] = np.array([[0.0], [0.15], [0.85]])
        shd = np.linalg.norm(P - J[-1 if k == 'L' else 1]['sh'], axis=1)   # all-or-nothing, except round the shoulder joint
        aw = np.where(shd < 0.085 * H / 1.9, aw, (aw > 0.5).astype(float))
        for i, n in enumerate(arm): out[n] = aw * inv[i]
        out.setdefault('_arm', np.zeros(len(P))); out['_arm'] += aw
    trunk = ['hips', 'spine', 'head', 'thighL', 'thighR']
    inv = np.array([1 / (D[n] ** 4 + 1e-9) for n in trunk])
    inv[2] *= P[:, 2] > J['neck'][2] - 0.02 * H   # the head bone only above the neck
    inv /= inv.sum(0); rest = 1 - np.clip(out.pop('_arm'), 0, 1)
    for i, n in enumerate(trunk): out[n] = rest * inv[i]
    for n, w in out.items():
        g = o.vertex_groups.get(n) or o.vertex_groups.new(name=n)
        for wi in np.unique(np.round(w, 2)):
            if wi <= 0: continue
            g.add(np.nonzero(np.round(w, 2) == wi)[0].tolist(), float(wi), 'REPLACE')

def attach_head_parts(ao, body):  # hat, eyes, fur follow the head bone
    for m in [x for x in bpy.context.scene.objects if x.type == 'MESH' and x != body]:
        mw = m.matrix_world.copy(); m.parent = ao; m.parent_type = 'BONE'; m.parent_bone = 'head'; m.matrix_world = mw

# Poses aim each arm segment along a direction in the worker's frame: x outward (s = side), -y forward, z up.
AIM = {
 'idle': None,
 'clapA': dict(upper=(0.10, -0.55, -0.83), fore=(-0.30, -0.80, 0.52), hand=(-0.30, -0.80, 0.52), lean=0),
 'clapB': dict(upper=(0.05, -0.60, -0.80), fore=(-0.62, -0.62, 0.48), hand=(-0.85, -0.35, 0.40), lean=0),
 'cheer': dict(upper=(0.40, -0.50, -0.77), fore=(-0.05, -0.40, 0.92), hand=(-0.08, -0.30, 0.95), lean=-0.05),
}
def pose(ao, name):
    for pb in ao.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    bpy.context.view_layer.update(); a = AIM[name]
    if not a: return
    if a['lean']:
        sp = ao.pose.bones['spine']; sp.rotation_quaternion = Matrix.Rotation(a['lean'], 4, 'X').to_quaternion(); bpy.context.view_layer.update()
    for k, s in (('L', -1), ('R', 1)):
        for part in ('upper', 'fore', 'hand'):
            pb = ao.pose.bones[part + k]; d = Vector(a[part]); d.x *= s; d.normalize()
            cur = (pb.tail - pb.head).normalized()          # armature space, current pose
            q = cur.rotation_difference(d)
            M = pb.matrix.copy(); loc = M.to_translation()
            R = q.to_matrix().to_4x4() @ Matrix.Translation(-loc) @ M; R = Matrix.Translation(loc) @ R
            pb.matrix = R; bpy.context.view_layer.update()

def core(body, rest):
    """a plain torso core (elliptic slices, coloured like the clothes at each height) behind the posed body: where the pose
    opened the fused armpit, the jacket's side shows instead of the background"""
    import bmesh
    names = {g.index: g.name for g in body.vertex_groups}; armw = np.zeros(len(rest))
    for v in body.data.vertices: armw[v.index] = sum(g.weight for g in v.groups if names[g.group][:4] in ('uppe', 'fore', 'hand'))
    H = rest[:, 2].max(); cx = np.median(rest[:, 0]); bm = bmesh.new(); rings = []; K = 24
    zs = np.linspace(0.47 * H, 0.76 * H, 14); trunk = armw < 0.05
    for z in zs:
        m = trunk & (np.abs(rest[:, 2] - z) < 0.015 * H)
        if m.sum() < 20: continue
        q = rest[m]; ax = np.percentile(np.abs(q[:, 0] - cx), 85) * 0.95; y0, y1 = np.percentile(q[:, 1], [6, 94]); cy = (y0 + y1) / 2; ay = (y1 - y0) / 2 * 0.95
        rings.append([bm.verts.new((cx + ax * math.cos(2 * math.pi * t / K), cy + ay * math.sin(2 * math.pi * t / K), z)) for t in range(K)])
    def tube(rs):
        for a, b in zip(rs[:-1], rs[1:]):
            for t in range(K): bm.faces.new((a[t], a[(t + 1) % K], b[(t + 1) % K], b[t]))
    tube(rings)
    for sgn in (-1, 1):   # one slim core in each upper leg, where the hanging hands touched the hips
        leg = []
        for z in np.linspace(0.24 * H, 0.48 * H, 10):
            m = trunk & (np.abs(rest[:, 2] - z) < 0.015 * H) & (np.sign(rest[:, 0] - cx) == sgn)
            if m.sum() < 20: continue
            q = rest[m]; x0, x1 = np.percentile(q[:, 0], [8, 92]); y0, y1 = np.percentile(q[:, 1], [8, 92])
            lx, ly, ax, ay = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 * 0.93, (y1 - y0) / 2 * 0.93
            leg.append([bm.verts.new((lx + ax * math.cos(2 * math.pi * t / K), ly + ay * math.sin(2 * math.pi * t / K), z)) for t in range(K)])
        tube(leg)
    me = bpy.data.meshes.new('core'); bm.to_mesh(me); bm.free()
    # colour: the body's texture sampled at the nearest trunk vertex
    mat = body.data.materials[0]; me.materials.append(mat); uvl = me.uv_layers.new(name='UVMap')
    loops_uv = {}; buv = body.data.uv_layers.active.data
    for l in body.data.loops: loops_uv.setdefault(l.vertex_index, buv[l.index].uv[:])
    from mathutils.kdtree import KDTree
    ids = np.nonzero(trunk)[0]; kd = KDTree(len(ids))
    for n, i in enumerate(ids): kd.insert(rest[i], n)
    kd.balance()
    for l in me.loops:
        co = me.vertices[l.vertex_index].co; _, n, _ = kd.find(co); uvl.data[l.index].uv = loops_uv.get(int(ids[n]), (0, 0))
    o = bpy.data.objects.new(body.name + '_core_posed', me); o.matrix_world = body.matrix_world.copy(); bpy.context.scene.collection.objects.link(o); return o

def posed_copy(body, maxstretch=2.2):
    """the posed body as a plain mesh, without faces the pose stretched past `maxstretch` x their rest size (fused armpits)"""
    import bmesh
    dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    rest = np.array([v.co[:] for v in body.data.vertices]); cur = np.array([v.co[:] for v in me.vertices])
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); kill = []
    for f in bm.faces:
        ids = [v.index for v in f.verts]
        r = max(np.linalg.norm(rest[ids[i]] - rest[ids[i - 1]]) for i in range(len(ids)))
        c = max(np.linalg.norm(cur[ids[i]] - cur[ids[i - 1]]) for i in range(len(ids)))
        if c > maxstretch * r + 0.004: kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context='FACES'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(body.name + '_posed', me); o.matrix_world = body.matrix_world.copy(); bpy.context.scene.collection.objects.link(o)
    if kill: core(body, rest)
    body.hide_render = True; return o, len(kill)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a[0])
    body = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    J = measure(body)
    for s in (-1, 1): print('side', s, {k: v.round(3).tolist() for k, v in J[s].items() if k != 'gaps'}, 'hand gaps', len(J[s]['gaps']))
    ao = build(body, J); attach_head_parts(ao, body)
    print('vgroups', len(body.vertex_groups))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a[1]))
