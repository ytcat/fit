"""bpy: orthographic front/back/side picture of a hand-built garment (the pose guide for the reference picture).
proxy.py blend out_stem obj1,obj2 [views]   -> out_stem_{F,B,S}.png (RGBA 768) + out_stem.json (frame in metres)"""
import bpy, sys, json, numpy as np
from mathutils import Vector
src, stem, names = sys.argv[1], sys.argv[2], sys.argv[3].split(','); views = (sys.argv[4] if len(sys.argv) > 4 else 'F,B').split(',')
bpy.ops.wm.open_mainfile(filepath=src); sc = bpy.context.scene
arm = bpy.data.objects.get('Armature')
if arm: arm.data.pose_position = 'REST'
P = []
for o in sc.objects:
    if o.type == 'MESH':
        o.hide_render = o.name not in names
        if o.name in names: P += [o.matrix_world @ v.co for v in o.data.vertices]
P = np.array([p[:] for p in P]); lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; half = max(hi[0] - lo[0], hi[2] - lo[2], hi[1] - lo[1] if 'S' in views else 0) / 2 / 0.86
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 0.9
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x = sc.render.resolution_y = 768
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2 * half; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
D = {'F': (0, -6, 0), 'B': (0, 6, 0), 'S': (-6, 0, 0)}
for v in views:
    co.location = Vector(c) + Vector(D[v]); co.rotation_euler = (-Vector(D[v])).to_track_quat('-Z', 'Y').to_euler()
    l = bpy.data.lights.new('l', 'AREA'); l.energy = 500; l.size = 4; lo_ = bpy.data.objects.new('l', l); sc.collection.objects.link(lo_); lo_.location = Vector(c) + Vector(D[v]) * 0.6 + Vector((1.5, 0, 2)); lo_.rotation_euler = (Vector(c) - lo_.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{stem}_{v}.png'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(lo_)
json.dump({'c': c.tolist(), 'half': float(half), 'lo': lo.tolist(), 'hi': hi.tolist()}, open(stem + '.json', 'w')); print('frame', c.round(3), half)
