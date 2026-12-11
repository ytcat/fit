"""bpy: recolour texels of faces in a height band that face a given way, by hue, keeping light/dark detail.
bandfix.py in.glb out.glb zmin zmax 'hlo,hhi,smin' dstHEX [facing: front|back|any] - OpenCV hue 0..179, sat 0..255.
Use: a colour projected from the wrong view (backpack khaki on a shirt's front flanks)."""
import bpy, sys, os, numpy as np, cv2
from PIL import Image, ImageDraw
src, out, zmin, zmax, hs, dst = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), sys.argv[5], sys.argv[6]
facing = sys.argv[7] if len(sys.argv) > 7 else 'any'
hlo, hhi, smin = [float(x) for x in hs.split(',')]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = o.data
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
M = o.matrix_world; R = M.to_3x3(); uv = me.uv_layers.active.data
mask = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(mask)
for p in me.polygons:
    zs = [(M @ me.vertices[v].co).z for v in p.vertices]
    if min(zs) < zmin or max(zs) > zmax: continue
    if os.environ.get('XMIN') and min(abs((M @ me.vertices[v].co).x) for v in p.vertices) < float(os.environ['XMIN']): continue
    ny = (R @ p.normal).y
    if facing == 'front' and ny > -0.2: continue
    if facing == 'back' and ny < 0.2: continue
    if facing == 'notback' and ny > 0.35: continue
    dr.polygon([(uv[l].uv[0] * W, (1 - uv[l].uv[1]) * H) for l in p.loop_indices], fill=255)
m = np.asarray(mask)[::-1] > 0     # PIL rows are top-down, Blender pixels bottom-up
toS = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 0), 1 / 2.4) - 0.055)
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
s8 = (np.clip(toS(px[..., :3]), 0, 1) * 255).astype(np.uint8); hsv = cv2.cvtColor(s8, cv2.COLOR_RGB2HSV).astype(np.float32)
sel = m & (hsv[..., 0] >= hlo) & (hsv[..., 0] <= hhi) & (hsv[..., 1] >= smin)
import os
if os.environ.get('EXCL'):   # keep e.g. a saturated yellow trim: EXCL='h1,h2,smin'
    a, b, c = [float(x) for x in os.environ['EXCL'].split(',')]; sel &= ~((hsv[..., 0] >= a) & (hsv[..., 0] <= b) & (hsv[..., 1] >= c))
d = np.array([int(dst[i:i + 2], 16) for i in (0, 2, 4)], np.uint8)[None, None]; dh = cv2.cvtColor(d, cv2.COLOR_RGB2HSV)[0, 0].astype(np.float32)
lum = hsv[..., 2]; ref = np.median(lum[sel]) if sel.any() else 1
new = hsv.copy(); new[..., 0] = dh[0]; new[..., 1] = dh[1]; new[..., 2] = np.clip(dh[2] * lum / max(ref, 1), 0, 255)
w = cv2.GaussianBlur(sel.astype(np.float32), (5, 5), 0)[..., None]
outc = cv2.cvtColor((hsv * (1 - w) + new * w).astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32) / 255
px[..., :3] = lin(outc); img.pixels.foreach_set(px.ravel()); img.pack()
print('texels', int(sel.sum())); bpy.ops.export_scene.gltf(filepath=out, export_format='GLB'); print('exported')
