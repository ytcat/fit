import bpy, sys, numpy as np, trimesh
from mathutils import Vector
m = trimesh.load(sys.argv[1], force='mesh'); V = np.asarray(m.vertices); V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); V[:, 2] -= V[:, 2].min(); V *= 2.0 / V[:, 2].max()
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
me = bpy.data.meshes.new('b'); me.from_pydata(V.tolist(), [], np.asarray(m.faces).tolist()); me.update()
for p in me.polygons: p.use_smooth = True
o = bpy.data.objects.new('b', me); sc.collection.objects.link(o)
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2])
