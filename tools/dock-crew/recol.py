"""bpy: recolour texture regions to game palette colours, keeping light/dark detail.
recol.py in.glb out.glb  'srcHEX>dstHEX:tol,...'  (no map -> print the main colours). Pixels whose chroma-normalised colour is within
tol of src become dst * (lum / lum(src)). Optional env ZMAX: only faces below this height; ZMIN: only above."""
import bpy, sys, os, numpy as np
src, out = sys.argv[1], sys.argv[2]; spec = sys.argv[3] if len(sys.argv) > 3 else ''
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = o.data
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
toS = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 0), 1 / 2.4) - 0.055)
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
hexc = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)
s = toS(px[..., :3])                                   # work in sRGB for perceptual-ish distances
# area mask: texels used by faces in the height band
from PIL import Image, ImageDraw
M = o.matrix_world; Z = np.array([(M @ v.co).z for v in me.vertices]); zmin = float(os.environ.get('ZMIN', -9)); zmax = float(os.environ.get('ZMAX', 9))
mask = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(mask); uv = me.uv_layers.active.data
for p in me.polygons:
    zz = [Z[me.loops[li].vertex_index] for li in p.loop_indices]
    if p.material_index == 0 and zmin < np.mean(zz) < zmax: dr.polygon([(uv[li].uv[0] * W, uv[li].uv[1] * H) for li in p.loop_indices], fill=255)
area = np.asarray(mask) > 0
if not spec:
    from scipy.cluster.vq import kmeans2
    pts = s[area][::37]; c, l = kmeans2(pts, 10, seed=1, minit='++')
    for k in np.argsort(-np.bincount(l, minlength=10)):
        print('%02x%02x%02x' % tuple((c[k] * 255).clip(0, 255).astype(int)), round(float((l == k).mean()), 3))
    sys.exit()
lum = lambda a: a @ np.array([0.299, 0.587, 0.114], np.float32)
L = lum(s) + 1e-3; ch = s / L[..., None]
res = s.copy()
for item in spec.split(','):
    a, rest = item.split('>'); b, tol = rest.split(':'); A, B = hexc(a), hexc(b); tol = float(tol)
    d = np.linalg.norm(ch - A / (lum(A) + 1e-3), axis=-1) + 0.6 * np.abs(np.log(L / (lum(A) + 1e-3)))
    w = np.clip(1.5 - d / tol, 0, 1) * area
    new = np.clip(B[None, None] * (L / (lum(A) + 1e-3))[..., None], 0, 1)
    res = res * (1 - w[..., None]) + new * w[..., None]; print(item, 'texels', int((w > .5).sum()))
px[..., :3] = lin(res); img.pixels.foreach_set(px.ravel()); img.pack()
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_apply=True)
print('exported', os.path.getsize(out) / 1e6, 'MB')
