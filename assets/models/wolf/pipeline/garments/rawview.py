"""bpy: clay views of a raw generated mesh.  rawview.py in.glb out.jpg"""
import bpy, sys, numpy as np
from mathutils import Vector
from PIL import Image
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=sys.argv[1])
obs = [o for o in sc.objects if o.type == 'MESH']; P = np.array([(o.matrix_world @ v.co)[:] for o in obs for v in o.data.vertices]); c = (P.min(0) + P.max(0)) / 2; half = np.ptp(P, 0).max() / 2 / 0.9
m = bpy.data.materials.new('clay'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.55, .55, .58, 1); b.inputs['Roughness'].default_value = 0.6
for o in obs:
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.35
sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.device = 'CPU'; sc.render.resolution_x = sc.render.resolution_y = 600; sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2 * half; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
l = bpy.data.lights.new('l', 'SUN'); l.energy = 3; lo = bpy.data.objects.new('l', l); sc.collection.objects.link(lo)
ims = []
for k, d in enumerate(((0, -5, 0), (-5, 0, 0), (0, 5, 0), (-2.5, -3, 3.2), (0, 0.01, 5))):
    co.location = Vector(c) + Vector(d); co.rotation_euler = (-Vector(d)).to_track_quat('-Z', 'Y').to_euler(); lo.rotation_euler = (Vector(d) + Vector((1.5, 0, 3))).to_track_quat('Z', 'Y').to_euler()
    sc.render.filepath = f'/tmp/claude-0/s/334950749960/scratchpad/real/_rv{k}.png'; bpy.ops.render.render(write_still=True); ims.append(Image.open(sc.render.filepath).convert('RGB'))
s = Image.new('RGB', (600 * len(ims), 600))
for i, im in enumerate(ims): s.paste(im, (600 * i, 0))
s.save(sys.argv[2], quality=88)
