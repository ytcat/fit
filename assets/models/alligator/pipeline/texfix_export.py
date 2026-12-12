import bpy, numpy as np
W='/home/user/alligator/ai/work/'
bpy.ops.wm.open_mainfile(filepath=W+'rig.blend')
o=bpy.data.objects['Alligator']; me=o.data; me.calc_loop_triangles()
names=[g.name for g in o.vertex_groups]
P=np.array([v.co[:] for v in me.vertices],np.float32)
Wt=np.zeros((len(me.vertices),len(names)),np.float32)
for v in me.vertices:
    for g in v.groups: Wt[v.index,g.group]=g.weight
uv=me.uv_layers.active.data
mi=[m.name for m in me.materials]
T=[];U=[]
for t in me.loop_triangles:
    if mi[t.material_index]!='alligator': continue
    T.append(t.vertices[:]); U.append([uv[l].uv[:] for l in t.loops])
arm=bpy.data.objects['Armature']
B={b.name:(b.head_local[:],b.tail_local[:]) for b in arm.data.bones}
np.savez(W+'texfix.npz',P=P,Wt=Wt,T=np.array(T),U=np.array(U,np.float32),names=np.array(names),bn=np.array(list(B)),bh=np.array([B[k][0] for k in B]),bt=np.array([B[k][1] for k in B]))
print('tris',len(T),'mats',mi)
