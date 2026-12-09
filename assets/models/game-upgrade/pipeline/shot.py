"""shot.py file.blend outprefix  [env: CLIP FRAME VIEWS RES SPP SEQ=a:b:step]"""
import bpy, sys, os, math
from PIL import Image, ImageDraw
import numpy as np
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); sc = bpy.context.scene; out = sys.argv[2]
res = int(os.environ.get('RES', 720))
V = {'front': ((0, -4.7, 1.25), (0, 0, 1.08), 50), 'q': ((-2.3, -4.0, 1.45), (0, 0, 1.08), 50), 'side': ((-4.7, 0, 1.25), (0, 0, 1.08), 50), 'back': ((1.8, 4.4, 1.45), (0, 0, 1.08), 50),
     'head': ((-.9, -2.9, 2.0), (0, 0, 1.86), 62), 'face': ((-.25, -2.4, 1.95), (0, 0, 1.9), 80), 'torso': ((-1.0, -3.4, 1.5), (0, 0, 1.35), 55), 'legs': ((-1.4, -3.6, .8), (0, 0, .55), 55), 'hero': ((-1.5, -4.6, .9), (0, 0, 1.25), 42)}
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
def set_clip(name):
    act = bpy.data.actions[name]
    for o in bpy.data.objects:
        for tgt in [o, o.data.shape_keys if o.type == 'MESH' and o.data.shape_keys else None]:
            if tgt is None or not tgt.animation_data: continue
            tgt.animation_data.action = act
            sl = [s for s in act.slots if s.identifier[2:] == tgt.name]
            if sl: tgt.animation_data.action_slot = sl[0]
            else: tgt.animation_data.action = None
if os.environ.get('CLIP'): set_clip(os.environ['CLIP'])
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.13, .16, .2, 1); bg.inputs[1].default_value = .9
def area(loc, e, s, col=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = s; l.color = col; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1.2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
area((-3, -5, 5), 900, 3.5, (1, .96, .9)); area((4.5, -3, 2.2), 220, 5, (.85, .92, 1)); area((2.5, 5, 4), 700, 3, (1, .85, .7)); area((-4, 4, 3), 380, 3, (.7, .85, 1))
bpy.ops.mesh.primitive_plane_add(size=400); fl = bpy.context.object; m = bpy.data.materials.new('floor'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.16, .19, .23, 1); b.inputs['Roughness'].default_value = .55; fl.data.materials.append(m); fl.is_shadow_catcher = True; sc.render.film_transparent = True
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SPP', 48)); sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'; sc.cycles.max_bounces = 4
sc.render.resolution_x = res; sc.render.resolution_y = int(res * 16 / 9) if os.environ.get('TALL') else int(res * 1.25); sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'Filmic' if 'Filmic' in [i.identifier for i in type(sc.view_settings).bl_rna.properties['view_transform'].enum_items] else 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print('look', e)
sc.view_settings.exposure = float(os.environ.get('EV', 0)); sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
def view(n):
    loc, tgt, lens = V[n]; co.location = loc; co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens
def comp(p):
    im = Image.open(p).convert('RGBA'); W, H = im.size; y = np.linspace(0, 1, H)[:, None]; x = np.linspace(-1, 1, W)[None, :]
    top = np.array([30, 40, 56.]); bot = np.array([128, 136, 146.]); g = top + (bot - top) * (y[..., None] ** 1.6) + 0 * x[..., None]
    g = g * (1 - .35 * (x[..., None] ** 2)) ; bgim = Image.fromarray(np.clip(np.broadcast_to(g, (H, W, 3)), 0, 255).astype('uint8')).convert('RGBA')
    bgim.alpha_composite(im); bgim.convert('RGB').save(p[:-4] + '.jpg', quality=93); os.remove(p)
views = os.environ.get('VIEWS', 'q').split(',')
if os.environ.get('SEQ'):
    a, b, st = [int(x) for x in os.environ['SEQ'].split(':')]; view(views[0])
    for i, f in enumerate(range(a, b + 1, st)):
        sc.frame_set(f); sc.render.filepath = f'{out}_{i:04d}.png'; bpy.ops.render.render(write_still=True); comp(sc.render.filepath)
else:
    sc.frame_set(int(os.environ.get('FRAME', 0)))
    for n in views:
        view(n); sc.render.filepath = f'{out}_{n}.png'; bpy.ops.render.render(write_still=True); comp(sc.render.filepath)

