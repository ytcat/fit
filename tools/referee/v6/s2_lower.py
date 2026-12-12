"""Stage 2 (Blender): trousers (convex hulls + voxel remesh + smooth), shoes (box-modelled cage + subdivision), belt + buckle."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
x, y, z = P.T
sc = bpy.context.scene
def new_obj(name, verts, faces=()):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], list(faces)); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def activate(o):
    bpy.ops.object.mode_set(mode='OBJECT') if bpy.context.object and bpy.context.object.mode != 'OBJECT' else None
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def hull(name, pts):
    o = new_obj(name, pts); bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(o.data); bm.free(); return o
isleg = lambda s: np.char.startswith(dom.astype(str), s)
arm = isleg('upper') | isleg('fore') | isleg('hand') | isleg('clav')
zb = jp('spine05', 'tail')[2] + .015                      # belt line
crotch = z[(np.abs(x) < .015) & (z < zb) & (z > .5)].min()
an = {s: jp('foot.' + ('L' if s > 0 else 'R'), 'head') for s in (1, -1)}
hemz = E('HEMZ', .078)
print('zb', round(zb, 3), 'crotch', round(crotch, 3))
# ---------------- trousers: a hull per leg (cloth hangs straight from the widest point to a wide hem) + a hull over the seat
parts = []
for s in (1, -1):
    k = 'L' if s < 0 else 'R'
    m = (np.sign(x) == s) & (isleg('thigh' + k) | isleg('shin' + k) | isleg('foot' + k)) & (z > hemz) & (z < crotch + .06)
    c = an[s]; RH = E('RHEM', .074)
    ring = [[c[0] + RH * math.cos(a), c[1] + .012 + RH * .95 * math.sin(a), hemz] for a in np.linspace(0, 2 * math.pi, 32, endpoint=False)]
    kn = jp('lowerleg01.' + ('L' if s > 0 else 'R'), 'head'); RK = E('RKNEE', .080)
    ring += [[kn[0] + RK * math.cos(a), kn[1] + RK * math.sin(a), kn[2]] for a in np.linspace(0, 2 * math.pi, 32, endpoint=False)]
    parts.append(hull('leg' + k, np.r_[P[m], ring]))
m = (z > crotch - .01) & (z < zb + .04) & ~arm
parts.append(hull('seat', P[m]))
activate(parts[0]); [p.select_set(True) for p in parts]; bpy.ops.object.join(); tr = bpy.context.object; tr.name = 'trousers'
rm = tr.modifiers.new('remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = E('VOX', .006)
sm = tr.modifiers.new('smooth', 'CORRECTIVE_SMOOTH'); sm.iterations = int(E('TSMI', 12)); sm.smooth_type = 'LENGTH_WEIGHTED'; sm.use_only_smooth = True
apply_all(tr)
# open the waist and the hem (Blender bisect)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.bisect(plane_co=(0, 0, zb + .012), plane_no=(0, 0, 1), clear_outer=True)
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.bisect(plane_co=(0, 0, hemz + .004), plane_no=(0, 0, 1), clear_inner=True)
bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.faces_shade_smooth(); bpy.ops.object.mode_set(mode='OBJECT')
dp = tr.modifiers.new('ease', 'DISPLACE'); dp.strength = E('TOUT', .008); dp.mid_level = 0
sw = tr.modifiers.new('clear', 'SHRINKWRAP'); sw.target = body; sw.wrap_mode = 'OUTSIDE'; sw.offset = .006; sw.wrap_method = 'NEAREST_SURFACEPOINT'
sm2 = tr.modifiers.new('soften', 'SMOOTH'); sm2.factor = .5; sm2.iterations = int(E('TSM2', 15))
so = tr.modifiers.new('thick', 'SOLIDIFY'); so.thickness = .004; so.offset = -1
apply_all(tr)
# ---------------- shoes: box-modelled cage (8-vertex rings along the foot) + subdivision; flat creased sole; sole slab + heel block
def shoe(s):
    k = 'L' if s < 0 else 'R'
    m = (np.sign(x) == s) & isleg('foot' + k); Q = P[m]
    heel, toe = Q[:, 1].max(), Q[:, 1].min(); cx = np.median(Q[Q[:, 2] < .05, 0])
    L = (heel - toe) + E('SHOEL', .04); hw0 = (np.percentile(Q[:, 0], 98) - np.percentile(Q[:, 0], 2)) / 2 + .012
    # section: u along the foot (0 heel .. 1 toe), half width, top height, upper bottom (sits on the sole/heel)
    # sneaker: high rounded toe box, padded collar, thick flat sole
    S = [(0., .68, .088, .034), (.10, .88, .104, .034), (.30, .95, .108, .034), (.50, .99, .092, .034), (.68, 1.0, .074, .034),
         (.84, .97, .064, .034), (.95, .80, .056, .034), (1.0, .50, .046, .034)]
    V, F, ring = [], [], 8
    for u, w, top, bot in S:
        hw = hw0 * w
        for px, pz in ((-1, 0), (-1, .45), (-.72, 1), (0, 1.06), (.72, 1), (1, .45), (1, 0), (0, -.02)):
            V.append([px * hw, -u * L, bot + pz * (top - bot)])
    n = len(S)
    for i in range(n - 1):
        for j in range(ring):
            a, b = i * ring + j, i * ring + (j + 1) % ring; F.append((a, b, b + ring, a + ring))
    F.append(tuple(range(ring))[::-1]); F.append(tuple(range((n - 1) * ring, n * ring)))
    o = new_obj('shoe' + k, V, F)
    # crease the sole edge loop so it stays flat and crisp under subdivision
    cr = o.data.attributes.new('crease_edge', 'FLOAT', 'EDGE'); vals = np.zeros(len(o.data.edges))
    for e in o.data.edges:
        a_, b_ = e.vertices
        if a_ % ring in (0, 6, 7) and b_ % ring in (0, 6, 7) and (a_ // ring == b_ // ring or abs(a_ - b_) == ring): vals[e.index] = .9
    cr.data.foreach_set('value', vals)
    sd = o.modifiers.new('sub', 'SUBSURF'); sd.levels = 2; sd.render_levels = 2
    # sole + heel: outline from the bottom points, extruded slab, bevelled
    SV, SF = [], []
    for u, w, top, bot in S:
        hw = hw0 * w * 1.07
        for px, pz in ((-1, 0), (1, 0), (1, 1), (-1, 1)): SV.append([px * hw, -u * L, pz * bot])
    for i in range(n - 1):
        for j in range(4):
            a, b = i * 4 + j, i * 4 + (j + 1) % 4; SF.append((a, b, b + 4, a + 4))
    SF.append((3, 2, 1, 0)); SF.append(tuple(range((n - 1) * 4, n * 4)))
    so_ = new_obj('sole' + k, SV, SF); bv = so_.modifiers.new('bevel', 'BEVEL'); bv.width = .003; bv.segments = 2
    sd2 = so_.modifiers.new('sub', 'SUBSURF'); sd2.levels = 1
    for ob_ in (o, so_):
        d = Q[:, :2] - Q[:, :2].mean(0); ev = np.linalg.eigh(d.T @ d)[1][:, -1]; ev = ev if ev[1] < 0 else -ev
        ang = math.atan2(ev[0], -ev[1])
        ob_.matrix_world = Matrix.Translation((cx, heel + .012, 0)) @ Matrix.Rotation(-ang * .6, 4, 'Z')
    apply_all(o); apply_all(so_)
    # laces: five crossed bars over the instep and a tongue ridge (cylinders), joined to the shoe
    Mx = o.matrix_world.copy(); us = np.array([q[0] for q in S]); extra = []
    for i in range(5):
        u = .34 + .075 * i; top = float(np.interp(u, us, [q[2] for q in S])); hwl = hw0 * float(np.interp(u, us, [q[1] for q in S])) * .50
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.0045, depth=2 * hwl); c_ = bpy.context.object
        c_.matrix_world = Mx @ Matrix.Translation((0, -u * L, top * 1.03 + .003)) @ Matrix.Rotation((.32 if i % 2 else -.32), 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y'); extra.append(c_)
    activate(o); so_.select_set(True); [c_.select_set(True) for c_ in extra]; bpy.ops.object.join(); o.name = 'shoe' + k
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    return o
shoes = [shoe(1), shoe(-1)]
# ---------------- belt: the trousers' waist band duplicated, pushed out, given thickness; buckle = bevelled box
belt = tr.copy(); belt.data = tr.data.copy(); belt.name = 'belt'; sc.collection.objects.link(belt); belt.modifiers.clear()
activate(belt); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.bisect(plane_co=(0, 0, zb + .010), plane_no=(0, 0, 1), clear_outer=True); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.bisect(plane_co=(0, 0, zb - .020), plane_no=(0, 0, 1), clear_inner=True); bpy.ops.object.mode_set(mode='OBJECT')
# keep the outer shell only (the trousers were solidified): drop faces whose normal points to the body axis
bm = bmesh.new(); bm.from_mesh(belt.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.dot(Vector((f.calc_center_median().x, f.calc_center_median().y, 0))) < 0], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(belt.data); bm.free(); bme = belt.data
d1 = belt.modifiers.new('push', 'DISPLACE'); d1.strength = .003; d1.mid_level = 0
s1 = belt.modifiers.new('thick', 'SOLIDIFY'); s1.thickness = .005; s1.offset = 1
apply_all(belt)
fy = min(v.co.y for v in bme.vertices if abs(v.co.x) < .02)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, fy - .003, zb - .004)); bk = bpy.context.object; bk.name = 'buckle'; bk.scale = (.06, .008, .036)
bv = bk.modifiers.new('bevel', 'BEVEL'); bv.width = .004; bv.segments = 3; apply_all(bk); bpy.ops.object.transform_apply(scale=True)
for o in (tr, belt, bk): activate(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
# hide the body under the trousers/shoes (kept for weights; deleted at export)
for o, c in ((tr, (.022, .022, .026, 1)), (belt, (.02, .02, .02, 1)), (bk, (.7, .7, .72, 1)), (shoes[0], (.02, .02, .02, 1)), (shoes[1], (.02, .02, .02, 1))):
    mt = bpy.data.materials.new(o.name); mt.diffuse_color = c; mt.use_nodes = True
    b_ = mt.node_tree.nodes['Principled BSDF']; b_.inputs['Base Color'].default_value = c; b_.inputs['Roughness'].default_value = .62 if 'shoe' in o.name else .35 if o is bk else .8
    if o is bk: b_.inputs['Metallic'].default_value = 1
    o.data.materials.clear(); o.data.materials.append(mt)
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', zb=zb, crotch=crotch, hemz=hemz)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, {o.name: len(o.data.vertices) for o in sc.objects if o.type == 'MESH'})
