"""Stage 1 (Blender): MakeHuman base mesh shaped with MakeHuman targets as Blender shape keys, mixed and applied.
Writes body.blend (object 'body', z-up metres, feet on the ground) and body_mh.npy (MakeHuman-space verts for the joints)."""
import bpy, bmesh, gzip, os, sys, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mhbody
T = os.environ.get('MH_TARGETS', 'mpfb2/src/mpfb/data/targets')   # MPFB2 target folder
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = A[0] if A else 'body.blend'
# MakeHuman settings: macro (male, young, muscle .75, max weight) + body modifiers
MUS = float(os.environ.get('MUS', 1.0)); WGT = float(os.environ.get('WGT', 1.0))
MODS = json.loads(os.environ.get('MODS', '{}')) or {
    'stomach/stomach-pregnant-incr': 1.0, 'hip/hip-scale-horiz-decr': .5, 'torso/measure-hips-circ-decr': .3,
    'buttocks/buttocks-volume-incr': .45, 'torso/torso-scale-depth-incr': .9, 'torso/measure-shoulder-dist-incr': .5,
    'torso/torso-muscle-dorsi-incr': .6, 'neck/measure-neck-circ-incr': 1.0, 'neck/measure-neck-height-decr': .8,
    'torso/torso-scale-horiz-incr': .75, 'torso/measure-waist-circ-incr': .6, 'neck/neck-scale-horiz-incr': .7,
    'neck/neck-scale-depth-incr': .7, 'torso/torso-vshape-decr': .1,
    'torso/torso-muscle-pectoral-incr': .7, **{f'arms/{sd}-{p}': v for sd in 'lr' for p, v in (('upperarm-muscle-incr', .8), ('upperarm-shoulder-muscle-incr', .8),
    ('lowerarm-muscle-incr', .9), ('upperarm-scale-horiz-incr', .5), ('upperarm-scale-depth-incr', .5), ('lowerarm-scale-horiz-incr', .8), ('lowerarm-scale-depth-incr', .8), ('lowerarm-fat-incr', .5))},
    **{f'legs/{sd}-{p}': v for sd in 'lr' for p, v in (('upperleg-muscle-incr', .5), ('lowerleg-muscle-incr', .5))}}
def tgt(path):
    d = {}
    for l in gzip.open(f'{T}/{path}.target.gz', 'rt'):
        if l[0] in '#\n': continue
        a = l.split(); d[int(a[0])] = [float(x) for x in a[1:4]]
    return d
V, VT, F, FT, G = mhbody.load_obj()
bf = [i for i, g in enumerate(G) if g == 'body']
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('body'); me.from_pydata(V.tolist(), [], [F[i] for i in bf])
uv = me.uv_layers.new(name='UVMap'); li = 0
for i in bf:
    for t_ in FT[i]: uv.data[li].uv = VT[t_]; li += 1
ob = bpy.data.objects.new('body', me); bpy.context.scene.collection.objects.link(ob)
ob.shape_key_add(name='Basis', from_mix=False)
def add_key(name, d, value):
    k = ob.shape_key_add(name=name, from_mix=False); co = np.array([v.co[:] for v in k.data])
    for i, dv in d.items(): co[i] += dv
    k.data.foreach_set('co', co.ravel()); k.value = value
wm, ww = np.clip((MUS - .5) / .5, 0, 1), np.clip((WGT - .5) / .5, 0, 1)
add_key('male', tgt('macrodetails/caucasian-male-young'), 1)
for m, fm in (('averagemuscle', 1 - wm), ('maxmuscle', wm)):
    for w, fw in (('averageweight', 1 - ww), ('maxweight', ww)):
        if fm * fw > 0: add_key(f'{m}-{w}', tgt(f'macrodetails/universal-male-young-{m}-{w}'), fm * fw)
for p, v in MODS.items(): add_key(p, tgt(p), v)
# apply the mix (Blender: new shape from mix, then drop the keys)
mix = ob.shape_key_add(name='mix', from_mix=True); Vmh = np.array([v.co[:] for v in mix.data])
ob.shape_key_clear(); me.vertices.foreach_set('co', Vmh.ravel())
np.save(os.path.splitext(OUT)[0] + '_mh.npy', Vmh)
# MakeHuman (dm, y-up, front +z) -> Blender (m, z-up, front -y)
ob.rotation_euler = (np.pi / 2, 0, 0); ob.scale = (.1, .1, .1)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# keep the MakeHuman index, then drop the unused helper verts (Blender: delete loose)
at = me.attributes.new('mhi', 'INT', 'POINT'); at.data.foreach_set('value', np.arange(len(me.vertices), dtype=np.int32))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(use_verts=True, use_edges=True, use_faces=False); bpy.ops.object.mode_set(mode='OBJECT')
z0 = min(v.co.z for v in me.vertices); ob.location.z = -z0; bpy.ops.object.transform_apply(location=True)
print('height', max(v.co.z for v in me.vertices))
bpy.ops.object.shade_smooth()
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT))
print('saved', OUT, len(me.vertices), len(me.polygons))
