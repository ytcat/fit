import bpy,sys,numpy as np
src,tex,out=sys.argv[1:4]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
im=next(i for i in bpy.data.images if i.colorspace_settings.name!='Non-Color')
new=bpy.data.images.load(tex); W,H=im.size; assert tuple(new.size)==(W,H)
px=np.empty(W*H*4,np.float32); new.pixels.foreach_get(px); im.pixels.foreach_set(px); im.pack()
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB'); print('exported')
