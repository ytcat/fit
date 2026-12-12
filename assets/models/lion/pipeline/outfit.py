"""bpy: split the gloves off the body and add switchable outfit parts on the same skeleton.
Lion (body, shorts, boots) | Lion_Gloves | Lion_Wraps (hand bands) | Lion_Pants (long training pants) | Lion_Top (training top)
reads work/rig.blend, writes work/outfit.blend"""
import bpy, numpy as np, os
from mathutils import Vector
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
W = '/home/user/lion/ai/work/'
bpy.ops.wm.open_mainfile(filepath=W + 'rig.blend')
o = bpy.data.objects['Lion']; me = o.data; arm = bpy.data.objects['Armature']
col = np.asarray(Image.open(W + 'col.png').convert('RGB'))[::-1].astype(np.float32) / 255; TR = col.shape[0]
nV = len(me.vertices)
co = np.array([v.co[:] for v in me.vertices]); nr = np.array([v.normal[:] for v in me.vertices])
uv = np.zeros((nV, 2)); ul = me.uv_layers[0].data
for l in me.loops:
    uv[l.vertex_index] = ul[l.index].uv[:]
vc = col[np.clip((uv[:, 1] * TR).astype(int), 0, TR - 1), np.clip((uv[:, 0] * TR).astype(int), 0, TR - 1)]
ed = np.array([e.vertices[:] for e in me.edges]); w_ = np.linalg.norm(co[ed[:, 0]] - co[ed[:, 1]], axis=1)
G = coo_matrix((np.r_[w_, w_], (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(nV, nV)).tocsr()
geo = np.full(nV, 9.0)
for sg in (1, -1):
    cand = np.nonzero((co[:, 0] * sg > 0.33) & (co[:, 2] < 1.0) & (co[:, 2] > 0.75))[0]
    geo = np.minimum(geo, dijkstra(G, indices=int(cand[np.argmin(co[cand, 2])])))
mouth = np.zeros(nV, bool)
for p in me.polygons:
    if p.material_index == 1:
        mouth[list(p.vertices)] = True
lum = vc @ np.array((.3, .59, .11)); sat = vc.max(1) - vc.min(1)
red = (vc[:, 0] - np.maximum(vc[:, 1], vc[:, 2])) > 0.2
white = (sat < 0.16) & (lum > 0.5)
vg = {g.index: g.name for g in o.vertex_groups}
tailw = np.array([sum(g.weight for g in v.groups if vg[g.group].startswith('Tail')) for v in me.vertices])
# wrist = where the glove cuff ends: farthest surface distance that is still red/white near the hand
glovecol = (red | white) & (geo < 0.45) & ~mouth
dw = np.percentile(geo[glovecol], 98.5) + 0.025; print('glove surface extent', round(float(dw), 3))
isglove = (geo < dw) & ~mouth


def smooth_mask(m, it=2):
    m = m.copy()
    for _ in range(it):
        cnt = np.zeros(nV); tot = np.zeros(nV); np.add.at(cnt, ed[:, 0], m[ed[:, 1]]); np.add.at(cnt, ed[:, 1], m[ed[:, 0]]); np.add.at(tot, ed[:, 0], 1); np.add.at(tot, ed[:, 1], 1)
        m = cnt / np.maximum(tot, 1) > 0.5
    return m


def split(mask, name, duplicate):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for p in me.polygons:
        p.select = all(mask[i] for i in p.vertices)
    for e in me.edges:
        e.select = False
    for v in me.vertices:
        v.select = False
    for p in me.polygons:
        if p.select:
            for i in p.vertices:
                me.vertices[i].select = True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE')
    if duplicate:
        bpy.ops.mesh.duplicate()
    bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    n = [x for x in bpy.context.selected_objects if x != o][0]; n.name = name; n.data.name = name
    if n.data.shape_keys:
        bpy.context.view_layer.objects.active = n; bpy.ops.object.shape_key_remove(all=True)
    return n


def shell(n, off, it, lam=0.5):
    """push out along normals and relax so the cloth hides muscle definition"""
    m = n.data; P = np.array([v.co[:] for v in m.vertices]); N = np.array([v.normal[:] for v in m.vertices])
    offv = off(P) if callable(off) else off
    E = np.array([e.vertices[:] for e in m.edges]); P0 = P.copy()
    bnd = np.zeros(len(P), bool)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(m)
    for e in bm.edges:
        if e.is_boundary:
            bnd[e.verts[0].index] = bnd[e.verts[1].index] = True
    bm.free()
    for _ in range(it):
        acc = np.zeros_like(P); cnt = np.zeros(len(P)); np.add.at(acc, E[:, 0], P[E[:, 1]]); np.add.at(acc, E[:, 1], P[E[:, 0]]); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1)
        P = P + lam * (acc / np.maximum(cnt, 1)[:, None] - P)
    # smoothing shrinks: keep the relaxed shape but never let it go below the body surface + offset
    d = ((P - P0) * N).sum(1); P = P + N * np.maximum(0, offv - d)[:, None] if not np.isscalar(offv) or True else P
    for i, v in enumerate(m.vertices):
        v.co = Vector(P[i])
    for p in m.polygons:
        p.use_smooth = True
    m.update()


def fabric(name, rgb, rough, tile=38.0, bump=0.35):
    T = 256; rng = np.random.default_rng(len(name)); yy, xx = np.mgrid[0:T, 0:T]
    h = 0.5 + 0.25 * np.sin(xx * 2 * np.pi * 32 / T) * np.sin(yy * 2 * np.pi * 32 / T) + rng.normal(0, 0.05, (T, T))
    gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    nm = np.stack([-gx * 2, -gy * 2, np.ones_like(h)], -1); nm /= np.linalg.norm(nm, axis=-1, keepdims=True)
    Image.fromarray(((nm * .5 + .5) * 255).astype(np.uint8)).save(W + name + '_nrm.png')
    c = np.array(rgb)[None, None] * (0.9 + 0.2 * h[..., None]); Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(W + name + '_col.png')
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = rough
    uvn = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (tile, tile, 1); nt.links.new(uvn.outputs['UV'], mp.inputs['Vector'])
    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = bpy.data.images.load(W + name + '_col.png'); nt.links.new(mp.outputs['Vector'], tc.inputs['Vector']); nt.links.new(tc.outputs['Color'], bs.inputs['Base Color'])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(W + name + '_nrm.png'); tn.image.colorspace_settings.name = 'Non-Color'; nt.links.new(mp.outputs['Vector'], tn.inputs['Vector'])
    nmn = nt.nodes.new('ShaderNodeNormalMap'); nmn.inputs['Strength'].default_value = bump; nt.links.new(tn.outputs['Color'], nmn.inputs['Color']); nt.links.new(nmn.outputs['Normal'], bs.inputs['Normal'])
    return m


def setmat(n, m):
    n.data.materials.clear(); n.data.materials.append(m)
    for p in n.data.polygons:
        p.material_index = 0


# ---- training top (compression tank): torso shell, clean plane cuts for hem / armholes; the mane sits over its top edge
navy = (vc[:, 2] > vc[:, 0] + 0.03) & (lum < 0.4)
boot = (lum < 0.16) & (co[:, 2] < 0.40)
armw = np.array([sum(g.weight for g in v.groups if vg[g.group].split('.')[0] in ('UpperArm', 'Forearm', 'Hand')) for v in me.vertices])
top = (co[:, 2] > 1.03) & (co[:, 2] < 1.56) & (armw < float(os.environ.get('ARMW', 0.45))) & (np.abs(co[:, 0]) < 0.36) & ~mouth & (co[:, 1] > -0.19)
# ---- training tights: every skin vertex of the legs, from inside the shorts down into the boots
legs = (co[:, 2] > 0.22) & (co[:, 2] < 0.80) & (geo > 0.5) & (tailw < 0.01) & ~navy & ~boot & ~((np.abs(co[:, 0]) < 0.07) & (co[:, 1] > 0.17))
legs = smooth_mask(legs, 1)
for _ in range(3):                                    # run the tights up under the shorts hem so no skin ring shows
    nb = np.zeros(nV, bool); nb[ed[:, 0]] |= legs[ed[:, 1]]; nb[ed[:, 1]] |= legs[ed[:, 0]]
    legs |= nb & (co[:, 2] > 0.55) & (co[:, 2] < 0.84) & (tailw < 0.01) & (geo > 0.5)
T = split(top, 'Lion_Top', True); P_ = split(legs, 'Lion_Pants', True)
Gl = split(isglove, 'Lion_Gloves', False)
import bmesh
bm = bmesh.new(); bm.from_mesh(T.data)
def cut(pco, pno):
    g = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=g, dist=1e-5, plane_co=pco, plane_no=Vector(pno).normalized(), clear_outer=True, clear_inner=False)
