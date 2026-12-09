"""bpy: find yellowish texture spots on the face (where the eyes should go). spots.py in.glb -> prints x,z pairs"""
import bpy, sys, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=sys.argv[1])
o = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = o.data
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
W, H = img.size; px = np.empty(W*H*4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)[..., :3]
uv = me.uv_layers.active.data; vc = np.zeros((len(me.vertices), 3)); n = np.zeros(len(me.vertices))
for li, l in enumerate(me.loops):
    u, v = uv[li].uv; vc[l.vertex_index] += px[min(H-1, int(v*H)), min(W-1, int(u*W))]; n[l.vertex_index] += 1
vc /= np.maximum(n, 1)[:, None]; P = np.array([v.co[:] for v in me.vertices])
zt = P[:, 2].max(); face = (P[:, 2] > zt - 0.42) & (P[:, 2] < zt - 0.12) & (P[:, 1] < np.percentile(P[P[:,2] > zt-0.4, 1], 25))
y = face & (vc[:, 0] > 0.35) & (vc[:, 1] > 0.25) & (vc[:, 2] < 0.15)
for side in (-1, 1):
    m = y & (np.sign(P[:, 0] - np.median(P[face, 0])) == side)
    print('side', side, int(m.sum()), P[m].mean(0).round(4) if m.any() else '')
print('top', round(zt, 3))
