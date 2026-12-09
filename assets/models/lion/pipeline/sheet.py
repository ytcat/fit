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
V = {'f': (0.3, -6.5, 1.4), 's': (-6.5, -0.3, 1.3), 'q': (-3.6, -5.4, 1.7), 'b': (2.5, 6.0, 1.6), 't': (-2.0, -4.5, 4.5), 'side': (-6.5, -0.3, 1.3), 'f34': (-3.6, -5.4, 1.7)}
CLOSE = {'head': ((-0.45, -1.55, 1.85), (0, -0.1, 1.78)), 'headL': ((0.5, -0.95, 1.78), (0, -0.15, 1.75)), 'headF': ((0.0, -1.1, 1.72), (0, -0.15, 1.75)), 'hands': ((-0.3, -2.4, 1.3), (0, -0.25, 1.2)), 'feet': ((-2.6, -1.2, 0.5), (0, 0, 0.25))}
BODY = [ob for ob in bpy.data.objects if ob.type == 'MESH' and ob.data.shape_keys]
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
    for ob in BODY:
        sk = ob.data.shape_keys; fa = bpy.data.actions.get('F_' + c)
        if sk.animation_data is None: sk.animation_data_create()
        sk.animation_data.action = fa
        if fa:
            try: sk.animation_data.action_slot = fa.slots[0]
            except Exception: pass
        else:
            for kb in sk.key_blocks: kb.value = 0
    sc.frame_set(int(f))
    if v in CLOSE:
        hb = arm.pose.bones['Head'].head if v.startswith('head') else None
        loc = Vector(CLOSE[v][0]); t2 = Vector(CLOSE[v][1])
        if hb is not None:
            d = Vector((hb.x, hb.y, hb.z)) - Vector((0, 0, 1.64)); loc += d; t2 += d
    else:
        loc = Vector(V[v]); t2 = tgt
    co.location = loc; co.rotation_euler = (t2 - loc).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = '/tmp/claude-0/s/334950749960/scratchpad/_s.png'; bpy.ops.render.render(write_still=True)
    im = Image.open(sc.render.filepath).convert('RGB'); ImageDraw.Draw(im).text((6, 6), f'{c} {f} {v}', fill=(0, 0, 0)); ims.append(im)
cols = min(len(ims), int(os.environ.get('COLS', 6))); rows = -(-len(ims) // cols); cv = Image.new('RGB', (cols * res, rows * ims[0].height))
for i, im in enumerate(ims): cv.paste(im, ((i % cols) * res, (i // cols) * im.height))
cv.save(out, quality=88)
