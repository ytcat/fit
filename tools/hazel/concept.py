"""Concept sheet: five full-body turnaround views (front, 3/4 front, side, 3/4 back, back; she looks to the right of the picture
as in the owner's sheet) and a close-up row (face and collar with the key cord, hand with the pear, bag held by its handles,
hooves, tail and back bow). Cycles, light-grey studio. concept.py -- in.blend out.png"""
import bpy, sys, os, math, numpy as np
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]
SRC, OUTP = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(SRC))
sc = bpy.context.scene; TMP = os.environ.get('PARTS', os.path.join(os.path.dirname(os.path.abspath(SRC)), 'concept_parts')); os.makedirs(TMP, exist_ok=True)
for o in list(sc.objects):
    if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(E('SAMPLES', 16)); sc.cycles.use_denoising = True
sc.cycles.transparent_max_bounces = 64                              # fur cards overlap many deep at the silhouette
sc.render.film_transparent = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Base Contrast'
sc.world = bpy.data.worlds.new('studio'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']
bg.inputs[0].default_value = (.95, .95, .96, 1); bg.inputs[1].default_value = 1.0
# the camera sees a near-white backdrop; everything else is lit by the dimmer world
lp = sc.world.node_tree.nodes.new('ShaderNodeLightPath'); mxw = sc.world.node_tree.nodes.new('ShaderNodeMath'); mxw.operation = 'MULTIPLY_ADD'
mxw.inputs[1].default_value = 1.6; mxw.inputs[2].default_value = 1.0; sc.world.node_tree.links.new(lp.outputs['Is Camera Ray'], mxw.inputs[0]); sc.world.node_tree.links.new(mxw.outputs[0], bg.inputs[1])
for name, rot, en, ang in (('key', (52, 0, -35), 3.2, 8), ('fill', (65, 0, 70), 1.1, 20), ('rim', (60, 0, 175), 2.4, 6)):
    l = bpy.data.lights.new(name, 'SUN'); l.energy = en; l.angle = math.radians(ang); lo = bpy.data.objects.new(name, l); sc.collection.objects.link(lo)
    lo.rotation_euler = [math.radians(a) for a in rot]
# floor: light grey, catches a soft contact shadow
bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0)); fl = bpy.context.object; fl.name = 'floor'
fm = bpy.data.materials.new('floor'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.93, .93, .94, 1)
fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9; fl.data.materials.append(fm)
fl.is_shadow_catcher = False
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
def shot(path, loc, tgt, w, h, ortho=None, lens=50):
    sc.render.resolution_x, sc.render.resolution_y = w, h
    if ortho: cam.type = 'ORTHO'; cam.ortho_scale = ortho
    else: cam.type = 'PERSP'; cam.lens = lens
    co.location = Vector(loc); co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = path; bpy.ops.render.render(write_still=True); return path
def ctr(name, sub=None):
    o = bpy.data.objects[name]; P = np.array([o.matrix_world @ v.co for v in o.data.vertices])
    if sub is not None: P = P[sub(P)]
    return (P.min(0) + P.max(0)) / 2
FW, FH = int(E('FW', 360)), int(E('FH', 640)); CS = int(E('CS', 360))
H = 1.84; cz = H / 2 - .02
imgs = []
# render-only pose: hands closed (right round the bag handles), arms let down to the sides about the shoulders; the saved file
# keeps the open A-pose
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import handpose
LV = dict(np.load(os.path.splitext(os.path.abspath(SRC))[0] + '_lvl.npz'))
ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
def verts(o): return np.array([v.co[:] for v in o.data.vertices])
def put(o, V): o.data.vertices.foreach_set('co', V.ravel()); o.data.update()
bo = bpy.data.objects['Hazel_Body']; fo = bpy.data.objects.get('Hazel_Fur')
mh = np.zeros(len(bo.data.vertices), np.int32); bo.data.attributes['mhi'].data.foreach_get('value', mh)
for key, fing, thb in (('handL', (.35, .35, .25), (.25, .2)), ('handR', (1.1, 1.0, .7), (.7, .5))):
    fr = LV[key]
    for o in [bo] + ([fo] if fo else []):
        V = verts(o); sel = (np.linalg.norm(V - fr[0], axis=1) < .17) & ((V - fr[0]) @ fr[1] > -.03) & (V[:, 2] > .5)
        if o is bo: sel &= mh < 0
        put(o, handpose.curl(V, fr, float(LV['handlen']), fing, thb, sel))
