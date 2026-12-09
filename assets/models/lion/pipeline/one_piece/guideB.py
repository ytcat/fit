"""bpy: ortho front renders of the v7 lion per look (pose guide for the dressed reference pictures). usage: guide.py"""
import bpy, math
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='/home/user/lion/ai/work/anim.blend')
sc = bpy.context.scene
arm = bpy.data.objects['Armature']
if arm.animation_data: arm.animation_data.action = None
for t in (arm.animation_data.nla_tracks if arm.animation_data else []): t.mute = True
for pb in arm.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
import bmesh
_o = bpy.data.objects['Lion']; _gi = [g.index for g in _o.vertex_groups if g.name.startswith('Tail')]
_bm = bmesh.new(); _bm.from_mesh(_o.data); _dl = _bm.verts.layers.deform.verify()
_bmesh_del = [v for v in _bm.verts if sum(v[_dl].get(i, 0) for i in _gi) > 0.5]
bmesh.ops.delete(_bm, geom=_bmesh_del, context='VERTS'); _bm.to_mesh(_o.data); _bm.free(); print('tail verts removed', len(_bmesh_del))
LOOKS = {'ring': ['Lion', 'Lion_Arms', 'Lion_Shorts', 'Lion_Gloves'],
         'wraps': ['Lion', 'Lion_Arms', 'Lion_Hands', 'Lion_Bands', 'Lion_Pants'],
         'street': ['Lion', 'Lion_Hands', 'Lion_Hoodie', 'Lion_Jeans', 'Lion_Sneakers']}
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.3; cam.location = (0, 5, 1.0); cam.rotation_euler = (math.radians(90), 0, math.radians(180))
for n, e, rot in (('key', 3.0, (55, 0, -30)), ('fill', 1.2, (60, 0, 40)), ('rim', 1.5, (120, 0, 0))):
    L = bpy.data.objects.new(n, bpy.data.lights.new(n, 'SUN')); L.data.energy = e; L.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(L)
bpy.data.objects['key'].rotation_euler[2] = math.radians(150); bpy.data.objects['fill'].rotation_euler[2] = math.radians(-140)
sc.world = bpy.data.worlds.new('w') if sc.world is None else sc.world; sc.world.use_nodes = True
sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.6
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
for look, vis in LOOKS.items():
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = o.name not in vis
    sc.render.filepath = f'/home/user/lion/ai/lj/guideB_{look}.png'; bpy.ops.render.render(write_still=True); print('rendered', look)
