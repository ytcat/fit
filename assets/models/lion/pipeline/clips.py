# authored clips (degrees, armature axes: +X pitch forward/down, +Y roll, +Z yaw; .L is the +x side)
def q(name, x=0, y=0, z=0):
    B = REST[name]; return B.inverted() @ Euler((R(x), R(y), R(z)), 'XYZ').to_quaternion() @ B


HIPM = BONES['Hips'].matrix_local.to_3x3().inverted()
TAILN = [n for n in ORDER if n.startswith('Tail')]


def keyed(name, keys):
    act = new_action(name); prev = {}
    for f, pose in keys:
        basis = {n: q(n, *pose.get(n, (0, 0, 0))) for n in ORDER}
        for n in FINGERS:
            basis[n] = curlq(n, pose.get('_fist', 0.25))
        set_pose(basis, HIPM @ Vector(pose.get('_loc', (0, 0, 0))), f, prev)
    push(name, act)
    CLIPLEN[name] = keys[-1][0]


CLIPLEN = {}


def mir(p):
    out = {}
    for k, v in p.items():
        if k == '_loc':
            out[k] = (-v[0], v[1], v[2]); continue
        b, _, s = k.partition('.')
        out[(b + '.' + ('R' if s == 'L' else 'L')) if s else k] = (v[0], -v[1], -v[2])
    return out


def both(**kw):
    """both(UpperArm=(x,y,z)) -> L as given, R mirrored"""
    out = {}
    for b, v in kw.items():
        out[b + '.L'] = v; out[b + '.R'] = (v[0], -v[1], -v[2])
    return out


def mix(*ps):
    out = {}
    for p in ps:
        out.update(p)
    return out


def tailsway(a):
    return {n: (0, 0, a * (0.6 + 0.25 * i)) for i, n in enumerate(TAILN)}


RELAX = both(UpperArm=(0, 10, 0), Forearm=(-8, 0, 0))
RESTP = dict(RELAX)
keyed('Idle_Stand', [(1, RESTP), (30, mix(RELAX, {'Chest': (1.5, 0, 0), 'Head': (-1, 0, 0)}, tailsway(5))), (60, RESTP),
                     (90, mix(RELAX, {'Chest': (1.5, 0, 0), 'Head': (-1, 0, 2)}, tailsway(-5))), (120, RESTP)])


def gait(name, N, A, KN, ARM, FORE, LEAN, BOB, YAW, step=2, DROP=0.0, FIST=0.25):
    keys = []
    sm = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - e0) / (e1 - e0))))
    for f in range(0, N + 1, step):
        ph = 2 * math.pi * f / N; p = {}
        for sd, off in (('L', 0), ('R', math.pi)):
            a = ph + off
            th = -A * math.sin(a) - 0.25 * A
            kn = 6 + KN * max(0, math.cos(a + 0.35)) ** 2 + 0.12 * KN * max(0, math.sin(a)) ** 4
            st = sm(-0.35, 0.35, -math.cos(a))
            ft = st * (-(th + kn) * 0.85) + (1 - st) * 12
            p['UpLeg.' + sd] = (th, 0, 0); p['LowLeg.' + sd] = (kn, 0, 0); p['Foot.' + sd] = (ft, 0, 0)
            sw = math.sin(a)            # arm swings with the opposite leg
            sg = 1 if sd == 'L' else -1
            p['UpperArm.' + sd] = (ARM * sw + 4, sg * 12, 0); p['Forearm.' + sd] = (FORE - 0.35 * ARM * max(0, -sw), 0, 0)
        s = math.sin(ph)
        p['Hips'] = (LEAN, 0, YAW * s); p['Spine'] = (0, 0, -YAW * 0.6 * s); p['Chest'] = (0, 0, -YAW * 1.0 * s); p['Neck'] = (-LEAN * 0.4, 0, YAW * 0.4 * s); p['Head'] = (-LEAN * 0.4, 0, YAW * 0.2 * s)
        p['_loc'] = (0.012 * math.sin(ph) * (1 if BOB < 0.03 else 0), 0, -DROP - BOB * 1.4 + BOB * math.cos(2 * ph)); p['_fist'] = FIST
        p.update(tailsway(7 * math.sin(ph - 0.8)))
        keys.append((f + 1, p))
    keyed(name, keys)


gait('Walk', 32, A=24, KN=52, ARM=16, FORE=-14, LEAN=3, BOB=0.012, YAW=5, step=1, DROP=0.032)
gait('Run', 20, A=38, KN=88, ARM=38, FORE=-82, LEAN=11, BOB=0.03, YAW=8, step=1, DROP=0.07, FIST=0.7)

