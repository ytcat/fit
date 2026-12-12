"""Stage 3 (Blender): shirt from the body's torso/upper-arm surface (Displace, Corrective Smooth, Shrinkwrap, Solidify, Subdivision),
black sleeve trims (edge band + Solidify), badge (bevelled cylinder). Body parts under the clothes are deleted."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
L = np.load(os.path.splitext(os.path.abspath(IN))[0] + '_lvl.npz'); zb, crotch = float(L['zb']), float(L['crotch'])
x, y, z = P.T; sc = bpy.context.scene
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def dup_faces(src, name, keepv):
    bm = bmesh.new(); bm.from_mesh(src.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(keepv[v.index] for v in f.verts)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
st = lambda pre: np.char.startswith(dom.astype(str), pre)
# arm parameter t (0 shoulder .. 1 wrist)
t = np.zeros(len(P))
for s, mh in ((1, 'L'), (-1, 'R')):
    a_ = jp('upperarm01.' + mh, 'head'); b_ = jp('wrist.' + mh, 'head'); d = b_ - a_
    m = np.sign(x) == s; t[m] = (((P - a_) @ d) / (d @ d))[m]
isarm = st('upper') | st('fore') | st('hand') | st('clav')
SLV = E('SLV', .52)
zneck = jp('neck01', 'head')[2] + E('NECKUP', .015)
shirt_v = (z > zb - .07) & (z < zneck + .03) & ~st('hand') & ~(isarm & (t > SLV + .08))
shirt = dup_faces(body, 'shirt', shirt_v)
def bisect_sel(o, sel, co, no):
    activate(o); bpy.ops.object.mode_set(mode='EDIT'); bm_ = bmesh.from_edit_mesh(o.data)
    for v in bm_.verts: v.select_set(bool(sel(v.co)))
    bm_.select_flush(True); bmesh.update_edit_mesh(o.data)
    bpy.ops.mesh.bisect(plane_co=tuple(co), plane_no=tuple(no), clear_outer=True); bpy.ops.object.mode_set(mode='OBJECT')
for s_, mh in ((1, 'L'), (-1, 'R')):
    a_ = jp('upperarm01.' + mh, 'head'); b_ = jp('wrist.' + mh, 'head'); d_ = (b_ - a_); n_ = d_ / np.linalg.norm(d_)
    bisect_sel(shirt, lambda c, a_=a_, d_=d_, s_=s_: c.x * s_ > .12 and ((np.array(c) - a_) @ d_) / (d_ @ d_) > .05 and np.linalg.norm(np.cross(np.array(c) - a_, d_)) / np.linalg.norm(d_) < E('ARMR', .16), a_ + SLV * d_, n_)
bisect_sel(shirt, lambda c: True, (0, 0, zneck), (0, 0, 1))
m_ = shirt.modifiers
d = m_.new('ease', 'DISPLACE'); d.strength = E('SOUT', .036); d.mid_level = 0
cs = m_.new('relax', 'CORRECTIVE_SMOOTH'); cs.iterations = int(E('SCS', 18)); cs.use_only_smooth = True; cs.smooth_type = 'LENGTH_WEIGHTED'; cs.use_pin_boundary = False
sw = m_.new('clear', 'SHRINKWRAP'); sw.target = body; sw.wrap_mode = 'OUTSIDE'; sw.offset = E('SWO', .010); sw.wrap_method = 'NEAREST_SURFACEPOINT'
sm = m_.new('soften', 'SMOOTH'); sm.factor = .5; sm.iterations = int(E('SSM', 18))
apply_all(shirt); bpy.ops.object.shade_smooth()
# sleeve trims: shirt faces next to each sleeve opening, duplicated, pushed out a little and thickened (Solidify)
bm = bmesh.new(); bm.from_mesh(shirt.data); bm.verts.ensure_lookup_table()
bnd = [v for v in bm.verts if v.is_boundary and abs(v.co.x) > .18 and v.co.z > zb + .1 and v.co.z < zneck - .05]
BP = np.array([v.co[:] for v in bnd]); SPs = np.array([v.co[:] for v in bm.verts])
from scipy.spatial import cKDTree
dd, _ = cKDTree(BP).query(SPs); near = dd < E('TRIMW', .045)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(near[v.index] for v in f.verts)], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
tme = bpy.data.meshes.new('trims'); bm.to_mesh(tme); bm.free(); trims = bpy.data.objects.new('trims', tme); sc.collection.objects.link(trims)
dd_ = trims.modifiers.new('push', 'DISPLACE'); dd_.strength = .003; dd_.mid_level = 0
s2 = trims.modifiers.new('thick', 'SOLIDIFY'); s2.thickness = .005; s2.offset = 1; s2.use_rim = True
t3 = trims.modifiers.new('sub', 'SUBSURF'); t3.levels = 1
apply_all(trims); bpy.ops.object.shade_smooth()
shirt.data.materials.append(bpy.data.materials.new('slot0')); shirt.data.materials.append(bpy.data.materials.new('slot1'))
so = shirt.modifiers.new('thick', 'SOLIDIFY'); so.thickness = .004; so.offset = -1; so.material_offset = 1; so.material_offset_rim = 1
sd = shirt.modifiers.new('sub', 'SUBSURF'); sd.levels = 1
apply_all(shirt); bpy.ops.object.shade_smooth()
# badge: bevelled disc on the left chest (game left = -x), set on the shirt surface
bx = E('BADGEX', .10); bz = E('BADGEZ', 1.30)
dg = bpy.context.evaluated_depsgraph_get()
ok, loc, nor, _ = shirt.ray_cast(Vector((bx, -1, bz)), Vector((0, 1, 0)))
# shield badge (reference: black shield, gold edge, gold star): outline face -> Solidify -> Bevel; the gold edge is a larger copy behind
def shield(name, sc_, th, off):
    w, h = .030 * sc_, .040 * sc_
    pts = [(-w, h * .80), (-w * .55, h * .86), (0, h), (w * .55, h * .86), (w, h * .80), (w, -h * .05), (w * .80, -h * .50), (w * .42, -h * .84), (0, -h), (-w * .42, -h * .84), (-w * .80, -h * .50), (-w, -h * .05)]
    me_ = bpy.data.meshes.new(name); me_.from_pydata([(p[0], p[1], 0) for p in pts] + [(0, 0, 0)], [], [(len(pts), i, (i + 1) % len(pts)) for i in range(len(pts))])
    o_ = bpy.data.objects.new(name, me_); sc.collection.objects.link(o_)
    o_.matrix_world = Matrix.Translation(loc + nor * off) @ nor.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    m1 = o_.modifiers.new('thick', 'SOLIDIFY'); m1.thickness = th; m1.offset = 1
    m2 = o_.modifiers.new('bevel', 'BEVEL'); m2.width = .0012; m2.segments = 2; m2.limit_method = 'ANGLE'
    apply_all(o_); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)); return o_
bd = shield('badge', 1.0, .004, .003); rg = shield('badge_ring', 1.13, .003, .002); cr = shield('badge_crest', .66, .0045, .003)
# star: a 5-point star face, given thickness (Solidify)
sv = [(.015 * (1 if i % 2 == 0 else .42) * math.sin(i * math.pi / 5), .015 * (1 if i % 2 == 0 else .42) * math.cos(i * math.pi / 5), 0) for i in range(10)]
sme = bpy.data.meshes.new('badge_star'); sme.from_pydata(sv + [(0, 0, 0)], [], [(10, i, (i + 1) % 10) for i in range(10)])
star = bpy.data.objects.new('badge_star', sme); sc.collection.objects.link(star)
star.matrix_world = Matrix.Translation(loc + nor * .0086) @ nor.to_track_quat('Z', 'Y').to_matrix().to_4x4()
ss_ = star.modifiers.new('thick', 'SOLIDIFY'); ss_.thickness = .0012; apply_all(star)
# delete the body where clothes cover it (torso, upper arms, legs, feet) -- keep neck/head, forearms, hands
keep = (st('fore') | st('hand') | (isarm & (t > SLV - .03))) | (z > zneck + E('BODYKEEP', .0))
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if not any(keep[v.index] for v in f.verts)], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(body.data); bm.free()
mats = {'shirt': (.62, .70, .80, 1), 'trims': (.02, .02, .025, 1), 'badge': (.015, .015, .02, 1), 'badge_ring': (.80, .62, .20, 1), 'badge_star': (.80, .62, .20, 1), 'badge_crest': (.50, .035, .04, 1)}
for n, c in mats.items():
    o = bpy.data.objects[n]; mt = bpy.data.materials.new(n); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = c
    mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8; (o.data.materials.__setitem__(0, mt) if len(o.data.materials) else o.data.materials.append(mt))
    if n == 'trims': trim_mat = mt
shirt.data.materials[1] = trim_mat  # inner shell (Solidify material offset) is black
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', zb=zb, crotch=crotch, zneck=zneck)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, {o.name: len(o.data.vertices) for o in sc.objects if o.type == 'MESH'})
