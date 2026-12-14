"""Cycles preview of a .blend or .glb: views front/q34/side/back (+ zoom boxes). preview.py -- in out.png [zmin zmax] [views]"""
import bpy, sys, os, math, numpy as np
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]
src, out = A[0], A[1]
zr = (float(A[2]), float(A[3])) if len(A) > 3 else None
views = (A[4] if len(A) > 4 else 'front,q34,side,back').split(',')
if src.endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=src)
else: bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
for _n in os.environ.get('HIDE', '').split(','):
    if _n and _n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[_n])
if os.environ.get('ATTR'):
    _m = bpy.data.materials.new('attr'); _m.use_nodes = True; _a = _m.node_tree.nodes.new('ShaderNodeAttribute'); _a.attribute_name = os.environ['ATTR']
    _m.node_tree.links.new(_a.outputs['Color'], _m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    for o in sc.objects:
        if o.type == 'MESH': o.data.materials.clear(); o.data.materials.append(_m)
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
if os.environ.get('ACTION'):
    _ar = [o for o in sc.objects if o.type == 'ARMATURE'][0]; _ad = _ar.animation_data or _ar.animation_data_create()
    for _t in list(_ad.nla_tracks): _t.mute = True
    _ac = bpy.data.actions[os.environ['ACTION']]; _ad.action = _ac
    if hasattr(_ad, 'action_slot') and len(_ac.slots): _ad.action_slot = _ac.slots[0]
    _f0, _f1 = _ac.frame_range; _f = _f0 + (_f1 - _f0) * float(os.environ.get('FRAC', .5)); sc.frame_set(int(_f), subframe=_f - int(_f))
    if os.environ.get('BONE'): _h = _ar.matrix_world @ _ar.pose.bones[os.environ['BONE']].tail; os.environ['CX'], os.environ['CY'], os.environ['CZ'] = str(_h.x), str(_h.y), str(_h.z)
dg = bpy.context.evaluated_depsgraph_get()
pts = []
for o in sc.objects:
    if o.type == 'MESH' and not o.hide_render:
        e = o.evaluated_get(dg); m = e.to_mesh(); pts += [e.matrix_world @ v.co for v in m.vertices]; e.to_mesh_clear()
P = np.array(pts); lo, hi = P.min(0), P.max(0)
if zr: m = (P[:, 2] >= zr[0]) & (P[:, 2] <= zr[1]); lo, hi = P[m].min(0), P[m].max(0); lo[2], hi[2] = zr
c = (lo + hi) / 2; size = max(hi[2] - lo[2], (hi[:2] - lo[:2]).max()) * 1.08
size = float(os.environ.get('SIZE', size)); c[0] = float(os.environ.get('CX', c[0])); c[1] = float(os.environ.get('CY', c[1])); c[2] = float(os.environ.get('CZ', c[2]))
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(os.environ.get('SAMPLES', 24)); sc.cycles.use_denoising = True
sc.cycles.transparent_max_bounces = 64
sc.render.resolution_x = int(os.environ.get('RX', 420)); sc.render.resolution_y = int(os.environ.get('RY', 640))
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (*[float(a) for a in os.environ.get("BG", ".32,.34,.38").split(",")], 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = .8
for name, rot, en in (('key', (50, 0, 30), 3.5), ('fill', (60, 0, -120), 1.2), ('rim', (70, 0, 180), 2.0)):
    l = bpy.data.lights.new(name, 'SUN'); l.energy = en; lo_ = bpy.data.objects.new(name, l); sc.collection.objects.link(lo_)
    lo_.rotation_euler = [math.radians(a) for a in rot]
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = size * max(1, sc.render.resolution_x / sc.render.resolution_y)
co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
AZ = {'front': 0, 'q34': 35, 'side': 90, 'back': 180, 'q34b': 145, 'left': -90, 'q34l': -35, 'q34bl': -145}
imgs = []
for v in views:
    a = math.radians(AZ[v]); d = Vector((math.sin(a), -math.cos(a), 0))
    el = math.radians(float(os.environ.get('ELEV', 5))); d = Vector((d.x * math.cos(el), d.y * math.cos(el), math.sin(el)))
    co.location = Vector(c) + d * 6; co.rotation_euler = (Vector(c) - co.location).to_track_quat('-Z', 'Y').to_euler()
    f = f'{out}_{v}.png'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); imgs.append(f)
from PIL import Image
ims = [Image.open(f) for f in imgs]; W = Image.new('RGB', (sum(i.width for i in ims), ims[0].height))
x = 0
for i in ims: W.paste(i, (x, 0)); x += i.width
W.save(out); [os.remove(f) for f in imgs]; print('preview', out)