# speech: (frame, jaw, head pitch, head yaw) - syllables with pauses; mouth shapes come from the face track
TALK = [(1, 0, 0, 0), (4, 13, 2, 0), (7, 3, 1, 1), (10, 17, -2, 2), (13, 6, -1, 2), (16, 20, 3, 3), (20, 2, 1, 2), (26, 1, 0, 0), (29, 12, -2, -2), (32, 5, -1, -3),
        (35, 19, 2, -3), (39, 7, 1, -2), (42, 15, -1, 0), (46, 2, 0, 1), (52, 0, 2, 2), (55, 14, 3, 2), (58, 4, 1, 1), (61, 18, -2, 0), (65, 3, 0, 0), (72, 0, 0, 0)]
tk = [(f, mix(RELAX, {'Jaw': (a * 0.8, 0, 0), 'Head': (-a * 0.12 + h, 0, y * 1.6), 'Neck': (-a * 0.04, 0, y * 0.6), 'Chest': (0, 0, y * 0.4)},
              {'UpperArm.L': (-6 - a * 0.5, 10, 0), 'Forearm.L': (-22 - a * 1.4, 0, 0)} if f > 24 and f < 50 else {})) for f, a, h, y in TALK]
keyed('Talk', tk)
ROAR = mix(both(UpperArm=(8, -14, 0), Forearm=(-30, 0, 0)), {'_fist': 0.0, 'Jaw': (30, 0, 0), 'Head': (-20, 0, 0), 'Neck': (-9, 0, 0), 'Chest': (-6, 0, 0)})
keyed('Roar', [(1, RESTP), (5, mix(RELAX, {'Jaw': (3, 0, 0), 'Head': (6, 0, 0), 'Chest': (4, 0, 0)})), (12, ROAR), (32, mix(ROAR, {'Jaw': (27, 0, 0), 'Head': (-18, 0, 4)})), (44, RESTP)])
lk = [(1, RESTP)]
for i in range(6):
    lk.append((6 + i * 6, mix(RELAX, {'Jaw': (20, 0, 0), 'Head': (-16, 0, 0), 'Chest': (-6, 0, 0), 'Spine': (-3, 0, 0)}))); lk.append((9 + i * 6, mix(RELAX, {'Jaw': (11, 0, 0), 'Head': (-11, 0, 0), 'Chest': (-2, 0, 0)})))
lk.append((48, RESTP)); keyed('Laugh', lk)
keyed('Nod_Yes', [(1, RESTP), (6, mix(RELAX, {'Head': (14, 0, 0), 'Neck': (4, 0, 0)})), (11, mix(RELAX, {'Head': (-4, 0, 0)})), (16, mix(RELAX, {'Head': (12, 0, 0), 'Neck': (3, 0, 0)})), (24, RESTP)])
keyed('Shake_No', [(1, RESTP), (6, mix(RELAX, {'Head': (2, 0, 24), 'Neck': (0, 0, 8)})), (12, mix(RELAX, {'Head': (2, 0, -24), 'Neck': (0, 0, -8)})), (18, mix(RELAX, {'Head': (2, 0, 20), 'Neck': (0, 0, 6)})), (24, mix(RELAX, {'Head': (2, 0, -14)})), (30, RESTP)])
VUP = mix(both(UpperArm=(-10, -128, 0), Forearm=(-28, 0, 0)), {'_fist': 1.0, 'Chest': (-8, 0, 0), 'Head': (-14, 0, 0), 'Jaw': (16, 0, 0), '_loc': (0, 0, 0.0)})
VDN = mix(both(UpperArm=(-10, -112, 0), Forearm=(-50, 0, 0)), {'_fist': 1.0, 'Chest': (-4, 0, 0), 'Head': (-8, 0, 0), 'Jaw': (8, 0, 0), '_loc': (0, 0, -0.03)}, both(UpLeg=(-10, 0, 0), LowLeg=(20, 0, 0), Foot=(-10, 0, 0)))
keyed('Victory', [(1, RESTP), (10, VUP), (18, VDN), (26, VUP), (34, VDN), (42, VUP), (56, RESTP)])
keyed('Surprised', [(1, RESTP), (5, mix(both(UpperArm=(-22, -30, 0), Forearm=(-70, 0, 0)), {'_fist': 0.0, 'Chest': (-10, 0, 0), 'Head': (-10, 0, 0), 'Jaw': (14, 0, 0), 'Hips': (-4, 0, 0), '_loc': (0, 0.04, 0.01)})),
                    (20, mix(both(UpperArm=(-18, -26, 0), Forearm=(-64, 0, 0)), {'Chest': (-8, 0, 0), 'Head': (-8, 0, 0), 'Jaw': (10, 0, 0), 'Hips': (-3, 0, 0), '_loc': (0, 0.04, 0)})), (32, RESTP)])
