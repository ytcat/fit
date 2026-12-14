"""Stage 1 (Blender): MakeHuman base mesh shaped with MakeHuman targets as shape keys (mature soft woman), mix applied,
arms lowered to the rest A-pose by MakeHuman weights (one rotation per arm about the shoulder joint, same topology).
Writes body.blend (object 'body', z-up metres, faces -y, feet on the ground) and body_mh.npy (MakeHuman-space verts)."""
import bpy, gzip, os, sys, json, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mhbody, rig4
T = os.environ.get('MH_TARGETS', '/home/user/dockcrew/mpfb/mpfb2/src/mpfb/data/targets')
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = A[0] if A else 'body.blend'
E = lambda k, d: float(os.environ.get(k, d))
# macro settings in MakeHuman units: age 0 = 25 years, 1 = 90 years; muscle/weight/cup/firmness .5 = average
AGE, MUS, WGT, CUP, FIRM, HGT = E('AGE', .10), E('MUS', .40), E('WGT', .40), E('CUP', .52), E('FIRM', .60), E('HGT', .22)
MODS = json.loads(os.environ.get('MODS', '{}')) or {
    'torso/measure-shoulder-dist-decr': .55, 'torso/torso-vshape-decr': .4, 'torso/torso-muscle-pectoral-decr': .6,
    'torso/torso-scale-horiz-decr': .25, 'torso/measure-waist-circ-decr': .15, 'hip/hip-scale-horiz-incr': .15,
    'stomach/stomach-pregnant-decr': .3, 'neck/measure-neck-circ-incr': 1.0, 'neck/neck-scale-depth-incr': .5,
    'arms/l-upperarm-fat-decr': .5, 'arms/r-upperarm-fat-decr': .5, 'arms/l-upperarm-muscle-decr': .6, 'arms/r-upperarm-muscle-decr': .6,
    'arms/l-lowerarm-muscle-decr': .5, 'arms/r-lowerarm-muscle-decr': .5,
    'legs/measure-thigh-circ-incr': .65, 'legs/measure-calf-circ-incr': .85,
    'legs/measure-knee-circ-incr': .4, 'legs/upperlegs-height-incr': .35, 'legs/lowerlegs-height-incr': .15,
    'torso/torso-scale-vert-decr': .35, 'torso/measure-napetowaist-dist-decr': .4}
ARMDOWN = E('ARMDOWN', 38)        # rest pose: upper arm this many degrees below horizontal (seen from the front)
FEETW = E('FEETW', .20)           # ankle to ankle
def tgt(path):
    d = {}
    for l in gzip.open(f'{T}/{path}.target.gz', 'rt'):
        if l[0] in '#\n': continue
        a = l.split(); d[int(a[0])] = [float(x) for x in a[1:4]]
    return d
def tri(v):  # MakeHuman's min/average/max split of a 0..1 slider
    return {'min': max(0., (.5 - v) / .5), 'average': 1 - abs(v - .5) / .5, 'max': max(0., (v - .5) / .5)}
V, VT, F, FT, G = mhbody.load_obj()
bf = [i for i, g in enumerate(G) if g == 'body']
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('body'); me.from_pydata(V.tolist(), [], [F[i] for i in bf])
uv = me.uv_layers.new(name='UVMap'); li = 0
for i in bf:
    for t_ in FT[i]: uv.data[li].uv = VT[t_]; li += 1
ob = bpy.data.objects.new('body', me); bpy.context.scene.collection.objects.link(ob)
ob.shape_key_add(name='Basis', from_mix=False)
used = []
def add_key(name, value):
    if value <= 1e-4 or not os.path.exists(f'{T}/{name}.target.gz'): return
    k = ob.shape_key_add(name=name, from_mix=False); co = np.array([v.co[:] for v in k.data])
    for i, dv in tgt(name).items(): co[i] += dv
    k.data.foreach_set('co', co.ravel()); k.value = value; used.append((name, round(value, 4)))
ages = {'young': 1 - AGE, 'old': AGE}
mus = {k + 'muscle': v for k, v in tri(MUS).items()}; wgt = {k + 'weight': v for k, v in tri(WGT).items()}
cup = {k + 'cup': v for k, v in tri(CUP).items()}; firm = {k + 'firmness': v for k, v in tri(FIRM).items()}
for a, fa in ages.items():
    add_key(f'macrodetails/caucasian-female-{a}', fa)
    for m, fm in mus.items():
        for w, fw in wgt.items():
            if not (m == 'averagemuscle' and w == 'averageweight'): add_key(f'macrodetails/universal-female-{a}-{m}-{w}', fa * fm * fw)
            for c, fc in cup.items():
                for f_, ff in firm.items():
                    if not (c == 'averagecup' and f_ == 'averagefirmness'): add_key(f'breast/female-{a}-{m}-{w}-{c}-{f_}', fa * fm * fw * fc * ff)
            for h, fh in (('minheight', max(0, .5 - HGT) / .5), ('maxheight', max(0, HGT - .5) / .5)):
                add_key(f'macrodetails/height/female-{a}-{m}-{w}-{h}', fa * fm * fw * fh)
