# Game build: decimate anim.blend meshes, transfer shape keys, downscale textures, export wolf_jacket_game.glb
import bpy, bmesh, numpy as np, os, sys
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
W = '/home/user/wolf/ai/jk/'
OUT = os.environ.get('OUT', W + 'out/wolf_jacket_game.glb')
bpy.ops.wm.open_mainfile(filepath=W + 'anim.blend')
RATIO = {'Wolf': float(os.environ.get('RW', 0.30)), 'Wolf_Chain': 0.14, 'Wolf_Gloves': 0.33, 'Wolf_FurCards': 1.0, 'Wolf_Tail': 1.0}
IMG = {'col10.png': 2048, 'col_h10.png': 2048, 'nrm9.png': 1024, 'nrm_h10.png': 1024, 'orm.png': 1024, 'orm_h10.png': 1024, 'glove_nrm11.png': 1024, 'furcard.png': 512}
for ob in list(bpy.data.objects):
    if ob.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(ob)
dg = bpy.context.evaluated_depsgraph_get()
for name, r in RATIO.items():
    ob = bpy.data.objects[name]; me = ob.data
    if r >= 1: continue
    keys = None
    if me.shape_keys:
        kbs = me.shape_keys.key_blocks
        n = len(me.vertices); base = np.zeros(n * 3)
        kbs[0].data.foreach_get('co', base); base = base.reshape(-1, 3)
        keys = []
        for kb in kbs[1:]:
            a = np.zeros(n * 3); kb.data.foreach_get('co', a)
            keys.append((kb.name, kb.slider_min, kb.slider_max, kb.relative_key.name, a.reshape(-1, 3) - base))
        # keep the shape-key action / NLA on the Key datablock
        kad = me.shape_keys.animation_data
        nla = [(t.name, t.mute, [(s.name, s.frame_start, s.action) for s in t.strips]) for t in kad.nla_tracks] if kad else []
        tris = [tuple(lt.vertices) for lt in me.loop_triangles] if me.loop_triangles else None
        me.calc_loop_triangles(); tris = np.array([tuple(lt.vertices) for lt in me.loop_triangles])
        bvh = BVHTree.FromPolygons([tuple(v) for v in base], [tuple(t) for t in tris])
        ob.shape_key_clear()
    arm_mods = [m for m in ob.modifiers if m.type == 'ARMATURE']
    for m in arm_mods: m.show_viewport = False
    d = ob.modifiers.new('dec', 'DECIMATE'); d.ratio = r; d.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_move_to_index(modifier='dec', index=0)
    bpy.ops.object.modifier_apply(modifier='dec')
    for m in arm_mods: m.show_viewport = True
    me = ob.data
    if keys:
        nv = len(me.vertices); co = np.zeros(nv * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        delta = [np.zeros((nv, 3)) for _ in keys]
        from mathutils import Vector
        for i in range(nv):
            loc, nrm, fi, dist = bvh.find_nearest(Vector(co[i]))
            t = tris[fi]; a, b, c = (Vector(base[t[0]]), Vector(base[t[1]]), Vector(base[t[2]]))
            # barycentric weights
            v0, v1, v2 = b - a, c - a, loc - a
            d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
            den = d00 * d11 - d01 * d01 or 1e-12
            wv = (d11 * d20 - d01 * d21) / den; ww = (d00 * d21 - d01 * d20) / den; wu = 1 - wv - ww
            for k, kk in enumerate(keys):
                dd = kk[4]; delta[k][i] = wu * dd[t[0]] + wv * dd[t[1]] + ww * dd[t[2]]
        ob.shape_key_add(name='Basis', from_mix=False)
        for k, kk in enumerate(keys):
            kb = ob.shape_key_add(name=kk[0], from_mix=False); kb.slider_min, kb.slider_max = kk[1], kk[2]
            kb.data.foreach_set('co', (co + delta[k]).ravel())
        sk = me.shape_keys; sk.animation_data_create()
        for tn, mute, strips in nla:
            t = sk.animation_data.nla_tracks.new(); t.name = tn
            for sn, fs, act in strips: t.strips.new(sn, int(fs), act)
            t.mute = mute
    me.calc_loop_triangles(); print(name, 'tris', len(me.loop_triangles))
tot = sum(len(o.data.loop_triangles) for o in bpy.data.objects if o.type == 'MESH' and (o.data.calc_loop_triangles() or True))
print('TOTAL tris', tot)
for im in bpy.data.images:
    s = IMG.get(im.name)
    if s and im.size[0] > s:
        im.scale(s, s)
        print('scaled', im.name, s)
bpy.data.objects.remove(bpy.data.objects['Wolf_FurCards'])
sys.path.insert(0, W); import game_tone
game_tone.run(bpy.data.objects['Wolf'].data, {n: bpy.data.images[n] for n in ('col_h10.png', 'col10.png', 'orm.png', 'handfur.png')})
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='JPEG', export_image_quality=int(os.environ.get('Q', 82)), export_yup=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_morph=True, export_morph_normal=False, export_skins=True, export_frame_range=False, export_force_sampling=True,
                          export_tangents=False)
print('exported', OUT, os.path.getsize(OUT) / 1e6, 'MB')
bpy.ops.wm.save_as_mainfile(filepath=W + 'game.blend')
