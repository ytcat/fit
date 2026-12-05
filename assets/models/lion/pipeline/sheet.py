"""usage: sheet.py anim.blend out.jpg "Clip:frame,Clip:frame,..." [view f|s|q] [res]"""
import bpy, sys, os
from mathutils import Vector
from PIL import Image, ImageDraw
src, out, spec = sys.argv[1:4]; vw = sys.argv[4] if len(sys.argv) > 4 else 'q'; res = int(sys.argv[5]) if len(sys.argv) > 5 else 380
bpy.ops.wm.open_mainfile(filepath=src); sc = bpy.context.scene; arm = bpy.data.objects['Armature']
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.75, .76, .78, 1); bg.inputs[1].default_value = .9
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 2.5; sun.rotation_euler = (0.95, 0, -0.6); sc.collection.objects.link(sun)
fl = bpy.data.meshes.new('fl'); fl.from_pydata([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)]); sc.collection.objects.link(bpy.data.objects.new('fl', fl))
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SPP', 10)); sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
sc.render.resolution_x = res; sc.render.resolution_y = int(res * 1.25); sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = float(os.environ.get('LENS', 46))
V = {'f': (0.3, -6.5, 1.4), 's': (-6.5, -0.3, 1.3), 'q': (-3.6, -5.4, 1.7), 'b': (2.5, 6.0, 1.6), 't': (-2.0, -4.5, 4.5)}
tgt = Vector(eval(os.environ.get('TGT', '(0, 0.15, 0.95)')))
for n in os.environ.get('HIDE', '').split(','):
    if n in bpy.data.objects: bpy.data.objects[n].hide_render = True
ims = []
for it in spec.split(','):
    it, _, v = it.partition('@'); v = v or vw
    c, f = it.split(':'); act = bpy.data.actions[c]; arm.animation_data.action = act
    try:
        arm.animation_data.action_slot = act.slots[0]
    except Exception as ex:
        pass
    sc.frame_set(int(f)); loc = Vector(V[v]); co.location = loc; co.rotation_euler = (tgt - loc).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = '/tmp/claude-0/s/334950749960/scratchpad/_s.png'; bpy.ops.render.render(write_still=True)
    im = Image.open(sc.render.filepath).convert('RGB'); ImageDraw.Draw(im).text((6, 6), f'{c} {f} {v}', fill=(0, 0, 0)); ims.append(im)
cols = min(len(ims), int(os.environ.get('COLS', 6))); rows = -(-len(ims) // cols); cv = Image.new('RGB', (cols * res, rows * ims[0].height))
for i, im in enumerate(ims): cv.paste(im, ((i % cols) * res, (i // cols) * im.height))
cv.save(out, quality=88)
