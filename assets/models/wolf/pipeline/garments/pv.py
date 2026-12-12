"""bpy: look at a fitted garment on the body at rest.  pv.py part.blend Obj body.blend bodyobjs out.jpg"""
import bpy, sys, numpy as np
from mathutils import Vector
from PIL import Image
part, name, bodyb, show, out = sys.argv[1:6]
bpy.ops.wm.open_mainfile(filepath=bodyb); sc = bpy.context.scene; arm = bpy.data.objects.get('Armature'); arm.data.pose_position = 'REST'
for o in sc.objects:
    if o.type == 'MESH': o.hide_render = o.name not in show.split(',')
with bpy.data.libraries.load(part) as (src, dst): dst.objects = [name]
g = dst.objects[0]; sc.collection.objects.link(g); P = np.array([v.co[:] for v in g.data.vertices]); c = (P.min(0) + P.max(0)) / 2; half = np.ptp(P, 0).max() / 2 / 0.8
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .76, .78, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; RS = int(__import__('os').environ.get('RS', 700)); sc.render.resolution_x = sc.render.resolution_y = RS; sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2 * half; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
l = bpy.data.lights.new('l', 'SUN'); l.energy = 3.5; lo = bpy.data.objects.new('l', l); sc.collection.objects.link(lo); ims = []
VW = eval(__import__('os').environ.get('VW', '((0, -5, 0), (-5, 0, 0), (0, 5, 0), (-3, -3.5, 2.5))'))
for k, d in enumerate(VW):
    co.location = Vector(c) + Vector(d); co.rotation_euler = (-Vector(d)).to_track_quat('-Z', 'Y').to_euler(); lo.rotation_euler = (Vector(d) + Vector((1.5, 0, 3))).to_track_quat('Z', 'Y').to_euler()
    sc.render.filepath = f'/tmp/claude-0/s/334950749960/scratchpad/real/_pv{k}.png'; bpy.ops.render.render(write_still=True); ims.append(Image.open(sc.render.filepath).convert('RGB'))
s = Image.new('RGB', (RS * len(ims), RS))
for i, im in enumerate(ims): s.paste(im, (RS * i, 0))
s.save(out, quality=88)
