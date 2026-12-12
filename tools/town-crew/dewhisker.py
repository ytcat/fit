"""bpy: cut whisker tufts (thin spikes the shape model grew from whiskers in the pictures) off the muzzle.
dewhisker.py in.glb out.glb z0 z1 d - in the band between top-z1*h and top-z0*h, vertices that a strong Laplacian smoothing moves
further than d (model units) are spikes: deleted with their faces. Ears sit above the band."""
import bpy, bmesh, sys, os, numpy as np
src, out, Z0, Z1, D = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = o.data
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bm.transform(o.matrix_world)
P = np.array([v.co[:] for v in bm.verts]); top = P[:, 2].max(); h = top - P[:, 2].min()
band = (P[:, 2] > top - Z1 * h) & (P[:, 2] < top - Z0 * h); idx = np.nonzero((P[:, 2] > top - (Z1 + .04) * h) & (P[:, 2] < top - max(Z0 - .03, 0) * h))[0]
nb = {i: [e.other_vert(bm.verts[i]).index for e in bm.verts[i].link_edges] for i in idx}
Q = P.copy()
for _ in range(40):
    R = Q.copy()
    for i in idx:
        if nb[i]: R[i] = Q[nb[i]].mean(0)
    Q = R
d = np.linalg.norm(P - Q, axis=1); kill = band & (d > D)
print('cut verts', int(kill.sum()), 'max move', round(float(d[idx].max()), 3), 'p90', round(float(np.percentile(d[idx], 90)), 3))
bm.transform(o.matrix_world.inverted()); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(kill)[0]], context='VERTS'); bm.to_mesh(me); bm.free()
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_apply=True)
print('exported', os.path.getsize(out) / 1e6, 'MB')