cut((0, 0, 1.075), (0, 0, -1))                       # hem, tucked behind the waistband
cut((0, 0, 1.50), (0, 0, 1))
for sg in (1, -1):
    cut((sg * 0.205, 0, 1.50), (sg * 1.0, 0, 0.30))  # armholes
bm.to_mesh(T.data); bm.free(); T.data.update()
shell(T, 0.007, 2, 0.35); setmat(T, fabric('top', (0.16, 0.17, 0.19), 0.8, bump=0.25))
shell(P_, 0.010, 1, 0.3); setmat(P_, fabric('pants', (0.016, 0.026, 0.062), 0.55, bump=0.25))
# ---- hand bands: the glove shape shrunk to fist size about the wrist, wrapped in white bands
bpy.ops.object.select_all(action='DESELECT'); Gl.select_set(True); bpy.context.view_layer.objects.active = Gl; bpy.ops.object.duplicate()
Wr = bpy.context.active_object; Wr.name = 'Lion_Wraps'; Wr.data.name = 'Lion_Wraps'
for S in 'LR':
    hb = arm.data.bones['Hand.' + S]; h0 = hb.head_local; ax = (hb.tail_local - h0).normalized(); sg = 1 if S == 'L' else -1
    vs = [v for v in Wr.data.vertices if v.co.x * sg > 0]
    top_t = max((v.co - h0).dot(ax) for v in vs); bot_t = min((v.co - h0).dot(ax) for v in vs)
    ring = [v.co for v in vs if (v.co - h0).dot(ax) < bot_t + 0.02]; rc = sum(ring, Vector()) / len(ring)
    for v in vs:
        t = (v.co - h0).dot(ax); u = min(1, max(0, (t - bot_t) / 0.07)); s = 0.90 + (0.66 - 0.90) * u * u * (3 - 2 * u)
        d = v.co - (h0 + ax * t); c = rc - (h0 + ax * ((rc - h0).dot(ax)))
        v.co = h0 + ax * (bot_t + (t - bot_t) * 0.70) + c + (d - c) * s
wm = bpy.data.materials.new('wraps'); wm.use_nodes = True; nt = wm.node_tree; wb = nt.nodes['Principled BSDF']; wb.inputs['Roughness'].default_value = .9
AW = '/home/user/alligator/ai/work/'
uvn = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (7, 7, 1); nt.links.new(uvn.outputs['UV'], mp.inputs['Vector'])
ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(AW + 'wrap_band.png'); nt.links.new(mp.outputs['Vector'], ti.inputs['Vector']); nt.links.new(ti.outputs['Color'], wb.inputs['Base Color'])
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(AW + 'wrap_nrm.png'); tn.image.colorspace_settings.name = 'Non-Color'; nt.links.new(mp.outputs['Vector'], tn.inputs['Vector'])
nm_ = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs['Color'], nm_.inputs['Color']); nt.links.new(nm_.outputs['Normal'], wb.inputs['Normal'])
setmat(Wr, wm)
for n in (T, P_, Gl, Wr):
    print(n.name, len(n.data.polygons), 'tris', 'parent', n.parent.name if n.parent else None, [m.type for m in n.modifiers])
print('body tris', len(me.polygons))
bpy.ops.wm.save_as_mainfile(filepath=W + 'outfit.blend')
