import os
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
        # only the unbroken run of gaps that reaches up to the wrist is the hand: a lone gap lower down is a fold or pocket in
        # wide trousers (badger), and taking it made the outer thigh follow the hand
        while len(gaps) > 1 and gaps[1][0] - gaps[0][0] > 0.015 * H: gaps.pop(0)
        J[s] = dict(sh=sh, el=el, wr=wr, hd=hd, gaps=np.array(gaps) if gaps else np.zeros((0, 2)))
        if os.environ.get('APOSE'):   # arms held out (A-pose): joints along the arm's centreline, from the armpit to the hand tip
            up = side[side[:, 2] > 0.50 * H]; tip = up[np.argmax(np.abs(up[:, 0]))]; tx = abs(tip[0])
            pit = 0.70 * H   # armpit: lowest slice where the arm stands clear of the trunk
            for z in np.arange(0.50 * H, 0.78 * H, 0.005 * H):
                m = (side[:, 2] > z) & (side[:, 2] < z + 0.01 * H); xs = np.sort(np.abs(side[m, 0]))
                if len(xs) > 10 and np.diff(xs).max() > 0.01 * H and xs.max() > 0.2 * H: continue
                if z > 0.62 * H: pit = z; break
            def cl(x, w=0.015 * H):
                m = (np.abs(np.abs(side[:, 0]) - x) < w) & (side[:, 2] > pit - 0.25 * H); q = side[m]
                zc = np.median(q[:, 2]); q = q[np.abs(q[:, 2] - zc) < 0.06 * H]
                return np.array([s * x, q[:, 1].mean(), 0.5 * (q[:, 2].min() + q[:, 2].max())])
            sx = float(os.environ.get('APOSE_SH', 0.135)) * H
            sh = cl(sx); sh[2] = float(os.environ['APOSE_SHZ']) * H if os.environ.get('APOSE_SHZ') else max(sh[2], pit + 0.05 * H)
            el = cl(sx + float(os.environ.get("APOSE_EL", 0.56)) * (tx - 0.045 * H - sx)); wr = cl(tx - 0.045 * H); hd = cl(tx - 0.015 * H)
            hd[2] = min(hd[2], wr[2] - 0.02 * H)
            if os.environ.get('APOSE_ELMID'): el = sh + float(os.environ['APOSE_ELMID']) * (wr - sh); el[0] += s * 0.012 * H   # steep arms: elbow on the shoulder-wrist line (slicing by x hits the trunk)
            J[s] = dict(sh=sh, el=el, wr=wr, hd=hd, gaps=np.zeros((0, 2)))
    J['H'] = H; J['neck'] = np.array([0, np.mean([J[s]['sh'][1] for s in (-1, 1)]), 0.80 * H])
    # legs (for walking): the crotch is the highest slice with a clear gap at the middle; per side the leg's centre at the hip,
    # knee and ankle (only points inside the legs' span, so a hanging hand is not counted)
    cx = np.median(P[:, 0]); cz = 0.30 * H
    for z in np.arange(0.30 * H, 0.52 * H, 0.005 * H):
        m = (P[:, 2] > z) & (P[:, 2] < z + 0.01 * H) & (np.abs(P[:, 0] - cx) < 0.15 * H)
        if m.sum() < 20: continue
        if not (np.abs(P[m, 0] - cx) < 0.012 * H).any(): cz = z
        else: break
    J['crotch'] = cz; J['cx'] = cx
    for s in (-1, 1):
        def ctr(z):
            m = (P[:, 2] > z - 0.015 * H) & (P[:, 2] < z + 0.015 * H) & (np.sign(P[:, 0] - cx) == s) & (np.abs(P[:, 0] - cx) < 0.15 * H)
            q = P[m]; return np.array([np.median(q[:, 0]), np.median(q[:, 1]), z]) if len(q) > 10 else np.array([cx + s * 0.08 * H, 0, z])
        hip = ctr(min(cz, 0.47 * H) - 0.02 * H); hip[2] = cz + 0.03 * H
        kn = ctr(0.27 * H); an = ctr(0.075 * H)
        m = (P[:, 2] < 0.05 * H) & (np.sign(P[:, 0] - cx) == s); toe = np.array([an[0], P[m, 1].min() if m.any() else an[1] - 0.1 * H, 0.025 * H])
        J[s].update(hip=hip, kn=kn, an=an, toe=toe)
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
    # legs: thigh, shin, foot (still unless a walk pose moves them)
    for s, k in ((-1, 'L'), (1, 'R')):
        j = J[s]; bone('thigh' + k, j['hip'], j['kn'], 'hips'); bone('shin' + k, j['kn'], j['an'], 'thigh' + k, True)
        bone('foot' + k, j['an'], j['toe'], 'shin' + k, True)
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
            hand &= D['hand' + k] < float(os.environ.get('HAND_NEAR', 0.075)) * H   # and near the hand: not a flared hem beside it
            aw = np.where(hand, 1.0, aw); inv[:, hand] = np.array([[0.0], [0.15], [0.85]])
        shd = np.linalg.norm(P - J[-1 if k == 'L' else 1]['sh'], axis=1)   # all-or-nothing, except round the shoulder joint
        if os.environ.get('APOSE'):   # A-pose: the arm is what lies near its bones and beyond a plane through the shoulder joint
            j = J[-1 if k == 'L' else 1]; u = (j['el'] - j['sh']) / np.linalg.norm(j['el'] - j['sh'])
            A0, A1 = float(os.environ.get('APOSE_R0', 0.105)), float(os.environ.get('APOSE_R1', 0.15))
            pl = float(os.environ.get('APOSE_PL', 0.0))
            aw = np.clip((A1 - dm) / (A1 - A0), 0, 1) * side * np.clip(((P - j['sh']) @ u - pl + 0.035) / 0.07, 0, 1)
            if os.environ.get('APOSE_TRUNK'):   # steep arms beside a fat trunk: the arm is what is nearer its bones than the trunk surface
                rt = float(os.environ['APOSE_TRUNK']); dtr = np.maximum(0, np.abs(P[:, 0] - J['cx']) - rt)
                tw = float(os.environ.get('APOSE_TW', 0.04)); aw = np.clip((0.9 * dtr - dm) / tw + 0.5, 0, 1) * side * (dm < A1)
                if os.environ.get('APOSE_ZA'):   # the web under the armpit stays on the trunk (no fin when the arm goes overhead)
                    za = float(os.environ['APOSE_ZA']); aw *= np.clip((P[:, 2] - za) / 0.06 + 0.5, 0, 1) * (dtr < 0.07) + (dtr >= 0.07)
            inv[:] = np.array([1 / (D[n] ** 2 + 1e-9) for n in arm]); inv /= inv.sum(0)
        else: aw = np.where(shd < 0.085 * H / 1.9, aw, (aw > 0.5).astype(float))
        for i, n in enumerate(arm): out[n] = aw * inv[i]
        out.setdefault('_arm', np.zeros(len(P))); out['_arm'] += aw
    trunk = ['hips', 'spine', 'head']
    inv = np.array([1 / (D[n] ** 4 + 1e-9) for n in trunk])
    inv[2] *= P[:, 2] > J['neck'][2] - 0.02 * H   # the head bone only above the neck
    inv /= inv.sum(0); rest = 1 - np.clip(out.pop('_arm'), 0, 1)
    # legs: below the crotch each side's points follow its own thigh / shin / foot (smooth at the knee and ankle); a band round
    # the crotch blends into the hips so the seat does not tear
    cz, cx = J['crotch'], J['cx']; legw = np.clip((cz + 0.035 * H - P[:, 2]) / (0.07 * H), 0, 1)
    for s, k in ((-1, 'L'), (1, 'R')):
        side = (np.sign(P[:, 0] - cx) == s).astype(float); lw = legw * side * rest
        chain = ['thigh' + k, 'shin' + k, 'foot' + k]; li = np.array([1 / (D[n] ** 4 + 1e-9) for n in chain]); li /= li.sum(0)
        for i, n in enumerate(chain): out[n] = lw * li[i]
    rest = rest * (1 - legw)
    for i, n in enumerate(trunk): out[n] = rest * inv[i]
    for n, w in out.items():
        g = o.vertex_groups.get(n) or o.vertex_groups.new(name=n)
        for wi in np.unique(np.round(w, 2)):
            if wi <= 0: continue
            g.add(np.nonzero(np.round(w, 2) == wi)[0].tolist(), float(wi), 'REPLACE')