for p, v in MODS.items(): add_key(p, v)
mix = ob.shape_key_add(name='mix', from_mix=True); Vfull = V.copy(); Vb = np.array([v.co[:] for v in mix.data]); Vfull[:len(Vb)] = Vb
ob.shape_key_clear()
# helper verts (joints) follow the same targets: re-apply the used targets on the full MakeHuman array
Vfull = V.copy()
for name, val in used:
    for i, dv in tgt(name).items(): Vfull[i] += val * np.array(dv)
# ---- rest pose: rotate each arm about its shoulder joint (linear blend with the MakeHuman arm weights)
J = rig4.joints(Vfull)
Wg = rig4.weights(len(Vfull))
bodyv = np.zeros(len(Vfull), bool)
for i in bf: bodyv[F[i]] = True
from scipy.spatial import cKDTree
kd = cKDTree(Vfull[bodyv]); bidx = np.where(bodyv)[0]
def armw(k):
    w = Wg['upper' + k] + Wg['fore' + k] + Wg['hand' + k] + .35 * Wg['clav' + k]
    _, nn = kd.query(Vfull[~bodyv]); w[~bodyv] = w[bidx[nn]]; return np.clip(w, 0, 1)
def rot_z(a):
    c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
for side, k in ((1, 'L'), (-1, 'R')):
    sh = rig4.jpos(J, 'upperarm01.' + k, 'head'); el = rig4.jpos(J, 'lowerarm01.' + k, 'head')
    cur = math.degrees(math.atan2(-(el[1] - sh[1]), abs(el[0] - sh[0])))     # MakeHuman: y up, x to her left
    d = math.radians(cur - ARMDOWN) * side                                     # positive = lift the arm
    w = armw(k) * (np.sign(Vfull[:, 0]) == side)
    R = rot_z(d); Q = (Vfull - sh) @ R.T + sh
    Vfull = Vfull + w[:, None] * (Q - Vfull)
    print('arm', k, 'was', round(cur, 1), 'deg below horizontal ->', ARMDOWN)
# ---- feet: slide each leg sideways (weights of thigh+shin+foot) so the ankles are FEETW apart
J = rig4.joints(Vfull)
for side, k in ((1, 'L'), (-1, 'R')):
    an = rig4.jpos(J, 'foot.' + k, 'head'); dx = side * FEETW * 5 - an[0]          # MakeHuman units are decimetres
    w = Wg['thigh' + k] + Wg['shin' + k] + Wg['foot' + k]
    _, nn = kd.query(Vfull[~bodyv]); w[~bodyv] = w[bidx[nn]]
    hip = rig4.jpos(J, 'upperleg01.' + k, 'head'); fall = np.clip((hip[1] - Vfull[:, 1]) / max(hip[1] - an[1], 1e-3), 0, 1)
    Vfull[:, 0] += dx * np.clip(w, 0, 1) * (np.sign(Vfull[:, 0]) == side) * fall
    print('ankle', k, 'moved', round(dx / 10, 3), 'm')
me.vertices.foreach_set('co', Vfull[:len(me.vertices)].ravel())
np.save(os.path.splitext(OUT)[0] + '_mh.npy', Vfull)
json.dump(used, open(os.path.splitext(OUT)[0] + '_targets.json', 'w'), indent=0)
# MakeHuman (dm, y-up, front +z) -> Blender (m, z-up, front -y)
ob.rotation_euler = (np.pi / 2, 0, 0); ob.scale = (.1, .1, .1)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
at = me.attributes.new('mhi', 'INT', 'POINT'); at.data.foreach_set('value', np.arange(len(me.vertices), dtype=np.int32))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(use_verts=True, use_edges=True, use_faces=False); bpy.ops.object.mode_set(mode='OBJECT')
z0 = min(v.co.z for v in me.vertices); ob.location.z = -z0 + E('LIFT', .045); bpy.ops.object.transform_apply(location=True)
print('height', round(max(v.co.z for v in me.vertices), 3), 'targets', len(used))
bpy.ops.object.shade_smooth()
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT))
print('saved', OUT, len(me.vertices), len(me.polygons))
