"""bpy: heavy anthropomorphic rhino referee mannequin, A-pose, rendered front / right / back.
ref3_guide.py -- outdir [res=768] [bg=ffffff]      front = -y (as the pipeline).
ONE metaball surface for the whole body (no separate upper / lower pieces): head, neck, torso, arms and legs blend smoothly;
the clothes are coloured onto that one surface by region (shirt, flush belt, trousers, skin on head and hands).
Landmarks (m) for a 2.15 m figure: shoulders 1.60, chest 1.45, waist/belt 1.17, crotch 0.93, knees 0.53, ankles 0.12."""
import bpy, sys, os, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; out = a[0]; res = int(a[1]) if len(a) > 1 else 768; bg = a[2] if len(a) > 2 else 'ffffff'
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def mat(name, rgb, rough=.6, bump=0.0, scale=40.0, kind='NOISE'):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[c ** 2.2 for c in rgb], 1); b.inputs['Roughness'].default_value = rough
    if bump:   # surface detail so the picture model sees skin folds / cloth, not a smooth toy
        tx = nt.nodes.new('ShaderNodeTexVoronoi' if kind == 'VORONOI' else 'ShaderNodeTexNoise'); tx.inputs['Scale'].default_value = scale
        if kind != 'VORONOI': tx.inputs['Detail'].default_value = 8
        bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = bump
        nt.links.new(tx.outputs[0 if kind != 'VORONOI' else 'Distance'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
    return m
SK, SH, PA, BK, HORN = mat('skin', (.50, .49, .47), .85, .55, 28, 'VORONOI'), mat('shirt', (.88, .88, .86), .75, .7, 3.2), mat('pants', (.10, .10, .12), .6, .15, 9), mat('black', (.04, .04, .045), .35), mat('horn', (.62, .58, .52), .55, .3, 60)
mb = bpy.data.metaballs.new('Body'); mb.resolution = .02; mb.render_resolution = .02; mb.threshold = .6
body = bpy.data.objects.new('Body', mb); sc.collection.objects.link(body); mb.materials.append(SK)
def ball(p, r, s=(1, 1, 1), st=2.0):
    e = mb.elements.new(); e.type = 'ELLIPSOID'; e.co = Vector(p); e.radius = r; e.size_x, e.size_y, e.size_z = s; e.stiffness = st
def chain(a, b, ra, rb, n=9):
    for i in range(n):
        t = i / (n - 1); ball(Vector(a).lerp(Vector(b), t), ra + (rb - ra) * t)
# torso: barrel chest, belly, broad shoulders, hips - one continuous mass
ball((0, .01, 1.46), .5, (1.0, .86, .62)); ball((0, -.05, 1.26), .48, (.95, .90, .55)); ball((0, -.03, 1.12), .45, (.93, .82, .45))
ball((0, .02, 1.00), .44, (.95, .80, .45))
ball((0, -.16, 1.24), .40, (.85, 1.0, .62)); ball((0, -.10, 1.44), .38, (.9, .95, .55))   # belly + chest depth so the profile matches the front bulk
for s in (-1, 1): ball((s * .40, .02, 1.60), .24); ball((s * .26, .0, 1.66), .24, (1, .9, .7))
# neck + head: thick neck carried forward into a long, low wedge head
ball((0, -.04, 1.74), .32, (1, 1.05, .8)); ball((0, -.12, 1.90), .26, (.92, 1.1, .85))
ball((0, -.30, 1.84), .22, (.85, 1.15, .85)); ball((0, -.50, 1.77), .17, (.88, 1, .85)); ball((0, -.63, 1.72), .12, (1.05, .9, .85))
ball((0, -.06, 2.02), .17, (1.05, 1, .7))
for s in (-1, 1): ball((s * .12, -.42, 1.72), .10)
# arms (A-pose ~40 deg) and hands; legs
for s in (-1, 1):
    sh, el, wr = Vector((s * .46, .02, 1.59)), Vector((s * .68, .0, 1.29)), Vector((s * .84, -.04, 1.03))
    chain(sh, el, .20, .17); chain(el, wr, .17, .14)
    hd = wr + Vector((s * .04, -.02, -.10)); ball(hd, .10, (1, .75, 1.0))
    for f in (-1, 0, 1): chain(hd + Vector((s * .01, -.035 * f, -.05)), hd + Vector((s * .03, -.04 * f, -.15)), .045, .038, 4)   # thick fingers
    chain(hd + Vector((-s * .02, -.07, -.02)), hd + Vector((-s * .03, -.10, -.08)), .04, .034, 3)                                # thumb
    chain((s * .20, .02, .98), (s * .21, .0, .53), .22, .175); chain((s * .21, .0, .53), (s * .21, .02, .14), .175, .135)
bpy.context.view_layer.objects.active = body; body.select_set(True); bpy.ops.object.convert(target='MESH')
body = bpy.context.view_layer.objects.active; me = body.data
for m in (SH, PA, BK): me.materials.append(m)   # 0 skin, 1 shirt, 2 trousers, 3 belt
for p in me.polygons:
    c = p.center; ax = abs(c.x); neck = math.hypot(c.x, (c.y + .06) / 1.1) < .30
    if c.z > 1.69 and (neck or c.y < -.20): k = 0                                     # neck and head (above the collar)
    elif ax > .84 and c.z < 1.10: k = 0                               # hands past the cuffs
    elif 1.14 < c.z <= 1.20 and ax < .52: k = 3                       # belt, flush with the waist
    elif c.z <= 1.14 and ax < .52: k = 2                              # trousers
    else: k = 1                                                       # shirt
    p.material_index = k; p.use_smooth = True

def mesh(prim, loc, scale=(1, 1, 1), rot=(0, 0, 0), m=None, **kw):
    getattr(bpy.ops.mesh, 'primitive_' + prim + '_add')(location=loc, rotation=rot, **kw); o = bpy.context.object; o.scale = scale
    if m: o.data.materials.append(m)
    bpy.ops.object.shade_smooth(); return o
mesh('cone', (0, -.56, 1.93), rot=(math.radians(10), 0, 0), m=HORN, radius1=.08, radius2=.006, depth=.30, vertices=32)
mesh('cone', (0, -.36, 1.99), rot=(math.radians(5), 0, 0), m=HORN, radius1=.055, radius2=.006, depth=.14, vertices=32)
for s in (-1, 1):
    mesh('uv_sphere', (s * .15, .0, 2.13), (.035, .03, .075), (math.radians(15), math.radians(s * 20), 0), SK, segments=24, ring_count=12)
    mesh('uv_sphere', (s * .135, -.27, 1.90), (.018, .018, .018), m=BK, segments=16, ring_count=8)
    mesh('uv_sphere', (s * .21, -.07, .06), (.12, .2, .075), m=BK, segments=24, ring_count=12)      # shoes
mesh('torus', (0, -.04, 1.69), (1.0, .9, 1.6), m=SH, major_radius=.28, minor_radius=.05)          # collar
for s in (-1, 1): mesh('cone', (s * .06, -.36, 1.65), (1, .5, 1), (0, math.radians(s * 90), 0), BK, radius1=.05, radius2=.012, depth=.12, vertices=24)  # bow tie
mesh('uv_sphere', (0, -.37, 1.65), (.025, .02, .025), m=BK)
import bmesh
def front_y(z):   # the shirt's front surface at height z (centre line)
    best = None
    for v in me.vertices:
        if abs(v.co.x) < .02 and abs(v.co.z - z) < .02 and (best is None or v.co.y < best): best = v.co.y
    return best if best is not None else -.4
for i, z in enumerate((1.56, 1.47, 1.38, 1.29, 1.21)):
    y = front_y(z); mesh('uv_sphere', (0, y - .004, z), (.014, .006, .014), m=mat('btn%d' % i, (.92, .92, .9), .3), segments=16, ring_count=8)
for z0 in [1.18 + .02 * k for k in range(21)]:
    y = front_y(z0); mesh('cube', (.022, y + .002, z0), (.006, .004, .011), m=mat('seam', (.70, .70, .69), .7))
# render
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.render.resolution_x = res; sc.render.resolution_y = int(res * 4 / 3); sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bgc = [int(bg[i:i + 2], 16) / 255 for i in (0, 2, 4)]
w.node_tree.nodes['Background'].inputs['Color'].default_value = (*[c ** 2.2 for c in bgc], 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
for loc, e in (((3, -5, 5), 3.0), ((-4, -3, 3), 1.2), ((0, 5, 4), 1.5)):
    d = bpy.data.lights.new('l', 'SUN'); d.energy = e; d.angle = .3; L = bpy.data.objects.new('l', d); sc.collection.objects.link(L)
    L.rotation_euler = (Vector((0, 0, 1.0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = 2.55; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
for name, ang in (('front', 0), ('right', 90), ('back', 180)):
    a = math.radians(ang); cam.location = (10 * math.sin(a), -10 * math.cos(a), 1.13); cam.rotation_euler = (math.radians(90), 0, a)
    sc.render.filepath = os.path.join(out, name + '.png'); bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'guide.blend'))
print('done', out)
