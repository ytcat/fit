"""Wolf stage D1.5 (Blender), run from d2_rig.py right after d1.blend is opened: the clothes that used to be paint become real pieces.
  Wolf_Tank / Wolf_TankUnder  black tank top cut from the torso surface along a clean neckline, armholes and hem (was ragged paint)
  Wolf_Boots                  black leather boots with a sole, built over the shins and feet (voxel remesh of the leg + a toe box)
The bare feet, their claws and the torso under the shirt are removed after skinning (face flag 'gone'), shoulder tuft cards are dropped."""
import bpy, bmesh, os, math, numpy as np
from mathutils import Vector
_E = lambda k, d: float(os.environ.get(k, d))
_ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
TANK_Z0 = _E('TANKZ0', 1.128); BOOT_TOP = _E('BOOTTOP', .385)
def _act(o, others=()):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for x in others: x.select_set(True)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def _mat(name, col, rough, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; return m
def _copy(o, name):
    c = o.copy(); c.data = o.data.copy(); c.name = name; bpy.context.scene.collection.objects.link(c)
    for m in list(c.modifiers): c.modifiers.remove(m)
    return c
def tank_f(x, y, z):
    """> 0 inside the tank top (metres, roughly a distance): hem at the belt, armholes, a deep scoop in front and a shallow one behind."""
    ax = np.abs(x); t = _ss(-.02, .12, y)                                   # 0 front .. 1 back
    xa = np.where(z < 1.275, _E('TORSOX', .25), _E('ARMX', .168) + _E('ARMW', .062) * np.exp(-(np.maximum(z, 1.275) - 1.275) / .07))
    z0 = _E('SCZ', 1.655); a = _E('SCA', .098); d = _E('SCDF', .20) * (1 - t) + _E('SCDB', .06) * t
    r = np.sqrt((ax / a) ** 2 + (np.maximum(z0 - z, 0) / d) ** 2); sc = np.where(z < z0, (r - 1) * a, ax - (a + (z - z0) * .35))
    return np.minimum(np.minimum(z - TANK_Z0, xa - ax), sc)
def _attr(me, n): a = np.zeros(len(me.vertices)); me.attributes[n].data.foreach_get('value', a); return a
def make_tank():
    W, U = bpy.data.objects['Wolf'], bpy.data.objects['Wolf_Under']; cs = []
    for k, o in enumerate((W, U)):
        c = _copy(o, f'tk{k}'); at = c.data.attributes.new('src', 'INT', 'FACE'); at.data.foreach_set('value', np.full(len(c.data.polygons), k, np.int32)); cs.append(c)
    _act(cs[0], cs[1:]); bpy.ops.object.join(); o = bpy.context.object; me = o.data
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=2e-5)
    bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.is_boundary], dist=_E('SEAMWELD', .004)); bm.verts.ensure_lookup_table()   # one cloth across the line where the two skin pieces meet
    hl = bm.verts.layers.float.get('m_head'); hs = {v: float(v[hl] > .5) for v in bm.verts}
    for _ in range(8): hs = {v: .5 * hs[v] + .5 * sum(hs[e.other_vert(v)] for e in v.link_edges) / max(1, len(v.link_edges)) for v in bm.verts}   # the head label as a soft ramp: the mane keeps clear of the straps
    def field(): C_ = np.array([v.co[:] for v in bm.verts]); return np.minimum(tank_f(C_[:, 0], C_[:, 1], C_[:, 2]), np.where(C_[:, 2] > _E('HEADZ', 1.70), (.5 - np.array([hs[v] for v in bm.verts])) * _E('HEADK', .08), 1.))   # the mane only stops the shirt up at the neck: the straps run over the shoulders
    P = np.array([v.co[:] for v in bm.verts]); f = field()
    bmesh.ops.delete(bm, geom=[fc for fc in bm.faces if all(f[v.index] <= 0 for v in fc.verts)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    # the cut: every outside point of a crossing face slides along its edges onto the outline
    new = {}
    idx = {v: i for i, v in enumerate(bm.verts)}; f2 = field()
    for v in bm.verts:
        fv = f2[idx[v]]
        if fv > 0: continue
        pts = []
        for e in v.link_edges:
            u = e.other_vert(v); fu = f2[idx[u]]
            if fu > 0: pts.append(u.co + (v.co - u.co) * (fu / (fu - fv)))
        if pts: new[v] = sum(pts, Vector()) / len(pts)
    for v, p in new.items(): v.co = p
    for _ in range(int(_E('TANKSM', 4))):                                  # the outline itself evened out
        mv = {}
        for v in bm.verts:
            if not v.is_boundary: continue
            nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb) == 2: mv[v] = v.co * .5 + (nb[0].co + nb[1].co) * .25
        for v, p in mv.items(): v.co = p
    # the fur at the nape and over the shoulders is a thick roll that hangs over the body: the shirt runs up under it like under a mane.
    # Cloth lying on the roll itself goes (it tore from the cloth below whenever the arms came up).
    sl = bm.faces.layers.int['src']; kill = [fc for fc in bm.faces if fc[sl] == 0 and fc.calc_center_median().z > _E('ROLLZ', 1.42) and fc.calc_center_median().y > _E('ROLLY', -.02)]
    bmesh.ops.delete(bm, geom=kill, context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); print('tank: cloth on the fur roll removed', len(kill))
    from mathutils.bvhtree import BVHTree as _BVH
    bv = _BVH.FromPolygons([v.co.copy() for v in W.data.vertices], [list(p_.vertices) for p_ in W.data.polygons]); bm.normal_update()
    tuck = {v for v in bm.verts if v.co.z > _E('ROLLZ', 1.42) and bv.ray_cast(v.co + v.normal * .002, v.normal, _E('TUCKR', .05))[0] is not None}   # shirt points lying under the fur roll
    kill = [] if _E('TUCKKEEP', 1) else [fc for fc in bm.faces if all(v in tuck for v in fc.verts)]; bmesh.ops.delete(bm, geom=kill, context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    tuck = {v for v in tuck if v.is_valid}; print('tank: tucked points', len(tuck), 'hidden faces removed', len(kill))
    bm.normal_update(); T = _E('TANKT', .0045); base = {v: v.co.copy() for v in bm.verts}
    from scipy.spatial import cKDTree as _T0
    tk_ = _T0(np.array([v.co[:] for v in tuck])) if tuck else None                # the cloth sinks towards the roll: the fur lies on it with one clean line
    rimP = np.array([v.co[:] for v in bm.verts if v.is_boundary and v not in tuck]); rk_ = _T0(rimP)   # the outline proper (armholes, neck, hem): the skin stays beside it, so the cloth keeps its full lift there
    def lift_k(c):
        if tk_ is None: return 1.
        k = _E('TUCKT', -.8) + (1 - _E('TUCKT', -.8)) * float(_ss(0, _E('TUCKW', .05), tk_.query(c)[0])); return k + (1 - k) * (1 - float(_ss(.02, .035, rk_.query(c)[0])))
    for v in bm.verts: v.co = v.co + v.normal * T * lift_k(v.co[:])   # the straps ride higher: the roll of fur at the nape stays under them
    for _ in range(int(_E('STRAPSM', 0))):                                  # and lie like pulled cloth over it
        mv = {}
        for v in bm.verts:
            k = float(_ss(1.44, 1.54, v.co.z))
            if v.is_boundary or k <= 0: continue
            mv[v] = v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges), .5 * k)
        for v, p_ in mv.items(): v.co = p_
    lift = {v: v.co - base[v] for v in bm.verts}
    edgeP = np.array([v.co[:] for v in bm.verts if v.is_boundary and v not in tuck])
    be = [e for e in bm.edges if e.is_boundary]; src_of = {e: e.link_faces[0][sl] for e in be}; mi_of = {e: e.link_faces[0].material_index for e in be}
    r = bmesh.ops.extrude_edge_only(bm, edges=be); nv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    for fc in [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]:
        e0 = next(e for e in fc.edges if e in src_of); fc[sl] = src_of[e0]; fc.smooth = True
    bm.verts.ensure_lookup_table()
    old_by_pos = {tuple(round(c, 6) for c in v.co): v for v in base}
    for v in nv:                                                            # the rim turns in to the skin
        b = old_by_pos.get(tuple(round(c, 6) for c in v.co))
        if b is not None: v.co = base[b] - b.normal * .001
    bm.to_mesh(me); bm.free(); me.update()
    me.materials.clear(); me.materials.append(_mat('wolf_tank', (_E('TANKC', .028),) * 2 + (_E('TANKC', .028) * 1.08,), .82))
    me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32))
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    for a_ in list(me.color_attributes): me.color_attributes.remove(a_)
    s = np.zeros(len(me.polygons), np.int32); me.attributes['src'].data.foreach_get('value', s)
    _act(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
    me.polygons.foreach_set('select', s == 1); me.update(); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    parts = [x for x in bpy.context.selected_objects]; und = next(x for x in parts if x is not o); o.name = 'Wolf_Tank'; und.name = 'Wolf_TankUnder'
    for x in (o, und):
        _act(x); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(60)); print('tank', x.name, len(x.data.polygons), 'faces')
    # the torso under the shirt goes (after skinning): nothing can poke through
    from scipy.spatial import cKDTree as _T
    tt = _T(np.concatenate([np.array([v.co[:] for v in x.data.vertices]) for x in (o, und)]))
    for b in (W, U):
        C = np.array([v.co[:] for v in b.data.vertices]); fb = tank_f(C[:, 0], C[:, 1], C[:, 2]); nr_ = tt.query(C)[0] <= _E('TANKNEAR', .012); fb[~nr_] = -1
        if b is U: fb[nr_ & (C[:, 2] > _E('ROLLZ', 1.42)) & (C[:, 1] > _E('ROLLY', -.02))] = 1   # under the fur roll the shirt's own top edge is hidden: all the skin under the cloth goes there
        fb[_T(edgeP).query(C)[0] < _E('TANKEDGE', .014)] = -1
        if b is W: fb[(C[:, 2] > _E('ROLLZ', 1.42)) & (C[:, 1] > _E('ROLLY', -.02))] = -1   # the fur roll keeps all its skin   # and never right at a cloth edge: the skin there shows   # only where the shirt really lies over it
        g = b.data.attributes.new('gone', 'BOOLEAN', 'FACE'); g.data.foreach_set('value', [all(fb[v] > _E('TANKIN', .02) for v in p.vertices) for p in b.data.polygons])
    return [o, und]
