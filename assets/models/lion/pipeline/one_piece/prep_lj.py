"""bpy: raw Hunyuan mesh -> v7 lion frame (Z up, front -Y, 2.0 m, head aligned), 'hi' (HI tris) + 'body' (TRIS, UV) ; bake pos/nrm/ao maps.
usage: prep_lj.py look raw.glb TRIS HI RES"""
import bpy, sys, numpy as np, trimesh, time
look, src, TRIS, HI, R = sys.argv[-5], sys.argv[-4], int(sys.argv[-3]), int(sys.argv[-2]), int(sys.argv[-1])
D = f'/home/user/lion/ai/lj/{look}/'
t0 = time.time()
m = trimesh.load(src, force='mesh', process=False)
V = np.asarray(m.vertices, float); F = np.asarray(m.faces)
V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
# keep the largest connected piece only
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
e_ = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
_, lab_ = connected_components(coo_matrix((np.ones(len(e_)), (e_[:, 0], e_[:, 1])), shape=(len(V), len(V))), directed=False)
keep = lab_ == np.bincount(lab_).argmax()
fk = keep[F].all(1); F = F[fk]; idx = -np.ones(len(V), int); idx[keep] = np.arange(keep.sum()); V = V[keep]; F = idx[F]
V[:, 2] -= V[:, 2].min(); V *= 2.0 / V[:, 2].max()
v7 = np.load('/home/user/lion/ai/lj/v7/lion_co.npy')
def headc(P):
    h = P[(P[:, 2] > 1.72) & (P[:, 2] < 1.95)]
    return np.array([0.5 * (np.percentile(h[:, 0], 2) + np.percentile(h[:, 0], 98)), np.percentile(h[:, 1], 3)])
d = headc(v7) - headc(V); V[:, 0] += d[0]; V[:, 1] += d[1]
print('shift', d.round(4), 'verts', len(V), 'faces', len(F))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
me = bpy.data.meshes.new('body'); me.from_pydata(V.tolist(), [], F.tolist()); me.update()
o = bpy.data.objects.new('body', me); sc.collection.objects.link(o)
bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
dd = o.modifiers.new('d', 'DECIMATE'); dd.ratio = min(1.0, HI / len(me.polygons)); bpy.ops.object.modifier_apply(modifier='d')
for p in me.polygons: p.use_smooth = True
hi = o.copy(); hi.data = me.copy(); hi.name = 'hi'; hi.data.name = 'hi'; sc.collection.objects.link(hi)
dd = o.modifiers.new('d', 'DECIMATE'); dd.ratio = TRIS / len(me.polygons); bpy.ops.object.modifier_apply(modifier='d')
print('hi', len(hi.data.polygons), 'lo', len(me.polygons), time.time() - t0)
np.savez(D + 'dense.npz', v=np.array([v.co[:] for v in hi.data.vertices], np.float32), f=np.array([p.vertices[:] for p in hi.data.polygons]))
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=0.003, area_weight=0.0); bpy.ops.object.mode_set(mode='OBJECT')
mat = bpy.data.materials.new('skin'); mat.use_nodes = True; me.materials.append(mat)
nt = mat.node_tree; nt.nodes.clear()
em = nt.nodes.new('ShaderNodeEmission'); out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0], out.inputs['Surface'])
tn = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tn
sc.render.bake.margin = 0; sc.render.bake.use_clear = False
res = {}
for key in ('pos', 'nrm'):
    for n in [n for n in nt.nodes if n.type in ('NEW_GEOMETRY', 'MAPPING')]: nt.nodes.remove(n)
    geo = nt.nodes.new('ShaderNodeNewGeometry'); mp = nt.nodes.new('ShaderNodeMapping'); mp.vector_type = 'POINT'
    if key == 'pos':
        mp.inputs['Location'].default_value = (0.5, 0.5, 0.0); mp.inputs['Scale'].default_value = (0.4, 0.4, 0.4)
    else:
        mp.inputs['Location'].default_value = (0.5, 0.5, 0.5); mp.inputs['Scale'].default_value = (0.5, 0.5, 0.5)
    nt.links.new(geo.outputs['Position' if key == 'pos' else 'Normal'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], em.inputs['Color'])
    img = bpy.data.images.new(key, R, R, alpha=True, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    buf = np.zeros((R * R, 4), np.float32); buf[:, :3] = -9; img.pixels.foreach_set(buf.ravel()); tn.image = img
    bpy.ops.object.bake(type='EMIT')
    px = np.empty(R * R * 4, np.float32); img.pixels.foreach_get(px); res[key] = px.reshape(R, R, 4)[..., :3].copy()
valid = res['pos'][..., 0] > -5
pos = (res['pos'] - np.array((0.5, 0.5, 0.0), np.float32)) / 0.4
nrm = (res['nrm'] - 0.5) / 0.5
aimg = bpy.data.images.new('ao', R // 2, R // 2, alpha=False, float_buffer=True); aimg.colorspace_settings.name = 'Non-Color'
tn.image = aimg; sc.cycles.samples = 16; sc.render.bake.margin = 8; bpy.ops.object.bake(type='AO')
px = np.empty((R // 2) ** 2 * 4, np.float32); aimg.pixels.foreach_get(px)
np.savez(D + 'maps.npz', pos=pos, nrm=nrm, valid=valid, ao=px.reshape(R // 2, R // 2, 4)[..., 0])
print('baked', valid.mean(), time.time() - t0)
bpy.ops.wm.save_as_mainfile(filepath=D + 'stage.blend')