SAD = mix(both(UpperArm=(4, 16, 0), Forearm=(-4, 0, 0), Shoulder=(0, 6, 0)), {'Spine': (8, 0, 0), 'Chest': (12, 0, 0), 'Neck': (14, 0, 0), 'Head': (20, 0, 0), '_loc': (0, 0, -0.01)})
keyed('Sad', [(1, RESTP), (18, SAD), (34, mix(SAD, {'Head': (22, 0, 6)})), (50, mix(SAD, {'Head': (22, 0, -6)})), (66, SAD), (80, RESTP)])
ANG = mix(both(UpperArm=(-34, 4, 0), Forearm=(-96, 0, 0)), {'_fist': 1.0, 'Spine': (6, 0, 0), 'Chest': (8, 0, 0), 'Head': (-6, 0, 0), 'Jaw': (10, 0, 0)}, both(UpLeg=(-8, 0, 0), LowLeg=(16, 0, 0), Foot=(-8, 0, 0)), {'_loc': (0, 0, -0.02)})
keyed('Angry', [(1, RESTP), (8, ANG), (14, mix(ANG, {'Jaw': (24, 0, 0), 'Head': (-12, 0, 0)}, both(UpperArm=(-40, 0, 0), Forearm=(-104, 0, 0)))), (22, ANG), (28, mix(ANG, {'Jaw': (22, 0, 0), 'Head': (-10, 0, 5)})), (38, ANG), (50, RESTP)])
TIR = mix(both(UpperArm=(-52, 8, 0), Forearm=(-6, 0, 0), UpLeg=(-52, 0, 0), LowLeg=(46, 0, 0), Foot=(6, 0, 0)), {'Hips': (30, 0, 0), 'Spine': (14, 0, 0), 'Chest': (10, 0, 0), 'Neck': (-10, 0, 0), 'Head': (-4, 0, 0), 'Jaw': (10, 0, 0), '_loc': (0, 0.10, -0.10)})
keyed('Tired', [(1, RESTP), (16, TIR), (30, mix(TIR, {'Chest': (5, 0, 0), 'Jaw': (16, 0, 0), '_loc': (0, 0.10, -0.085)})), (44, TIR), (58, mix(TIR, {'Chest': (5, 0, 0), 'Jaw': (16, 0, 0), '_loc': (0, 0.10, -0.085)})), (72, TIR), (90, RESTP)])
dz = [(1, RESTP)]
for i in range(1, 9):
    a = i * math.pi / 2; s, c = math.sin(a), math.cos(a)
    dz.append((1 + i * 10, mix(both(UpperArm=(0, 4, 0), Forearm=(-14, 0, 0)), {'Hips': (3 * c, 5 * s, 0), 'Spine': (2 * c, 3 * s, 0), 'Chest': (3 * c, 4 * s, 0), 'Neck': (5 * c, 7 * s, 0), 'Head': (8 * c + 6, 10 * s, 0), 'Jaw': (7, 0, 0), '_loc': (0.03 * s, -0.02 * c, -0.02)},
                                both(UpLeg=(-6, 0, 0), LowLeg=(12, 0, 0), Foot=(-6, 0, 0)))))