def _band(C, ax, pos, half, off, mat, floor=None, zmax=9.):
    """A raised strap or seam round the boot at coordinate `pos` on axis `ax`, laid on the boot's own outline there."""
    o1, o2 = [i for i in range(3) if i != ax]; P = C[(np.abs(C[:, ax] - pos) < .014) & (C[:, 2] < zmax)]; c1 = (P[:, o1].min() + P[:, o1].max()) / 2; c2 = (P[:, o2].min() + P[:, o2].max()) / 2
    ang = np.arctan2(P[:, o2] - c2, P[:, o1] - c1); r = np.hypot(P[:, o1] - c1, P[:, o2] - c2); NB = 40; R = np.full(NB, np.nan); A_ = (np.arange(NB) + .5) * 2 * np.pi / NB - np.pi
    for b in range(NB):
        d = np.abs((ang - A_[b] + np.pi) % (2 * np.pi) - np.pi); m = d < 2 * np.pi / NB
        if m.any(): R[b] = r[m].max()
    ok = ~np.isnan(R); R = np.interp(np.arange(NB), np.concatenate([np.where(ok)[0] - NB, np.where(ok)[0], np.where(ok)[0] + NB]), np.tile(R[ok], 3)); R = (np.roll(R, 1) + R * 2 + np.roll(R, -1)) / 4
    bm = bmesh.new(); rings = []
    for dp, of in ((-half, -.002), (-half * .7, off), (half * .7, off), (half, -.002)):
        ring = []
        for b in range(NB):
            q = [0., 0., 0.]; q[ax] = pos + dp; q[o1] = c1 + (R[b] + of) * math.cos(A_[b]); q[o2] = c2 + (R[b] + of) * math.sin(A_[b])
            if floor is not None: q[2] = max(q[2], floor)
            ring.append(bm.verts.new(q))
        rings.append(ring)
    for ra, rb in zip(rings, rings[1:]):
        for b in range(NB): bm.faces.new((ra[b], ra[(b + 1) % NB], rb[(b + 1) % NB], rb[b]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('band'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('band', me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    for p_ in me.polygons: p_.use_smooth = True
    return o
def make_boots():
    W = bpy.data.objects['Wolf']; sc = bpy.context.scene; out = []
    leather = _mat('boot_leather', (_E('BOOTC', .022),) * 3, .38); sole = _mat('boot_sole', (.075, .066, .058), .9); steel = bpy.data.materials.get('steel') or _mat('steel', (.55, .55, .58), .3, 1.); lace = _mat('boot_lace', (.16, .13, .10), .7); INF = _E('BOOTINF', .013)
    for sg in (1, -1):
        c = _copy(W, 'bt'); me = c.data; bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(v.co.z < BOOT_TOP + .08 and v.co.x * sg > 0 for v in f.verts)], context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.normal_update()
        for v in bm.verts: v.co = v.co + v.normal * INF
        for v in bm.verts: v.co.z = max(v.co.z, 0)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, BOOT_TOP), plane_no=(0, 0, 1), clear_outer=True)   # a level top
        be = [e for e in bm.edges if e.is_boundary]; cv = bm.verts.new(sum((e.verts[0].co for e in be), Vector()) / len(be))
        for e in be:                                                        # closed with a fan: the remesh needs a solid
            try: bm.faces.new((e.verts[0], e.verts[1], cv))
            except ValueError: pass
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        foot = [v.co.copy() for v in bm.verts if v.co.z < _E('TOEZ', .115)]
        ctr = sum(foot, Vector()) / len(foot); hv = [bm.verts.new(Vector((ctr.x + (p.x - ctr.x) * 1.03, ctr.y + (p.y - ctr.y) * 1.02, p.z))) for p in foot]
        bmesh.ops.convex_hull(bm, input=hv); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bm.to_mesh(me); bm.free(); me.update(); me.materials.clear()
        for a_ in list(me.attributes):
            if a_.name.startswith('m_'): me.attributes.remove(a_)
        _act(c); me.remesh_voxel_size = _E('BOOTVOX', .006); me.remesh_voxel_adaptivity = 0; bpy.ops.object.voxel_remesh()
        me = c.data; bm = bmesh.new(); bm.from_mesh(me)
        for _ in range(int(_E('BOOTSM', 6))): bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(me); bm.free()
        d = c.modifiers.new('d', 'DECIMATE'); me.calc_loop_triangles(); d.ratio = min(1, _E('BOOTTRIS', 2600) / len(me.loop_triangles)); bpy.ops.object.modifier_apply(modifier='d'); me = c.data
        bm = bmesh.new(); bm.from_mesh(me); bm.normal_update(); SZ = _E('SOLEZ', .04); zmin = min(v.co.z for v in bm.verts)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, zmin + SZ), plane_no=(0, 0, 1)); bm.normal_update()   # a level line where the sole meets the leather
        ys = [v.co.y for v in bm.verts]; y0_, y1_ = min(ys), max(ys); LB = y1_ - y0_
        for v in bm.verts:
            v.co.z -= zmin                                                    # stands on the ground
            h = Vector((v.normal.x, v.normal.y, 0)); h = h.normalized() if h.length > 1e-4 else h
            if v.co.z < SZ + 1e-4: v.co += h * (_E('WELT', .009) + (_E('HEELOUT', .006) if (v.co.y - y0_) / LB > .7 else -_E('ARCHIN', .005) if (v.co.y - y0_) / LB > .5 else 0)); u_ = (v.co.y - y0_) / LB; v.co.z = (_E('ARCH', 0.) * max(0, 1 - abs(u_ - .62) / .12) ** .5 if v.co.z < .014 else v.co.z)   # sole: flat under the ball and the heel, cut away under the arch so the heel stands out; a welt round the edge
            elif v.co.z > BOOT_TOP - .03: v.co += h * .004 * (1 - abs(v.co.z - (BOOT_TOP - .012)) / .03)   # collar
        bm.to_mesh(me); bm.free(); me.update()
        me.materials.append(leather); me.materials.append(sole)
        me.polygons.foreach_set('material_index', [1 if all(me.vertices[v].co.z < SZ + .002 for v in p.vertices) else 0 for p in me.polygons])
        out.append(c)
        # laces: crossed over the instep and up the front of the shaft, laid on the boot's own surface
        C = np.array([v.co[:] for v in me.vertices]); sh = C[C[:, 2] > .22]; xc = float(np.median(sh[:, 0])); LW = _E('LACEW', .03)
        zt = BOOT_TOP - _E('STRAPDZ', .055); out.append(_band(C, 2, zt, .015, .005, leather))                                     # buckled strap under the collar
        def back(zv):
            m = (np.abs(C[:, 0] - xc) < .016) & (np.abs(C[:, 2] - zv) < .016); return Vector((xc, float(C[m, 1].max()) + .0015, zv)) if m.any() else None
        pts = [q for q in (back(z) for z in np.arange(SZ + .012, BOOT_TOP - .035, .03)) if q]                                       # piping up the back seam
        cu = bpy.data.curves.new('pipe', 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
        for i, q in enumerate(pts): sp.points[i].co = (*q, 1)
        cu.bevel_depth = .0045; cu.bevel_resolution = 1; cu.resolution_u = 3; po = bpy.data.objects.new('pipe', cu); sc.collection.objects.link(po); _act(po); bpy.ops.object.convert(target='MESH'); po = bpy.context.object; bpy.ops.object.shade_smooth(); po.data.materials.append(leather); out.append(po)
        for zb in (zt,):
            mz = np.abs(C[:, 2] - zb) < .014; xo = float((C[mz, 0] * sg).max()) * sg; ymid = float(C[mz & (np.abs(C[:, 0] - xo) < .02), 1].mean())
            bpy.ops.mesh.primitive_torus_add(major_segments=4, minor_segments=6, major_radius=.019, minor_radius=.0038, location=(xo + sg * .006, ymid, zb), rotation=(math.radians(45), math.radians(90), 0)); bk = bpy.context.object; bk.data.materials.append(steel); out.append(bk)
        def front(xv, zv):
            m = (np.abs(C[:, 0] - xv) < .014) & (np.abs(C[:, 2] - zv) < .016); return Vector((xv, float(C[m, 1].min()) - .003, zv)) if m.any() else None
        zs = np.arange(_E('LACEZ0', .135), BOOT_TOP - .03, _E('LACEDZ', .042)); rows = [(front(xc - LW, z), front(xc + LW, z)) for z in zs]; rows = [r for r in rows if r[0] and r[1]]
        for (a0, a1), (b0, b1) in zip(rows, rows[1:]):
            for p0, p1 in ((a0, b1), (a1, b0)):
                mid = (p0 + p1) / 2; mid.y = min(mid.y, front(xc, mid.z).y - .004) if front(xc, mid.z) else mid.y
                cu = bpy.data.curves.new('lace', 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('NURBS'); sp.points.add(2); sp.use_endpoint_u = True; sp.order_u = 3
                for i, q in enumerate((p0, mid, p1)): sp.points[i].co = (*q, 1)
                cu.bevel_depth = .0032; cu.bevel_resolution = 1; cu.resolution_u = 4; lo = bpy.data.objects.new('lace', cu); sc.collection.objects.link(lo); _act(lo); bpy.ops.object.convert(target='MESH')
                lo = bpy.context.object; bpy.ops.object.shade_smooth(); lo.data.materials.append(lace); out.append(lo)
        for p0, p1 in rows[:1] + rows[-1:]:                                   # a straight bar at the bottom and the top
            bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.0032, depth=(p1 - p0).length, location=(p0 + p1) / 2 - Vector((0, .002, 0)), rotation=(0, math.radians(90), 0)); lo = bpy.context.object; bpy.ops.object.shade_smooth(); lo.data.materials.append(lace); out.append(lo)
    _act(out[0], out[1:]); bpy.ops.object.join(); o = bpy.context.object; o.name = 'Wolf_Boots'; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(55))
    o.data.calc_loop_triangles(); print('boots tris', len(o.data.loop_triangles))
    g = W.data.attributes.get('gone') or W.data.attributes.new('gone', 'BOOLEAN', 'FACE'); cur = np.zeros(len(W.data.polygons), bool); g.data.foreach_get('value', cur)
    g.data.foreach_set('value', [bool(cur[p.index]) or all(W.data.vertices[v].co.z < BOOT_TOP - _E('BOOTIN', .035) for v in p.vertices) for p in W.data.polygons])
    return [o]
