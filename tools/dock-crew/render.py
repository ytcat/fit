"""bpy: Cycles stills of a worker GLB. render.py in.glb outdir [res] [spp]  -> S01 front-3/4, S02 side, S03 back, S04 face close"""
import bpy, sys, os, math
from mathutils import Vector
src, outdir = sys.argv[sys.argv.index('--') + 1:][:2] if '--' in sys.argv else sys.argv[1:3]
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
res = int(a[2]) if len(a) > 2 else 640; spp = int(a[3]) if len(a) > 3 else 48
os.makedirs(outdir, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = spp; sc.cycles.use_denoising = True
sc.render.resolution_x = res; sc.render.resolution_y = int(res * 1.25); sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'Medium High Contrast' if os.environ.get('LOOK') else 'None'
bpy.ops.import_scene.gltf(filepath=src)
obs = [o for o in sc.objects if o.type == 'MESH']
lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
for o in obs:
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c); lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
H = hi.z - lo.z; ctr = (lo + hi) / 2
if os.environ.get('FUR'):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from fur import add_fur
    add_fur(max(obs, key=lambda o: len(o.data.vertices)), H)
if os.environ.get('EYES'):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from fur import add_eyes
    add_eyes(max(obs, key=lambda o: len(o.data.vertices)), [tuple(map(float, e.split(','))) for e in os.environ['EYES'].split(';')])
# floor: dock concrete
bpy.ops.mesh.primitive_plane_add(size=30, location=(ctr.x, ctr.y, lo.z)); fl = bpy.context.object
m = bpy.data.materials.new('floor'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.22, 0.21, 0.2, 1); b.inputs['Roughness'].default_value = 0.85; fl.data.materials.append(m)
# world: dim warm hangar
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.05, 0.055, 0.07, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
def light(kind, loc, energy, col, size=1.0):
    d = bpy.data.lights.new(kind + str(loc), kind); d.energy = energy; d.color = col
    if kind == 'AREA': d.size = size
    o = bpy.data.objects.new(d.name, d); o.location = loc; sc.collection.objects.link(o)
    c = o.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
tgt = bpy.data.objects.new('t', None); tgt.location = (ctr.x, ctr.y, lo.z + H * 0.6); sc.collection.objects.link(tgt)
light('AREA', (ctr.x + 2.2, ctr.y - 3.0, lo.z + 3.4), 600, (1.0, 0.86, 0.68), 2.0)    # work lamp, warm key
light('AREA', (ctr.x - 3.0, ctr.y - 1.5, lo.z + 1.8), 260, (0.75, 0.85, 1.0), 3.0)    # cool fill
light('AREA', (ctr.x - 0.5, ctr.y + 3.0, lo.z + 2.8), 500, (1.0, 0.9, 0.8), 1.5)      # rim
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cc = cam.constraints.new('TRACK_TO'); cc.track_axis = 'TRACK_NEGATIVE_Z'; cc.up_axis = 'UP_Y'
look = bpy.data.objects.new('look', None); sc.collection.objects.link(look); cc.target = look
shots = {'S01': (-25, 4.2, 0.55, 0.5, 50), 'S02': (-90, 4.2, 0.55, 0.5, 50), 'S03': (180, 4.2, 0.55, 0.5, 50), 'S04': (-20, 1.3, 0.9, 0.9, 50)}
for name, (az, dist, ch, lh, lens) in shots.items():
    if os.environ.get('SHOTS') and name not in os.environ['SHOTS'].split(','): continue
    r = math.radians(az); cam.data.lens = lens
    cam.location = (ctr.x + math.sin(r) * dist * H / 2, ctr.y - math.cos(r) * dist * H / 2, lo.z + H * ch)
    look.location = (ctr.x, ctr.y, lo.z + H * lh)
    sc.render.filepath = os.path.join(outdir, name + '.png'); bpy.ops.render.render(write_still=True)
print('rendered', outdir)
