"""Wolf stage B2 (Blender): two gold chains of real links laid on the chest and round the neck, a belt buckle, claws on the toes.
Saves out/b2.blend (adds objects 'chain', 'buckle', 'claws'; fur cards under the chains are removed)."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
sc = bpy.context.scene; ob = bpy.data.objects['wolf']; me = ob.data; fur = bpy.data.objects.get('fur')
dg = bpy.context.evaluated_depsgraph_get(); bvh = BVHTree.FromObject(ob, dg)
nv = len(me.vertices); P = np.zeros(nv * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
def activate(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def pbr(name, col, rough, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
gold = pbr('gold', (.83, .55, .17), .28, 1.0)
# ---------------- chains: a tilted loop round the neck, dropped onto the body, links every pitch along it
def chain_path(zb, zf, yc, rmax):
    """A necklace: at each angle round the neck axis the surface point at the chain's height; where that would be out on the
    shoulder (further than rmax from the axis) the chain goes over the top of the shoulder instead."""
    pts = []
    for th in np.linspace(0, 2 * math.pi, 240, endpoint=False):
        zz = zb + (zf - zb) * (1 - math.cos(th)) / 2; d = Vector((math.sin(th), math.cos(th), 0)); o = Vector((0, yc, zz))
        loc, nor, idx, dist = bvh.ray_cast(o, d)
        if loc is None: continue
        if math.cos(th) > .15:                      # nape: the chain runs close round the neck, under the mane
            pts.append(np.array(o + d * min(dist + .004, E('NAPER', .125)))); continue
        if dist > rmax:
            p = o + d * rmax; l2, n2, i2, d2 = bvh.ray_cast(p, Vector((0, 0, 1)))
            if l2 is None or d2 > .12: pts.append(np.array(p)); continue
            loc = l2; off = Vector((0, 0, 1))
        else: off = d
        pts.append(np.array(loc + off * E('CHOFF', .006)))
    return np.array(pts)
def resample(pts, pitch):
    q = np.r_[pts, pts[:1]]; seg = np.linalg.norm(np.diff(q, axis=0), axis=1); s = np.r_[0, np.cumsum(seg)]; n = int(round(s[-1] / pitch))
    t = np.linspace(0, s[-1], n, endpoint=False); return np.stack([np.interp(t, s, q[:, k]) for k in range(3)], 1)
def smooth_loop(p, it):
    for _ in range(it): p = .5 * p + .25 * (np.roll(p, 1, 0) + np.roll(p, -1, 0))
    return p
links = []
for ci, (zb, zf, R_, r_, rx, ryb, ryf) in enumerate(((E('CH1B', 1.63), E('CH1F', 1.50), .0080, .0021, .19, 0, 0), (E('CH2B', 1.645), E('CH2F', 1.56), .0066, .0018, .165, 0, 0))):
    path = smooth_loop(chain_path(zb, zf, E('CHY', .03), rx), 10); pitch = R_ * 1.55; pp = resample(path, pitch); n = len(pp)
    print('chain', ci, 'links', n, 'low point', pp[np.argmin(pp[:, 1])].round(3))
    for i in range(n):
        tng = Vector(pp[(i + 1) % n] - pp[i - 1]).normalized(); _l, out, _i, _d = bvh.find_nearest(Vector(pp[i])); out = out if out is not None else Vector((0, -1, 0))
        side = tng.cross(out).normalized(); out = side.cross(tng).normalized()
        bpy.ops.mesh.primitive_torus_add(major_radius=R_, minor_radius=r_, major_segments=8, minor_segments=4)
        L = bpy.context.object
        # torus lies in its local XY plane: long axis = tangent; flat on the body (normal = out) or on edge, alternately
        ax_n = out if i % 2 == 0 else side; ax_s = tng.cross(ax_n).normalized()
        M = Matrix((tng * 1.3, ax_s, ax_n)).transposed().to_4x4(); M.translation = Vector(pp[i]) + out * (0 if i % 2 == 0 else .001)
        L.matrix_world = M; links.append(L)
activate(links[0]); [l.select_set(True) for l in links]; bpy.ops.object.join(); ch = bpy.context.object; ch.name = 'chain'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.shade_smooth(); ch.data.materials.append(gold)
# fur cards that would cover the chains: removed
if fur:
    from scipy.spatial import cKDTree
    CP = np.array([v.co[:] for v in ch.data.vertices]); tr = cKDTree(CP)
    fm = fur.data; FV = np.array([v.co[:] for v in fm.vertices]).reshape(-1, 4, 3); d, _ = tr.query(FV[:, :2].mean(1)); d2, _ = tr.query(FV.mean(1))
    kill = (np.minimum(d, d2) < E('CHCLEAR', .022)) & (FV[:, 0, 1] < .02)
    bm = bmesh.new(); bm.from_mesh(fm); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.where(kill)[0]], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(fm); bm.free(); print('fur cards removed at the chains', int(kill.sum()))
# ---------------- belt buckle: bevelled frame + prong on the belt's front
zbk = (E('ZB0', 1.068) + E('ZB1', 1.118)) / 2
loc, nor, idx, dist = bvh.ray_cast(Vector((0, -1, zbk)), Vector((0, 1, 0)))
bpy.ops.mesh.primitive_cube_add(size=1, location=loc + Vector((0, -.004, 0))); bk = bpy.context.object; bk.name = 'buckle'; bk.scale = (.058, .009, .044)
bpy.ops.object.transform_apply(scale=True)
bm = bmesh.new(); bm.from_mesh(bk.data); ff = [f for f in bm.faces if abs(f.normal.y) > .9]
r = bmesh.ops.inset_individual(bm, faces=ff, thickness=.0075); bmesh.ops.delete(bm, geom=ff, context='FACES')
bm.to_mesh(bk.data); bm.free()
activate(bk); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.bridge_edge_loops(); bpy.ops.object.mode_set(mode='OBJECT')
bv = bk.modifiers.new('bevel', 'BEVEL'); bv.width = .002; bv.segments = 2; bpy.ops.object.modifier_apply(modifier='bevel')
bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.0025, depth=.05, location=loc + Vector((.004, -.008, 0)), rotation=(0, math.pi / 2, 0)); pr = bpy.context.object
activate(bk); pr.select_set(True); bpy.ops.object.join(); bk = bpy.context.object; bk.name = 'buckle'; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
bk.data.materials.append(pbr('steel', (.62, .62, .64), .32, 1.0))
# ---------------- claws: a curved cone on each toe tip (toe tips = the foremost low points of each foot, four across)
claws = []
for sg in (1, -1):
    m = (np.sign(P[:, 0]) == sg) & (P[:, 2] < .075) & (P[:, 1] < np.percentile(P[(P[:, 2] < .075), 1], 30))
    Q = P[m]; x0, x1 = np.percentile(Q[:, 0], [2, 98]); nt_ = int(E('TOES', 4)); edges = np.linspace(x0, x1, nt_ + 1)
    for k in range(nt_):
        q = Q[(Q[:, 0] >= edges[k]) & (Q[:, 0] <= edges[k + 1])]
        if len(q) < 5: continue
        tip = q[np.argmin(q[:, 1])]; tip = np.array([np.median(q[q[:, 1] < tip[1] + .012, 0]), tip[1], np.median(q[q[:, 1] < tip[1] + .012, 2])])
        bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=E('CLAWR', .0085), radius2=.0012, depth=E('CLAWL', .034)); c = bpy.context.object
        dirv = Vector((sg * .04 * (k - 1.5), -1, -.38)).normalized()
        c.matrix_world = Matrix.Translation(Vector(tip) + dirv * (E('CLAWL', .034) / 2 - .008) + Vector((0, 0, .004))) @ dirv.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        sd = c.modifiers.new('bend', 'SIMPLE_DEFORM'); sd.deform_method = 'BEND'; sd.deform_axis = 'X'; sd.angle = math.radians(-28)
        activate(c); bpy.ops.object.modifier_apply(modifier='bend'); claws.append(c)
activate(claws[0]); [c.select_set(True) for c in claws]; bpy.ops.object.join(); cl = bpy.context.object; cl.name = 'claws'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.shade_smooth()
cl.data.materials.append(pbr('claw', (.20, .19, .18), .45)); print('claws', len(claws))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, {o.name: len(o.data.polygons) for o in sc.objects if o.type == 'MESH'})
