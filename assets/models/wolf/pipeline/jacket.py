"""bpy: cut the leather jacket out of a second AI mesh (generated from the jacket reference picture) and fit it over the wolf.
writes work/jacket_part.blend (object Wolf_Jacket, unskinned; dress2.py skins it) + work/jacket_col.png"""
import bpy, bmesh, numpy as np, trimesh, sys, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy import ndimage
W = '/home/user/wolf/ai/work/'; JW = '/home/user/wolf/jk/work/'
TRIS = int(os.environ.get('JTRIS', 34000)); HEM = float(os.environ.get('HEM', 1.02))
m = trimesh.load(JW + 'jacket_raw.glb', force='mesh', process=False)
V = np.asarray(m.vertices, float); F = np.asarray(m.faces)
V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); V[:, 2] -= V[:, 2].min(); V *= 2.0 / V[:, 2].max()
# the wolf body, as rigged (rest pose)
bpy.ops.wm.open_mainfile(filepath=W + 'rig.blend')
o = bpy.data.objects['Wolf']; me = o.data; arm = bpy.data.objects['Armature']
B = np.array([v.co[:] for v in me.vertices]); BF = [list(p.vertices) for p in me.polygons]
names = [g.name for g in o.vertex_groups]
wsum = lambda *bases: np.array([sum(g.weight for g in v.groups if names[g.group].split('.')[0] in bases) for v in me.vertices])
headw = wsum('Head', 'Jaw'); handw = wsum('Hand'); neckw = wsum('Neck')
# align: same height already; centre the legs and the torso depth on the wolf's
def cen(P, z0, z1, a):
    s = P[(P[:, 2] > z0) & (P[:, 2] < z1)][:, a]; return 0.5 * (np.percentile(s, 2) + np.percentile(s, 98))
V[:, 0] += cen(B, 0.3, 0.9, 0) - cen(V, 0.3, 0.9, 0); V[:, 1] += cen(B, 0.4, 0.9, 1) - cen(V, 0.4, 0.9, 1)
print('aligned; jacket-mesh bbox', V.min(0).round(3), V.max(0).round(3), 'wolf', B.min(0).round(3), B.max(0).round(3))
np.savez(JW + 'aligned.npz', v=V.astype(np.float32), f=F)
bvh = BVHTree.FromPolygons([tuple(p) for p in B], BF)
from scipy.spatial import cKDTree
kd = cKDTree(B); _, nn = kd.query(V)
d = np.zeros(len(V))
for i in range(len(V)):
    loc, nor, idx, dist = bvh.find_nearest(Vector(V[i]))
    d[i] = (Vector(V[i]) - loc).dot(nor) if loc is not None else 0.0
np.save(JW + 'dist.npy', d)
x = np.abs(V[:, 0]); z = V[:, 2]
print('dist percentiles torso', np.percentile(d[(z > 1.05) & (z < 1.5)], [5, 25, 50, 75, 95]).round(4))

# ---------- which vertices of the second mesh are the jacket
bn = {n: i for i, n in enumerate(names)}
def wvec(*bases):
    out = np.zeros(len(B))
    for v in me.vertices:
        out[v.index] = sum(g.weight for g in v.groups if names[g.group].split('.')[0] in bases)
    return out
armB = wvec('UpperArm', 'Forearm', 'Hand'); headB = wvec('Head', 'Jaw'); shB = wvec('Shoulder')
isarm = (armB[nn] > 0.5) & (x > 0.24); ishead = headB[nn] > 0.5
y = V[:, 1]
# sleeves end at the cuff: a plane across each wrist
sleeve = np.zeros(len(V), bool)
for S, sg in (('L', 1), ('R', -1)):
    fb = arm.data.bones['Forearm.' + S]; f = np.array((fb.tail_local - fb.head_local).normalized()[:]); wr = np.array(fb.tail_local[:])
    sleeve |= isarm & (V[:, 0] * sg > 0) & (((V - wr) @ f) < float(os.environ.get('CUFF', 0.035)))
