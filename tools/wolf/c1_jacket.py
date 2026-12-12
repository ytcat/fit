"""Wolf stage C1 (Blender): biker jacket as a second look. A shell is taken from the torso and arms of the figure (Decimate,
Displace, Corrective Smooth, Shrinkwrap, Solidify), opened down the front; lapels, collar, hem belt, epaulettes, zips and snaps
are separate pieces set on it. Saves out/c1.blend (object 'jacket'; attribute 'm_under' on the body = hidden under the jacket;
fur cards under it go to 'fur_under')."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
sc = bpy.context.scene; body = bpy.data.objects['wolf']; me = body.data; nv = len(me.vertices)
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def co(o): a = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def get(n): a = np.zeros(nv); me.attributes[n].data.foreach_get('value', a); return a
def pbr(name, col, rough, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
P = co(body); arm = get('m_arm') > .5; glove = get('m_glove') > .5; head = get('m_head')
ZH = E('JHEM', 1.10); ZC = E('JCOL', 1.675)
# ---- shell: an inflated, voxel-remeshed and smoothed copy of the figure, cut to a jacket
src = body.copy(); src.data = body.data.copy(); sc.collection.objects.link(src); src.name = 'jacket'; jk = src; jk.data.materials.clear()
for a_ in list(jk.data.attributes):
    if a_.name.startswith('m_') or a_.name == 'cls':
        try: jk.data.attributes.remove(a_)
        except Exception: pass
while jk.data.uv_layers: jk.data.uv_layers.remove(jk.data.uv_layers[0])
m_ = jk.modifiers
x_ = m_.new('ease', 'DISPLACE'); x_.strength = E('JOUT0', .010); x_.mid_level = 0
x_ = m_.new('vox', 'REMESH'); x_.mode = 'VOXEL'; x_.voxel_size = E('JVOX', .011); x_.use_smooth_shade = True
x_ = m_.new('soften', 'SMOOTH'); x_.factor = .5; x_.iterations = int(E('JSM', 80))
x_ = m_.new('ease2', 'DISPLACE'); x_.strength = E('JOUT', .022); x_.mid_level = 0
x_ = m_.new('soften2', 'SMOOTH'); x_.factor = .5; x_.iterations = 6
apply_all(jk); bpy.ops.object.shade_smooth()
wr = {sg: P[arm & (np.sign(P[:, 0]) == sg)][:, 2].min() + E('GLOVEH', .30) - E('SLEEVE', .035) for sg in (1, -1)}
def smooth_boundary(bm, iters, fixed=lambda v: False):
    for it in range(iters):
        new = {}
        for v in bm.verts:
            if not v.is_boundary or fixed(v): continue
            nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb) == 2: new[v] = v.co * .5 + (nb[0].co + nb[1].co) * .25
        for v, c in new.items(): v.co = c
def cut(sel, zc, up=False):
    activate(jk); bpy.ops.object.mode_set(mode='EDIT'); b_ = bmesh.from_edit_mesh(jk.data)
    for v in b_.verts: v.select_set(bool(sel(v.co)))
    b_.select_flush(True); bmesh.update_edit_mesh(jk.data)
    bpy.ops.mesh.bisect(plane_co=(0, 0, zc), plane_no=(0, 0, 1), clear_inner=not up, clear_outer=up); bpy.ops.object.mode_set(mode='OBJECT')
AX = E('ARMX', .30)
cut(lambda c: abs(c.x) < AX and c.z < 1.25, ZH)
for sg in (1, -1): cut(lambda c, sg=sg: c.x * sg >= AX and c.z < 1.25, wr[sg])
# small fix: blurred clearance push, so the shell clears the body without printing its muscles
def clearance(rounds=2):
    bb = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get()); CL = E('JCLEAR', .014)
    for it in range(rounds):
        mj = jk.data; mj.update(); n = len(mj.vertices); ed = np.zeros(len(mj.edges) * 2, int); mj.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
        dfc = np.zeros(n); nr = np.zeros((n, 3))
        for v in mj.vertices:
            loc, nor, i, dd = bb.find_nearest(v.co); sd = (v.co - loc).dot(nor); dfc[v.index] = max(0., CL - sd); nr[v.index] = v.normal
        for k in range(8):
            mx = dfc.copy(); np.maximum.at(mx, ed[:, 0], dfc[ed[:, 1]] * .95); np.maximum.at(mx, ed[:, 1], dfc[ed[:, 0]] * .95); dfc = mx
        cnt = np.zeros(n); np.add.at(cnt, ed[:, 0], 1); np.add.at(cnt, ed[:, 1], 1)
        for k in range(10):
            sm = np.zeros(n); np.add.at(sm, ed[:, 0], dfc[ed[:, 1]]); np.add.at(sm, ed[:, 1], dfc[ed[:, 0]]); dfc = np.maximum(dfc * .5 + .5 * sm / np.maximum(cnt, 1), 0)
        C = co(jk) + nr * dfc[:, None]; mj.vertices.foreach_set('co', C.ravel()); mj.update(); print('clearance pass', it, int((dfc > .001).sum()), dfc.max().round(4))
clearance()
# ---- openings: the front (narrow at the hem, wide at the chest) and the neck; then the cut edges are evened out
gz = lambda zz: np.interp(zz, [ZH, 1.30, 1.50, 1.62, 1.70], [E('JG0', .028), .05, .115, .14, .15])
NC = (0., E('NCY', .06)); NRX = E('NRX', .172); NRY = E('NRY', .150); NZ = E('NZ', 1.50)
_, nn = cKDTree(P).query(co(jk)); hd = head[nn] > .5; gl = glove[nn]
bm = bmesh.new(); bm.from_mesh(jk.data)
def gone(f):
    c = f.calc_center_median()
    if c.z > NZ and ((c.x - NC[0]) / NRX) ** 2 + ((c.y - NC[1]) / NRY) ** 2 < 1: return True
    if c.z > ZC + .03 and abs(c.x) < .26: return True
    if all(hd[v.index] for v in f.verts): return True
    return f.normal.y < -.15 and abs(c.x) < gz(c.z) and c.y < 0
bmesh.ops.delete(bm, geom=[f for f in bm.faces if gone(f)], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
# keep only the biggest piece
bm.verts.ensure_lookup_table(); seen = {}; comps = []
for v in bm.verts:
    if v.index in seen: continue
    st = [v]; seen[v.index] = 1; cc = [v]
    while st:
        u = st.pop()
        for e in u.link_edges:
            w = e.other_vert(u)
            if w.index not in seen: seen[w.index] = 1; st.append(w); cc.append(w)
    comps.append(cc)
comps.sort(key=len, reverse=True)
for cc in comps[1:]: bmesh.ops.delete(bm, geom=cc, context='VERTS')
for it in range(int(E('EDGESM', 12))):
    new = {}
    for v in bm.verts:
        if not v.is_boundary: continue
        nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
        if len(nb) == 2 and not (abs(v.co.z - ZH) < .004 or min(abs(v.co.z - wr[1]), abs(v.co.z - wr[-1])) < .004): new[v] = v.co * .5 + (nb[0].co + nb[1].co) * .25
    for v, c in new.items(): v.co = c
smooth_boundary(bm, 0)
ne = [e for e in bm.edges if e.is_boundary and all(v.co.z > NZ + .03 and (abs(v.co.x) > gz(v.co.z) + .03 or v.co.y > 0) for v in e.verts)]
r_ = bmesh.ops.extrude_edge_only(bm, edges=ne)
for v in [g for g in r_['geom'] if isinstance(g, bmesh.types.BMVert)]:
    d2 = Vector((NC[0] - v.co.x, NC[1] - v.co.y, 0)); v.co += d2.normalized() * E('NIN', .022) + Vector((0, 0, E('NUP', .03)))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
bm.to_mesh(jk.data); bm.free(); jk.data.update()
shell = jk.copy(); shell.data = jk.data.copy()                     # thin copy for projections
bvh = BVHTree.FromObject(shell, bpy.context.evaluated_depsgraph_get()) if False else None
sc.collection.objects.link(shell); shell.name = 'jshell'; bpy.context.view_layer.update()
bvh = BVHTree.FromObject(shell, bpy.context.evaluated_depsgraph_get())
so = jk.modifiers.new('thick', 'SOLIDIFY'); so.thickness = .006; so.offset = -1; apply_all(jk); bpy.ops.object.shade_smooth()
pieces = []
def proj(xx, zz, off=.0):
    loc, nor, i, dd = bvh.ray_cast(Vector((xx, -1.0, zz)), Vector((0, 1, 0)))
    if loc is None: loc, nor, i, dd = bvh.find_nearest(Vector((xx, -.2, zz)))
    if nor.y > 0: nor = -nor
    return loc + nor * off, nor
def strip_from(obj, sel, name, push, thick):
    """Copy the faces of obj whose vertices all satisfy sel, push them out and give them thickness."""
    bm = bmesh.new(); bm.from_mesh(obj.data); V = np.array([v.co[:] for v in bm.verts]); keep = sel(V)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(keep[v.index] for v in f.verts)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    smooth_boundary(bm, 14)
    m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o = bpy.data.objects.new(name, m); sc.collection.objects.link(o)
    a = o.modifiers.new('push', 'DISPLACE'); a.strength = push; a.mid_level = 0
    b = o.modifiers.new('thick', 'SOLIDIFY'); b.thickness = thick; b.offset = 1
    apply_all(o); bpy.ops.object.shade_smooth(); pieces.append(o); return o
SV = co(shell)
# collar: the top band of the shell at the back and sides, standing a little proud
strip_from(shell, lambda V: (V[:, 2] > NZ - .02) & ((((V[:, 0] - NC[0]) / (NRX + E('COLW', .07))) ** 2 + ((V[:, 1] - NC[1]) / (NRY + E('COLW', .07))) ** 2) < 1) & ((V[:, 1] > -.02) | (np.abs(V[:, 0]) > gz(V[:, 2]) + .0)), 'collar', .010, .008)
# hem belt
strip_from(shell, lambda V: (V[:, 2] < ZH + E('JBELT', .042)) & (np.abs(V[:, 0]) < .36) & (np.linalg.norm(V[:, :2], axis=1) < .40), 'jbelt', .004, .005)
# cuffs
for sg in (1, -1): strip_from(shell, lambda V, sg=sg: (np.sign(V[:, 0]) == sg) & (np.abs(V[:, 0]) > .33) & (V[:, 2] < wr[sg] + .05), 'cuff' + 'LR'[sg > 0], .003, .004)
# lapels: a notched panel each side of the opening, laid on the chest
def lapel(sg):
    from scipy.spatial import Delaunay
    from matplotlib.path import Path
    pts = np.array([(.135, 1.635), (.285, 1.59), (.243, 1.525), (.268, 1.478), (.06, 1.20), (.088, 1.40), (.12, 1.53)]); pts[:, 0] *= E('LAPW', 1.0)
    ring = np.concatenate([np.linspace(pts[i], pts[(i + 1) % len(pts)], 14, endpoint=False) for i in range(len(pts))])
    gx, gy = np.meshgrid(np.arange(.04, .30, .011), np.arange(1.18, 1.65, .011)); G = np.c_[gx.ravel(), gy.ravel()]; pa = Path(pts)
    G = G[pa.contains_points(G, radius=-.006)]; A2 = np.concatenate([ring, G]); T = Delaunay(A2).simplices
    T = [t for t in T if pa.contains_point(A2[t].mean(0), radius=-.0005)]
    bm = bmesh.new(); vs = [bm.verts.new(proj(sg * a, b, E('LAPOFF', .010))[0]) for a, b in A2]
    for t in T:
        try: bm.faces.new([vs[i] for i in (t if sg > 0 else t[::-1])])
        except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    m = bpy.data.meshes.new('lapel'); bm.to_mesh(m); bm.free(); o = bpy.data.objects.new('lapel' + 'LR'[sg > 0], m); sc.collection.objects.link(o)
    if np.mean([p.normal.y for p in m.polygons]) > 0: m.flip_normals()
    s1 = o.modifiers.new('sm', 'SMOOTH'); s1.iterations = 4; s2 = o.modifiers.new('thick', 'SOLIDIFY'); s2.thickness = .006; s2.offset = 1
    apply_all(o); bpy.ops.object.shade_smooth(); pieces.append(o)
lapel(1); lapel(-1)
steel = pbr('zip', (.62, .62, .64), .3, 1.0); metal = []
def tube(points, r, name):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('POLY'); sp.points.add(len(points) - 1)
    for i, p in enumerate(points): sp.points[i].co = (*p, 1)
    cu.bevel_depth = r; cu.bevel_resolution = 1; o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o)
    activate(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; bpy.ops.object.shade_smooth(); metal.append(o); return o
def line(a, b, n=14, off=.006): return [proj(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, off)[0] for t in np.linspace(0, 1, n)]
tube(line((.10, 1.41), (.19, 1.315)), .0045, 'zip_chest'); tube(line((.085, 1.225), (.185, 1.19)), .0045, 'zip_pktL'); tube(line((-.185, 1.19), (-.085, 1.225)), .0045, 'zip_pktR')
for sg in (1, -1): tube([proj(sg * (gz(zz) + .008), zz, .005)[0] for zz in np.linspace(ZH + .05, 1.275, 16)], .004, 'zip_main')
def snap(xx, zz, off=.012):
    p, n = proj(xx, zz, off); bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=.0075, depth=.004); c = bpy.context.object
    c.matrix_world = Matrix.Translation(p) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4(); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)); metal.append(c)
for sg in (1, -1): snap(sg * .262, 1.575, .02); snap(sg * .085, 1.32, .015)
# cuff zips on the back of each forearm
for sg in (1, -1):
    sv = SV[(np.sign(SV[:, 0]) == sg) & (np.abs(SV[:, 0]) > AX) & (np.abs(SV[:, 2] - wr[sg] - .08) < .03)]; cx = sv[:, 0].mean() + sg * .02; zp = []
    for zz in np.linspace(wr[sg] + .012, wr[sg] + .15, 10):
        loc, nor, i, dd = bvh.ray_cast(Vector((cx, 1.0, zz)), Vector((0, -1, 0)))
        if loc is not None: zp.append(loc + nor * .004)
    if len(zp) > 3: tube(zp, .004, 'zip_cuff')
# hem belt buckle
p, n = proj(.075, ZH + .022, .011); bpy.ops.mesh.primitive_cube_add(size=1); bk = bpy.context.object; bk.scale = (.04, .034, .006)
bk.matrix_world = Matrix.Translation(p) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((.04, .034, .006, 1))
bv = bk.modifiers.new('bevel', 'BEVEL'); bv.width = .003; bv.segments = 2; apply_all(bk); metal.append(bk)
# epaulettes: a strap on each shoulder with a snap at the outer end
sbvh = bvh
for sg in (1, -1):
    hits = []
    for xx in (sg * .215, sg * .315):
        loc, nor, i, dd = sbvh.ray_cast(Vector((xx, E('EPY', .05), 2.2)), Vector((0, 0, -1))); hits.append(loc)
    if None in hits: continue
    a_, b_ = hits; mid = (a_ + b_) / 2; xax = (b_ - a_).normalized(); yax = Vector((0, 1, 0)); zax = xax.cross(yax).normalized() * (1 if sg > 0 else -1)
    zax = zax if zax.z > 0 else -zax; yax = zax.cross(xax).normalized()
    M = Matrix((xax, yax, zax)).transposed().to_4x4(); M.translation = mid + zax * .010
    bpy.ops.mesh.primitive_cube_add(size=1); ep = bpy.context.object; ep.matrix_world = M @ Matrix.Diagonal(((b_ - a_).length * 1.05, .042, .007, 1))
    bv = ep.modifiers.new('bevel', 'BEVEL'); bv.width = .0025; bv.segments = 2; apply_all(ep); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)); pieces.append(ep)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=.0075, depth=.004); c = bpy.context.object
    Mc = M.copy(); Mc.translation = b_ - xax * .018 + zax * .016; c.matrix_world = Mc; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40)); metal.append(c)
bpy.data.objects.remove(shell)
# ---- leather material (shader nodes): black, fine grain, soft creases, sheen on the ridges
lm = bpy.data.materials.new('jacket_leather'); lm.use_nodes = True; nt = lm.node_tree; b = nt.nodes['Principled BSDF']; N = nt.nodes.new; Lk = nt.links.new
tc = N('ShaderNodeTexCoord'); vo = N('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 380; Lk(tc.outputs['Object'], vo.inputs['Vector'])
nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 11; nz.inputs['Detail'].default_value = 5; Lk(tc.outputs['Object'], nz.inputs['Vector'])
mp = N('ShaderNodeMapRange'); mp.inputs['From Max'].default_value = .12; Lk(vo.outputs['Distance'], mp.inputs['Value'])
ad = N('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = E('JWRINK', 1.6); Lk(nz.outputs['Fac'], ad.inputs[0]); Lk(mp.outputs['Result'], ad.inputs[2])
bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .18; bp.inputs['Distance'].default_value = .003; Lk(ad.outputs[0], bp.inputs['Height']); Lk(bp.outputs['Normal'], b.inputs['Normal'])
cr = N('ShaderNodeMix'); cr.data_type = 'RGBA'; cr.inputs[6].default_value = (.004, .004, .005, 1); cr.inputs[7].default_value = (.014, .014, .016, 1); Lk(nz.outputs['Fac'], cr.inputs[0]); Lk(cr.outputs[2], b.inputs['Base Color'])
rr = N('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = .42; rr.inputs['To Max'].default_value = .26; Lk(nz.outputs['Fac'], rr.inputs['Value']); Lk(rr.outputs['Result'], b.inputs['Roughness'])
for o in [jk] + pieces: o.data.materials.clear(); o.data.materials.append(lm)
for o in metal: o.data.materials.clear(); o.data.materials.append(steel)
activate(jk); [o.select_set(True) for o in pieces + metal]; bpy.ops.object.join(); jk = bpy.context.object; jk.name = 'jacket'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# ---- what the jacket hides: body surface and fur cards close under it (not the chest seen in the opening)
JV = co(jk); tr = cKDTree(JV); dd, _ = tr.query(P); under = (dd < E('UNDER', .05)) & ~glove & ~((np.abs(P[:, 0]) < gz(P[:, 2]) + .02) & (P[:, 1] < 0)) & (P[:, 2] > ZH - .0) & (P[:, 2] < ZC + .01) & (head < .3)
at = me.attributes.new('m_under', 'FLOAT', 'POINT'); at.data.foreach_set('value', under.astype(float))
fur = bpy.data.objects.get('fur')
if fur:
    FV = co(fur).reshape(-1, 4, 3); root = FV[:, :2].mean(1); _, ni = cKDTree(P).query(root); hid = under[ni]
    bm = bmesh.new(); bm.from_mesh(fur.data); bm.faces.ensure_lookup_table()
    fu = fur.copy(); fu.data = fur.data.copy(); fu.name = 'fur_under'; sc.collection.objects.link(fu)
    for o, kill in ((fur, hid), (fu, ~hid)):
        b2 = bmesh.new(); b2.from_mesh(o.data); b2.faces.ensure_lookup_table()
        bmesh.ops.delete(b2, geom=[b2.faces[i] for i in np.where(kill)[0]], context='FACES'); bmesh.ops.delete(b2, geom=[v for v in b2.verts if not v.link_faces], context='VERTS')
        b2.to_mesh(o.data); b2.free()
    bm.free(); print('fur cards under the jacket', int(hid.sum()), 'kept', int((~hid).sum()))
print('jacket faces', len(jk.data.polygons), 'body verts under', int(under.sum()))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT)
