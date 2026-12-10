"""bpy: repaint texture pixels that are near-black (the black picture background projected onto the body) by inpainting from the
surrounding cloth. darkfix.py in.glb out.glb [lum=0.035] [zmin=0.12] - only faces above zmin x height (shoes and soles keep their
black), and never the head (top 0.13 x height: eyes, nose)."""
import bpy, sys, os, numpy as np, cv2
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]; LUM = float(sys.argv[3]) if len(sys.argv) > 3 else 0.035; ZMIN = float(sys.argv[4]) if len(sys.argv) > 4 else 0.12
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = o.data
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
M = o.matrix_world; Z = np.array([(M @ v.co).z for v in me.vertices]); lo, top = Z.min(), Z.max(); h = top - lo
uv = me.uv_layers.active.data; mask = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(mask)
for p in me.polygons:
    z = [Z[me.loops[li].vertex_index] for li in p.loop_indices]
    if p.material_index == 0 and min(z) > lo + ZMIN * h and max(z) < top - 0.13 * h:
        dr.polygon([(uv[li].uv[0] * W, uv[li].uv[1] * H) for li in p.loop_indices], fill=255)
region = np.asarray(mask, bool)  # rows bottom-up like pixels
rgb = px[..., :3]; lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
dark = region & (lum < LUM); dark = cv2.dilate(dark.astype(np.uint8), np.ones((5, 5), np.uint8)) & region
print('dark px', int(dark.sum()), 'of', int(region.sum()))
srgb = (np.clip(rgb, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
fix = cv2.inpaint(srgb, dark.astype(np.uint8) * 255, 9, cv2.INPAINT_TELEA).astype(np.float32) / 255
px[..., :3] = np.where(dark[..., None] > 0, fix ** 2.2, rgb)
img.pixels.foreach_set(px.ravel()); img.pack()
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_apply=True)
print('exported', os.path.getsize(out) / 1e6, 'MB')