def attach_head_parts(ao, body):  # hat, eyes, fur follow the head bone
    for m in [x for x in bpy.context.scene.objects if x.type == 'MESH' and x != body]:
        mw = m.matrix_world.copy(); m.parent = ao; m.parent_type = 'BONE'; m.parent_bone = 'spine' if m.name.startswith('spine_') else 'head'; m.matrix_world = mw

# Poses aim each arm segment along a direction in the worker's frame: x outward (s = side), -y forward, z up.
AIM = {
 'idle': dict(upper=(0.12, -0.04, -1.0), fore=(0.07, -0.16, -1.0), hand=(0.05, -0.18, -1.0), lean=0),  # arms hanging relaxed (the rest pose is an A-pose)
 'raise': dict(upper=(0.12, -0.42, -0.90), fore=(0.02, -0.92, 0.38), hand=(0.0, -0.90, 0.40), lean=0),
 'pumpMid': dict(upper=(0.28, -0.50, -0.82), fore=(0.05, -0.62, 0.78), hand=(0.0, -0.50, 0.86), lean=-0.025),
 'clapA': dict(upper=(0.10, -0.55, -0.83), fore=(-0.30, -0.80, 0.52), hand=(-0.30, -0.80, 0.52), lean=0),
 'clapB': dict(upper=(0.05, -0.60, -0.80), fore=(-0.62, -0.62, 0.48), hand=(-0.85, -0.35, 0.40), lean=0),
 'cheer': dict(upper=(0.40, -0.50, -0.77), fore=(-0.05, -0.40, 0.92), hand=(-0.08, -0.30, 0.95), lean=-0.05),
}
def _aim(ao, name, d):
    pb = ao.pose.bones[name]; d = Vector(d).normalized(); cur = (pb.tail - pb.head).normalized(); q = cur.rotation_difference(d)
    M = pb.matrix.copy(); loc = M.to_translation(); pb.matrix = Matrix.Translation(loc) @ q.to_matrix().to_4x4() @ Matrix.Translation(-loc) @ M
    bpy.context.view_layer.update()

