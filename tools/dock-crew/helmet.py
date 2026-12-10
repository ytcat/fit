"""bpy: replace the AI-generated hard hat with a modelled one.  helmet.py in.glb out.glb [hex colour] [z_cut]
Deletes the white hat surface above z_cut, then fits a hard hat (dome, centre ridge, front peak, brim) over the head."""
import bpy, bmesh, sys, os, numpy as np, math
from mathutils import Vector
src, out = sys.argv[1], sys.argv[2]; colhex = sys.argv[3] if len(sys.argv) > 3 else 'f2efe8'; ZC = float(sys.argv[4]) if len(sys.argv) > 4 else 1.8
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = o.data
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)[..., :3]
uv = me.uv_layers.active.data; vc = np.zeros((len(me.vertices), 3)); n = np.zeros(len(me.vertices))
for li, l in enumerate(me.loops):
    u, v = uv[li].uv; vc[l.vertex_index] += px[min(H - 1, int(v * H)), min(W - 1, int(u * W))]; n[l.vertex_index] += 1
vc /= np.maximum(n, 1)[:, None]; P = np.array([v.co[:] for v in me.vertices])
white = (vc.min(1) > 0.4) & (vc.max(1) - vc.min(1) < 0.18)
if colhex.lower() not in ('f2efe8', 'f0ede4', 'ffffff'):
    hc = np.array([int(colhex[i:i + 2], 16) / 255 for i in (0, 2, 4)]); hc = np.where(hc <= 0.04045, hc / 12.92, ((hc + 0.055) / 1.055) ** 2.4)
    white = np.linalg.norm(vc - hc, axis=1) < 0.22
    if os.environ.get('HATWHITE'): white |= (vc.min(1) > 0.4) & (vc.max(1) - vc.min(1) < 0.18)   # the generated hat was partly white
hat = (white & (P[:, 2] > ZC)) | (white & (P[:, 2] > ZC - 0.07) & (P[:, 1] > -0.04))   # rear brim hangs lower
hat |= P[:, 2] > np.percentile(P[hat, 2], 60) if hat.any() else False      # everything above the hat's middle goes too
horn = np.zeros(len(P), bool)
if os.environ.get('HORNS'):   # horns stand out sideways past the skull: keep them through the hat cut, in ivory
    s0 = (P[:, 2] > ZC - 0.12) & (P[:, 2] < ZC - 0.02)
    c0 = 0.5 * (np.percentile(P[s0, 0], 5) + np.percentile(P[s0, 0], 95)); r0 = 0.5 * (np.percentile(P[s0, 0], 95) - np.percentile(P[s0, 0], 5))
    horn = (P[:, 2] > ZC - 0.1) & (np.abs(P[:, 0] - c0) > r0 * 1.25); hat &= ~horn
    print('horn verts', int(horn.sum()))
hx, hy = P[hat, 0], P[hat, 1]
skull = (P[:, 2] > ZC - 0.12) & (P[:, 2] < ZC) & ~hat                         # the head just under the hat sets the fit
cx = 0.5 * (np.percentile(P[skull, 0], 5) + np.percentile(P[skull, 0], 95)); rx = 0.5 * (np.percentile(P[skull, 0], 95) - np.percentile(P[skull, 0], 5))
back = np.percentile(P[skull, 1], 97); cy = back - rx * 1.1; ry = rx * 1.12
print('hat verts', int(hat.sum()), 'fit', round(cx, 3), round(cy, 3), round(rx, 3), round(ry, 3))
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
if horn.any():
    iv = bpy.data.materials.new('horn'); iv.use_nodes = True; ib = iv.node_tree.nodes['Principled BSDF']
    ib.inputs['Base Color'].default_value = (0.62, 0.55, 0.42, 1); ib.inputs['Roughness'].default_value = 0.45; me.materials.append(iv); mi = len(me.materials) - 1
    for f in bm.faces:
        if sum(horn[v.index] for v in f.verts) >= 2: f.material_index = mi
bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(hat)[0]], context='VERTS'); bm.to_mesh(me); bm.free()
# plastic
m = bpy.data.materials.new('hardhat'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
c = tuple(int(colhex[i:i + 2], 16) / 255 for i in (0, 2, 4)); lin = lambda x: x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
b.inputs['Base Color'].default_value = (*map(lin, c), 1); b.inputs['Roughness'].default_value = 0.32; b.inputs['Coat Weight'].default_value = 0.4; b.inputs['Coat Roughness'].default_value = 0.15
base = ZC + float(os.environ.get('HAT_LIFT', 0.045)); dz = rx * 0.92
def ellipse_ring(z, ax, ay, k, sx=0.0, front=0.0):
    pts = []
    for i in range(k):
        t = 2 * math.pi * i / k; s, cth = math.sin(t), math.cos(t)
        f = front * max(0.0, -cth) ** 3          # the peak reaches out over the face (-Y)
        pts.append((cx + s * (ax + sx), cy + cth * (ay + sx) - f, z))
    return pts
K = 64; rings = []
for j in range(17):            # dome: superellipse profile, slightly flattened crown
    a = j / 16 * math.pi / 2; r = math.cos(a) ** 0.85; z = base + dz * math.sin(a) ** 1.1
    rings.append(ellipse_ring(z, rx * 1.06 * r, ry * 1.06 * r, K))
brim = [ellipse_ring(base - 0.004, rx * 1.06, ry * 1.06, K, 0.022, 0.05), ellipse_ring(base - 0.012, rx * 1.06, ry * 1.06, K, 0.024, 0.055), ellipse_ring(base - 0.006, rx * 1.0, ry * 1.0, K)]
bm = bmesh.new(); vs = []
for ring in brim[::-1][:1] + [brim[1], brim[0]] + rings:
    vs.append([bm.verts.new(p) for p in ring])
for a, b2 in zip(vs[:-1], vs[1:]):
    for i in range(K):
        bm.faces.new((a[i], a[(i + 1) % K], b2[(i + 1) % K], b2[i]))
top = bm.verts.new((cx, cy, base + dz)); 
for i in range(K): bm.faces.new((vs[-1][i], vs[-1][(i + 1) % K], top))
inner = [bm.verts.new((cx + (p.co.x - cx) * 0.98, cy + (p.co.y - cy) * 0.98, base + 0.004)) for p in vs[2]]   # dark harness closing the underside
under = bm.faces.new(inner); under.material_index = 1
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
hm = bpy.data.meshes.new('hardhat'); bm.to_mesh(hm); bm.free()
ho = bpy.data.objects.new('HardHat', hm); bpy.context.scene.collection.objects.link(ho); hm.materials.append(m); dk = bpy.data.materials.new('harness'); dk.use_nodes = True; dk.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.02, 0.02, 0.022, 1); hm.materials.append(dk)
for p in hm.polygons: p.use_smooth = True
# the rear of the shell and brim slopes down over the nape (closes the gap under the back of the brim)
for v in hm.vertices:
    t = max(0.0, (v.co.y - cy) / ry); k = max(0.0, 1 - (v.co.z - base) / (dz * 0.7))
    v.co.z -= float(os.environ.get('HAT_DROP', 0.05)) * t * t * k
# centre ridge: a raised band along the crown, front to back
for v in hm.vertices:
    if v.co.z > base + 0.02:
        k = math.exp(-((v.co.x - cx) / 0.016) ** 2); v.co.z += 0.009 * k; v.co.x += 0.0
mod = ho.modifiers.new('sub', 'SUBSURF'); mod.levels = 1; mod.render_levels = 1
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_apply=True)
print('exported', os.path.getsize(out) / 1e6, 'MB')
