"""usage: view.py model.glb out.jpg [res] [views csv]"""
import bpy, sys, os, numpy as np
from mathutils import Vector
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; res = int(sys.argv[3]) if len(sys.argv) > 3 else 560
V = {'front': ((0, -5.2, 1.0), (0, 0, 1.0), 50), 'side': ((-5.2, 0, 1.0), (0, 0, 1.0), 50), 'back': ((0, 5.2, 1.0), (0, 0, 1.0), 50),
     'f34': ((-2.9, -4.2, 1.5), (0, 0, 1.0), 50), 'b34': ((3.0, 4.0, 1.6), (0, 0, 1.0), 50),
     'mouth': ((-.5, -1.3, 1.62), (0, -.2, 1.68), 110), 'mouthf': ((0, -1.5, 1.6), (0, -.2, 1.68), 120), 'head': ((-.25, -2.2, 1.78), (0, 0, 1.72), 85), 'headside': ((-2.2, -.3, 1.75), (0, -.1, 1.72), 85), 'head34': ((-1.3, -1.7, 1.85), (0, -.1, 1.72), 85),
     'torso': ((-.6, -2.6, 1.35), (0, 0, 1.3), 60), 'btorso': ((.6, 2.6, 1.45), (0, 0, 1.3), 60), 'storso': ((-2.6, -.4, 1.4), (0, 0, 1.3), 60), 'hands': ((-1.6, -2.2, 1.0), (-.3, 0, .95), 70), 'legs': ((-.8, -2.8, .6), (0, 0, .5), 60),
     'waist': ((-.5, -1.9, 1.15), (0, 0, 1.08), 70), 'bwaist': ((.5, 1.9, 1.15), (0, .05, 1.05), 70), 'ankles': ((-.9, -1.6, .35), (0, 0, .12), 60), 'bankles': ((.9, 1.7, .35), (0, .05, .12), 60),
     'collar': ((-.35, -1.5, 1.72), (0, 0, 1.52), 85), 'bcollar': ((.4, 1.5, 1.8), (0, .1, 1.55), 85), 'cuff': ((-1.3, -1.2, 1.05), (-.42, .02, 1.0), 85), 'chest': ((0, -1.6, 1.45), (0, 0, 1.42), 80),
     'F': ((0, -5.2, 1.02), (0, 0, 1.02), 105), 'B': ((0, 5.2, 1.02), (0, 0, 1.02), 105), 'S': ((-5.2, 0, 1.02), (0, 0, 1.02), 105), 'Q': ((-3.2, -4.1, 1.3), (0, 0, 1.0), 105), 'BQ': ((3.2, 4.1, 1.3), (0, 0, 1.0), 105), 'hand': ((-1.1, -0.9, 1.05), (-.43, .02, .93), 110),
     'sside': ((-5.2, 0, 1.0), (0, 0, 1.0), 50), 'mouth34': ((-.75, -1.05, 1.74), (0, -.22, 1.70), 110), 'mouthside': ((-1.4, -.25, 1.70), (0, -.24, 1.70), 110), 'under': ((-.3, -1.3, 1.25), (0, -.1, 1.62), 70)}
names = sys.argv[4].split(',') if len(sys.argv) > 4 else ['front', 'side', 'back', 'f34', 'head', 'headside']
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
if src.endswith('.blend'):
    bpy.ops.wm.open_mainfile(filepath=src); sc = bpy.context.scene
else:
    bpy.ops.import_scene.gltf(filepath=src)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.75, .76, .78, 1); bg.inputs[1].default_value = .55
def area(loc, e, s):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = s; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1.1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-2.5, -4.5, 4.5), 420, 3); area((3.5, -3, 2.5), 90, 5); area((0, 4.5, 3.5), 260, 4)
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SPP', 20)); sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
sc.render.resolution_x = res; sc.render.resolution_y = int(res * 1.3); sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
if os.environ.get('FRAME'): sc.frame_set(int(os.environ['FRAME']))
import math
from mathutils import Euler
arm = bpy.data.objects.get('Armature')
if arm and os.environ.get('POSE'):
    for n, e in eval(os.environ['POSE']).items():
        if n == '_loc':
            arm.pose.bones['Hips'].location = arm.data.bones['Hips'].matrix_local.to_3x3().inverted() @ Vector(e); continue
        pb = arm.pose.bones[n]; pb.rotation_mode = 'QUATERNION'; B = arm.data.bones[n].matrix_local.to_quaternion()
        pb.rotation_quaternion = B.inverted() @ Euler([math.radians(a) for a in e], 'XYZ').to_quaternion() @ B
if os.environ.get('CLIP') and arm:
    arm.animation_data.action = bpy.data.actions[os.environ['CLIP']]
    try:
        arm.animation_data.action_slot = arm.animation_data.action.slots[0]
    except Exception as ex:
        print('slot', ex)
    sc.frame_set(int(os.environ.get('FRAME', 1)))
if os.environ.get('BLINK'):
    for ob in bpy.data.objects:
        if ob.type == 'MESH' and ob.data.shape_keys and 'Blink' in ob.data.shape_keys.key_blocks: ob.data.shape_keys.key_blocks['Blink'].value = float(os.environ['BLINK'])
if os.environ.get('KEYS'):
    for ob in bpy.data.objects:
        if ob.type == 'MESH' and ob.data.shape_keys:
            for k_, v_ in eval(os.environ['KEYS']).items():
                if k_ in ob.data.shape_keys.key_blocks: ob.data.shape_keys.key_blocks[k_].value = v_
if os.environ.get('SHOW'):
    keep = os.environ['SHOW'].split(',')
    for ob in bpy.data.objects:
        if ob.type == 'MESH' and ob.name not in keep: ob.hide_render = True
if os.environ.get('HIDE'):
    for n in os.environ['HIDE'].split(','):
        if n in bpy.data.objects: bpy.data.objects[n].hide_render = True
ims = []
for n in names:
    loc, tgt, lens = V[n]; co.location = loc; co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens
    sc.render.filepath = os.path.splitext(out)[0] + f'_{n}.png'; bpy.ops.render.render(write_still=True); ims.append(Image.open(sc.render.filepath).convert('RGB'))
cols = min(len(ims), 3); rows = -(-len(ims) // cols); cv = Image.new('RGB', (cols * res, rows * ims[0].height))
for i, im in enumerate(ims): cv.paste(im, ((i % cols) * res, (i // cols) * im.height))
cv.save(out, quality=90) if os.environ.get('SHEET') else None