WALK = 8   # frames in one stride (both steps)
def pose_walk(ao, frame, stride=22.0, knee=48.0, arm=16.0):
    """walk frame 0..WALK-1: legs swing +-stride deg with the knee bent in the swing, the arms swing against the legs, and the
    body drops so the lower foot stays on the ground (the bob of a real walk)"""
    for pb in ao.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    ao.location.z = 0; bpy.context.view_layer.update(); r = math.radians
    for k, s, off in (('L', -1, 0.5), ('R', 1, 0.0)):
        ph = 2 * math.pi * (frame / WALK + off); th = r(stride) * math.sin(ph)
        kb = r(5) + r(knee) * max(0.0, math.cos(ph)) ** 1.5      # swing phase (leg moving forward): knee bent
        _aim(ao, 'thigh' + k, (0, -math.sin(th), -math.cos(th)))
        _aim(ao, 'shin' + k, (0, -math.sin(th - kb), -math.cos(th - kb)))
        fa = th - kb + r(90) - r(10) * max(0.0, math.sin(ph))    # foot roughly level, toe up a little on heel strike
        _aim(ao, 'foot' + k, (0, -math.sin(fa), -math.cos(fa)))
        al = -r(arm) * math.sin(ph)                                # this side's arm swings against this side's leg
        _aim(ao, 'upper' + k, (s * 0.10, -math.sin(al), -math.cos(al)))
        _aim(ao, 'fore' + k, (s * 0.06, -math.sin(al + r(18)), -math.cos(al + r(18))))
        _aim(ao, 'hand' + k, (s * 0.04, -math.sin(al + r(20)), -math.cos(al + r(20))))
    posed = min(min((ao.matrix_world @ getattr(ao.pose.bones['foot' + k], e)).z for e in ('head', 'tail')) for k in 'LR')
    rest = min(min((ao.matrix_world @ getattr(ao.data.bones['foot' + k], e + '_local')).z for e in ('head', 'tail')) for k in 'LR')
    ao.location.z = rest - posed; bpy.context.view_layer.update()