DROP = math.radians(E('ARMDROP', 40))
def drop(o):
    V = verts(o); only = None
    if 'part' in o.data.attributes:                                  # knitwear: only the sleeves turn, the body of the cardigan stays
        pa = np.zeros(len(o.data.polygons), np.int32); o.data.attributes['part'].data.foreach_get('value', pa); only = np.zeros(len(V), bool)
        for p in o.data.polygons:
            if pa[p.index]: only[list(p.vertices)] = True
    for s_, k in ((1, 'L'), (-1, 'R')):
        sh = LV['sh' + k]; wr = LV['hand' + k][0]; ax = (wr - sh) / np.linalg.norm(wr - sh)
        t_ = (V - sh) @ ax; dist = np.linalg.norm(V - sh - np.outer(t_, ax), axis=1)
        w = ss(-.02, .11, t_) * ss(.145, .095, dist) * (np.sign(V[:, 0]) == s_)
        if only is not None: w = ss(E('SLW0', 0.), E('SLW1', .18), t_) * only * (np.sign(V[:, 0]) == s_)
        th = s_ * DROP * w; Q = V - sh; c, s = np.cos(th), np.sin(th)
        V = np.where((w > 0)[:, None], sh + np.c_[Q[:, 0] * c + Q[:, 2] * s, Q[:, 1], -Q[:, 0] * s + Q[:, 2] * c], V)
    put(o, V)
for n in ('Hazel_Body', 'Hazel_Cardigan', 'Hazel_Fur'):
    if n in bpy.data.objects: drop(bpy.data.objects[n])
from mathutils import Matrix
for n, s_ in (('Hazel_Bag', -1), ('Hazel_Fruit', 1)):                # held props turn with the hand, rigidly
    sh = Vector(LV['shR' if s_ < 0 else 'shL']); o = bpy.data.objects[n]
    R = Matrix.Translation(sh) @ Matrix.Rotation(s_ * DROP, 4, 'Y') @ Matrix.Translation(-sh)
    if n == 'Hazel_Bag': o.location = R @ o.location                 # the bag still hangs straight from its handles
    else: o.matrix_world = R @ o.matrix_world
pear = bpy.data.objects['Hazel_Fruit']
# full body: azimuth of the camera round her (0 = in front); negative = her right side, so she looks to the picture's right
pear.hide_render = True
for tag, az in (('front', 0), ('q34', -38), ('side', -90), ('q34back', -142), ('back', 180)):
    a = math.radians(az); d = Vector((math.sin(a), -math.cos(a), .05)); c = Vector((0, -.02, cz))
    imgs.append(shot(f'{TMP}/{tag}.png', c + d * 8, c, FW, FH, ortho=H * 1.0))
pear.hide_render = False
hd = ctr('Hazel_Head'); pr = ctr('Hazel_Fruit'); bg_ = ctr('Hazel_Bag', lambda P: P[:, 2] > P[:, 2].max() - .03)
tl = ctr('Hazel_Tail'); ZT = float(LV['zt'])
close = [('face', (hd[0] - .30, hd[1] - .80, hd[2] - .02), (0, hd[1] + .02, hd[2] - .07), 50),
         ('pear', (pr[0] + .22, pr[1] - .34, pr[2] + .08), tuple(pr + [0, 0, .015]), 70),
         ('bag', (bg_[0] - .30, bg_[1] - .48, bg_[2] - .06), (bg_[0], bg_[1], bg_[2] - .09), 45),
         ('hooves', (-.26, -.66, .14), (0, -.04, .10), 50),
         ('back', (-.32, .78, (ZT + tl[2]) / 2 + .03), (0, tl[1] - .02, (ZT + tl[2]) / 2), 40)]
for tag, loc, tgt, lens in close: imgs.append(shot(f'{TMP}/c_{tag}.png', loc, tgt, CS, CS, lens=lens))
from PIL import Image, ImageDraw, ImageFont
ims = [Image.open(p).convert('RGB') for p in imgs]
pad = 14; top = ims[:5]; bot = ims[5:]
W = pad + sum(i.width + pad for i in top); cw = (W - pad) // 5 - pad
Ht = pad + FH + 28 + cw + 28 + pad + 34
sheet = Image.new('RGB', (W, Ht), (226, 226, 228)); d = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15); tf = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
except Exception: font = tf = ImageFont.load_default()
d.text((pad, 8), 'HAZEL  -  concept turnaround', fill=(60, 60, 64), font=tf)
x = pad; y0 = 34
for im, lab in zip(top, ('FRONT', '3/4 FRONT', 'SIDE', '3/4 BACK', 'BACK')):
    sheet.paste(im, (x, y0)); d.text((x + im.width // 2 - d.textlength(lab, font=font) // 2, y0 + FH + 5), lab, fill=(70, 70, 74), font=font); x += im.width + pad
x = pad; y1 = y0 + FH + 30
for im, lab in zip(bot, ('face, collar, key cord', 'hand with the pear', 'bag held by its handles', 'hooves', 'back bow and tail')):
    im = im.resize((cw, cw)); sheet.paste(im, (x, y1)); d.text((x + cw // 2 - d.textlength(lab, font=font) // 2, y1 + cw + 5), lab, fill=(70, 70, 74), font=font); x += cw + pad
sheet.save(OUTP); print('sheet', OUTP, sheet.size)
