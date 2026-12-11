"""bpy: AI mesh -> oriented, scaled, decimated, UV-unwrapped; bake position map. usage: prep2.py in.glb tris res"""
import bpy, sys, numpy as np, trimesh, time
import os; WD = os.environ['WD']
src, TRIS, R = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
t0 = time.time()
m = trimesh.load(src, force='mesh', process=False)
# drop degenerate / repeated faces first: one Hunyuan mesh (ewe) hung Blender's edit-mode conversion forever
m = trimesh.Trimesh(m.vertices, m.faces, process=True); m.update_faces(m.nondegenerate_faces()); m.update_faces(m.unique_faces()); m.remove_unreferenced_vertices()
V = np.asarray(m.vertices, float); F = np.asarray(m.faces)
# Hunyuan output: Y up, front = +Z.  Ours: Z up, front = -Y.
V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
V[:, 2] -= V[:, 2].min(); s = 2.0 / V[:, 2].max(); V *= s
V[:, 0] -= 0.5 * (np.percentile(V[:, 0], 1) + np.percentile(V[:, 0], 99)) * 0  # keep as generated
np.savez(WD + 'dense.npz', v=V.astype(np.float32), f=F)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
me = bpy.data.meshes.new('body'); me.from_pydata(V.tolist(), [], F.tolist()); me.update()
o = bpy.data.objects.new('body', me); sc.collection.objects.link(o)
bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
if len(me.polygons) > TRIS:
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = TRIS / len(me.polygons); bpy.ops.object.modifier_apply(modifier='d')
for p in me.polygons:
    p.use_smooth = True
print('tris', len(me.polygons), time.time() - t0)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=np.radians(72), island_margin=0.0015, area_weight=0.0); bpy.ops.object.mode_set(mode='OBJECT')
mat = bpy.data.materials.new('skin'); mat.use_nodes = True; me.materials.append(mat)
nt = mat.node_tree; nt.nodes.clear()
em = nt.nodes.new('ShaderNodeEmission'); out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0], out.inputs['Surface'])
tn = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tn
sc.render.bake.margin = 0; sc.render.bake.use_clear = False
res = {}
for key in ('pos', 'nrm'):
    for n in [n for n in nt.nodes if n.type in ('NEW_GEOMETRY', 'MAPPING')]:
        nt.nodes.remove(n)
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
tn.image = aimg; sc.cycles.samples = 12; sc.render.bake.margin = 8; bpy.ops.object.bake(type='AO')
px = np.empty((R // 2) ** 2 * 4, np.float32); aimg.pixels.foreach_get(px)
np.savez(WD + 'maps.npz', pos=pos, nrm=nrm, valid=valid, ao=px.reshape(R // 2, R // 2, 4)[..., 0])
print('baked', valid.mean(), time.time() - t0)
bpy.ops.wm.save_as_mainfile(filepath=WD + 'stage.blend')