def tuck_lip():
    """The hidden border of the fur roll at the nape is drawn in and up a little: no stray points of it show below the roll's edge on the shirt."""
    W = bpy.data.objects['Wolf']; bm = bmesh.new(); bm.from_mesh(W.data); n = 0
    for v in bm.verts:
        c = v.co
        if v.is_boundary and c.z > 1.42 and c.z < 1.70 and c.y > .05 and abs(c.x) < .26:
            d_ = Vector((c.x * .8, c.y - .05, 0)).normalized(); k_ = 1 - float(_ss(_E('LIPX0', .12), _E('LIPX1', .16), abs(c.x))); v.co = c - d_ * _E('LIPIN', .010) * k_ + Vector((0, 0, _E('LIPUP', .006) * k_)); n += 1   # only behind the shirt: at the shoulders this border is in view
    bm.to_mesh(W.data); bm.free(); print('roll lip tucked', n)
def weld_seam():
    """Wolf and Wolf_Under were reduced apart: their shared border had cracks (seen at the elbows). Each border point moves onto the other piece's border line."""
    W, U = bpy.data.objects['Wolf'], bpy.data.objects['Wolf_Under']
    def border(o):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); vs = sorted({v.index for e in bm.edges if e.is_boundary for v in e.verts}); es = [(e.verts[0].index, e.verts[1].index) for e in bm.edges if e.is_boundary]; bm.free(); return vs, es
    def onto(o, vs, P2, es2, lim=.02):
        me = o.data; A = P2[[a for a, b in es2]]; B = P2[[b for a, b in es2]]; mid = (A + B) / 2
        from scipy.spatial import cKDTree as _T
        tr = _T(mid); n = 0
        for i in vs:
            p = np.array(me.vertices[i].co[:]); best = None
            for k in tr.query(p, k=min(8, len(mid)))[1]:
                a, b = A[k], B[k]; ab = b - a; t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-12), 0, 1); q = a + ab * t; d = np.linalg.norm(q - p)
                if best is None or d < best[0]: best = (d, q)
            if best and best[0] < lim: me.vertices[i].co = best[1]; n += 1
        me.update(); return n
    pos = lambda o: np.array([v.co[:] for v in o.data.vertices])
    vw, ew = border(W); vu, eu = border(U); n1 = onto(U, vu, pos(W), ew); n2 = onto(W, vw, pos(U), eu); n3 = onto(U, vu, pos(W), ew); print('seam welded', n1, n2, n3)
