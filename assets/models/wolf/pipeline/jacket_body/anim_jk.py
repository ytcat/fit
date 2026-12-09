"""bpy: retarget the game's lion boxing solver motion (work/lion_motion.json) onto the alligator rig, add face clips,
export GLB/FBX, optional check renders.   usage: anim2.py out.glb [render_dir]"""
import bpy, sys, os, math, json
from mathutils import Euler, Quaternion, Vector
W = '/home/user/wolf/ai/jk/'
OUT = os.path.abspath(sys.argv[1]); RDIR = sys.argv[2] if len(sys.argv) > 2 else None
bpy.ops.wm.open_mainfile(filepath=W + 'outfit.blend')
sc = bpy.context.scene; sc.render.fps = 30
arm = bpy.data.objects['Armature']; o = bpy.data.objects['Wolf']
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
LION = json.load(open('/home/user/alligator/ai/work/lion_motion.json'))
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
SNR = float(os.environ.get('SNR', .17))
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
    hq = cq(frame['head']); SN0 = cp + hq @ (Vector((0, -.16, 1.75)) - HEAD['Head']); SN1 = cp + hq @ (Vector((0, -.32, 1.72)) - HEAD['Head'])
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
            _d = Wn @ (REST[n].inverted() @ (BONES[n].tail_local - BONES[n].head_local)); _f = Vector((0, -1, 0))
            _ax = _d.cross(_f)
            if _ax.length > 1e-4:                             # open gloves: tip the fingers forward, away from the face
                _a = min(math.radians(float(os.environ.get('WRIST_FLEX', 50))), _d.angle(_f))
                Wn = Quaternion(_ax.normalized(), _a) @ Wn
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
                T = pos[n] + cv(P3('hand' + ls) - P3('arm' + ls)) * ARM_R + Vector((0, -float(os.environ.get('HAND_FWD', 0.06)), HAND_UP))
                pole = cv(P3('elbow' + ls) - P3('arm' + ls))
                sa = SN1 - SN0; tt = max(0, min(1, (T - SN0).dot(sa) / sa.length_squared)); cpt = SN0 + sa * tt; dv = T - cpt
                if dv.length < SNR:
                    sd = 1 if side == 'L' else -1; dv = dv + Vector((sd * float(os.environ.get('SN_SIDE', .08)), 0, -.05))     # prefer out to its own side and down
                    T = cpt + dv.normalized() * (SNR - (SNR - min(SNR, dv.length)) * .15) if dv.length > 1e-4 else T
            K, T2 = two_bone(pos[n], T, LEN(n, c1), LEN(c1, c2), pole)
            if base == 'UpperArm':                            # keep forearm + fist (not only the wrist) clear of the snout
                sa = SN1 - SN0; sd = 1 if side == 'L' else -1
                for _it in range(6):
                    fd = (T2 - K).normalized(); worst = None
                    for s_ in [i / 8 for i in range(4, 9)] + [1.04, 1.08, 1.12]:
                        q = K + (T2 - K) * s_ if s_ <= 1 else T2 + fd * (s_ - 1) / .12 * float(os.environ.get('FIST_L', .10))
                        tt = max(0, min(1, (q - SN0).dot(sa) / sa.length_squared)); d = q - (SN0 + sa * tt)
                        if worst is None or d.length < worst[0]:
                            worst = (d.length, d)
                    need = float(os.environ.get('CLR', .085)) - worst[0]
                    if need <= 0:
                        break
                    dv = worst[1] + Vector((sd * .06, 0, -.03))
                    T = T + dv.normalized() * (need + .01)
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
    for i in range(1, 6):
        lag = int(round(1.6 * i)); kk = max(0, k - lag)
        y = yaw_of(cq(frames[kk]['hips'])); y0 = yaw_of(cq(frames[0]['hips']))
        a = -(y - y0) * (0.30 if i <= 3 else 0.16) + math.radians(2.2) * math.sin(2 * math.pi * (k / max(1, len(frames) - 1)) - 0.7 * i)
        ex['Tail%d' % i] = Quaternion((0, 0, 1), a)
    return ex


HAX = json.load(open(W + 'hand_axes.json'))
FINGERS = [n for n in ORDER if n in HAX]
A_OPEN = {'Fingers1': 38, 'Fingers2': 46, 'Fingers3': 32, 'Thumb1': 24, 'Thumb2': 30}   # v10: a relaxed glove is half curled
A_FIST = {'Fingers1': 82, 'Fingers2': 98, 'Fingers3': 62, 'Thumb1': 50, 'Thumb2': 55}
# v11: five-finger gloves - relaxed curl cascades from the index (straightest) to the little finger (most bent)
for _nm, _d in (('Index', -4), ('Ring', 6), ('Pinky', 12)):
    for _j, _f in ((1, 1.0), (2, 1.0), (3, 0.7)):
        A_OPEN['%s%d' % (_nm, _j)] = A_OPEN['Fingers%d' % _j] + _d * _f; A_FIST['%s%d' % (_nm, _j)] = A_FIST['Fingers%d' % _j] - (4 if _nm == 'Index' else 0)


def curlq(n, f):
    b = n.split('.')[0]; ang = A_OPEN[b] + f * (A_FIST[b] - A_OPEN[b]); B = REST[n]
    return B.inverted() @ Quaternion(Vector(HAX[n]), math.radians(ang)) @ B


for n in FINGERS:
    FISTB[n] = curlq(n, 1.0)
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


exec(open('/home/user/lion/ai/clips.py').read())
keyed('Hands_Fist', [(1, mix(both(UpperArm=(-30, 6, 0), Forearm=(-70, 0, 0)), {'_fist': 0.0})), (12, mix(both(UpperArm=(-30, 6, 0), Forearm=(-70, 0, 0)), {'_fist': 1.0})), (24, mix(both(UpperArm=(-30, 6, 0), Forearm=(-70, 0, 0)), {'_fist': 1.0})), (36, mix(both(UpperArm=(-30, 6, 0), Forearm=(-70, 0, 0)), {'_fist': 0.0})), (44, mix(both(UpperArm=(-30, 6, 0), Forearm=(-70, 0, 0)), {'_fist': 0.25}))])
exec(open('/home/user/lion/ai/anim_extra.py').read())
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
for ob in list(bpy.data.objects):
    if ob.type in ('LIGHT', 'CAMERA'):
        bpy.data.objects.remove(ob)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_morph=True, export_morph_normal=False, export_skins=True, export_frame_range=False, export_force_sampling=True)
print('exported glb', os.path.getsize(OUT) / 1e6, 'MB')
try:
    bpy.ops.export_scene.fbx(filepath=OUT[:-4] + '.fbx', add_leaf_bones=False, bake_anim=True, bake_anim_use_nla_strips=True, bake_anim_use_all_actions=False, path_mode='COPY', embed_textures=True)
    print('exported fbx', os.path.getsize(OUT[:-4] + '.fbx') / 1e6, 'MB')
except Exception as ex:
    print('fbx export failed', ex)
