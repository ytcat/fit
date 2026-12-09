"""bpy: the 8 impostor cells of one worker for the game atlas (assets/dock-crew/crew.webp, dock-crew.js).
atlas.py in.glb outdir [w=192] [spp=24]  -> outdir/f0.png .. f7.png, transparent, orthographic, feet on the bottom edge.
Cell k is seen from the bearing k*45 deg in three.js space (x=sin, z=cos; 0 = in front, as dock-crew.js picks it).
Lights move with the camera so every cell is lit alike; the game tints the cards with the venue's lights. Env FUR=1, EYES=x,z;x,z."""
import bpy, sys, os, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
src, outdir = a[0], a[1]; W = int(a[2]) if len(a) > 2 else 192; spp = int(a[3]) if len(a) > 3 else 24
SPAN = 2.1  # model units covered by the cell's height (dock-crew.js HEIGHT is this in metres x 0.905)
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
print('bbox', tuple(round(v, 3) for v in lo), tuple(round(v, 3) for v in hi))
body = max(obs, key=lambda o: len(o.data.vertices))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
if os.environ.get('FUR'):
    from fur import add_fur; add_fur(body, H)
if os.environ.get('EYES'):
    from fur import add_eyes; add_eyes(body, [tuple(map(float, e.split(','))) for e in os.environ['EYES'].split(';')])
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
def at(th, dist, z):  # three.js bearing th -> Blender location (three x = Blender x, three z = -Blender y)
    return (ctr.x + math.sin(th) * dist, ctr.y - math.cos(th) * dist, z)
for k in range(8):
    th = k * math.pi / 4
    cam.location = at(th, 8, lo.z + SPAN / 2); cam.rotation_euler = (math.pi / 2, 0, th)
    key.location = at(th + math.radians(40), 3.2, lo.z + 3.0)
    fill.location = at(th - math.radians(60), 3.4, lo.z + 1.6)
    rim.location = at(th + math.pi, 3.0, lo.z + 2.6)
    sc.render.filepath = os.path.join(outdir, 'f%d.png' % k); bpy.ops.render.render(write_still=True)
print('atlas cells', outdir)