def prune_cards():
    """Fur cards that hang over the shirt are taken off (they showed as stray pale tufts on the black)."""
    o = bpy.data.objects.get('Wolf_Fur')
    if not o: return
    bm = bmesh.new(); bm.from_mesh(o.data); seen = set(); kill = []
    for v0 in bm.verts:
        if v0 in seen: continue
        comp = [v0]; seen.add(v0); i = 0
        while i < len(comp):
            for e in comp[i].link_edges:
                u = e.other_vert(comp[i])
                if u not in seen: seen.add(u); comp.append(u)
            i += 1
        C = np.array([v.co[:] for v in comp]); f = tank_f(C[:, 0], C[:, 1], C[:, 2])
        if C[:, 2].min() > 1.66: continue
        if f.max() > -_E('CARDCLEAR', .012): kill += comp
    bmesh.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(o.data); bm.free(); o.data.update(); print('fur cards over the shirt removed:', len(kill) // 4)
def smooth_elbows():
    """The sculpt has a row of torn flaps across the back of each elbow (black gashes): that band is relaxed."""
    for n in ('Wolf', 'Wolf_Under'):
        o = bpy.data.objects[n]; bm = bmesh.new(); bm.from_mesh(o.data)
        vs = [v for v in bm.verts if abs(v.co.x) > _E('ELBX', .29) and _E('ELBZ0', 1.19) < v.co.z < _E('ELBZ1', 1.36) and not v.is_boundary]
        for _ in range(int(_E('ELBSM', 5))): bmesh.ops.smooth_vert(bm, verts=vs, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(o.data); bm.free(); o.data.update(); print('elbow band relaxed', n, len(vs))
def smooth_under():
    """The skin under the jacket (shoulders, armpits, upper arms, chest sides) was never meant to be seen and is lumpy, with small torn flaps: relaxed, keeping its borders. The forearms get the same."""
    for n, rounds in (('Wolf_Under', int(_E('UNDSM', 14))), ('Wolf', int(_E('ARMSM', 8)))):
        o = bpy.data.objects[n]; bm = bmesh.new(); bm.from_mesh(o.data); arm = _attr(o.data, 'm_arm') > .5; head = _attr(o.data, 'm_head') > .5
        vs = [v for v in bm.verts if not v.is_boundary and not any(w.is_boundary for e in v.link_edges for w in e.verts) and (n == 'Wolf_Under' or (arm[v.index] and not head[v.index]))]
        for _ in range(rounds): bmesh.ops.smooth_vert(bm, verts=vs, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(o.data); bm.free(); o.data.update(); print('skin relaxed', n, len(vs))
# ---- gloved fists (owner 2026-12-12: "something is very wrong with his hands ... design him with fists on")
# The sculpt's hands were fused mittens that crumpled when the fingers closed. Each hand is now a modelled fist in a leather glove:
# back of the hand, four fingers folded at the knuckles, the thumb across them, and a gauntlet cuff grown from the old forearm glove.
HAND_H = np.array([.43, .04, 1.05]); HAND_F = np.array([.439, .015, .904])       # Hand bone head and Fingers1 head (left; the right is the mirror)
def hand_frame(sg):
    h = HAND_H * [sg, 1, 1]; f = HAND_F * [sg, 1, 1]; A = (f - h) / np.linalg.norm(f - h); N = np.array([sg, 0., 0.]); N = N - A * (A @ N); N /= np.linalg.norm(N)
    T = np.cross(A, N); T = T if T[1] < 0 else -T; return h, A, N, T                # u along the hand, n out of the back of the hand, w to the thumb side (front)
def glove_t(C):
    """Distance along the hand (0 at the wrist) of each point, on its own side."""
    C = np.asarray(C); t = np.zeros(len(C))
    for sg in (1, -1): h, A, N, T = hand_frame(sg); m = np.sign(C[:, 0]) == sg; t[m] = (C[m] - h) @ A
    return t
FIST_GRIP = (_E('GRIPU', .118), _E('GRIPN', -.014), 0.)                              # where a handle runs through the closed hand (u, n, w)
def make_fists():
    W = bpy.data.objects['Wolf']; sc = bpy.context.scene; out = []; leather = _mat('wolf_glove', (_E('GLOVEC', .026),) * 3, .42)
    K = _E('FISTK', 1.2); WV = np.array([v.co[:] for v in W.data.vertices]); gl = _attr(W.data, 'm_glove') > .5
    NEW = WV.copy()
    for sg in (1, -1):
        h, A, N, T = hand_frame(sg); M = np.array([A, N, T]).T; bm = bmesh.new()
        def put(vs, f): 
            for v in vs: u, n, w = f(np.array(v.co[:])); v.co = Vector(h + M @ (np.array([u, n, w]) * K))
        def blob(c, r, boxy=1.):                                                  # ellipsoid (boxy < 1: squarer)
            vs = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)['verts']
            put(vs, lambda p: np.array(c) + np.sign(p) * np.abs(p) ** boxy * np.array(r))
        def cap(p0, p1, r0, r1=None):                                             # finger segment: two balls and the cone between
            r1 = r1 or r0; p0 = np.array(p0); p1 = np.array(p1); d = p1 - p0; L = np.linalg.norm(d); z = d / L; x = np.cross(z, [0, 0, 1.]); x = x / np.linalg.norm(x) if np.linalg.norm(x) > 1e-4 else np.array([1., 0, 0]); y = np.cross(z, x)
            vs = bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=r0, radius2=r1, depth=L)['verts']; put(vs, lambda p: (p0 + p1) / 2 + x * p[0] + y * p[1] + z * p[2])
            for c_, r_ in ((p0, r0), (p1, r1)): blob(c_, (r_,) * 3)
        blob((.078, .006, 0), (.068, .052, .076), .62)                             # palm and back of the hand
        for i, wv in enumerate((.056, .019, -.019, -.056)):                        # index .. little finger
            k = (1., 1.02, .98, .9)[i]; r = .0195 * k
            blob((.126, .038 * k, wv), (r * 1.1,) * 3)                             # knuckle
            cap((.128, .034 * k, wv), (.146 * (.97 + .03 * k), -.030, wv), r, r * .95)   # first joint: the front of the fist
            cap((.146 * (.97 + .03 * k), -.030, wv), (.092, -.052, wv), r * .95, r * .88) # second joint folded back into the palm
        cap((.035, -.022, .070), (.098, -.050, .066), .024, .022); cap((.098, -.050, .066), (.122, -.066, .012), .022, .0185)   # thumb: along the side, then across the fingers
        # cuff: a short gauntlet round the wrist, a little wider than the forearm it sits on, with a rolled edge
        tt = (WV - h) @ A; side = (np.sign(WV[:, 0]) == sg) & (WV[:, 2] < 1.2) & (np.abs(WV[:, 0]) > .3)
        def ring(t0):
            m = side & (np.abs(tt - t0) < .012); q = WV[m] - h; n = q @ N; w = q @ T; rr = max(n.max() - n.min(), w.max() - w.min()) / 2 + _E('CUFFOUT', .005); return ((n.min() + n.max()) / 2, (w.min() + w.max()) / 2, rr, rr)   # round, so the forearm can roll inside it
        U0, U1 = -_E('CUFFLEN', .045), .03; r0, r1 = ring(U0), ring(0.)
        mt = side & (tt > -.03) & (tt < .08); ax = h + np.outer(tt[mt], A) + N * r1[0] + T * r1[1]; kk = 1 - _E('STUMPTAPER', .5) * np.clip((tt[mt] + .03) / .05, 0, 1); NEW[mt] = ax + (WV[mt] - ax) * kk[:, None]   # the wrist narrows inside the glove, so it never shows through the leather when the fist turns
        vs = bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=1, radius2=1, depth=1)['verts']
        for v in vs:
            k = v.co.z + .5; R = np.array(r0) * (1 - k) + np.array(r1) * k; v.co = Vector(h + A * (U0 + (U1 - U0) * k) + N * (R[0] + v.co.x * R[2]) + T * (R[1] + v.co.y * R[3]))
        vs = bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=1, radius2=1, depth=1)['verts']            # rolled edge
        for v in vs:
            k = v.co.z + .5; v.co = Vector(h + A * (U0 - .004 + .016 * k) + N * (r0[0] + v.co.x * (r0[2] + .005)) + T * (r0[1] + v.co.y * (r0[3] + .005)))
        fist = bpy.data.meshes.new('fist'); bm.to_mesh(fist); bm.free(); c = bpy.data.objects.new('fist', fist); sc.collection.objects.link(c); _act(c); me = c.data
        me.remesh_voxel_size = _E('FISTVOX', .0032); me.remesh_voxel_adaptivity = 0; bpy.ops.object.voxel_remesh(); me = c.data
        bm = bmesh.new(); bm.from_mesh(me)
        for _ in range(int(_E('FISTSM', 3))): bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(me); bm.free(); d = c.modifiers.new('d', 'DECIMATE'); me.calc_loop_triangles(); d.ratio = min(1, _E('FISTTRIS', 3000) / len(me.loop_triangles)); bpy.ops.object.modifier_apply(modifier='d')
        c.data.materials.append(leather); out.append(c)
    _act(out[0], out[1:]); bpy.ops.object.join(); o = bpy.context.object; o.name = 'Wolf_Gloves'; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(70)); o.data.calc_loop_triangles(); print('gloves tris', len(o.data.loop_triangles))
    W.data.vertices.foreach_set('co', NEW.ravel()); W.data.update()
    g = W.data.attributes.get('gone') or W.data.attributes.new('gone', 'BOOLEAN', 'FACE'); cur = np.zeros(len(W.data.polygons), bool); g.data.foreach_get('value', cur); tA = glove_t(WV)
    g.data.foreach_set('value', [bool(cur[p.index]) or all(gl[v] and tA[v] > _E('HANDCUT', .02) for v in p.vertices) for p in W.data.polygons])
    return [o]
def dress_meshes():
    smooth_elbows(); smooth_under(); weld_seam(); tuck_lip(); new = make_tank() + make_boots() + make_fists(); prune_cards()
    for n in ('Wolf_Claws', 'Wolf_FurUnder', 'Wolf_Fur'):   # the fur cards go too (owner 2026-12-12: white dots all over his hair): they never took the light like the coat under them
        if n in bpy.data.objects and os.environ.get('KEEP_' + n) != '1': bpy.data.objects.remove(bpy.data.objects[n])
    return new
def drop_gone(o):
    """After skinning: the faces flagged 'gone' are deleted (vertex groups stay)."""
    a = o.data.attributes.get('gone')
    if not a: return
    g = np.zeros(len(o.data.polygons), bool); a.data.foreach_get('value', g); bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if g[f.index]], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(o.data); bm.free(); o.data.update(); print('dropped', int(g.sum()), 'hidden faces of', o.name)