def pose(ao, name):
    if name.startswith('walk'): return pose_walk(ao, int(name[4:]))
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
    # the core never sticks out past the hips below the chest: at hand height the slice also holds the skin webbing between
    # the hanging hands and the hips, which made the core's lower rings into wide flaps (boxer, dad)
    hm = trunk & (rest[:, 2] > 0.40 * H) & (rest[:, 2] < 0.45 * H) & (np.abs(rest[:, 0] - cx) < 0.15 * H)   # legs only, not hands
    hip = np.percentile(np.abs(rest[hm, 0] - cx), 95) if hm.sum() > 20 else np.inf
    for z in zs:
        m = trunk & (np.abs(rest[:, 2] - z) < 0.015 * H)
        if m.sum() < 20: continue
        q = rest[m]; ax = min(np.percentile(np.abs(q[:, 0] - cx), 85) * 0.86, hip * (0.92 + 4.0 * max(0.0, z / H - 0.60))); y0, y1 = np.percentile(q[:, 1], [10, 90]); cy = (y0 + y1) / 2; ay = (y1 - y0) / 2 * 0.80
        rings.append([bm.verts.new((cx + ax * math.cos(2 * math.pi * t / K), cy + ay * math.sin(2 * math.pi * t / K), z)) for t in range(K)])
    def tube(rs):
        for a, b in zip(rs[:-1], rs[1:]):
            for t in range(K): bm.faces.new((a[t], a[(t + 1) % K], b[(t + 1) % K], b[t]))
    tube(rings)
    for sgn in (-1, 1):   # one slim core in each upper leg, where the hanging hands touched the hips
        leg = []
        for z in np.linspace(0.24 * H, 0.48 * H, 10):
            m = trunk & (np.abs(rest[:, 2] - z) < 0.015 * H) & (np.sign(rest[:, 0] - cx) == sgn) & (np.abs(rest[:, 0] - cx) < 0.15 * H)
            if m.sum() < 20: continue
            q = rest[m]; x0, x1 = np.percentile(q[:, 0], [8, 92]); y0, y1 = np.percentile(q[:, 1], [8, 92])
            lx, ly, ax, ay = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 * 0.82, (y1 - y0) / 2 * 0.80
            leg.append([bm.verts.new((lx + ax * math.cos(2 * math.pi * t / K), ly + ay * math.sin(2 * math.pi * t / K), z)) for t in range(K)])
        tube(leg)
    me = bpy.data.meshes.new('core'); bm.to_mesh(me); bm.free()
    # colour: per height, the median colour of the trunk's front and back at that height (a plain colour, no texture)
    img = next(n.image for n in body.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
    W, Hh = img.size; px = np.empty(W * Hh * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(Hh, W, 4)[..., :3]
    buv = body.data.uv_layers.active.data; vc = np.zeros((len(rest), 3)); n = np.zeros(len(rest))
    for l in body.data.loops:
        u, v = buv[l.index].uv; vc[l.vertex_index] += px[min(Hh - 1, int(v * Hh)), min(W - 1, int(u * W))]; n[l.vertex_index] += 1
    vc /= np.maximum(n, 1)[:, None]
    # per height the DOMINANT cloth colour (largest k-means cluster, not a per-channel median, which mixes shirt, vest and
    # reflective stripes into grey), smoothed along the height so the rings do not show as blocks; a little darker (it is
    # seen only inside the armhole, in the shade)
    from scipy.cluster.vq import kmeans2
    zs_all = sorted({round(v.co.z, 4) for v in me.vertices}); col = {}
    for z in zs_all:
        m = trunk & (np.abs(rest[:, 2] - z) < 0.03 * H) & (np.abs(rest[:, 0] - cx) < 0.12 * H); q = vc[m] if m.sum() > 10 else vc[trunk]
        try:
            cen, lab = kmeans2(q.astype(np.float64), 3, seed=1, minit='++'); col[z] = cen[np.bincount(lab, minlength=3).argmax()]
        except Exception: col[z] = np.median(q, 0)
    zz = np.array(zs_all); cc = np.array([col[z] for z in zs_all])
    sm = {z: 0.45 * np.median(cc[np.abs(zz - z) < 0.05 * H], 0) for z in zs_all}
    # two plain materials (torso, legs): Cycles did not read a vertex-colour attribute on this generated mesh (rendered 0.8 grey)
    for nm, lo_, hi_ in (('core_torso', 0.47, 0.77), ('core_legs', 0.0, 0.47)):
        c = np.median([sm[z] for z in zs_all if lo_ * H <= z < hi_ * H] or [sm[zs_all[0]]], 0)
        mat = bpy.data.materials.new(nm); mat.use_nodes = True; b = mat.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (1,0,0,1) if os.environ.get('REDCORE') else (*np.clip(c, 0, 1), 1); b.inputs['Roughness'].default_value = 1.0; me.materials.append(mat)
        for k in ('Specular IOR Level', 'Specular'):
            if k in b.inputs: b.inputs[k].default_value = 0.0
    for p in me.polygons:
        p.use_smooth = True; p.material_index = 0 if p.center.z >= 0.47 * H else 1
    o = bpy.data.objects.new(body.name + '_core_posed', me); o.matrix_world = body.matrix_world.copy(); bpy.context.scene.collection.objects.link(o); return o

def clean_texture(body, zmin=None, zmax=None, groups=('uppe', 'fore', 'hand'), share=0.12, k=5):
    """Repaint small off-colour patches (smears the picture projection left on the inner arms, or on clothes) in the colour of
    the part around them, keeping the light and dark detail. Per part (sleeves, hands; or the trunk between zmin and zmax), the
    texels are clustered; clusters under `share` of the part take the nearest big cluster's colour. Returns texels changed."""
    from PIL import Image, ImageDraw
    from scipy.cluster.vq import kmeans2
    me = body.data; img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
    W, Hh = img.size; px = np.empty(W * Hh * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(Hh, W, 4)
    names = {g.index: g.name for g in body.vertex_groups}; uv = me.uv_layers.active.data
    Z = np.array([(body.matrix_world @ v.co).z for v in me.vertices]); changed = 0
    parts = {}
    for v in me.vertices:
        best = max(v.groups, key=lambda g: g.weight, default=None)
        parts[v.index] = names[best.group][:4] if best is not None and best.weight > 0.5 else None
    def faces_of(test):
        mask = Image.new('L', (W, Hh), 0); dr = ImageDraw.Draw(mask)
        for f in me.polygons:
            if f.material_index == 0 and all(test(me.loops[li].vertex_index) for li in f.loop_indices):
                dr.polygon([(uv[li].uv[0] * W, uv[li].uv[1] * Hh) for li in f.loop_indices], fill=255)
        return np.asarray(mask) > 0
    if zmin is not None: masks = [faces_of(lambda i: zmin < Z[i] < zmax and parts[i] not in ('uppe', 'fore', 'hand'))]
    else: masks = [faces_of(lambda i, g=g: parts[i] == g) for g in (('uppe',), ('fore',), ('hand',))] if False else [faces_of(lambda i: parts[i] in ('uppe', 'fore')), faces_of(lambda i: parts[i] == 'hand')]
    for m in masks:
        if m.sum() < 500: continue
        rgb = px[..., :3][m]; lum = rgb @ np.array([.2126, .7152, .0722], np.float32) + 1e-4; ch = rgb / lum[:, None]
        c, l = kmeans2(np.concatenate([ch, lum[:, None] * 2], 1)[::7], k, seed=3, minit='++')
        d = ((np.concatenate([ch, lum[:, None] * 2], 1)[:, None, :] - c[None]) ** 2).sum(-1); lab = d.argmin(1)
        frac = np.bincount(lab, minlength=k) / len(lab); big = np.nonzero(frac >= share)[0]
        if not len(big): continue
        med = {b: np.median(rgb[lab == b], 0) for b in big}; mlum = {b: np.median(lum[lab == b]) for b in big}
        out = rgb.copy()
        for s in np.nonzero(frac < share)[0]:
            sel = lab == s; b = big[np.argmin([((c[s, :3] - c[bb, :3]) ** 2).sum() for bb in big])]
            out[sel] = np.clip(med[b][None] * (lum[sel] / mlum[b])[:, None] ** 0.6, 0, 1); changed += int(sel.sum())
        tmp = px[..., :3].copy(); tmp[m] = out; px[..., :3] = tmp
    img.pixels.foreach_set(px.ravel()); img.update(); return changed

def clean_flank(body, J):
    """The torso's sides under the arms were never seen by the pictures (the arms hid them), so their texture is noise. Once the
    arms lift they show: repaint them in the trunk's own colour at that height (front and back of the same slice), keeping shading."""
    from PIL import Image, ImageDraw
    me = body.data; img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
    W, Hh = img.size; px = np.empty(W * Hh * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(Hh, W, 4)
    names = {g.index: g.name for g in body.vertex_groups}; H = J['H']
    P = np.array([(body.matrix_world @ v.co)[:] for v in me.vertices]); armw = np.zeros(len(P))
    for v in me.vertices: armw[v.index] = sum(g.weight for g in v.groups if names[g.group][:4] in ('uppe', 'fore', 'hand'))
    NX = np.array([(body.matrix_world.to_3x3() @ v.normal).normalized().x for v in me.vertices])
    NY = np.array([(body.matrix_world.to_3x3() @ v.normal).normalized().y for v in me.vertices])
    cx = np.median(P[:, 0]); uv = me.uv_layers.active.data; changed = 0
    for z0 in np.arange(0.34 * H, 0.78 * H, 0.04 * H):
        sl = (P[:, 2] >= z0) & (P[:, 2] < z0 + 0.04 * H) & (armw < 0.05)
        if sl.sum() < 30: continue
        half = np.percentile(np.abs(P[sl, 0] - cx), 97); flank = sl & (np.abs(P[:, 0] - cx) > 0.62 * half) & (np.abs(NX) > 0.55)   # facing sideways only
        mid = sl & (np.abs(P[:, 0] - cx) < 0.55 * half) & (NY < -0.3)   # the front only: a backpack on the back is not the shirt's colour
        def mask(sel):
            m = Image.new('L', (W, Hh), 0); dr = ImageDraw.Draw(m)
            for f in me.polygons:
                if f.material_index == 0 and sum(sel[me.loops[li].vertex_index] for li in f.loop_indices) >= 2:
                    dr.polygon([(uv[li].uv[0] * W, uv[li].uv[1] * Hh) for li in f.loop_indices], fill=255)
            return np.asarray(m) > 0
        mf, mm = mask(flank), mask(mid)
        if mf.sum() < 50 or mm.sum() < 50: continue
        rgb = px[..., :3]; lw = np.array([.2126, .7152, .0722], np.float32)
        base = np.median(rgb[mm], 0); bl = float(base @ lw) + 1e-4; lum = rgb[mf] @ lw + 1e-4
        new = np.clip(base[None] * np.clip(lum / np.median(lum), 0.8, 1.15)[:, None] ** 0.5, 0, 1)   # unseen texels are blocky: keep only a little of their light
        tmp = rgb.copy(); tmp[mf] = new; px[..., :3] = tmp; changed += int(mf.sum())
    img.pixels.foreach_set(px.ravel()); img.update(); return changed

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
    def islands(faces):
        seen = set(); out = []
        for f in faces:
            if f.index in seen: continue
            stack = [f]; isl = []; seen.add(f.index)
            while stack:
                g = stack.pop(); isl.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if h.index not in seen: seen.add(h.index); stack.append(h)
            out.append(isl)
        return out
    killi = [f.index for f in kill]; lay = bm.faces.layers.int.new('rest_island'); bm.faces.ensure_lookup_table(); restsize = {}
    for n, isl in enumerate(islands(list(bm.faces))):
        restsize[n] = len(isl)
        for f in isl: f[lay] = n
    bm.faces.ensure_lookup_table(); kill = [bm.faces[i] for i in killi]
    bmesh.ops.delete(bm, geom=kill, context='FACES'); bm.faces.ensure_lookup_table(); bm.faces.index_update()
    # loose bits the cut left behind (finger tips at the hip, torn armhole edges): small pieces broken off a bigger part.
    # Parts that were separate in the model already (head, horns, boots) stay.
    small = []
    for isl in islands(list(bm.faces)):
        r = isl[0][lay]
        if len(isl) < restsize[r] and len(isl) < 0.02 * len(bm.faces): small += isl
    bmesh.ops.delete(bm, geom=small, context='FACES'); bm.to_mesh(me); bm.free()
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
