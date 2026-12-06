"""bpy: jacket wolf - tail bones + tail on the rigged dressed body. reads jk/rig.blend, writes jk/outfit.blend"""
import bpy, bmesh, numpy as np, json
from mathutils import Vector
from PIL import Image
W = '/home/user/wolf/ai/jk/'
bpy.ops.wm.open_mainfile(filepath=W + 'rig.blend')
o = bpy.data.objects['Wolf']; arm = bpy.data.objects['Armature']
N = 512; rng = np.random.default_rng(3); fy = np.fft.fftfreq(N)[:, None]; fx = np.fft.fftfreq(N)[None, :]
def noise(su, sv):
    F = np.fft.fft2(rng.standard_normal((N, N))) * np.exp(-2 * np.pi ** 2 * ((fx * su) ** 2 + (fy * sv) ** 2)); n = np.real(np.fft.ifft2(F)); return n / n.std()
n = 0.55 * noise(16, 1.3) + 0.35 * noise(45, 7) + 0.25 * noise(4, 0.9)
fur = np.array((0.20, 0.196, 0.196)) ** 2.2
im = fur[None, None] * (1 + 0.22 * n[..., None])
Image.fromarray((np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(W + 'handfur.png')
def texmat(name, colpng, rough, nrmpng=None, bump=1.0, metallic=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metallic
    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = bpy.data.images.load(colpng); nt.links.new(tc.outputs['Color'], bs.inputs['Base Color'])
    if nrmpng:
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(nrmpng); tn.image.colorspace_settings.name = 'Non-Color'
        nmn = nt.nodes.new('ShaderNodeNormalMap'); nmn.inputs['Strength'].default_value = bump; nt.links.new(tn.outputs['Color'], nmn.inputs['Color']); nt.links.new(nmn.outputs['Normal'], bs.inputs['Normal'])
    m.use_backface_culling = False
    return m


def wolf_tail():
    TP = [Vector(p) for p in ((0, 0.205, 1.00), (0, 0.320, 0.935), (0, 0.420, 0.845), (0, 0.495, 0.735), (0, 0.540, 0.615), (0, 0.555, 0.50))]
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    for i in range(5):
        b = arm.data.edit_bones.new('Tail%d' % (i + 1)); b.head = TP[i]; b.tail = TP[i + 1]; b.roll = 0; b.parent = arm.data.edit_bones['Hips' if i == 0 else 'Tail%d' % i]; b.use_connect = i > 0
    bpy.ops.object.mode_set(mode='OBJECT')
    NS, NA = 34, 18; rng = np.random.default_rng(11); bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); rings = []; W8 = []
    cum = np.concatenate([[0], np.cumsum([(TP[i + 1] - TP[i]).length for i in range(5)])]); LEN = cum[-1] + 0.05
    ph = rng.random(7) * 6.28
    for i in range(NS + 1):
        t = i / NS; s_ = -0.03 + t * (LEN + 0.03); k = int(np.clip(np.searchsorted(cum, s_) - 1, 0, 4)); f = (s_ - cum[k]) / (cum[k + 1] - cum[k])
        c = TP[k] + (TP[k + 1] - TP[k]) * f; ax = (TP[k + 1] - TP[k]).normalized()
        if 0 < k < 4 or (k == 0 and f > 0.5) or (k == 4 and f < 0.5):       # round the corners of the bone chain
            k2 = k + (1 if f > 0.5 else -1); ax = (ax * (1 - abs(f - 0.5)) + (TP[min(k2, 4) + 1] - TP[min(k2, 4)]).normalized() * abs(f - 0.5)).normalized() if 0 <= k2 <= 4 else ax
        r = 0.030 + 0.050 * float(np.sin(np.pi * min(1.0, t / 0.62) * 0.5)) if t < 0.62 else 0.080 * float(np.cos(0.5 * np.pi * (t - 0.62) / 0.38) ** 0.75) + 0.002
        e1 = ax.cross(Vector((1, 0, 0))).normalized(); e2 = ax.cross(e1); ring = []
        for j in range(NA):
            a = 2 * np.pi * j / NA
            clump = 1 + 0.10 * np.sin(5 * a + ph[0] + 9 * t) * np.sin(13 * t + ph[1]) + 0.07 * np.sin(9 * a + ph[2] - 17 * t) + 0.05 * np.sin(3 * a + ph[3] + 5 * t)
            ring.append(bm.verts.new(c + (e1 * np.cos(a) + e2 * np.sin(a)) * r * clump * (0.86 if abs(np.sin(a)) > 0.7 else 1.0)))
        rings.append(ring); w = np.zeros(5); w[k] = 1 - max(0.0, f - 0.5); 
        if f > 0.5 and k < 4: w[k + 1] = f - 0.5
        if f < 0.5 and k > 0: w[k - 1] = 0.5 - f; w[k] = 0.5 + f
        W8.append(w / w.sum())
    for i in range(NS):
        for j in range(NA):
            fc = bm.faces.new((rings[i][j], rings[i][(j + 1) % NA], rings[i + 1][(j + 1) % NA], rings[i + 1][j])); fc.smooth = True
            for l, (ii, jj) in zip(fc.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))):
                l[uvl].uv = (ii / NS * LEN / 0.14, jj / NA * 2.0)
    for ring, sgn in ((rings[0], -1), (rings[-1], 1)):
        cv = bm.verts.new(sum((v.co for v in ring), Vector()) / NA + (TP[-1] - TP[-2]).normalized() * (0.012 * max(sgn, 0)))
        for j in range(NA):
            fc = bm.faces.new((ring[j], ring[(j + 1) % NA], cv)); fc.smooth = True
            for l in fc.loops: l[uvl].uv = (LEN / 0.14 * max(sgn, 0), 0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    m = bpy.data.meshes.new('Wolf_Tail'); bm.to_mesh(m); bm.free(); T = bpy.data.objects.new('Wolf_Tail', m); bpy.context.scene.collection.objects.link(T)
    m.materials.append(texmat('wolf_tail', W + 'handfur.png', 0.92))
    gs = [T.vertex_groups.new(name='Tail%d' % (i + 1)) for i in range(5)]
    for i, ring in enumerate(rings):
        for j in range(NA):
            for b in range(5):
                if W8[i][b] > 0.01: gs[b].add([i * NA + j], float(W8[i][b]), 'REPLACE')
    for b in (0, 4):
        gs[b].add([(NS + 1) * NA + (0 if b == 0 else 1)], 1.0, 'REPLACE')
    T.parent = arm; T.modifiers.new('Armature', 'ARMATURE').object = arm
    return T
Tl = wolf_tail()
json.dump({}, open(W + 'hand_axes.json', 'w'))
for p in o.data.polygons: p.use_smooth = True
bpy.ops.wm.save_as_mainfile(filepath=W + 'outfit.blend'); print('saved outfit', len(arm.data.bones), 'bones')
