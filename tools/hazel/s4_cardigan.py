"""Stage 4 (Blender): chunky cable-knit cardigan, worn open. Shell from the body's torso and arm surface (Displace, Corrective Smooth,
Shrinkwrap over the dress), front opened, UVs laid out per part (round the body, round each arm) so the cables run down the body
and along the sleeves; true relief from the cable map (Subdivision + Displace) plus the same map as bump; ribbed hem, cuffs and
front bands (material slot 1); suede elbow patches. Object Hazel_Cardigan."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
L = np.load(os.path.splitext(os.path.abspath(IN))[0] + '_lvl.npz'); ZN, ZW = float(L['zn']), float(L['zw'])
sc = bpy.context.scene; x, y, z = P.T; OD = os.path.dirname(os.path.abspath(OUT)); dress = bpy.data.objects['Hazel_Dress']
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def dup_faces(src, name, keepf):
    bm = bmesh.new(); bm.from_mesh(src.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keepf(f)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def join(objs, name):
    activate(objs[0]); [o.select_set(True) for o in objs]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; return o
HEMZ = E('CHEM', .775)
ARM = {}
for s, k in ((1, 'L'), (-1, 'R')):
    a_ = jp('upperarm01.' + k, 'head'); b_ = jp('wrist.' + k, 'head'); ARM[s] = (a_, b_ - a_)
def armt(c):
    s = 1 if c[0] > 0 else -1; a_, d_ = ARM[s]; return ((c - a_) @ d_) / (d_ @ d_)
ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
def openw(zz): return E('OPEN0', .045) + E('OPEN1', .02) * np.clip((ZN - zz) / (ZN - HEMZ), 0, 1)
CUFF = E('CUFFT', 1.06)
def keepf(f):
    c = np.array(f.calc_center_median())
    if abs(c[0]) > .12 and c[2] > HEMZ + .1 and armt(c) > .05: return armt(c) < CUFF
    if not (HEMZ < c[2] < ZN - E('CNECK', .012)): return False
    return not (c[1] < -.02 and abs(c[0]) < openw(c[2]))
ARMV = np.isin(dom, ['upperL', 'upperR', 'foreL', 'foreR'])                 # body faces that cover the arms
af = body.data.attributes.get('armf') or body.data.attributes.new('armf', 'INT', 'FACE')
af.data.foreach_set('value', np.array([int(ARMV[list(p.vertices)].mean() > .5) for p in body.data.polygons], np.int32))
cd = dup_faces(body, 'Hazel_Cardigan', keepf); body.data.attributes.remove(body.data.attributes['armf'])
# drop stray islands (keep the largest)
bm = bmesh.new(); bm.from_mesh(cd.data); bm.verts.ensure_lookup_table(); lab = {}; comps = []
for v in bm.verts:
    if v in lab: continue
    st_, c_ = [v], [v]; lab[v] = 1
    while st_:
        u = st_.pop()
        for e in u.link_edges:
            w_ = e.other_vert(u)
            if w_ not in lab: lab[w_] = 1; st_.append(w_); c_.append(w_)
    comps.append(c_)
comps.sort(key=len); bmesh.ops.delete(bm, geom=[v for c_ in comps[:-1] for v in c_], context='VERTS')
for v in bm.verts:                                               # the open fronts: a clean line instead of the face staircase
    if v.is_boundary and v.co.y < -.02 and abs(v.co.x) < openw(v.co.z) + .03 and HEMZ + .01 < v.co.z < ZN - .03: v.co.x = math.copysign(openw(v.co.z), v.co.x)
bm.to_mesh(cd.data); bm.free()
m_ = cd.modifiers
d = m_.new('ease', 'DISPLACE'); d.strength = E('LOOSE', .032); d.mid_level = 0
cs = m_.new('relax', 'CORRECTIVE_SMOOTH'); cs.iterations = 24; cs.use_only_smooth = True; cs.smooth_type = 'LENGTH_WEIGHTED'
sw = m_.new('over', 'SHRINKWRAP'); sw.target = dress; sw.wrap_mode = 'OUTSIDE'; sw.offset = .006; sw.wrap_method = 'NEAREST_SURFACEPOINT'
sw2 = m_.new('overb', 'SHRINKWRAP'); sw2.target = body; sw2.wrap_mode = 'OUTSIDE'; sw2.offset = E('BULK', .026); sw2.wrap_method = 'NEAREST_SURFACEPOINT'
sm = m_.new('soft', 'SMOOTH'); sm.factor = .5; sm.iterations = 5
apply_all(cd)
# hang: the hem falls straight instead of hugging the hips
for v in cd.data.vertices:
    c = v.co
    if c.z < HEMZ + .12 and abs(c.x) < .26:
        k = np.clip((HEMZ + .12 - c.z) / .12, 0, 1); v.co.x = c.x * (1 + .05 * k)
sw = cd.modifiers.new('over2', 'SHRINKWRAP'); sw.target = dress; sw.wrap_mode = 'OUTSIDE'; sw.offset = .009; sw.wrap_method = 'NEAREST_SURFACEPOINT'
sm = cd.modifiers.new('soft2', 'SMOOTH'); sm.factor = .4; sm.iterations = 4
apply_all(cd)
# front edges: even out the open fronts so the bands run straight
CP = np.array([v.co[:] for v in cd.data.vertices]); ge = cd.vertex_groups.new(name='fronts')
for i, c in enumerate(CP):
    if c[1] < -.0 and abs(c[0]) < .16 and c[2] < ZN: ge.add([i], float(np.clip(1 - (abs(c[0]) - openw(c[2])) / .06, 0, 1)), 'REPLACE')
sm = cd.modifiers.new('fronts', 'SMOOTH'); sm.factor = .8; sm.iterations = 12; sm.vertex_group = 'fronts'
sw = cd.modifiers.new('over3', 'SHRINKWRAP'); sw.target = dress; sw.wrap_mode = 'OUTSIDE'; sw.offset = .009; sw.wrap_method = 'NEAREST_SURFACEPOINT'
apply_all(cd); cd.vertex_groups.remove(cd.vertex_groups['fronts'])
bm = bmesh.new(); bm.from_mesh(cd.data)                         # smoothing pulls the open edges back: set them on their line again
for v in bm.verts:
    if v.is_boundary and v.co.y < -.0 and abs(v.co.x) < .16 and HEMZ + .01 < v.co.z < ZN - .03:
        k = np.clip(1 - (abs(v.co.x) - openw(v.co.z)) / .07, 0, 1)
        if k > 0: v.co.x = math.copysign(abs(v.co.x) * (1 - k) + openw(v.co.z) * k, v.co.x)
bm.to_mesh(cd.data); bm.free()
sw = cd.modifiers.new('over4', 'SHRINKWRAP'); sw.target = dress; sw.wrap_mode = 'OUTSIDE'; sw.offset = .009; sw.wrap_method = 'NEAREST_SURFACEPOINT'
apply_all(cd)
# set-in sleeves: cut along a plane across each armhole so the sleeve/body seam is a clean line
bm = bmesh.new(); bm.from_mesh(cd.data)
for s in (1, -1):
    a_, d_ = ARM[s]; n_ = d_ / np.linalg.norm(d_)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector(a_ + n_ * E('SEAMOFF', .02)), plane_no=Vector(n_))
# sleeves: smooth knitted tubes round each arm axis, from just inside the armhole seam to a little past the wrist; the
# cross-section follows the arm's own (rounded off, with ease), and opens into the armhole at the top
afl = bm.faces.layers.int['armf']
for f in [f for f in bm.faces if f[afl]]:
    c = np.array(f.calc_center_median()); s = 1 if c[0] > 0 else -1; a_, d_ = ARM[s]; n_ = d_ / np.linalg.norm(d_)
    if (c - a_) @ n_ > E('SEAMOFF', .02): bm.faces.remove(f)                          # only what covered the arm itself
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
NA = int(E('SLNA', 28)); TH_ = np.linspace(-math.pi, math.pi, NA, endpoint=False); bm.faces.ensure_lookup_table()
pl = bm.faces.layers.int.new('part')
def binr(q_, r_, w=.35):
    th = np.arctan2(q_[:, 1], q_[:, 0]); out = np.zeros(NA)
    for i in range(NA):
        d = np.abs((th - TH_[i] + math.pi) % (2 * math.pi) - math.pi); m = d < w
        out[i] = np.percentile(r_[m], 90) if m.sum() > 2 else np.nan
    ok = ~np.isnan(out); return np.interp(np.arange(NA), np.arange(NA)[ok], out[ok], period=NA) if ok.any() else np.full(NA, .05)
for s in (1, -1):
    a_, d_ = ARM[s]; ln = np.linalg.norm(d_); n_ = d_ / ln; xa = np.cross([0, 1, 0], n_); xa /= np.linalg.norm(xa); ya = np.cross(n_, xa)
    def loc(p): q = p - a_; al = q @ n_; r = q - np.outer(al, n_); return al, np.c_[-(r @ xa), r @ ya], np.linalg.norm(r, axis=1)
    BV_ = np.array([v.co[:] for v in bm.verts if v.is_boundary]); al_, q2, rr = loc(BV_)
    m = (np.sign(BV_[:, 0]) == s) & (np.abs(al_ - E('SEAMOFF', .02)) < .02) & (rr < .14); RA = binr(q2[m], rr[m]) + .004
    arm_ = np.isin(dom, ['upperL', 'upperR', 'foreL', 'foreR']) & (np.sign(P[:, 0]) == s) & (P @ n_ - a_ @ n_ > 0)
    ab, qb, rb = loc(P)
    a0, a1 = E('SEAMOFF', .02) - .012, CUFF * ln; ALS = np.arange(a0, a1 + 1e-6, E('SLSTEP', .012)); CQ, RB = [], []
    for al in ALS:
        mm = arm_ & (np.abs(ab - min(al, ln - .01)) < .015)
        if mm.sum() > 6: cq = qb[mm].mean(0); qq = qb[mm] - cq; CQ.append(cq); RB.append(binr(qq, np.linalg.norm(qq, axis=1)))
        else: CQ.append(CQ[-1] if CQ else np.zeros(2)); RB.append(RB[-1] if RB else np.full(NA, .03))
    CQ, RB = np.array(CQ), np.array(RB); kern = np.exp(-np.linspace(-2, 2, 9) ** 2); kern /= kern.sum()
    sm1 = lambda A_: np.array([np.convolve(np.pad(A_[:, k], 4, mode='edge'), kern, 'valid') for k in range(A_.shape[1])]).T
    CQ, RB = sm1(CQ), sm1(RB)                                                        # a smooth centre line and smooth radii along the sleeve
    rings = []; sv = bm.verts.layers.float_vector.get('suv') or bm.verts.layers.float_vector.new('suv')
    for al, cq, rbody in zip(ALS, CQ, RB):
        r = .5 * rbody + .5 * rbody.mean() + E('EASE', .024)
        r *= 1 - .1 * ss(CUFF - E('CUFFBAND', .13), CUFF - E('CUFFBAND', .13) + .03, al / ln)       # the ribbed cuff draws in
        w = ss(E('SEAMOFF', .02) + .045, E('SEAMOFF', .02), al); r = r * (1 - w) + RA * w
        cq_ = cq * ss(E('SEAMOFF', .02), E('SEAMOFF', .02) + .06, al)              # the ring follows the arm below the shoulder
        ctr_ = a_ + n_ * al - cq_[0] * xa + cq_[1] * ya; ring = []
        for rk, t in zip(r, TH_):
            v_ = bm.verts.new(ctr_ + rk * (-math.cos(t) * xa + math.sin(t) * ya)); v_[sv] = (t, al, 0); ring.append(v_)
        rings.append(ring)
    for j in range(len(rings) - 1):
        for i in range(NA):
            f = bm.faces.new((rings[j][i], rings[j][(i + 1) % NA], rings[j + 1][(i + 1) % NA], rings[j + 1][i])); f[pl] = s; f.smooth = True
    fs_ = [f for f in bm.faces if f[pl] == s]; bm.normal_update(); f0 = fs_[len(fs_) // 2]; c0 = np.array(f0.calc_center_median())
    q0 = c0 - a_ - ((c0 - a_) @ n_) * n_
    if np.array(f0.normal) @ q0 < 0: bmesh.ops.reverse_faces(bm, faces=fs_)
bm.to_mesh(cd.data); bm.free()
# ---- UVs: torso = (arc round the body axis, height); sleeves = (arc round the arm axis, distance along it); metres
bm = bmesh.new(); bm.from_mesh(cd.data); uvl = bm.loops.layers.uv.new('UVMap') if not bm.loops.layers.uv else bm.loops.layers.uv[0]; pl = bm.faces.layers.int['part']; svl = bm.verts.layers.float_vector['suv']
FR = {}
for s in (1, -1):
    a_, d_ = ARM[s]; n_ = d_ / np.linalg.norm(d_); xa = np.cross([0, 1, 0], n_); xa /= np.linalg.norm(xa); ya = np.cross(n_, xa); FR[s] = (a_, n_, xa, ya, np.linalg.norm(d_))
part = {}; rib = {}
yc_ = np.mean([v.co.y for v in bm.verts])
for f in bm.faces:
    c = np.array(f.calc_center_median()); s = 1 if c[0] > 0 else -1; t_ = armt(c)
    a_, d_ = ARM[s]; q_ = c - a_ - t_ * d_                              # off the arm's axis
    part[f] = f[pl]
    isrib = (c[2] < HEMZ + E('HEMBAND', .05) and part[f] == 0) or (part[f] != 0 and t_ > CUFF - E('CUFFBAND', .13))
    if part[f] == 0 and c[1] < -.02 and abs(abs(c[0]) - openw(c[2])) < E('FRONTBAND', .028): isrib = True
    if part[f] == 0 and c[2] > ZN - .03: isrib = True
    f.material_index = 1 if isrib else 0; rib[f] = isrib
    for l in f.loops:
        p = np.array(l.vert.co)
        if part[f] == 0:
            a = math.atan2(-p[0], p[1] - yc_); l[uvl].uv = (a * .17, p[2])
        else:
            t_, al_, _ = l.vert[svl]; tt = t_ + (2 * math.pi if t_ < 0 and max(x_[svl][0] for x_ in f.verts) > 2 else 0)
            l[uvl].uv = (tt * .055, al_)                                                     # wrap seam under the arm
PART = np.array([part[f] for f in bm.faces]); bm.to_mesh(cd.data); bm.free()
ribm = np.array([p.material_index == 1 for p in cd.data.polygons])
# ---- relief: Displace by the cable map along the normals (rib faces get the rib map through a vertex group mask)
ti = bpy.data.textures.new('cable', 'IMAGE'); ti.image = bpy.data.images.load(os.path.join(OD, 'tex', 'cable.png')); ti.extension = 'REPEAT'
ti.repeat_x = 1; ti.repeat_y = 1
g = cd.vertex_groups.new(name='cable'); gv = np.ones(len(cd.data.vertices))
for p in cd.data.polygons:
    if p.material_index == 1:
        for vi in p.vertices: gv[vi] = 0
for i in np.where(gv > 0)[0]: g.add([int(i)], 1., 'REPLACE')
# the UVs are in metres: a cable column is CABW wide and a repeat CABH tall
mp = cd.data.uv_layers.new(name='cableuv')
for i, l in enumerate(cd.data.uv_layers['UVMap'].data): mp.data[i].uv = (l.uv[0] / E('CABW', .085), l.uv[1] / E('CABH', .11))
knit = bpy.data.materials.new('cardigan_knit'); ribm_ = bpy.data.materials.new('cardigan_rib'); suede = bpy.data.materials.new('suede')
for m in (knit, ribm_, suede): cd.data.materials.append(m)                       # slots first, so modifiers keep the rib indices
sub = cd.modifiers.new('sub', 'SUBSURF'); sub.levels = int(E('CARDSUB', 2))
dp = cd.modifiers.new('cable', 'DISPLACE'); dp.texture = ti; dp.texture_coords = 'UV'; dp.uv_layer = 'cableuv'; dp.strength = E('CABD', .010); dp.mid_level = .3; dp.vertex_group = 'cable'
dc_ = cd.modifiers.new('trim', 'DECIMATE'); dc_.ratio = E('CARDDEC', .72)
so = cd.modifiers.new('thick', 'SOLIDIFY'); so.thickness = .008; so.offset = -1; so.use_rim = True
apply_all(cd); bpy.ops.object.shade_smooth()
# ---- elbow patches: the sleeve's back faces round the elbow, lifted and thickened
SUV = np.zeros(len(cd.data.vertices) * 3); cd.data.attributes['suv'].data.foreach_get('vector', SUV); SUV = SUV.reshape(-1, 3)
PARTF = np.zeros(len(cd.data.polygons), np.int32); cd.data.attributes['part'].data.foreach_get('value', PARTF)
pats = []
for s, k in ((1, 'L'), (-1, 'R')):
    el = jp('lowerarm01.' + k, 'head'); a_, n_, xa, ya, ln = FR[s]
    ela = (el - a_) @ n_
    def kp(f, ela=ela, s=s):
        if cd.data.polygons[f.index].material_index != 0 or PARTF[f.index] != s: return False
        t_, al_ = SUV[list(f.verts[i_].index for i_ in range(len(f.verts)))].mean(0)[:2]
        return ((t_ - math.pi / 2) / .62) ** 2 + ((al_ - ela) / .055) ** 2 < 1      # an oval on the back of the elbow
    pt = dup_faces(cd, 'patch', kp)
    bm = bmesh.new(); bm.from_mesh(pt.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal @ Vector((0, 1, .3)) < 0], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(pt.data); bm.free()
    pd = pt.modifiers.new('lift', 'DISPLACE'); pd.strength = .002; pd.mid_level = 0
    ps = pt.modifiers.new('sm', 'SMOOTH'); ps.factor = .5; ps.iterations = 6
    so_ = pt.modifiers.new('t', 'SOLIDIFY'); so_.thickness = .002; so_.offset = 1; apply_all(pt); bpy.ops.object.shade_smooth(); pats.append(pt)
def pbr(m, col, rough):
    m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m
pbr(knit, (.47, .28, .135), .95); pbr(ribm_, (.45, .27, .13), .95); pbr(suede, (.24, .14, .08), .9)
for m, img, sc_ in ((knit, 'cable.png', (1 / E('CABW', .085), 1 / E('CABH', .11))), (ribm_, 'rib.png', (1 / .05, 1 / .05))):
    nt = m.node_tree; b = m.node_tree.nodes['Principled BSDF']
    uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'UVMap'; mp_ = nt.nodes.new('ShaderNodeMapping'); mp_.inputs['Scale'].default_value = (*sc_, 1)
    ti_ = nt.nodes.new('ShaderNodeTexImage'); ti_.image = bpy.data.images.load(os.path.join(OD, 'tex', img)); ti_.image.colorspace_settings.name = 'Non-Color'
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1.0; bp.inputs['Distance'].default_value = .004
    nt.links.new(uvn.outputs['UV'], mp_.inputs['Vector']); nt.links.new(mp_.outputs['Vector'], ti_.inputs['Vector']); nt.links.new(ti_.outputs['Color'], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    # a little shading from the height: deeper stitches darker
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = .8
    mx.inputs['A'].default_value = b.inputs['Base Color'].default_value; nt.links.new(ti_.outputs['Color'], mx.inputs['B'])
    ad = nt.nodes.new('ShaderNodeMix'); ad.data_type = 'RGBA'; ad.inputs['Factor'].default_value = .5; ad.inputs['A'].default_value = b.inputs['Base Color'].default_value
    nt.links.new(mx.outputs['Result'], ad.inputs['B']); nt.links.new(ad.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Sheen Weight'].default_value = .5
for pt in pats: pt.data.materials.clear(); pt.data.materials.append(knit); pt.data.materials.append(ribm_); pt.data.materials.append(suede); [setattr(p, 'material_index', 2) for p in pt.data.polygons]
cd = join([cd] + pats, 'Hazel_Cardigan')
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', **{k: L[k] for k in L.files}, chem=HEMZ)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, {o.name: len(o.data.vertices) for o in sc.objects if o.type == 'MESH'})
