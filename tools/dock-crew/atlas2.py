"""bpy: the impostor cells of one worker in every crowd pose, for the game atlas (assets/dock-crew/crew.webp, dock-crew.js).
atlas2.py in.glb outdir [w=128] [spp=20]  -> outdir/<pose>_<k>.png for the 6 crowd poses, k = 0..4 (5..7 are mirrors).
Env CLEAN_TRUNK=z0,z1 also repaints small off-colour patches on the clothes between those heights.
Cell k is seen from the bearing k*45 deg in three.js space (0 = in front). Env FUR=1, EYES=x,z;x,z as in atlas.py."""
import bpy, sys, os, math
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import rig
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
src, outdir = a[0], a[1]; W = int(a[2]) if len(a) > 2 else 128; spp = int(a[3]) if len(a) > 3 else 20
SPAN = 2.1; POSES = os.environ.get('POSES', '').split(',') if os.environ.get('POSES') else ['idle', 'raise', 'clapA', 'clapB', 'pumpMid', 'cheer']; DIRS = range(5)
if os.environ.get('ONLY'): POSES = os.environ['ONLY'].split(','); DIRS = [int(k) for k in os.environ.get('ONLYK', '0,1,2,3,4').split(',')]  # 5..7 are mirrors of 3..1 (dock-crew.js)
os.makedirs(outdir, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = spp; sc.cycles.use_denoising = True
sc.render.resolution_x = W; sc.render.resolution_y = W * 2; sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.color_mode = 'RGBA'
bpy.ops.import_scene.gltf(filepath=src)
obs = [o for o in sc.objects if o.type == 'MESH']
lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
for o in obs:
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c); lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
H = hi.z - lo.z; ctr = (lo + hi) / 2
body = max(obs, key=lambda o: len(o.data.vertices))
from fur import add_fur, add_eyes
if os.environ.get('EYES'): add_eyes(body, [tuple(map(float, e.split(','))) for e in os.environ['EYES'].split(';')])
J = rig.measure(body); ao = rig.build(body, J); rig.attach_head_parts(ao, body)
print('arm texels cleaned', rig.clean_texture(body)); print('flank texels repainted', 0 if os.environ.get('NOFLANK') else rig.clean_flank(body, J))
if os.environ.get('CLEAN_TRUNK'): z0, z1 = map(float, os.environ['CLEAN_TRUNK'].split(',')); print('trunk texels cleaned', rig.clean_texture(body, z0, z1))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.16, 0.155, 0.15, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
tgt = bpy.data.objects.new('t', None); tgt.location = (ctr.x, ctr.y, lo.z + H * 0.62); sc.collection.objects.link(tgt)
def light(energy, col, size):
    d = bpy.data.lights.new('l%d' % len(bpy.data.lights), 'AREA'); d.energy = energy; d.color = col; d.size = size
    o = bpy.data.objects.new(d.name, d); sc.collection.objects.link(o)
    c = o.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'; return o
key, fill, rim = light(520, (1.0, 0.93, 0.84), 2.0), light(110, (0.85, 0.9, 1.0), 3.0), light(300, (1.0, 0.95, 0.9), 1.5)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = SPAN
def at(th, dist, z): return (ctr.x + math.sin(th) * dist, ctr.y - math.cos(th) * dist, z)
for p in POSES:
    if os.environ.get('SKIP_DONE') and all(os.path.exists(os.path.join(outdir, '%s_%d.png' % (p, k))) for k in DIRS): continue  # resume after a restart
    for o in [o for o in bpy.data.objects if o.name.endswith('_posed')]: bpy.data.objects.remove(o)
    body.hide_render = False; rig.pose(ao, p); pc, nk = rig.posed_copy(body, float(os.environ.get('MAXSTRETCH', 8)))
    if os.environ.get('FUR'): add_fur(pc, H)
    print('pose', p, 'cut faces', nk)
    for k in DIRS:
        th = k * math.pi / 4
        cam.location = at(th, 8, lo.z + SPAN / 2); cam.rotation_euler = (math.pi / 2, 0, th)
        key.location = at(th + math.radians(40), 3.2, lo.z + 3.0); fill.location = at(th - math.radians(60), 3.4, lo.z + 1.6); rim.location = at(th + math.pi, 3.0, lo.z + 2.6)
        sc.render.filepath = os.path.join(outdir, '%s_%d.png' % (p, k)); bpy.ops.render.render(write_still=True)
print('atlas cells', outdir)
