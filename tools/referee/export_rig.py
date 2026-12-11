"""Rigged GLB for the game (the referee): blender -b -P src/export_rig.py -- final.glb out.glb [max_faces] [tex_px]
final.glb (stage B output, Z-up, facing -Y) -> decimated, rigged (rig.py bones + weights), textured GLB: Y-up, facing +Z, metres."""
import bpy, sys, os
sys.path.insert(0, os.path.dirname(__file__))
import rig
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]; faces = int(a[2]) if len(a) > 2 else 40000; px = int(a[3]) if len(a) > 3 else 2048
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
body = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
for o in list(bpy.context.scene.objects):
    if o.type == 'MESH' and o is not body and len(o.data.vertices) < 50 and not o.name.startswith('spine_'): bpy.data.objects.remove(o)
# apply transforms so the mesh is in metres, Z up, before measuring
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
n = len(body.data.polygons)
if n > faces:
    m = body.modifiers.new('dec', 'DECIMATE'); m.ratio = faces / n; bpy.ops.object.modifier_apply(modifier='dec')
print('faces', n, '->', len(body.data.polygons))
for mat in body.data.materials:
    for nd in mat.node_tree.nodes:
        if nd.type == 'TEX_IMAGE' and nd.image and max(nd.image.size) > px: nd.image.scale(px, px)
J = rig.measure(body)
if os.environ.get('ARMSTRETCH'):   # lengthen the sleeves along each arm's axis (smooth from the armpit), then measure again
    import numpy as np
    f = float(os.environ['ARMSTRETCH']); me = body.data; P = np.array([v.co[:] for v in me.vertices])
    for s in (-1, 1):
        sh, hd = J[s]['sh'], J[s]['hd']; u = (hd - sh) / np.linalg.norm(hd - sh); L = np.linalg.norm(hd - sh)
        t = (P - sh) @ u; c = sh + np.clip(t, 0, L + 0.15)[:, None] * u; d = np.linalg.norm(P - c, axis=1)
        w = (np.sign(P[:, 0]) == s) * np.clip(t / 0.10, 0, 1) * np.clip((0.17 - d) / 0.05, 0, 1)
        P += u[None, :] * ((f - 1) * np.clip(t, 0, None) * w)[:, None]
        for k in ('el', 'wr', 'hd'): J[s][k] = J[s][k] + u * (f - 1) * max(0.0, (J[s][k] - sh) @ u)
    for v, q in zip(me.vertices, P): v.co = q
    me.update(); print('arms stretched', f)
for s in (-1, 1): print('side', s, {k: v.round(3).tolist() for k, v in J[s].items() if k != 'gaps'})
ao = rig.build(body, J); rig.attach_head_parts(ao, body)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', use_selection=True, export_skins=True, export_animations=False,
                          export_image_format='JPEG', export_yup=True, export_apply=False)
print('exported', out, os.path.getsize(out))
