"""single full-size frames on a gradient backdrop. usage: shot.py model.(glb|blend) outprefix view1,view2,...  env CLIP FRAME SPP RES"""
import bpy, sys, os, math, numpy as np
from mathutils import Vector
from PIL import Image
src, pre, names = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
V = {'F': ((0, -5.2, 1.0), (0, 0, 1.0), 78), 'B': ((0, 5.2, 1.0), (0, 0, 1.0), 78), 'S': ((-5.2, 0, 1.0), (0, 0, 1.0), 78),
     'Q': ((-3.2, -4.1, 1.3), (0, 0, 1.0), 78), 'BQ': ((3.2, 4.1, 1.3), (0, 0, 1.0), 78),
     'collar': ((-.35, -1.5, 1.72), (0, 0, 1.52), 80), 'bcollar': ((.4, 1.5, 1.8), (0, .1, 1.55), 80),
     'armpit': ((-1.0, -1.6, 1.25), (0, 0, 1.30), 60), 'barmpit': ((1.0, 1.6, 1.30), (0, 0, 1.30), 60),
     'wrist': ((-1.1, -0.9, 1.05), (-.43, .02, .93), 95), 'wristR': ((1.1, -0.9, 1.05), (.43, .02, .93), 95),
     'waist': ((-.5, -1.9, 1.15), (0, 0, 1.0), 70), 'bwaist': ((.5, 1.9, 1.15), (0, .05, 1.0), 70),
     'ankles': ((-.9, -1.6, .35), (0, 0, .12), 60), 'bankles': ((.9, 1.7, .35), (0, .05, .12), 60),
     'mouth': ((-.5, -1.3, 1.62), (0, -.2, 1.68), 110), 'mouthf': ((0, -1.5, 1.62), (0, -.2, 1.68), 120), 'mouthside': ((-1.4, -.25, 1.70), (0, -.24, 1.70), 110),
     'throat': ((-.15, -1.1, 1.50), (0, -.08, 1.60), 95), 'throatS': ((-1.0, -.6, 1.52), (0, -.1, 1.62), 95), 'handrest': ((-.9, -1.3, .98), (-.33, -.04, .80), 90), 'handrestR': ((.9, -1.3, .98), (.33, -.04, .80), 90), 'handside': ((-1.3, -.05, .86), (-.34, -.04, .80), 90), 'handfront': ((-.36, -1.3, .88), (-.34, -.04, .80), 90), 'shoulder': ((-.5, -1.3, 1.85), (-.25, 0, 1.55), 85),
     'head': ((-.25, -2.2, 1.78), (0, 0, 1.72), 85), 'headS': ((-2.2, -.1, 1.75), (0, -.05, 1.72), 85), 'headB': ((.6, 2.1, 1.85), (0, 0, 1.72), 85), 'headQ': ((-1.4, -1.7, 1.85), (0, -.05, 1.72), 85)}
if src.endswith('.blend'):
    bpy.ops.wm.open_mainfile(filepath=src)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
for ob in list(bpy.data.objects):
    if ob.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(ob)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.75, .76, .78, 1); bg.inputs[1].default_value = float(os.environ.get('WORLD', .55))
def area(loc, e, s):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = s; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1.1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-2.5, -4.5, 4.5), 420, 3); area((3.5, -3, 2.5), 110, 5); area((0, 4.5, 3.5), 300, 4); area((-4, 1, 2.0), 90, 3)
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SPP', 32)); sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
sc.render.film_transparent = True
res = int(os.environ.get('RES', 700)); sc.render.resolution_x = res; sc.render.resolution_y = int(res * 1.3); sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
arm = bpy.data.objects.get('Armature')
if os.environ.get('CLIP') and arm:
    arm.animation_data.action = bpy.data.actions[os.environ['CLIP']]
    try: arm.animation_data.action_slot = arm.animation_data.action.slots[0]
    except Exception: pass
sc.frame_set(int(os.environ.get('FRAME', 1)))
if os.environ.get('CLAY'):
    cm = bpy.data.materials.new('clay'); cm.diffuse_color = (.35, .35, .35, 1); cm.use_nodes = True; cm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.3, .3, .3, 1)
    cols = [(.45, .12, .1, 1), (.1, .18, .45, 1), (.3, .3, .3, 1)]
    for k, ob in enumerate([b for b in bpy.data.objects if b.type == 'MESH']):
        m = cm
        if os.environ['CLAY'] == '2':
            m = bpy.data.materials.new('c%d' % k); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = cols[min(k, 2)]
        for i in range(len(ob.material_slots)): ob.material_slots[i].material = m
if os.environ.get('REST') and arm:
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()
if os.environ.get('KEYS'):
    for ob in bpy.data.objects:
        if ob.type == 'MESH' and ob.data.shape_keys:
            for k_, v_ in eval(os.environ['KEYS']).items():
                if k_ in ob.data.shape_keys.key_blocks: ob.data.shape_keys.key_blocks[k_].value = v_
if os.environ.get('HIDE'):
    for n in os.environ['HIDE'].split(','):
        if n in bpy.data.objects: bpy.data.objects[n].hide_render = True
if os.environ.get('EMIT'):
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt = m.node_tree; tex = [n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name != 'Non-Color']
        outn = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL']
        if tex and outn:
            em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(tex[0].outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], outn[0].inputs['Surface'])
H = sc.render.resolution_y
t = np.linspace(0, 1, H)[:, None, None]
grad = (np.array((0.86, 0.87, 0.89)) * (1 - t) + np.array((0.46, 0.48, 0.52)) * t) * np.ones((1, res, 1))
for n in names:
    loc, tgt, lens = V[n]; co.location = loc; co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens
    fp = pre + '_' + n + '.png'; sc.render.filepath = fp; bpy.ops.render.render(write_still=True)
    im = np.asarray(Image.open(fp).convert('RGBA')).astype(np.float32) / 255; a = im[..., 3:]
    outim = im[..., :3] * a + grad * (1 - a)
    Image.fromarray((outim * 255 + .5).astype(np.uint8)).save(pre + '_' + n + '.jpg', quality=92); os.remove(fp)
    print('wrote', pre + '_' + n + '.jpg')
