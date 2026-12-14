"""Stage 5 (Blender): olive canvas bib apron. The apron panel is a grid laid on a cylinder round the body and Shrinkwrap-projected
inward onto the dress (Smooth, Solidify), the cardigan kept behind it; the neck strap and waist tie are ribbons laid along the clothes (nearest
surface point + normal offset, Solidify); a flat waistband with a small knot and two short cord ends at the front, a bow with
long tie ends at the back; chest and lower pockets (Shrinkwrap onto the apron, Solidify, Bevel); wooden name tag with the text HAZEL (Text -> mesh, Solidify); tea towel (Hazel_Towel: a cloth
strip folded over the pocket edge by Simple Deform), pencil, folded paper in the chest pocket."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
import tex
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
L = np.load(os.path.splitext(os.path.abspath(IN))[0] + '_lvl.npz'); ZN, ZW, HEM, YC, CHEM = float(L['zn']), float(L['zw']), float(L['hem']), float(L['yc']), float(L['chem'])
sc = bpy.context.scene; OD = os.path.dirname(os.path.abspath(OUT)); tex.make_all(os.path.join(OD, 'tex'))
dress = bpy.data.objects['Hazel_Dress']; card = bpy.data.objects['Hazel_Cardigan']
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def new_obj(name, verts, faces=()):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], list(faces)); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def join(objs, name):
    activate(objs[0]); [o.select_set(True) for o in objs]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; return o
def pbr(name, col, rough, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
# a merged outer surface (dress + cardigan) to lay things on
dg = bpy.context.evaluated_depsgraph_get()
def bvh_of(objs):
    V, F = [], []
    for o in objs:
        n0 = len(V); V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [[n0 + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(V, F)
OUTER = bvh_of([dress, card])
def outer_obj():
    o = new_obj('outer_tmp', [], []); activate(dress); dc = dress.copy(); dc.data = dress.data.copy(); sc.collection.objects.link(dc)
    cc = card.copy(); cc.data = card.data.copy(); sc.collection.objects.link(cc); bpy.data.objects.remove(o)
    return join([dc, cc], 'outer_tmp')
OUT_O = outer_obj()
# ---------------- apron panel: (u, z) grid on a cylinder, half width hw(z) along the surface, projected inward
ZT = E('TIEZ', ZW - .005)                      # waist tie height
BT = E('BIBTOP', ZN - .05); HA = E('AHEM', HEM + .025)
ss_ = lambda u: (lambda v: v * v * (3 - 2 * v))(np.clip(u, 0, 1))
def hw(zz):
    if zz > ZT + .03: return E('BIBW', .088) + .016 * np.clip((ZT + .12 - zz) / .09, 0, 1)
    if zz > ZT - .02: return .104 + (.19 - .104) * ss_((ZT + .03 - zz) / .05)
    return .19 + .035 * (ZT - .02 - zz) / (ZT - .02 - HA)
def Rf(zz):
    h = OUTER.ray_cast(Vector((0, YC - 1, zz)), Vector((0, 1, 0))); return max(.09, YC - h[0].y) if h[0] else .15
NU, NZ = 44, int((BT - HA) / .008)
V, F = [], []
for j in range(NZ + 1):
    zz = HA + (BT - HA) * j / NZ; R = .45
    for i in range(NU + 1):
        u = -1 + 2 * i / NU; ang = u * hw(zz) / Rf(zz)                 # arc length over the front radius at this height
        V.append((R * math.sin(ang), YC - R * math.cos(ang), zz))
for j in range(NZ):
    for i in range(NU): a_ = j * (NU + 1) + i; F.append((a_, a_ + 1, a_ + NU + 2, a_ + NU + 1))
ap = new_obj('Hazel_Apron', V, F)
for p in ap.data.polygons: p.use_smooth = True
# point the faces outward, then project along -normal onto the clothes
bm = bmesh.new(); bm.from_mesh(ap.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
if bm.faces[0].normal @ Vector((bm.faces[0].calc_center_median().x, bm.faces[0].calc_center_median().y - YC, 0)) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
bm.to_mesh(ap.data); bm.free()
sw = ap.modifiers.new('lay', 'SHRINKWRAP'); sw.target = dress; sw.wrap_method = 'PROJECT'; sw.use_negative_direction = True; sw.use_positive_direction = False
sw.use_project_z = False; sw.offset = E('AOFF', .005)
sm = ap.modifiers.new('bridge', 'SMOOTH'); sm.factor = .8; sm.iterations = int(E('ASM', 18))        # spans hollows (over the bust, between the legs)
sw2 = ap.modifiers.new('clear', 'SHRINKWRAP'); sw2.target = dress; sw2.wrap_mode = 'OUTSIDE'; sw2.offset = .004; sw2.wrap_method = 'NEAREST_SURFACEPOINT'
apply_all(ap)
DRB = bvh_of([dress]); AV_ = np.array([v.co[:] for v in ap.data.vertices])      # nothing of the dress shows through, seen from the front
for i in np.where(AV_[:, 1] < YC)[0]:
    h_ = DRB.ray_cast(Vector((AV_[i, 0], YC - .6, AV_[i, 2])), Vector((0, 1, 0)))
    if h_[0] and AV_[i, 1] > h_[0].y - .004: AV_[i, 1] = h_[0].y - .004
ap.data.vertices.foreach_set('co', AV_.ravel()); ap.data.update()
sw3 = ap.modifiers.new('clear2', 'SHRINKWRAP'); sw3.target = dress; sw3.wrap_mode = 'OUTSIDE'; sw3.offset = .004; sw3.wrap_method = 'NEAREST_SURFACEPOINT'
so = ap.modifiers.new('thick', 'SOLIDIFY'); so.thickness = .0025; so.offset = 1; so.use_rim = True
bv = ap.modifiers.new('bev', 'BEVEL'); bv.width = .0012; bv.segments = 2; bv.limit_method = 'ANGLE'
apply_all(ap)
apT = bvh_of([ap])
AP = np.array([v.co[:] for v in ap.data.vertices]); print('apron', AP.min(0).round(3), AP.max(0).round(3), len(AP))
# the apron lies on the dress; the cardigan's front edges and cables stay behind it
CV = np.array([v.co[:] for v in card.data.vertices]); moved = 0
for i in np.where((CV[:, 1] < YC) & (CV[:, 2] > HA) & (CV[:, 2] < BT + .01) & (np.abs(CV[:, 0]) < .2))[0]:
    h_ = apT.ray_cast(Vector((CV[i, 0], YC - .6, CV[i, 2])), Vector((0, 1, 0)))
    if h_[0] and CV[i, 1] < h_[0].y + .004: CV[i, 1] = h_[0].y + .004; moved += 1
card.data.vertices.foreach_set('co', CV.ravel()); card.data.update(); print('cardigan verts kept behind the apron', moved)
def on_apron(xx, zz, off=.002):
    hit = apT.ray_cast(Vector((xx, YC - .6, zz)), Vector((0, 1, 0)))
    return (np.array(hit[0]) + np.array(hit[1]) * off, np.array(hit[1])) if hit[0] else (None, None)
def on_outer(p, off):
    loc, nor, _, _ = OUTER.find_nearest(Vector(p)); return np.array(loc) + np.array(nor) * off, np.array(nor)
def from_out(p, off):                                     # the outermost surface, seen from outside toward the base of the neck
    c0 = Vector((0, float(L['ncy']), ZN - .06)); d_ = (Vector(p) - c0).normalized(); h_ = OUTER.ray_cast(c0 + d_ * .4, -d_)
    return (np.array(h_[0]) + np.array(h_[1]) * off, np.array(h_[1])) if h_[0] and (h_[0] - Vector(p)).length < .04 else on_outer(p, off)
# ---------------- ribbons (straps, ties): a centreline laid on the surface, a strip across it, Solidify
def ribbon(name, pts, width, off=.004, thick=.0025, surf=on_outer, twist_up=None):
    C, N = [], []
    for p in pts:
        c, n = surf(p, off)
        if c is not None and (not C or np.linalg.norm(c - C[-1]) > 1e-4): C.append(c); N.append(n)
    C = np.array(C); N = np.array(N); Vv, Ff = [], []
    for _ in range(int(E('RSMOOTH', 12))):                        # even out jumps over the knit relief, then lay it back on
        C[1:-1] = (C[:-2] + C[1:-1] * 2 + C[2:]) / 4
        if surf in (on_outer, from_out):
            for i in range(len(C)): C[i], N[i] = surf(C[i], off)
    for i in range(len(C)):
        tg = C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]; tg /= np.linalg.norm(tg); sd = np.cross(N[i], tg); sd /= max(np.linalg.norm(sd), 1e-6)
        Vv += [tuple(C[i] - sd * width / 2), tuple(C[i] + sd * width / 2)]
        if i: Ff.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    o = new_obj(name, Vv, Ff); s_ = o.modifiers.new('t', 'SOLIDIFY'); s_.thickness = thick; s_.offset = 0; s_.use_rim = True
    sd_ = o.modifiers.new('s', 'SUBSURF'); sd_.levels = 1; apply_all(o); bpy.ops.object.shade_smooth(); return o
def resample(ctrl, n):
    ctrl = np.array(ctrl, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ctrl, axis=0), axis=1))]
    from scipy.interpolate import CubicSpline
    cs_ = CubicSpline(d, ctrl, bc_type='natural'); return cs_(np.linspace(0, d[-1], n))
parts = []
# neck strap: from one bib corner up beside the neck, round the back of the neck on the collar, down to the other corner
bibc = {}
for s in (1, -1):
    c, n = on_apron(s * (E('BIBW', .088) - .014), BT - .02); bibc[s] = c
NCY = float(L['ncy']); NRX, NRY = float(L['nrx']), float(L['nry'])
def over(s):                                               # from the bib corner over the top of the shoulder, up to the back of the neck
    return [bibc[s] + [0, 0, -.012], bibc[s] + [0, 0, .004], [s * .095, NCY - .045, ZN - .025], [s * .105, NCY, ZN - .01],
            [s * .08, NCY + .05, ZN - .03], [s * .04, NCY + .07, ZN - .045]]
ctrl = over(1) + [[0, NCY + .075, ZN - .05]] + over(-1)[::-1]
st_ = ribbon('strap', resample(ctrl, 90), E('STRAPW', .024), off=.004, thick=.002, surf=from_out); parts.append(st_)
# waist tie: round the waist over the cardigan, a bow at the front, long ends at the back
def ray_in(p, off):
    o_ = Vector((p[0], p[1], p[2])); d_ = Vector((-p[0], YC - p[1], 0)).normalized(); h = OUTER.ray_cast(o_, d_)
    return (np.array(h[0]) + np.array(h[1]) * off, np.array(h[1])) if h[0] else (None, None)
ring = [[.24 * math.sin(a), YC - .24 * math.cos(a), ZT] for a in np.linspace(-math.pi * .97, math.pi * .97, 90)]
tie = ribbon('tie', ring, E('TIEW', .018), off=.006, surf=ray_in)
parts.append(tie)
def loop_pts(c, s, w=.036, h=.019, n=36, tilt=.25, dy=-.005):
    out = []
    for t in np.linspace(0, 2 * math.pi, n):
        out.append(c + np.array([s * (w / 2) * (1 - math.cos(t)), dy * math.sin(t / 2) ** 2, h / 2 * math.sin(t) + s * tilt * w * (1 - math.cos(t)) / 2 * .4]))
    return out
def free_surf(p, off): return np.array(p), np.array([0, -1, 0])
def back_surf(p, off): return np.array(p), np.array([0, 1, 0])
bow = []
# front: a wider flat band across the waist, tied in a small flat knot with two short cord ends
band = [[.24 * math.sin(a), YC - .24 * math.cos(a), ZT] for a in np.linspace(-.75, .75, 40)]
parts.append(ribbon('band', band, E('BANDW', .03), off=.0065, surf=ray_in, thick=.002))
kc_, kn_ = on_outer([E('KNOTX', .03), YC - .3, ZT], .0105); kc_ = np.array(kc_)
bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=1, location=tuple(kc_)); kn = bpy.context.object
kn.scale = (.009, .0045, .0075); apply_all(kn); bpy.ops.object.shade_smooth(); parts.append(kn)
for s in (1, -1):
    end_ = [kc_ + [s * .002, -.001, -.004], kc_ + [s * .007, -.002, -.025], kc_ + [s * .011, -.002, -.048]]
    parts.append(ribbon('cord', resample(end_, 16), .007, surf=lambda p, off: (np.array(on_apron(p[0], p[2], .004)[0]) if on_apron(p[0], p[2], .004)[0] is not None else np.array(p), np.array([0, -1, 0])), thick=.004))
for side, yy, surf_, sg in ((1, YC + .3, back_surf, 1),):                                         # back bow
    fc, fn = on_outer([0, yy, ZT], .011); fc = np.array(fc)
    for s in (1, -1):
        bow.append(ribbon('bowloop', loop_pts(fc, s, dy=sg * .005), .016, surf=surf_, thick=.0022))
        if side < 0:
            tail_ = [fc + [s * .005, -.003, -.005], fc + [s * .013, -.006, -.03], fc + [s * .018, -.006, -.055]]
        else:
            tail_ = [fc + [s * .005, .003, -.005], fc + [s * .016, .008, -.07], fc + [s * .024, .012, -.15], fc + [s * .03, .012, -.23]]
        bow.append(ribbon('bowtail', resample(tail_, 24), .018, surf=lambda p, off: (np.array(on_outer(p, .012)[0]), on_outer(p, .012)[1]), thick=.0022))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1, location=tuple(fc + [0, sg * .005, 0])); kn = bpy.context.object
    kn.scale = (.009, .005, .009); apply_all(kn); bpy.ops.object.shade_smooth(); bow.append(kn)
parts += bow
mbrass = pbr('brass', (.72, .52, .22), .3, 1.); buttons = []
# ---------------- pockets: rectangles on the apron (copied apron faces inside a box), lifted, thick, bevelled
def pocket(name, x0, x1, z0, z1, depth_off=.0035):
    bm = bmesh.new(); bm.from_mesh(ap.data)
    keep = lambda f: (x0 < f.calc_center_median().x < x1) and (z0 < f.calc_center_median().z < z1) and f.normal.y < -.2
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f)], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    d_ = o.modifiers.new('lift', 'DISPLACE'); d_.strength = depth_off; d_.mid_level = 0
    s_ = o.modifiers.new('t', 'SOLIDIFY'); s_.thickness = .0025; s_.offset = 1; s_.use_rim = True
    b_ = o.modifiers.new('b', 'BEVEL'); b_.width = .001; b_.segments = 2; b_.limit_method = 'ANGLE'
    apply_all(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50)); return o
chest = pocket('chestpocket', -.047, .047, E('CPZ0', ZN - .205), E('CPZ1', ZN - .135))
lowp = pocket('lowpocket', -.145, .145, E('LPZ0', .585), E('LPZ1', .705), .004)
parts += [chest, lowp]
# stitch lines: thin dark ribbons a few mm inside the pocket edges and the apron hem
def stitch(xa, xb, zz, surf_y=True):
    pts = [[xx, 0, zz] for xx in np.linspace(xa, xb, 30)]
    return ribbon('stitch', pts, .0012, off=.0062, surf=lambda p, off: on_apron(p[0], p[2], off), thick=.0006)
stitches = [stitch(-.042, .042, E('CPZ1', ZN - .135) - .006), stitch(-.135, .135, E('LPZ1', .705) - .006), stitch(-.15, .15, HA + .012)]
for xx in (-.05, .05): stitches.append(ribbon('stitch', [[xx, 0, zz] for zz in np.linspace(E('LPZ0', .585) + .004, E('LPZ1', .705), 16)], .0012, off=.0075, surf=lambda p, off: on_apron(p[0], p[2], off), thick=.0006))
# ---------------- name tag: a thin wooden board with HAZEL engraved in dark letters
c, n = on_apron(E('TAGX', .0), E('TAGZ', ZN - .103), .009)
bpy.ops.mesh.primitive_cube_add(size=1, location=tuple(c)); tag = bpy.context.object; tag.name = 'tag'
tag.scale = (.112, .004, .04); tb = tag.modifiers.new('b', 'BEVEL'); tb.width = .0018; tb.segments = 3; apply_all(tag); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
cu = bpy.data.curves.new('tagtxt', 'FONT'); cu.body = 'HAZEL'; cu.size = .031; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = .0006
tx = bpy.data.objects.new('tagtxt', cu); sc.collection.objects.link(tx); tx.location = Vector(c) + Vector((0, -.0026, 0)); tx.rotation_euler = (math.radians(90), 0, 0)
activate(tx); bpy.ops.object.convert(target='MESH'); tx = bpy.context.object
mwood = pbr('wood', (.70, .50, .27), .6); mink = pbr('tag_ink', (.03, .018, .01), .7)
tag.data.materials.append(mwood); tx.data.materials.append(mink)
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.0022, depth=.003, location=tuple(Vector(c) + Vector((0, -.0005, .02)))); pin = bpy.context.object
pin.rotation_euler = (math.radians(90), 0, 0); apply_all(pin); pin.data.materials.append(mbrass)
# ---------------- folded paper peeking out of the chest pocket
bpy.ops.mesh.primitive_cube_add(size=1, location=(-.012, 0, E('CPZ1', ZN - .135) - .005)); paper = bpy.context.object; paper.name = 'paper'
cp, cn = on_apron(-.018, E('CPZ1', ZN - .135) - .01, .0015); paper.location = Vector(cp) + Vector((0, 0, .004)); paper.scale = (.05, .0012, .03)
paper.rotation_euler = (0, math.radians(4), 0); pb = paper.modifiers.new('b', 'BEVEL'); pb.width = .0005; apply_all(paper)
mpaper = pbr('paper', (.80, .74, .60), .8); paper.data.materials.append(mpaper)
# ---------------- pencil in the lower pocket (her left)
pc, pn = on_apron(E('PENX', .10), E('LPZ1', .705), .0)
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.0045, depth=.125, location=(0, 0, 0)); pen = bpy.context.object
bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=.0045, radius2=.0006, depth=.016, location=(0, 0, .0705)); tip = bpy.context.object
pen = join([pen, tip], 'pencil'); mpen = pbr('pencil', (.85, .62, .08), .5); mwoodp = pbr('pencil_wood', (.78, .6, .4), .7)
pen.data.materials.append(mpen); pen.data.materials.append(mwoodp)
for p_ in pen.data.polygons:
    if p_.center.z > .0625: p_.material_index = 1
pen.location = Vector(pc) + Vector((0, .007, .005)); pen.rotation_euler = (math.radians(-8), math.radians(-10), 0)
# ---------------- tea towel: a striped cloth strip, folded over the pocket's top edge (Simple Deform bend), on her right hip
tw_x = E('TOWX', -.085); tc_, tn_ = on_apron(tw_x, E('LPZ1', .705), .0)
prof = [(.004, -.07 + .07 * t) for t in np.linspace(0, 1, 8)]                       # back leaf, inside the pocket
prof += [(.0068 * math.cos(a_) - .0027, .0068 * math.sin(a_) + .0) for a_ in np.linspace(0, math.pi, 7)[1:-1]]   # fold over the edge
prof += [(-.0095 - .004 * t, -.002 - E('TOWL', .19) * t) for t in np.linspace(0, 1, 26)]                    # front leaf, hanging out
NW = 14; TWW = E('TOWW', .10); V_, F_ = [], []
for (yy, zz) in prof:
    for i in range(NW + 1): V_.append((-TWW / 2 + TWW * i / NW, yy, zz))
for j in range(len(prof) - 1):
    for i in range(NW): a_ = j * (NW + 1) + i; F_.append((a_, a_ + 1, a_ + NW + 2, a_ + NW + 1))
tw = new_obj('Hazel_Towel', V_, F_)
uvl = tw.data.uv_layers.new(name='UVMap')
for p_ in tw.data.polygons:
    for li in p_.loop_indices:
        vi = tw.data.loops[li].vertex_index; uvl.data[li].uv = ((vi % (NW + 1)) / NW, (vi // (NW + 1)) / (len(prof) - 1))
nrm = Vector(tn_) if tn_ is not None else Vector((0, -1, 0)); rot = Vector((-nrm.x, -nrm.y, 0)).normalized().to_track_quat('Y', 'Z')
tw.matrix_world = Matrix.Translation(Vector(tc_) + nrm * .004) @ rot.to_matrix().to_4x4() @ Matrix.Rotation(math.radians(-6), 4, 'Y')
apply_all(tw)
nfold = 8 + 5                                                                  # rows from the fold down hang in front
TB = bvh_of([ap, lowp]); TV = np.array([v.co[:] for v in tw.data.vertices])
for i, p in enumerate(TV):
    j = i // (NW + 1)
    if j < nfold: continue
    h_ = TB.ray_cast(Vector((p[0], YC - .6, p[2])), Vector((0, 1, 0)))
    if h_[0]: TV[i, 1] = min(p[1], h_[0].y - E('TOWOFF', .007) - .003 * math.sin((i % (NW + 1)) / NW * math.pi) - .0035 * (1 + math.sin((i % (NW + 1)) / NW * 2 * math.pi * 2.5 + j * .15)) * min(1, (j - nfold) / 6))
tw.data.vertices.foreach_set('co', TV.ravel()); tw.data.update()
ripple = tw.modifiers.new('cloth', 'DISPLACE'); txc = bpy.data.textures.new('towel_wrinkle', 'CLOUDS'); txc.noise_scale = .06; ripple.texture = txc; ripple.strength = .004
so = tw.modifiers.new('t', 'SOLIDIFY'); so.thickness = .0025; so.offset = 0
apply_all(tw); bpy.ops.object.shade_smooth()
mtow = pbr('towel', (.8, .76, .66), .9); nt = mtow.node_tree; ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(os.path.join(OD, 'tex', 'towel.png'))
tco = nt.nodes.new('ShaderNodeTexCoord'); mpn = nt.nodes.new('ShaderNodeMapping'); mpn.inputs['Scale'].default_value = (1, 1, 1)
nt.links.new(tco.outputs['UV'], mpn.inputs['Vector']); nt.links.new(mpn.outputs['Vector'], ti.inputs['Vector']); nt.links.new(ti.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
tw.data.materials.append(mtow)
# ---------------- materials and join
mcan = pbr('apron_canvas', (.16, .18, .075), .88); nt = mcan.node_tree; b = nt.nodes['Principled BSDF']
nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 35; nz.inputs['Detail'].default_value = 8
mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .82; mr.inputs['To Max'].default_value = 1.12; nt.links.new(nz.outputs['Fac'], mr.inputs['Value'])
mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1; mx.inputs['A'].default_value = (.16, .18, .075, 1)
nt.links.new(mr.outputs['Result'], mx.inputs['B']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
wv = nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 900; wv.bands_direction = 'X'; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .15
wv2 = nt.nodes.new('ShaderNodeTexWave'); wv2.inputs['Scale'].default_value = 900; wv2.bands_direction = 'Z'
wsum = nt.nodes.new('ShaderNodeMath'); wsum.operation = 'MULTIPLY'; nt.links.new(wv.outputs['Fac'], wsum.inputs[0]); nt.links.new(wv2.outputs['Fac'], wsum.inputs[1])
nt.links.new(wsum.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
mstitch = pbr('apron_stitch', (.30, .30, .16), .9)
for o in [ap] + parts:
    o.data.materials.clear(); o.data.materials.append(mcan)
for o in stitches: o.data.materials.clear(); o.data.materials.append(mstitch)
apr = join([ap] + parts + stitches + buttons + [tag, tx, pin, paper, pen], 'Hazel_Apron')
bpy.data.objects.remove(OUT_O)
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', **{k: L[k] for k in L.files}, zt=ZT)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, {o.name: len(o.data.vertices) for o in sc.objects if o.type == 'MESH'})
