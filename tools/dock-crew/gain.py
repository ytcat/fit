"""bpy: brighten a worker's whole texture. gain.py in.glb out.glb factor"""
import bpy, sys, os, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=sys.argv[1])
o = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = o.data
img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name != 'Non-Color')
px = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4)
px[:, :3] = np.clip(px[:, :3] * float(sys.argv[3]), 0, 1); img.pixels.foreach_set(px.ravel()); img.pack()
bpy.ops.export_scene.gltf(filepath=os.path.abspath(sys.argv[2]), export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_apply=True)
print('exported', os.path.getsize(sys.argv[2]) / 1e6, 'MB')
