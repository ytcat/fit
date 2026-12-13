import bpy, numpy as np, sys
src, out = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
a=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; sc=bpy.context.scene; act=bpy.data.actions[0]; f0,f1=act.frame_range
names=[b.name for b in a.data.bones]; FPS=30; n=int((f1-f0)/sc.render.fps*FPS)
P=np.zeros((n,len(names),3)); R=np.zeros((n,len(names),3,3))
for i in range(n):
    f=f0+i*sc.render.fps/FPS; sc.frame_set(int(f),subframe=f-int(f))
    for j,nm in enumerate(names):
        m=a.matrix_world@a.pose.bones[nm].matrix; P[i,j]=m.translation; R[i,j]=np.array(m.to_3x3())
rest=np.array([np.array((a.matrix_world@b.matrix_local).to_3x3()) for b in a.data.bones]); restp=np.array([a.matrix_world@b.head_local for b in a.data.bones])
np.savez_compressed(out,P=P,R=R,names=names,rest=rest,restp=restp,fps=FPS); print('saved',out,P.shape)
