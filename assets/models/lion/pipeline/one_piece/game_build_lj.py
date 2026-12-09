# Game build: decimate anim.blend meshes, transfer shape keys, downscale textures, export wolf_jacket_game.glb
import bpy, bmesh, numpy as np, os, sys
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
look = sys.argv[-1]; W = f'/home/user/lion/ai/lj/{look}/'
OUT = os.environ.get('OUT', f'/home/user/fit/assets/models/lion/lion_{look}_game.glb')
bpy.ops.wm.open_mainfile(filepath=W + 'asm.blend')
_nl = len(bpy.data.objects['Lion'].data.polygons)
RATIO = {'Lion': min(1.0, float(os.environ.get('HEADTRIS', 14000)) / _nl), 'Lion_Gloves': 0.6}
RATIO = {k: v for k, v in RATIO.items() if k in bpy.data.objects}
IMG = {'head_col': 2048, 'head_nrm': 1024, 'head_orm': 1024, 'body_nrm': 1024, 'col.png': 2048, 'orm.png.001': 1024, 'gloves_col.png': 1024}
for ob in list(bpy.data.objects):
    if ob.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(ob)
sys.path.insert(0, '/home/user/lion/ai/lj'); import fix_hands_jaw as FX
if 'Lion_Hands' in bpy.data.objects: FX.smooth_finger_weights(bpy.data.objects['Armature'], bpy.data.objects['Lion_Hands'])
FX.blend_jaw_seam(bpy.data.objects['Lion'], bpy.data.images['head_col'], bpy.data.images['head_orm'], bpy.data.images['head_nrm'])
FX.blend_chin(bpy.data.objects['Lion'], bpy.data.images['head_col'], bpy.data.images['head_orm'], img_nrm=bpy.data.images['head_nrm'])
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
for im in bpy.data.images:
    if im.users and im.size[0] > 1024 and im.name not in IMG: im.scale(1024, 1024); print('scaled', im.name, 1024)
# warm the fur to the game lion's golden tan (same gain on head, hands and body so the seams match)
GAIN = np.array((1.20, 1.33, 1.40), np.float32)
for im in bpy.data.images:
    if not im.users or im.colorspace_settings.name == 'Non-Color' or not (im.name.startswith('col.png') or im.name in ('head_col', 'handfur.png') or 'col_g2' in im.name): continue
    px = np.asarray(im.pixels[:], np.float32).reshape(-1, 4); c = px[:, :3]
    wm = np.clip((c[:, 0] - c[:, 2] - 0.04) / 0.08, 0, 1) * np.clip((c.max(1) - 0.10) / 0.1, 0, 1)
    px[:, :3] = np.clip(c * (1 + wm[:, None] * (GAIN - 1)[None]), 0, 1); im.pixels.foreach_set(px.ravel()); print('warmed', im.name)
# bare fists: the dark pad material shows as ragged patches where the curled fingers meet -> fur-toned pads
if 'lion_palm' in bpy.data.materials:
    for n in bpy.data.materials['lion_palm'].node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED': n.inputs['Base Color'].default_value = (0.42, 0.20, 0.07, 1)
# claws poke through the curled fingers as dark shards -> retracted (removed), as on a real lion
if 'Lion_Hands' in bpy.data.objects:
    ho = bpy.data.objects['Lion_Hands']; ci = [i for i, m in enumerate(ho.data.materials) if m and m.name == 'wolf_claw']
    if ci:
        bm_ = bmesh.new(); bm_.from_mesh(ho.data)
        bmesh.ops.delete(bm_, geom=[f for f in bm_.faces if f.material_index in ci], context='FACES')
        bmesh.ops.delete(bm_, geom=[v for v in bm_.verts if not v.link_faces], context='VERTS')
        bm_.to_mesh(ho.data); bm_.free(); print('claws removed')
# street: the bare v7 mitten fans open into strips in a fist; the wrap shell, in the hand's own fur, closes it into a solid fist
if look == 'street' and 'Lion_Bands' in bpy.data.objects and 'Lion_Hands' in bpy.data.objects:
    bo = bpy.data.objects['Lion_Bands']; bo.name = 'Lion_Fist'
    hm = bpy.data.objects['Lion_Hands'].data.materials[0]
    for i in range(len(bo.data.materials)): bo.data.materials[i] = hm
    print('street fist shell in fur')
# game scale: the game's own lion stands 2.24 m (bbox), this one 2.02 m -> 2.24 m
SCALE = float(os.environ.get('SCALE', 1.105))
bpy.data.objects['Armature'].scale = (SCALE,) * 3
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='JPEG', export_image_quality=int(os.environ.get('Q', 82)), export_yup=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_morph=True, export_morph_normal=False, export_skins=True, export_frame_range=False, export_force_sampling=True,
                          export_tangents=False)
print('exported', OUT, os.path.getsize(OUT) / 1e6, 'MB')
bpy.ops.wm.save_as_mainfile(filepath=W + 'game.blend')