dz.append((91, RESTP)); keyed('Dizzy', dz)
# ---- knockout / faint / lying / get up.  Lying pose is shared so Get_Up follows either fall.
LIE = mix(both(UpperArm=(0, -42, 0), Forearm=(-18, 0, 0), UpLeg=(-4, -8, 0), LowLeg=(8, 0, 0), Foot=(20, 0, 0)), {'Hips': (-88, 0, 0), 'Spine': (0, 0, 0), 'Neck': (4, 0, 0), 'Head': (4, 0, 22), 'Jaw': (7, 0, 0), '_loc': (0, 0.62, -0.80)})
HITB = mix(both(UpperArm=(-10, -18, 0), Forearm=(-30, 0, 0)), {'Head': (-26, 0, 10), 'Neck': (-10, 0, 0), 'Chest': (-12, 0, 0), 'Hips': (-4, 0, 0), 'Jaw': (10, 0, 0), '_loc': (0, 0.04, 0)})
STAG = mix(both(UpperArm=(-16, -44, 0), Forearm=(-34, 0, 0), UpLeg=(-10, 0, 0), LowLeg=(36, 0, 0), Foot=(-10, 0, 0)), {'Hips': (-16, 0, 0), 'Chest': (-10, 0, 0), 'Head': (-14, 0, 6), 'Jaw': (12, 0, 0), '_loc': (0, 0.14, -0.07)})
FALL = mix(both(UpperArm=(-24, -70, 0), Forearm=(-30, 0, 0), UpLeg=(-46, 0, 0), LowLeg=(58, 0, 0), Foot=(0, 0, 0)), {'Hips': (-56, 0, 0), 'Chest': (6, 0, 0), 'Neck': (14, 0, 0), 'Head': (18, 0, 0), 'Jaw': (14, 0, 0), '_loc': (0, 0.38, -0.47)})
IMP = mix(both(UpperArm=(-8, -60, 0), Forearm=(-26, 0, 0), UpLeg=(-30, -6, 0), LowLeg=(40, 0, 0), Foot=(10, 0, 0)), {'Hips': (-90, 0, 0), 'Neck': (8, 0, 0), 'Head': (10, 0, 8), 'Jaw': (16, 0, 0), '_loc': (0, 0.62, -0.80)})
keyed('Knockout', [(1, RESTP), (5, HITB), (13, STAG), (22, FALL), (29, IMP), (34, mix(LIE, both(UpLeg=(-12, -8, 0), LowLeg=(18, 0, 0)))), (42, LIE), (60, LIE)])
fk = [(1, RESTP)]
for i, (hx, hy) in enumerate(((4, 5), (-3, -6), (5, 7), (-2, -8))):
    fk.append((12 + i * 12, mix(both(UpperArm=(0, 6, 0), Forearm=(-10, 0, 0), UpLeg=(-4 - 2 * i, 0, 0), LowLeg=(8 + 4 * i, 0, 0), Foot=(-4 - 2 * i, 0, 0)), {'Hips': (hx * 0.6, hy * 0.6, 0), 'Chest': (hx, hy, 0), 'Neck': (6, hy, 0), 'Head': (10 + 3 * i, hy * 1.4, 0), 'Jaw': (6, 0, 0), '_loc': (0.004 * hy, 0, -0.01 - 0.008 * i)})))
KNEEL = mix(both(UpperArm=(6, 10, 0), Forearm=(-10, 0, 0), UpLeg=(6, 0, 0), LowLeg=(92, 0, 0), Foot=(52, 0, 0)), {'Hips': (-6, 0, 0), 'Chest': (10, 0, 0), 'Neck': (16, 0, 0), 'Head': (24, 0, 0), 'Jaw': (8, 0, 0), '_loc': (0, 0.0, -0.44)})
fk += [(62, KNEEL), (72, mix(FALL, {'_loc': (0, 0.40, -0.60)}, both(UpLeg=(-60, 0, 0), LowLeg=(100, 0, 0)))), (80, IMP), (88, LIE), (110, LIE)]
keyed('Faint', fk)
keyed('Lying_Idle', [(1, LIE), (30, mix(LIE, {'Chest': (-3, 0, 0), 'Jaw': (10, 0, 0)})), (60, LIE)])
SIT = mix(both(UpperArm=(-30, -10, 0), Forearm=(-30, 0, 0), UpLeg=(-98, -6, 0), LowLeg=(94, 0, 0), Foot=(26, 0, 0)), {'Hips': (-22, 0, 0), 'Spine': (10, 0, 0), 'Chest': (12, 0, 0), 'Neck': (4, 0, 0), 'Head': (8, 0, 0), '_loc': (0, 0.50, -0.74)})
CROUCH = mix(both(UpperArm=(-46, 6, 0), Forearm=(-20, 0, 0), UpLeg=(-104, -6, 0), LowLeg=(122, 0, 0), Foot=(-18, 0, 0)), {'Hips': (34, 0, 0), 'Spine': (8, 0, 0), 'Chest': (6, 0, 0), 'Neck': (-14, 0, 0), 'Head': (-12, 0, 0), '_loc': (0, 0.22, -0.48)})
HALF = mix(both(UpperArm=(-24, 8, 0), Forearm=(-16, 0, 0), UpLeg=(-56, 0, 0), LowLeg=(66, 0, 0), Foot=(-10, 0, 0)), {'Hips': (22, 0, 0), 'Chest': (4, 0, 0), 'Neck': (-8, 0, 0), 'Head': (-6, 0, 0), '_loc': (0, 0.08, -0.17)})
keyed('Get_Up', [(1, LIE), (10, mix(LIE, {'Head': (16, 0, 0), 'Neck': (10, 0, 0)}, both(UpLeg=(-30, -6, 0), LowLeg=(50, 0, 0)))), (24, SIT), (36, CROUCH), (46, HALF), (58, RESTP)])
