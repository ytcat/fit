"""Stage 7 (Blender): props. Handbag (Hazel_Bag): structured leather body (tapered box, Bevel, Subdivision), flap laid over the top and
front (copied faces, Solidify, Bevel), saddle stitching (Array of thread dashes along the flap edge, Curve deform), brass turn-lock
clasp, two rolled handles (curves with round bevel) on brass rings; origin at the grip point between the handle tops, hung from
her right hand. Pear (Hazel_Fruit): lathe profile (Screw), stem (curve), leaf (bent, Solidify), blush and speckles from nodes;
origin at its centre, resting in her left hand. Key (Hazel_Key): old brass key on a dark cord round the neck, its cord hidden under the
collar and inside the dress, the key behind the bib's top edge with only the top of the bow showing."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
L = dict(np.load(os.path.splitext(os.path.abspath(IN))[0] + '_lvl.npz'))
sc = bpy.context.scene
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def new_obj(name, verts, faces=(), edges=()):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], list(edges), list(faces)); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def join(objs, name):
    activate(objs[0]); [o.select_set(True) for o in objs]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; return o
def pbr(name, col, rough, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
def tube(pts, r, name, res=4):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
    for i, p_ in enumerate(pts): sp.points[i].co = (*p_, 1)
    cu.bevel_depth = r; cu.bevel_resolution = res; cu.resolution_u = 12; cu.use_fill_caps = True
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); activate(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; bpy.ops.object.shade_smooth(); return o
def hand_frame(s):
    """wrist, hand axis, thumb side and back-of-hand normal of the modelled hand (written by the limb stage)"""
    F_ = L['handL' if s > 0 else 'handR']; return F_[0], F_[1], F_[2], F_[3]
# ======================= handbag (built at the origin = grip point, then hung under her right hand)
BW, BH, BD, HH = E('BAGW', .22), E('BAGH', .17), E('BAGD', .09), E('HANDLEH', .09)
leather = pbr('bag_leather', (.17, .075, .033), .38); dark = pbr('bag_edge', (.10, .045, .02), .5); brass = pbr('bag_brass', (.78, .56, .22), .28, 1.)
thread = pbr('bag_thread', (.80, .68, .48), .7)
TOP = -HH                                                 # bag top under the grip point
bpy.ops.mesh.primitive_cube_add(size=1); bd = bpy.context.object; bd.scale = (BW, BD, BH); apply_all(bd)
for v in bd.data.vertices:                                # wider base, narrower top, a soft belly
    v.co.z += TOP - BH / 2
    if v.co.z > TOP - .01: v.co.y *= .62; v.co.x *= .92
lc = bd.modifiers.new('cuts', 'SUBSURF'); lc.subdivision_type = 'SIMPLE'; lc.levels = 2; apply_all(bd)
for v in bd.data.vertices:
    k = 1 - ((v.co.z - (TOP - BH / 2)) / (BH / 2)) ** 2; v.co.y *= 1 + .08 * max(k, 0)
bv = bd.modifiers.new('bev', 'BEVEL'); bv.width = .014; bv.segments = 5; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(35)
apply_all(bd); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35)); bd.data.materials.append(leather)
pip = []
# flap: the bag's top and upper front faces, lifted and thickened, with a rounded lower edge
bm = bmesh.new(); bm.from_mesh(bd.data); FL = E('FLAPL', .085)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if not ((f.normal.z > .6) or (f.normal.y < -.5 and f.calc_center_median().z > TOP - FL - .02 * (1 - (f.calc_center_median().x / (BW / 2)) ** 2)))], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
fme = bpy.data.meshes.new('flap'); bm.to_mesh(fme); bm.free(); flap = bpy.data.objects.new('flap', fme); sc.collection.objects.link(flap)
fd = flap.modifiers.new('lift', 'DISPLACE'); fd.strength = .0025; fd.mid_level = 0
fs = flap.modifiers.new('t', 'SOLIDIFY'); fs.thickness = .003; fs.offset = 1; fs.use_rim = True
fb = flap.modifiers.new('b', 'BEVEL'); fb.width = .0012; fb.segments = 2; fb.limit_method = 'ANGLE'
apply_all(flap); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)); flap.data.materials.append(leather)
FP = np.array([v.co[:] for v in flap.data.vertices]); fy = FP[:, 1].min(); fz0 = FP[FP[:, 1] < fy + .01, 2].min()
# saddle stitching: thread dashes 5 mm inside the flap's lower edge and up its sides
def dashes(path, step=.006):
    path = np.array(path); seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; out = []
    for d in np.arange(0, seg[-1], step):
        i = min(np.searchsorted(seg, d), len(path) - 1); i = max(i, 1); t = (d - seg[i - 1]) / max(seg[i] - seg[i - 1], 1e-9)
        p = path[i - 1] + (path[i] - path[i - 1]) * t; tg = (path[i] - path[i - 1]); tg /= np.linalg.norm(tg)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=6, ring_count=4, radius=1, location=tuple(p)); o = bpy.context.object
        o.scale = (.0016, .0007, .0007); o.rotation_euler = Vector(tg).to_track_quat('X', 'Z').to_euler(); out.append(o)
    return out
sx0 = BW / 2 * .9 - .008
st_path = [(-sx0, fy - .0045, TOP - .012)] + [(-sx0 + 2 * sx0 * t, fy - .0045, fz0 + .006 + .018 * (1 - (2 * t - 1) ** 2)) for t in np.linspace(.03, .97, 30)] + [(sx0, fy - .0045, TOP - .012)]
sts = dashes(st_path); [o.data.materials.append(thread) for o in sts]
# turn-lock clasp: plate, round lock with a turn knob
cz = fz0 + .012
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, fy - .003, cz)); pl = bpy.context.object; pl.scale = (.034, .003, .022)
b_ = pl.modifiers.new('b', 'BEVEL'); b_.width = .002; b_.segments = 3; apply_all(pl)
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.0085, depth=.004, location=(0, fy - .006, cz), rotation=(math.radians(90), 0, 0)); lk = bpy.context.object
b_ = lk.modifiers.new('b', 'BEVEL'); b_.width = .0015; b_.segments = 3; apply_all(lk)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, fy - .009, cz)); kb = bpy.context.object; kb.scale = (.012, .004, .004)
b_ = kb.modifiers.new('b', 'BEVEL'); b_.width = .0015; b_.segments = 3; apply_all(kb)
for o in (pl, lk, kb): activate(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)); o.data.materials.append(brass)
# rolled handles: arcs from the top front/back edges up to the grip; brass D-rings and leather tabs at the ends
hs = []
for sy in (1, -1):
    yy = sy * BD / 2 * .45; x0 = BW * E('HANDX', .26)
    pts = [(-x0, yy, TOP + .004), (-x0 * .95, yy, TOP + HH * .55), (-x0 * .55, yy * .45, -.004), (0, yy * .3, .004), (x0 * .55, yy * .45, -.004), (x0 * .95, yy, TOP + HH * .55), (x0, yy, TOP + .004)]
    h = tube(pts, E('HANDR', .0062), 'handle', 4); h.data.materials.append(leather); hs.append(h)
    for sx in (1, -1):
        bpy.ops.mesh.primitive_torus_add(major_radius=.009, minor_radius=.0022, major_segments=16, minor_segments=6, location=(sx * x0, yy, TOP + .006), rotation=(math.radians(90), 0, 0))
        r_ = bpy.context.object; r_.data.materials.append(brass); bpy.ops.object.shade_smooth(); hs.append(r_)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(sx * x0, yy, TOP - .004)); tb = bpy.context.object; tb.scale = (.016, .004, .022)
        b_ = tb.modifiers.new('b', 'BEVEL'); b_.width = .0015; b_.segments = 2; apply_all(tb); tb.data.materials.append(dark); hs.append(tb)
bag = join([bd, flap, pl, lk, kb] + pip + sts + hs, 'Hazel_Bag')
for m_ in (leather, dark, brass, thread):
    if m_.name not in bag.data.materials: bag.data.materials.append(m_)
# hang it from her right hand: grip point at the palm, bag straight down
w, Aa, Tt, Nn = hand_frame(-1); grip = w + Aa * E('GRIPA', .075) - Nn * E('GRIPN', .02)
bag.location = Vector(grip); bag.rotation_euler = (0, 0, math.radians(E('BAGROT', 90)))
# ======================= pear: lathe profile -> Screw modifier, stem, leaf
prof = [(0, -.045), (.018, -.044), (.031, -.036), (.036, -.022), (.034, -.006), (.026, .008), (.019, .02), (.0155, .032), (.011, .041), (.004, .045), (0, .0455)]
pv = [(r, 0, zz) for r, zz in prof]; pe = [(i, i + 1) for i in range(len(pv) - 1)]
pr = new_obj('Hazel_Fruit', pv, (), pe)
sk_ = pr.modifiers.new('lathe', 'SCREW'); sk_.axis = 'Z'; sk_.steps = 40; sk_.render_steps = 40; sk_.use_merge_vertices = True; sk_.merge_threshold = 1e-4
ss = pr.modifiers.new('s', 'SUBSURF'); ss.levels = 1
apply_all(pr)
for v in pr.data.vertices:                                # a slightly lopsided, organic pear
    zz = v.co.z; v.co.x += .004 * max(0, zz / .045) ** 2; v.co.x *= 1 + .04 * math.sin(math.atan2(v.co.y, v.co.x) * 2 + 1)
bpy.ops.object.shade_smooth()
stem = tube([(.0035, 0, .042), (.005, 0, .052), (.009, 0, .060), (.014, 0, .064)], .0018, 'stem', 2)
leaf_v = []; leaf_f = []; NL = 14
for i in range(NL + 1):
    t = i / NL; w_ = .012 * math.sin(math.pi * t) ** .8
    for j, s_ in enumerate((-1, 0, 1)):
        leaf_v.append((.010 + .024 * t, s_ * w_ * .8, .060 + .016 * t - abs(s_) * .003 + (.002 if s_ == 0 else 0)))
for i in range(NL):
    for j in range(2): a_ = i * 3 + j; leaf_f.append((a_, a_ + 1, a_ + 4, a_ + 3))
lf = new_obj('leaf', leaf_v, leaf_f); s_ = lf.modifiers.new('t', 'SOLIDIFY'); s_.thickness = .0008; d_ = lf.modifiers.new('s', 'SUBSURF'); d_.levels = 2
apply_all(lf); bpy.ops.object.shade_smooth()
lf.matrix_world = Matrix.Translation((.004, 0, .0)) @ Matrix.Rotation(math.radians(25), 4, 'Z'); apply_all(lf)
mpear = bpy.data.materials.new('pear_skin'); mpear.use_nodes = True; nt = mpear.node_tree; b = nt.nodes['Principled BSDF']
tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -.02; mr.inputs['From Max'].default_value = .035; nt.links.new(sep.outputs['X'], mr.inputs['Value'])
ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (.50, .55, .08, 1); ramp.color_ramp.elements[1].color = (.62, .16, .05, 1)
ramp.color_ramp.elements[0].position = .35; ramp.color_ramp.elements[1].position = 1.0; nt.links.new(mr.outputs['Result'], ramp.inputs['Fac'])
nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 260; nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
sp_ = nt.nodes.new('ShaderNodeMapRange'); sp_.inputs['From Min'].default_value = .62; sp_.inputs['From Max'].default_value = .66; sp_.inputs['To Min'].default_value = 1; sp_.inputs['To Max'].default_value = .55
nt.links.new(nz.outputs['Fac'], sp_.inputs['Value'])
mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
nt.links.new(ramp.outputs['Color'], mx.inputs['A']); nt.links.new(sp_.outputs['Result'], mx.inputs['B']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = .45
pr.data.materials.append(mpear); stem.data.materials.append(pbr('pear_stem', (.15, .09, .04), .8)); lf.data.materials.append(pbr('pear_leaf', (.10, .22, .05), .5))
pear = join([pr, stem, lf], 'Hazel_Fruit')
# rest pose: lying on her open left palm
w, Aa, Tt, Nn = hand_frame(1); pear.location = Vector(w + Aa * .05 - Nn * .045)
# ======================= key on a cord round the neck
key_parts = []
bpy.ops.mesh.primitive_torus_add(major_radius=.0085, minor_radius=.0018, major_segments=24, minor_segments=6, rotation=(math.radians(90), 0, 0)); bow = bpy.context.object
for ang in (0, 120, 240):                                # trefoil bow
    bpy.ops.mesh.primitive_torus_add(major_radius=.0045, minor_radius=.0013, major_segments=14, minor_segments=5, location=(.0075 * math.sin(math.radians(ang)), 0, .0075 * math.cos(math.radians(ang))), rotation=(math.radians(90), 0, 0)); key_parts.append(bpy.context.object)
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.0018, depth=.034, location=(0, 0, -.0255)); shaft = bpy.context.object
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.0028, depth=.003, location=(0, 0, -.011)); collar_ = bpy.context.object
bpy.ops.mesh.primitive_cube_add(size=1, location=(.0045, 0, -.038)); bit = bpy.context.object; bit.scale = (.007, .0025, .008)
bpy.ops.mesh.primitive_cube_add(size=1, location=(.0075, 0, -.040)); bit2 = bpy.context.object; bit2.scale = (.0025, .0026, .004)
for o in [bow, shaft, collar_, bit, bit2] + key_parts: apply_all(o)
key = join([bow, shaft, collar_, bit, bit2] + key_parts, 'Hazel_Key'); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
key.data.materials.append(pbr('key_brass', (.55, .40, .17), .45, 1.))
# the key sits behind the top edge of the bib (only the top of the bow peeks out); its cord runs round the neck under the collar
# and down inside the dress front
dg = bpy.context.evaluated_depsgraph_get(); apo = bpy.data.objects['Hazel_Apron']
AV = np.array([apo.matrix_world @ v.co for v in apo.data.vertices]); fr = AV[(np.abs(AV[:, 0]) < .03) & (AV[:, 1] < float(L['yc']))]
BTZ = fr[:, 2].max(); bib_y = fr[fr[:, 2] > BTZ - .02][:, 1].max()
kp = np.array([E('KEYX', .012), bib_y + .004, BTZ - .004])
key.location = Vector((kp[0], kp[1], kp[2] - .002)); key.rotation_euler = (math.radians(-8), 0, math.radians(10))
ncy = float(L['ncy']); cz = float(L['zn']) - E('CORDDOWN', .008)
NB = [BVHTree.FromObject(bpy.data.objects[n], dg) for n in ('Hazel_Head', 'Hazel_Dress') if n in bpy.data.objects]
pts = []
for a in np.linspace(.45, 2 * math.pi - .45, 48):
    d_ = Vector((-math.sin(a), math.cos(a), 0)); o_ = Vector((0, ncy, cz)); best = None
    for tr in NB:                                          # the innermost surface seen from the neck's axis: the neck itself
        h_ = tr.ray_cast(o_, -d_)
        if h_[0] and (best is None or (h_[0] - o_).length < (best - o_).length): best = h_[0]
    pts.append(tuple(best - d_ * .0016) if best else (math.sin(a) * .06, ncy - math.cos(a) * .055, cz))
DRS = BVHTree.FromObject(bpy.data.objects['Hazel_Dress'], dg)
def under(a_, b_, n=12):                                  # from the neck down to the key, just inside the dress front
    out = []
    for t in np.linspace(0, 1, n)[1:-1]:
        q = np.array(a_) * (1 - t) + np.array(b_) * t; h_ = DRS.ray_cast(Vector((q[0], q[1] - .5, q[2])), Vector((0, 1, 0)))
        out.append((q[0], max(q[1], h_[0].y + .004) if h_[0] else q[1], q[2]))
    return out
k0, k1 = (kp[0] + .003, kp[1] + .002, kp[2] + .004), (kp[0] - .003, kp[1] + .002, kp[2] + .004)
pts = [k0] + under(k0, pts[0]) + pts + under(pts[-1], k1) + [k1]
cord = tube(pts, .0009, 'cord', 2); cord.data.materials.append(pbr('cord', (.03, .02, .015), .7))
key = join([key, cord], 'Hazel_Key')
# origins: bag at its grip, pear at its centre, key at the bow
for o, org in ((bag, Vector(grip)), (pear, None), (key, None)):
    activate(o)
    if org is None: bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
    else: sc.cursor.location = org; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', **L)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, {o.name: len(o.data.vertices) for o in sc.objects if o.type == 'MESH'})