# torso: outermost shell seen from the body axis; what lies behind it near the centre front is the opening (top, chain, neck)
C0 = np.array((0.0, 0.045)); tor = ~isarm & (z > HEM - 0.02) & (z < 1.70)
th = np.arctan2(V[:, 0] - C0[0], -(V[:, 1] - C0[1])); r = np.linalg.norm(V[:, :2] - C0, axis=1)
NT, NZ = 240, 76; ti = ((th + np.pi) / (2 * np.pi) * NT).astype(int) % NT; zi = np.clip(((z - (HEM - 0.03)) / 0.01).astype(int), 0, NZ - 1)
R = np.zeros((NZ, NT)); np.maximum.at(R, (zi[tor], ti[tor]), r[tor])
Rw = ndimage.maximum_filter(R, size=(3, 2 * int(NT * 28 / 360) + 1), mode=('nearest', 'wrap'))
inside = tor & (r < Rw[zi, ti] - 0.02) & (y < 0.10)
E = m.edges_unique
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
cand = inside | (ishead & (z > 1.5)) | (tor & (z > 1.665))
sel = cand[E[:, 0]] & cand[E[:, 1]]
G = sp.coo_matrix((np.ones(sel.sum()), (E[sel, 0], E[sel, 1])), shape=(len(V), len(V)))
nc, lab = connected_components(G, directed=False)
seed = np.argmin(np.where(cand, (V[:, 0]) ** 2 + (z - 1.30) ** 2 + (y > 0) * 9, 9))
opening = cand & (lab == lab[seed]); print('opening verts', int(opening.sum()), 'seed', V[seed].round(3))
jk = (sleeve | (tor & ~opening & (z > HEM) & (z < 1.69))) & ~(ishead & ~sleeve & (z > 1.60) & (np.abs(V[:, 0]) < 0.10))
# keep the biggest connected piece
sel = jk[E[:, 0]] & jk[E[:, 1]]
G = sp.coo_matrix((np.ones(sel.sum()), (E[sel, 0], E[sel, 1])), shape=(len(V), len(V))); nc, lab = connected_components(G, directed=False)
cnt = np.bincount(lab[jk]); jk &= lab == np.argmax(cnt); print('jacket verts', int(jk.sum()), 'of', len(V))
fk = jk[F].all(1); idx = np.full(len(V), -1); idx[jk] = np.arange(jk.sum()); JV = V[jk]; JF = idx[F[fk]]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
jm = bpy.data.meshes.new('Wolf_Jacket'); jm.from_pydata(JV.tolist(), [], JF.tolist()); jm.update()
J = bpy.data.objects.new('Wolf_Jacket', jm); sc.collection.objects.link(J); bpy.context.view_layer.objects.active = J; J.select_set(True)
bm = bmesh.new(); bm.from_mesh(jm)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, HEM + 0.004), plane_no=(0, 0, -1), clear_outer=True)
bm.to_mesh(jm); bm.free()
dmod = J.modifiers.new('d', 'DECIMATE'); dmod.ratio = TRIS / max(1, len(jm.polygons)); bpy.ops.object.modifier_apply(modifier='d')
# never closer to the wolf (body, arms) than 7 mm
P = np.array([v.co[:] for v in jm.vertices]); moved = 0
for it in range(3):
    for i, v in enumerate(jm.vertices):
        loc, nor, k, dist = bvh.find_nearest(v.co)
        dd = (v.co - loc).dot(nor)
        if dd < 0.007:
            v.co = v.co + nor * (0.007 - dd); moved += 1
print('pushed out', moved)
for p in jm.polygons:
    p.use_smooth = True
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=0.003); bpy.ops.object.mode_set(mode='OBJECT')
# ---------- texture: the reference picture on everything that faces the front, plain leather elsewhere
R_ = 2048; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
mat = bpy.data.materials.new('jacket'); mat.use_nodes = True; jm.materials.append(mat); nt = mat.node_tree; nt.nodes.clear()
em = nt.nodes.new('ShaderNodeEmission'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0], outn.inputs['Surface'])
geo = nt.nodes.new('ShaderNodeNewGeometry'); tn = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tn
sc.render.bake.margin = 0; sc.render.bake.use_clear = True
maps = {}
for key, sock in (('pos', 'Position'), ('nrm', 'Normal')):
    img = bpy.data.images.new(key, R_, R_, alpha=True, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; tn.image = img
    for l in list(nt.links):
        if l.to_node == em:
            nt.links.remove(l)
    nt.links.new(geo.outputs[sock], em.inputs['Color'])
    bpy.ops.object.bake(type='EMIT'); a = np.empty(R_ * R_ * 4, np.float32); img.pixels.foreach_get(a); maps[key] = a.reshape(R_, R_, 4)
pos = maps['pos'][..., :3]; valid = maps['pos'][..., 3] > 0.5; nrm = maps['nrm'][..., :3]
ph = np.asarray(Image.open(JW + 'front.png').convert('RGBA')).astype(np.float32) / 255; al = ph[..., 3] > 0.5
ys, xs = np.nonzero(al); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
px = x0 + (pos[..., 0] - V[:, 0].min()) / (V[:, 0].max() - V[:, 0].min()) * (x1 - x0); py = y1 - pos[..., 2] / 2.0 * (y1 - y0)
from scipy.ndimage import map_coordinates
samp = np.stack([map_coordinates(ph[..., c], [py, px], order=1, mode='nearest') for c in range(3)], -1)
ss = lambda t, a, b: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
wf = ss(-nrm[..., 1], 0.12, 0.45)[..., None]
rng = np.random.default_rng(2); grain = ndimage.gaussian_filter(rng.random((R_, R_)).astype(np.float32), 1.2); grain = (grain - grain.mean()) / grain.std()
lea = np.array((0.060, 0.058, 0.060), np.float32)[None, None] * (1 + 0.10 * grain[..., None]) * (0.85 + 0.3 * ss(nrm[..., 2], -0.5, 0.8)[..., None])
col = samp * wf + lea * (1 - wf)
_i = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True); col = col[_i[0], _i[1]]
Image.fromarray((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)[::-1]).save(W + 'jacket_col.png')
nt.nodes.clear(); bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], outn.inputs['Surface'])
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = bpy.data.images.load(W + 'jacket_col.png'); nt.links.new(tc.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.42
mat.use_backface_culling = False
bpy.ops.wm.save_as_mainfile(filepath=W + 'jacket_part.blend'); print('jacket saved', len(jm.polygons), 'tris')
