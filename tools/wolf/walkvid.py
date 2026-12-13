"""Travelling walk video frames: walkvid.py -- in.blend outdir ACTION speed [cycles] ; camera follows, striped floor shows the travel."""
import bpy, sys, os, math
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; src, out, actn, speed = A[0], A[1], A[2], float(A[3]); cyc = int(A[4]) if len(A) > 4 else 2
bpy.ops.wm.open_mainfile(filepath=src); sc = bpy.context.scene; os.makedirs(out, exist_ok=True)
for n_ in os.environ.get('HIDE', 'Wolf_Bag').split(','):
    if n_ in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n_])
arm = [o for o in sc.objects if o.type == 'ARMATURE'][0]; ad = arm.animation_data
for t in list(ad.nla_tracks): t.mute = True
ac = bpy.data.actions[actn]; ad.action = ac
if hasattr(ad, 'action_slot') and len(ac.slots): ad.action_slot = ac.slots[0]
f0, f1 = ac.frame_range; n = f1 - f0; FPS = float(os.environ.get('CLIPFPS', 30)); step = int(os.environ.get('STEP', 2))
# floor with stripes every 0.5 m
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0)); fl = bpy.context.object; fl.scale = (8, 60, 1)
m = bpy.data.materials.new('floor'); m.use_nodes = True; nt = m.node_tree; tc = nt.nodes.new('ShaderNodeNewGeometry'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); mt = nt.nodes.new('ShaderNodeMath'); mt.operation = 'PINGPONG'; mt.inputs[1].default_value = .5
gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .25; mx = nt.nodes.new('ShaderNodeMixRGB'); mx.inputs[1].default_value = (.30, .30, .32, 1); mx.inputs[2].default_value = (.52, .50, .46, 1)
nt.links.new(tc.outputs['Position'], sp.inputs[0]); nt.links.new(sp.outputs['Y'], mt.inputs[0]); nt.links.new(mt.outputs[0], gt.inputs[0]); nt.links.new(gt.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); fl.data.materials.append(m)
fl.scale = (8, 60, 1); bpy.context.view_layer.update()
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(os.environ.get('SAMPLES', 8)); sc.cycles.use_denoising = True
sc.render.resolution_x = int(os.environ.get('RX', 400)); sc.render.resolution_y = int(os.environ.get('RY', 520)); sc.render.image_settings.file_format = 'JPEG'
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .68, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = .9
for name, rot, en in (('key', (50, 0, 30), 3.2), ('fill', (60, 0, -120), 1.0)):
    l = bpy.data.lights.new(name, 'SUN'); l.energy = en; l.angle = .2; lo = bpy.data.objects.new(name, l); sc.collection.objects.link(lo); lo.rotation_euler = [math.radians(a) for a in rot]
cd = bpy.data.cameras.new('c'); cd.lens = float(os.environ.get('LENS', 105)); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
VIEWS = {'side': (5.2, 0, .1), 'front': (.9, -5.2, .25), 'q': (3.6, -3.8, .3), 'back': (-.9, 5.2, .3)}
k = 0; tr = {'L': [], 'R': []}
for i in range(0, int(n * cyc), step):
    f = f0 + (i % n); sc.frame_set(int(f)); y = -speed * i / FPS; arm.location = (0, y, 0)
    for v in os.environ.get('VIEWS', 'side,q').split(','):
        dx, dy, dz = VIEWS[v]; hp = arm.matrix_world @ arm.pose.bones['Hips'].head if os.environ.get('FOLLOW') else Vector((0, y, 0)); cam.location = (hp.x + dx, hp.y + dy, 1.0 + dz * 2); d = Vector((hp.x, hp.y, .98)) - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(out, f'{v}_{k:03d}.jpg'); bpy.ops.render.render(write_still=True)
    k += 1
    for s_ in 'LR': p = arm.matrix_world @ arm.pose.bones['Foot.' + s_].head; tr[s_].append((p.y, p.z))
print('frames', k)
import numpy as np
for s_ in 'LR':
    a = np.array(tr[s_]); st = a[:, 1] < a[:, 1].min() + .012; dy = np.abs(np.diff(a[:, 0]))[st[1:] & st[:-1]]; print('foot', s_, 'stance frames', int(st.sum()), 'slide per frame mm mean/max', round(float(dy.mean()) * 1000, 1), round(float(dy.max()) * 1000, 1), 'travel per frame mm', round(speed * step / FPS * 1000, 1))
