"""bpy: repaint the head in the worker's skin colour, keeping the texture's light and dark detail.
headcol.py in.glb out.glb hex depth [keepwhite]  - faces whose vertices are all within `depth` of the top (and not hat plastic) are
repainted: colour = skin * (luminance / median luminance). keepwhite=1 keeps bright unsaturated pixels (tusks, teeth)."""
import bpy, sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, out, hx, depth = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]); kw = len(sys.argv) > 5 and sys.argv[5] == '1'
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = o.data
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
P = np.array([v.co[:] for v in me.vertices]); M = o.matrix_world; Z = np.array([(M @ v.co).z for v in me.vertices]); top = Z.max()
BACK = float(os.environ.get('BACKONLY', 0)); SKIP = float(os.environ.get('ZSKIP', 0)); print('height', round(top - Z.min(), 3)); uv = me.uv_layers.active.data; mask = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(mask)
for p in me.polygons:
    if BACK and (M.to_3x3() @ p.normal).normalized().y < BACK: continue   # BACKONLY=t: only faces turned away from the front (-y)
    if SKIP and max(Z[me.loops[li].vertex_index] for li in p.loop_indices) > top - SKIP: continue  # ZSKIP=d: a band below the top d
    if p.material_index == 0 and all(Z[me.loops[li].vertex_index] > top - depth for li in p.loop_indices):
        dr.polygon([(uv[li].uv[0] * W, uv[li].uv[1] * H) for li in p.loop_indices], fill=255)
m = np.asarray(mask.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2)), np.float32) / 255  # rows bottom-up like pixels
rgb = px[..., :3]; lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
sel = m > 0.5; med = np.median(lum[sel]) if sel.any() else 0.2
lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
skin = np.array([lin(int(hx[i:i + 2], 16) / 255) for i in (0, 2, 4)], np.float32)
new = np.clip(skin[None, None] * (lum / max(med, 1e-3))[..., None] ** float(os.environ.get("GAMMA", 0.8)), 0, 1)
k = m.copy()
if os.environ.get('HSV'):   # HSV="dh,sat": keep the texture, shift the hue by dh (0..1 turn) and scale saturation (e.g. "0.025,0.8")
    import cv2; dh, sf = map(float, os.environ['HSV'].split(','))
    hsv = cv2.cvtColor(np.ascontiguousarray(np.clip(rgb, 0, 1), np.float32), cv2.COLOR_RGB2HSV); hsv[..., 0] = (hsv[..., 0] + dh * 360) % 360; hsv[..., 1] *= sf
    new = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB)
if kw: k *= ~((lum > 0.45) & (rgb.max(-1) - rgb.min(-1) < 0.2))
px[..., :3] = rgb * (1 - k[..., None]) + new * k[..., None]
img.pixels.foreach_set(px.ravel()); img.pack()
print('repainted px', int(sel.sum()), 'median lum', round(float(med), 3))
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_apply=True)
print('exported', os.path.getsize(out) / 1e6, 'MB')
