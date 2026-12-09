import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import rig
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(src)); sc = bpy.context.scene
ao = bpy.data.objects['rig']
sc.render.engine = 'CYCLES'; sc.cycles.samples = 8; sc.cycles.device = 'CPU'
sc.render.resolution_x = 160; sc.render.resolution_y = 320; sc.render.film_transparent = False
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.3, 0.3, 0.32, 1)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.1
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.8, 0.2, 0.5); sc.collection.objects.link(sun)
for p in ['idle', 'clapA', 'clapB', 'cheer']:
    rig.pose(ao, p); body = [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == ao and o.parent_type == 'OBJECT'][0]
    for o in [o for o in bpy.data.objects if o.name.endswith('_posed')]: bpy.data.objects.remove(o)
    body.hide_render = False; pc, nk = rig.posed_copy(body); print('pose', p, 'cut', nk)
    for k, th in ((0, 0), (2, math.pi / 2)):
        cam.location = (math.sin(th) * 8, -math.cos(th) * 8, 1.05); cam.rotation_euler = (math.pi / 2, 0, th)
        sc.render.filepath = os.path.join(out, f'{p}_{k}.png'); bpy.ops.render.render(write_still=True)
