"""bpy: referee dressing on the unrigged GLB. ref_dress.py in.glb out.glb
 - shoulder-top yoke (seen by no camera, projected green/grey at a grazing angle) -> shirt white keeping its shading
 - chest: dark scribbles (pocket 'text', stray marks) on front faces -> inpainted from the shirt
 - ankle band: white sock texels -> trouser colour
 - head: rhino grey (#8e8a83) keeping light/dark detail; horn kept lighter
 - a black satin bow tie at the throat (mesh 'spine_bowtie': rig.attach_head_parts puts it on the spine bone)"""
import bpy, bmesh, sys, os, numpy as np, cv2, math
from PIL import Image, ImageDraw
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; src, out = a[0], a[1]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = o.data
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
M = o.matrix_world; V = np.array([(M @ v.co)[:] for v in me.vertices]); uv = me.uv_layers.active.data
N3 = M.to_3x3()
def mask(pred):
    im = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(im)
    for p in me.polygons:
        c = V[list(p.vertices)].mean(0); n = np.array((N3 @ p.normal).normalized())
        if pred(c, n): dr.polygon([(uv[li].uv[0] * W, uv[li].uv[1] * H) for li in p.loop_indices], fill=255)
    return cv2.dilate(np.asarray(im, np.uint8), np.ones((3, 3), np.uint8)) > 0
