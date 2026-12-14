"""Check sheets of the game model (Cycles): g4_render.py -- in.(blend|glb) out.png
Env: ACTION (clip name, none = rest pose), FRAMES ('a:b:step' in clip frames, default every 3rd), VIEWS (front,q34,side,q34b,back,below,
left), ZR (zmin,zmax of the shot, m), WIDTH (shot width, m), FOLLOW=1 (shot centred on the hips each frame), RX, RY, SAMPLES, COLS, HIDE.
One sheet per view (out_<view>.png), frames left to right with their numbers."""
import bpy, sys, os, math, numpy as np
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]
src, out = A[0], A[1]; E = lambda k, d: os.environ.get(k, d)
if src.endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=src)
else: bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
for n_ in E('HIDE', '').split(','):
    if n_ and n_ in bpy.data.objects: bpy.data.objects[n_].hide_render = True
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT') or (o.type == 'MESH' and o.name == 'Icosphere'): bpy.data.objects.remove(o)
arm = [o for o in sc.objects if o.type == 'ARMATURE'][0]; ad = arm.animation_data or arm.animation_data_create()
for t in list(ad.nla_tracks): t.mute = True
ad.action = None
for p_ in arm.pose.bones: p_.rotation_quaternion = (1, 0, 0, 0); p_.rotation_euler = (0, 0, 0); p_.location = (0, 0, 0)
frames = [0]
if E('ACTION', ''):
    ac = bpy.data.actions[E('ACTION', '')]; ad.action = ac
    if hasattr(ad, 'action_slot') and len(ac.slots): ad.action_slot = ac.slots[0]
    f0, f1 = (int(round(x)) for x in ac.frame_range); a_, b_, s_ = (E('FRAMES', f'{f0}:{f1}:3') + '::').split(':')[:3]
    frames = list(range(int(a_ or f0), int(b_ or f1) + 1, int(s_ or 3)))
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(E('SAMPLES', 10)); sc.cycles.use_denoising = True
sc.cycles.transparent_max_bounces = 16; sc.cycles.max_bounces = 4
sc.render.resolution_x = int(E('RX', 260)); sc.render.resolution_y = int(E('RY', 420)); sc.render.image_settings.file_format = 'PNG'
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.36, .38, .42, 1); bg.inputs[1].default_value = .9
for name, rot, en in (('key', (50, 0, 30), 3.2), ('fill', (60, 0, -120), 1.2), ('rim', (70, 0, 180), 1.8), ('under', (150, 0, 0), .6)):
    l = bpy.data.lights.new(name, 'SUN'); l.energy = en; lo_ = bpy.data.objects.new(name, l); sc.collection.objects.link(lo_); lo_.rotation_euler = [math.radians(a) for a in rot]
cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
zr = [float(x) for x in E('ZR', '0,1.72').split(',')]; WD = float(E('WIDTH', 0)) or None
AZ = {'front': 0, 'q34': 35, 'side': 90, 'back': 180, 'q34b': 145, 'left': -90, 'q34l': -35}
views = E('VIEWS', 'front,q34,side,back,below').split(','); shots = {v: [] for v in views}
tmp = out + '_tmp.png'
for f in frames:
    sc.frame_set(f); bpy.context.view_layer.update()
    hp = arm.matrix_world @ arm.pose.bones['Hips'].head if E('FOLLOW', '1') == '1' else Vector((0, 0, 0))
    for v in views:
        if v == 'below':                                     # chest height, looking up at the shoulders, neck and arm pits
            cd.type = 'PERSP'; cd.lens = 24; ch = hp.z + .2
            cam.location = Vector((hp.x + .12, hp.y - .75, ch)); tgt = Vector((hp.x, hp.y, ch + .45))
        else:
            cd.type = 'ORTHO'; h = zr[1] - zr[0]; cd.ortho_scale = max(h, (WD or h) * sc.render.resolution_y / sc.render.resolution_x) * max(1, sc.render.resolution_x / sc.render.resolution_y) * 1.04
            a = math.radians(AZ[v]); d = Vector((math.sin(a), -math.cos(a), .04)); c = Vector((hp.x, hp.y, (zr[0] + zr[1]) / 2 + (hp.z - .82 if E('FOLLOW', '1') == '1' and E('ZFOLLOW', '0') == '1' else 0)))
            cam.location = c + d * 6; tgt = c
        cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = tmp; bpy.ops.render.render(write_still=True)
        from PIL import Image
        shots[v].append((f, Image.open(tmp).convert('RGB').copy()))
from PIL import Image, ImageDraw
cols = int(E('COLS', 10))
for v, ims in shots.items():
    w, h = ims[0][1].size; n = len(ims); r = (n + cols - 1) // cols; S_ = Image.new('RGB', (w * min(n, cols), h * r), (40, 40, 40)); dr = ImageDraw.Draw(S_)
    for k, (f, im) in enumerate(ims):
        x, y = (k % cols) * w, (k // cols) * h; S_.paste(im, (x, y)); dr.text((x + 4, y + 3), f'{v} {f}', fill=(255, 255, 0))
    p = f'{os.path.splitext(out)[0]}_{v}.png'; S_.save(p); print('sheet', p, n, 'frames')
if os.path.exists(tmp): os.remove(tmp)