rgb = px[..., :3].copy(); lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
def paint(m, hexc, ref=None, lo=0.35, hi=1.35):
    col = np.array([int(hexc[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32) ** 2.2
    med = np.median(lum[m]) if ref is None else ref
    rgb[m] = col * np.clip(lum[m] / max(med, 1e-4), lo, hi)[:, None]
TOP = V[:, 2].max()
# yoke: upward faces on the shoulder tops (below the head)
yoke = mask(lambda c, n: 1.52 < c[2] < 1.665 and n[2] > 0.30 and abs(c[0]) < 0.32)
shirt = mask(lambda c, n: 1.15 < c[2] < 1.45 and n[1] < -0.5 and abs(c[0]) < 0.2)
shirt_lum = np.median(lum[shirt & (lum > 0.4)])
paint(yoke, 'eeeeea', ref=np.median(lum[yoke]) * 1.0); print('yoke px', int(yoke.sum()))
# chest scribbles: darker than the shirt by a margin, on front faces of the chest; inpaint
chest = mask(lambda c, n: 1.05 < c[2] < 1.52 and n[1] < -0.35 and abs(c[0]) < 0.24)
dark = chest & (lum < shirt_lum * 0.55); dark = cv2.dilate(dark.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & chest
srgb = (np.clip(rgb, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
fix = cv2.inpaint(srgb, dark.astype(np.uint8) * 255, 9, cv2.INPAINT_TELEA).astype(np.float32) / 255
rgb = np.where(dark[..., None], fix ** 2.2, rgb); print('chest px', int(dark.sum()))
pk = mask(lambda c, n: 1.18 < c[2] < 1.44 and n[1] < -0.3 and 0.03 < c[0] < 0.24)   # left breast pocket: printed 'label' text
lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
d2 = pk & (lum < shirt_lum * 0.85); d2 = cv2.dilate(d2.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool) & pk
srgb = (np.clip(rgb, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
fix = cv2.inpaint(srgb, d2.astype(np.uint8) * 255, 11, cv2.INPAINT_TELEA).astype(np.float32) / 255
rgb = np.where(d2[..., None], fix ** 2.2, rgb); print('pocket px', int(d2.sum()))
lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
# socks: bright texels in the ankle band
ank = mask(lambda c, n: 0.07 < c[2] < 0.24) & (lum > 0.25)
tr = mask(lambda c, n: 0.30 < c[2] < 0.80); trc = np.median(rgb[tr & (lum < 0.2)], 0)
rgb[ank] = trc * np.clip(lum[ank] / np.median(lum[ank]), 0.6, 1.4)[:, None]; print('sock px', int(ank.sum()))
# head grey; the horn (top 9 cm, bright) a warm horn colour
head = mask(lambda c, n: c[2] > 1.665)
horn = head & mask(lambda c, n: c[2] > TOP - 0.17 and c[1] < float(os.environ.get('HORNY', -0.13)) and abs(c[0]) < 0.06) & (lum > np.median(lum[head]))
skin = head & ~horn
sl = lum[skin]; sl2 = np.median(sl) + 0.55 * (sl - np.median(sl)); lum[skin] = np.maximum(sl2, np.median(sl) * 0.5)   # flatten: the back of the head was projected near-black
paint(skin, os.environ.get('SKIN', 'c4c4c2'), ref=np.median(lum[skin]), lo=0.5, hi=1.25)
paint(horn, 'b5aa98', ref=np.median(lum[horn]))
px[..., :3] = rgb; img.pixels.foreach_set(px.ravel()); img.pack()
# bow tie at the throat
def bowtie(c, w=0.17, h=0.075, d=0.03):
    bm = bmesh.new()
    def wing(sx):
        vs = [bm.verts.new(Vector(p)) for p in [(0.012 * sx, -d / 2, 0.018), (0.012 * sx, -d / 2, -0.018), (w / 2 * sx, -d * 0.35, -h / 2), (w / 2 * sx, -d * 0.35, h / 2),
                                                 (0.012 * sx, d / 2, 0.018), (0.012 * sx, d / 2, -0.018), (w / 2 * sx, d * 0.35, -h / 2), (w / 2 * sx, d * 0.35, h / 2)]]
        for f in [(0, 1, 2, 3), (7, 6, 5, 4), (0, 3, 7, 4), (1, 5, 6, 2), (3, 2, 6, 7)]: bm.faces.new([vs[i] for i in (f if sx > 0 else f[::-1])])
    wing(1); wing(-1)
    k = bmesh.ops.create_cube(bm, size=1)['verts']
    for v in k: v.co = Vector((v.co.x * 0.04, v.co.y * d * 1.15 - 0.004, v.co.z * 0.045))
    me2 = bpy.data.meshes.new('bowtie'); bm.normal_update(); bm.to_mesh(me2); bm.free()
    ob = bpy.data.objects.new('spine_bowtie', me2); bpy.context.scene.collection.objects.link(ob); ob.location = c
    ob.rotation_euler = (math.radians(-12), 0, 0)
    mod = ob.modifiers.new('bev', 'BEVEL'); mod.width = 0.006; mod.segments = 2
    mt = bpy.data.materials.new('satin'); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.012, 0.012, 0.014, 1); b.inputs['Roughness'].default_value = 0.32
    me2.materials.append(mt); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.modifier_apply(modifier='bev')
    for f in me2.polygons: f.use_smooth = True
    return ob
# throat: the front surface just under the chin
fr = V[(np.abs(V[:, 0]) < 0.03) & (np.abs(V[:, 2] - float(os.environ.get('TIEZ', 1.6))) < 0.01)]
y = fr[:, 1].min() if len(fr) else -0.05
def collar(cy, rx, ry, z0, z1, K=40):
    bm = bmesh.new(); rings = []
    for i, z in enumerate(np.linspace(z0, z1, 5)):
        t = i / 4; sx = rx * (1 - 0.06 * t); sy = ry * (1 - 0.06 * t)
        rings.append([bm.verts.new((sx * math.cos(2 * math.pi * k / K), cy + sy * math.sin(2 * math.pi * k / K), z)) for k in range(K)])
    for a, b in zip(rings[:-1], rings[1:]):
        for k in range(K): bm.faces.new([a[k], a[(k + 1) % K], b[(k + 1) % K], b[k]])
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.012)
    me2 = bpy.data.meshes.new('collar'); bm.normal_update(); bm.to_mesh(me2); bm.free()
    ob = bpy.data.objects.new('spine_collar', me2); bpy.context.scene.collection.objects.link(ob)
    mt = bpy.data.materials.new('collarcloth'); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.80, 0.80, 0.77, 1); b.inputs['Roughness'].default_value = 0.75
    me2.materials.append(mt)
    for f in me2.polygons: f.use_smooth = True
if not os.environ.get('NOCOLLAR'):
    collar(float(os.environ.get('COLY', 0.07)), float(os.environ.get('COLX', 0.185)), float(os.environ.get('COLR', 0.11)), 1.585, 1.685)
bowtie((0, y - float(os.environ.get('TIEDY', 0.03)), float(os.environ.get('TIEZ', 1.6)))); print('bowtie at y', y)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_apply=True)
print('exported', os.path.getsize(out) / 1e6, 'MB')
