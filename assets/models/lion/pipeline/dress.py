"""bpy: hands (open / closing), bands, gloves and the outfit parts, all on the one skeleton.   usage: dress.py lion|wolf
reads work/rig.blend, writes work/outfit.blend.  Parts are separate objects: the game shows / hides them by name."""
import bpy, bmesh, sys, os, numpy as np
from mathutils import Vector
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
sys.path.insert(0, '/home/user/lion/ai')
import hands as HN
import garment as GM
WHO = sys.argv[1]; NAME = WHO.capitalize(); W = '/home/user/%s/ai/work/' % WHO
bpy.ops.wm.open_mainfile(filepath=W + 'rig.blend')
o = bpy.data.objects[NAME]; me = o.data; arm = bpy.data.objects['Armature']
colg = np.asarray(Image.open(W + 'col_g.png').convert('RGB'))[::-1].astype(np.float32) / 255
col = np.asarray(Image.open(W + 'col.png').convert('RGB'))[::-1].astype(np.float32) / 255; TR = col.shape[0]


def arrays():
    global vcg, nV, co, nr, uv, vc, ed, G, geo, mouth, lum, sat, vg, wsum
    nV = len(me.vertices)
    co = np.array([v.co[:] for v in me.vertices]); nr = np.array([v.normal[:] for v in me.vertices])
    uv = np.zeros((nV, 2)); ul = me.uv_layers[0].data
    for l in me.loops:
        uv[l.vertex_index] = ul[l.index].uv[:]
    vc = col[np.clip((uv[:, 1] * TR).astype(int), 0, TR - 1), np.clip((uv[:, 0] * TR).astype(int), 0, TR - 1)]
    vcg = colg[np.clip((uv[:, 1] * TR).astype(int), 0, TR - 1), np.clip((uv[:, 0] * TR).astype(int), 0, TR - 1)]
    ed = np.array([e.vertices[:] for e in me.edges]); w_ = np.linalg.norm(co[ed[:, 0]] - co[ed[:, 1]], axis=1)
    G = coo_matrix((np.r_[w_, w_], (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(nV, nV)).tocsr()
    geo = np.full(nV, 9.0)
    for sg in (1, -1):
        cand = np.nonzero((co[:, 0] * sg > 0.33) & (co[:, 2] < 1.0) & (co[:, 2] > 0.70))[0]
        if len(cand):
            geo = np.minimum(geo, dijkstra(G, indices=int(cand[np.argmin(co[cand, 2])])))
    mouth = np.zeros(nV, bool)
    for p in me.polygons:
        if p.material_index == 1:
            mouth[list(p.vertices)] = True
    lum = vc @ np.array((.3, .59, .11)); sat = vc.max(1) - vc.min(1)
    vg = {g.index: g.name for g in o.vertex_groups}

    def wsum(*bases):
        return np.array([sum(g.weight for g in v.groups if vg[g.group].split('.')[0] in bases or (('Tail' in bases) and vg[g.group].startswith('Tail'))) for v in me.vertices])


arrays()


def smooth_mask(m, it=2):
    m = m.copy()
    for _ in range(it):
        cnt = np.zeros(nV); tot = np.zeros(nV); np.add.at(cnt, ed[:, 0], m[ed[:, 1]]); np.add.at(cnt, ed[:, 1], m[ed[:, 0]]); np.add.at(tot, ed[:, 0], 1); np.add.at(tot, ed[:, 1], 1)
        m = cnt / np.maximum(tot, 1) > 0.5
    return m


def split(mask, name, duplicate):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for p in me.polygons:
        p.select = all(mask[i] for i in p.vertices)
    for e in me.edges:
        e.select = False
    for v in me.vertices:
        v.select = False
    for p in me.polygons:
        if p.select:
            for i in p.vertices:
                me.vertices[i].select = True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE')
    if duplicate:
        bpy.ops.mesh.duplicate()
    bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    n = [x for x in bpy.context.selected_objects if x != o][0]; n.name = name; n.data.name = name
    if n.data.shape_keys:
        bpy.context.view_layer.objects.active = n; bpy.ops.object.shape_key_remove(all=True)
    return n


def cuts(n, planes):
    bm = bmesh.new(); bm.from_mesh(n.data)
    for pco, pno in planes:
        g = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=g, dist=1e-5, plane_co=pco, plane_no=Vector(pno).normalized(), clear_outer=True, clear_inner=False)
    bm.to_mesh(n.data); bm.free(); n.data.update()


def shell(n, off, it, lam=0.5, thick=0.0, rounds=1):
    """push out along normals and relax so the cloth hides the body underneath; optional thickness at the edges"""
    m = n.data; m.update(); P = np.array([v.co[:] for v in m.vertices]); N = np.array([v.normal[:] for v in m.vertices])
    offv = off(P) if callable(off) else np.full(len(P), off)
    E = np.array([e.vertices[:] for e in m.edges]); P0 = P.copy()
    cnt = np.zeros(len(P)); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1); cnt = np.maximum(cnt, 1)[:, None]

    def relax(P, k):
        for _ in range(k):
            acc = np.zeros_like(P); np.add.at(acc, E[:, 0], P[E[:, 1]]); np.add.at(acc, E[:, 1], P[E[:, 0]])
            P = P + lam * (acc / cnt - P)
        return P
    for r in range(rounds):                      # relax, then lift back over the body; repeated so muscle relief does not print through
        P = relax(P, it); d = ((P - P0) * N).sum(1); P = P + N * np.maximum(0, offv + (0.005 if r < rounds - 1 else 0) - d)[:, None]
    if rounds > 1:
        P = relax(P, 4); d = ((P - P0) * N).sum(1); P = P + N * np.maximum(0, offv * 0.5 - d)[:, None]
    for i, v in enumerate(m.vertices):
        v.co = Vector(P[i])
    for p in m.polygons:
        p.use_smooth = True
    m.update()
    if thick:
        bpy.ops.object.select_all(action='DESELECT'); n.select_set(True); bpy.context.view_layer.objects.active = n
        sm = n.modifiers.new('s', 'SOLIDIFY'); sm.thickness = thick; sm.offset = -1; sm.use_rim = True; sm.use_rim_only = True
        bpy.ops.object.modifier_move_to_index(modifier='s', index=0); bpy.ops.object.modifier_apply(modifier='s')


def fabric(name, rgb, rough, tile=38.0, bump=0.35, weave=32):
    T = 256; rng = np.random.default_rng(len(name)); yy, xx = np.mgrid[0:T, 0:T]
    h = 0.5 + 0.25 * np.sin(xx * 2 * np.pi * weave / T) * np.sin(yy * 2 * np.pi * weave / T) + rng.normal(0, 0.05, (T, T))
    gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    nm = np.stack([-gx * 2, -gy * 2, np.ones_like(h)], -1); nm /= np.linalg.norm(nm, axis=-1, keepdims=True)
    Image.fromarray(((nm * .5 + .5) * 255).astype(np.uint8)).save(W + name + '_nrm.png')
    c = np.array(rgb)[None, None] * (0.9 + 0.2 * h[..., None]); Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(W + name + '_col.png')
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = rough
    uvn = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (tile, tile, 1); nt.links.new(uvn.outputs['UV'], mp.inputs['Vector'])
    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = bpy.data.images.load(W + name + '_col.png'); nt.links.new(mp.outputs['Vector'], tc.inputs['Vector']); nt.links.new(tc.outputs['Color'], bs.inputs['Base Color'])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(W + name + '_nrm.png'); tn.image.colorspace_settings.name = 'Non-Color'; nt.links.new(mp.outputs['Vector'], tn.inputs['Vector'])
    nmn = nt.nodes.new('ShaderNodeNormalMap'); nmn.inputs['Strength'].default_value = bump; nt.links.new(tn.outputs['Color'], nmn.inputs['Color']); nt.links.new(nmn.outputs['Normal'], bs.inputs['Normal'])
    m.use_backface_culling = False
    return m


def setmat(n, m):
    n.data.materials.clear(); n.data.materials.append(m)
    for p in n.data.polygons:
        p.material_index = 0


def copy_as(src, name, m):
    bpy.ops.object.select_all(action='DESELECT'); src.select_set(True); bpy.context.view_layer.objects.active = src; bpy.ops.object.duplicate()
    n = bpy.context.active_object; n.name = name; n.data.name = name; setmat(n, m); return n


def join(a, b):
    bpy.ops.object.select_all(action='DESELECT'); b.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.join()


def hand_frame(S):
    sg = 1 if S == 'L' else -1; hb = arm.data.bones['Hand.' + S]; H = hb.head_local.copy(); u = (hb.tail_local - H).normalized()
    v = Vector((0, -1, 0)); v = (v - u * v.dot(u)).normalized(); n = Vector((-sg, 0, 0)); n = (n - u * n.dot(u) - v * n.dot(v)).normalized()
    return np.array(H[:]), np.array([u[:], v[:], n[:]]).T


def wrist_holes():
    """open ends of the forearms -> (point inside the forearm, radius) in hand space, plus the fur colour there"""
    bm = bmesh.new(); bm.from_mesh(me); holes = {}; fur = []
    for S, sg in (('L', 1), ('R', -1)):
        vs = list({v for e in bm.edges if e.is_boundary for v in e.verts if (v.co - arm.data.bones['Forearm.' + S].tail_local).length < 0.21})
        P = np.array([v.co[:] for v in vs]); c = P.mean(0); r = float(np.percentile(np.linalg.norm(P - c, axis=1), 95)) + 0.007
        fb = arm.data.bones['Forearm.' + S]; f = np.array((fb.tail_local - fb.head_local).normalized()[:])
        tt = (P - c) @ f; c = c + f * float(tt.min())                      # start above the most ragged point
        H, M = hand_frame(S); p0 = (c - f * 0.012 - H) @ M
        holes[S] = (tuple(p0), r - 0.003)
        near = np.linalg.norm(co - c, axis=1) < r + 0.05; fur.append(vcg[near & (geo > 0.3)].mean(0) if (near & (geo > 0.3)).sum() else vcg[near].mean(0))
        print('wrist hole', S, 'centre', c.round(3), 'r', round(r, 3), 'hand-space', np.round(p0, 3))
    bm.free()
    return holes, np.mean(fur, 0) ** 2.2


def clean_cuffs(objs, back):
    """straight, clean ends on the forearms (body and sleeves) instead of the ragged split line"""
    for S, sg in (('L', 1), ('R', -1)):
        bmb = bmesh.new(); bmb.from_mesh(me)
        fb = arm.data.bones['Forearm.' + S]; f = (fb.tail_local - fb.head_local).normalized()
        vs = list({v for e in bmb.edges if e.is_boundary for v in e.verts if (v.co - fb.tail_local).length < 0.19})
        tmin = min((v.co - fb.head_local).dot(f) for v in vs); bmb.free()
        for k, ob in enumerate(objs):
            pco = fb.head_local + f * (tmin - back - 0.006 * k)
            bm = bmesh.new(); bm.from_mesh(ob.data)
            g = [x for x in bm.faces if x.calc_center_median().x * sg > 0.25 and (x.calc_center_median() - pco).length < 0.16]
            g = list({e for x in g for e in x.edges}) + list({v for x in g for v in x.verts}) + g
            bmesh.ops.bisect_plane(bm, geom=g, dist=1e-5, plane_co=pco, plane_no=f, clear_outer=True, clear_inner=False)
            bm.to_mesh(ob.data); bm.free(); ob.data.update()


headw = wsum('Head', 'Neck', 'Jaw'); armw = wsum('UpperArm', 'Forearm', 'Hand'); tailw = wsum('Tail'); legw = wsum('UpLeg', 'LowLeg', 'Foot')
def hood(material):
    """a hood lying down on the upper back, so the top reads as a hoodie"""
    from skimage import measure
    h = 0.008; lo = np.array((-0.22, 0.02, 1.36)); hi = np.array((0.22, 0.30, 1.66)); g = [np.arange(lo[i], hi[i], h) for i in range(3)]
    X_, Y_, Z_ = np.meshgrid(*g, indexing='ij'); c = np.array((0.0, 0.115, 1.52))
    q = np.sqrt((X_ / 0.17) ** 2 + ((Y_ - c[1] - 0.25 * (Z_ - c[2])) / 0.075) ** 2 + ((Z_ - c[2]) / 0.13) ** 2) - 1
    v, f, _, _ = measure.marching_cubes(q, 0.0); v = lo + v * h
    m2 = bpy.data.meshes.new('_hood'); m2.from_pydata(v.tolist(), [], f.tolist()); m2.update()
    ob = bpy.data.objects.new('_hood', m2); bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(m2); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(m2); bm.free()
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = 1400 / max(1, len(m2.polygons)); bpy.ops.object.modifier_apply(modifier='d')
    ul = m2.uv_layers.new(name='UVMap')
    for l in m2.loops:
        p = m2.vertices[l.vertex_index].co; ul.data[l.index].uv = ((p.x + p.y) * 0.5, p.z * 0.5)
    nm = 'Spine2' if 'Spine2' in arm.data.bones else [b.name for b in arm.data.bones if b.name.startswith('Spine')][-1]
    ob.vertex_groups.new(name=nm).add(list(range(len(m2.vertices))), 1.0, 'REPLACE'); m2.materials.append(material)
    ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
    return ob


if WHO == 'lion':
    # the inside of the lower lip was the fur skin seen from behind (a tan slab in the open mouth): line it with dark lip skin
    _KY = np.array([-0.33, -0.292, -0.282, -0.268, -0.25, -0.225, -0.20]); _KZ = np.array([1.702, 1.702, 1.692, 1.668, 1.656, 1.650, 1.646])
    _bm = bmesh.new(); _bm.from_mesh(me); _dl = _bm.verts.layers.deform.verify(); _uvl = _bm.loops.layers.uv.verify(); _ji = o.vertex_groups['Jaw'].index
    _sel = []
    for _f in _bm.faces:
        _c = _f.calc_center_median(); _lz = float(np.interp(_c.y, _KY, _KZ))
        if _f.material_index == 0 and -0.36 < _c.y < -0.10 and abs(_c.x) < 0.095 and _lz - 0.05 < _c.z < _lz + 0.004 and (all(_v[_dl].get(_ji, 0) > 0.5 for _v in _f.verts) or _c.y > -0.26):
            _sel.append(_f)
    _r = bmesh.ops.duplicate(_bm, geom=_sel); _nf = [g for g in _r['geom'] if isinstance(g, bmesh.types.BMFace)]; _nv = [g for g in _r['geom'] if isinstance(g, bmesh.types.BMVert)]
    _sk = [_bm.verts.layers.shape[k] for k in _bm.verts.layers.shape.keys()]
    for _v in _nv:
        _d = -_v.normal * 0.0025; _v.co += _d
        for _k in _sk:
            _v[_k] = _v[_k] + _d
    for _f in _nf:
        _f.material_index = 1; _f.normal_flip()
        for _l in _f.loops:
            _lz = float(np.interp(_l.vert.co.y, _KY, _KZ)); _l[_uvl].uv = (0.1, float(np.clip(0.05 + (_lz - _l.vert.co.z) / 0.035 * 0.25, 0.05, 0.3)))
    _bm.to_mesh(me); _bm.free(); me.update(); print('lower lip lined with', len(_nf), 'faces'); arrays()
    headw = wsum('Head', 'Neck', 'Jaw'); armw = wsum('UpperArm', 'Forearm', 'Hand'); tailw = wsum('Tail'); legw = wsum('UpLeg', 'LowLeg', 'Foot')
    red = (vc[:, 0] - np.maximum(vc[:, 1], vc[:, 2])) > 0.2
    white = (sat < 0.16) & (lum > 0.5)
    glovecol = (red | white) & (geo < 0.45) & ~mouth
    dw = np.percentile(geo[glovecol], 98.5) + 0.025; print('glove surface extent', round(float(dw), 3))
    isglove = (geo < dw) & ~mouth
    navy = (vc[:, 2] > vc[:, 0] + 0.03) & (lum < 0.45)
    # --- masks on the full body, before anything is split off
    torso = (co[:, 2] > 0.96) & (co[:, 2] < 1.68) & (headw < 0.62) & ~isglove & ~mouth & (tailw < 0.35) & ((armw > 0.3) | (np.abs(co[:, 0]) < 0.40))
    torso = smooth_mask(torso, 1)
    tank = (co[:, 2] > 1.03) & (co[:, 2] < 1.56) & (armw < 0.45) & (np.abs(co[:, 0]) < 0.36) & ~mouth & (co[:, 1] > -0.19)
    lower = (co[:, 2] > 0.10) & (co[:, 2] < 1.10) & (geo > 0.5) & (tailw < 0.01) & (armw < 0.2) & ~((np.abs(co[:, 0]) < 0.07) & (co[:, 1] > 0.17) & (co[:, 2] < 0.95))
    lower = smooth_mask(lower, 1)
    shoe = (co[:, 2] < 0.36) & (legw > 0.5)
    Hd = split(torso, 'Lion_Hoodie', True); Tk = split(tank, 'Lion_Top', True); Jn = split(lower, 'Lion_Jeans', True); Sn = split(shoe, 'Lion_Sneakers', True)
    Gl = split(isglove, 'Lion_Gloves', False)
    arrays()
    wht = (sat < 0.16) & (lum > 0.5)
    shorts = smooth_mask(((vc[:, 2] > vc[:, 0] + 0.03) & (lum < 0.45) | wht & (co[:, 2] > 0.98)) & (co[:, 2] > 0.55) & (co[:, 2] < 1.185) & (np.abs(co[:, 0]) < 0.36) & (wsum('Tail') < 0.93) & (wsum('UpperArm', 'Forearm', 'Hand') < 0.2), 2)
    _nz = co[shorts, 2]; _zh = float(np.percentile(_nz, 4)); print('shorts hem z', round(_zh, 3))
    shorts = smooth_mask((co[:, 2] > _zh) & (co[:, 2] < 1.185) & (np.abs(co[:, 0]) < 0.42) & (wsum('Tail') < 0.93) & (wsum('UpperArm', 'Forearm', 'Hand') < 0.2) & ~mouth, 2)
    Sh = split(shorts, 'Lion_Shorts', False)
    arrays()
    # what is left of the waistband on the body is tucked in so trousers and shorts always cover it
    tw = wsum('Tail'); aw = wsum('UpperArm', 'Forearm', 'Hand'); cy = float(np.median(co[(co[:, 2] > 1.0) & (co[:, 2] < 1.2) & (aw < 0.2), 1]))
    for i, v in enumerate(me.vertices):
        if co[i, 2] < 1.215 and aw[i] < 0.2 and tw[i] < 0.5 and abs(co[i, 0]) < 0.3 and co[i, 2] > 0.9:
            k = 0.13 * min(1.0, (1.215 - co[i, 2]) / 0.03); v.co.x *= 1 - k; v.co.y = cy + (v.co.y - cy) * (1 - k)
    me.update(); arrays()
    arrays()
    holes, fur = wrist_holes()
    hands, bands = HN.make_hands(arm, o, NAME, W, tuple(fur), (0.10, 0.055, 0.04), holes=holes)
    GM.EXTRA = [Sh]
    bpy.data.objects.remove(Hd); hm = fabric('hoodie', (0.33, 0.34, 0.36), 0.9, tile=30, bump=0.5)
    Hd = GM.upper(arm, o, 'Lion_Hoodie', hm, hem=0.93, cuff=1.22, neck=1.61, scoop=0.12)
    cuts(Tk, [((0, 0, 1.075), (0, 0, -1)), ((0, 0, 1.50), (0, 0, 1)), ((0.205, 0, 1.50), (1.0, 0, 0.30)), ((-0.205, 0, 1.50), (-1.0, 0, 0.30))])
    shell(Tk, 0.007, 3, 0.4, thick=0.004); setmat(Tk, fabric('top', (0.55, 0.04, 0.04), 0.75, bump=0.25))
    bpy.data.objects.remove(Jn)
    Jn = GM.trousers(arm, o, 'Lion_Jeans', fabric('jeans', (0.035, 0.07, 0.19), 0.8, tile=44, bump=0.6, weave=48), 1.215, 0.12, margin=0.014, straight=0.80, taper=0.80)
    Pn = GM.trousers(arm, o, 'Lion_Pants', fabric('joggers', (0.030, 0.032, 0.040), 0.85, tile=30, bump=0.4), 1.215, 0.30, margin=0.018, straight=0.80, taper=0.80, cuffed=True)
    cuts(Sn, [((0, 0, 0.30), (0, 0, 1))])
    shell(Sn, 0.005, 1, 0.3, thick=0.004); setmat(Sn, fabric('sneakers', (0.80, 0.80, 0.78), 0.55, tile=20, bump=0.2))
    # ring shorts: own clean texture (navy satin, gold side stripes, pale gathered waistband), lifted off the legs, rolled gold hems
    _w2 = open('/home/user/wolf/ai2/dress2.py').read(); exec('import math\ndef piping' + _w2.split('def piping')[1].split('# ---------- hands:')[0], globals())
    shell(Sh, 0.004, 2, 0.4, thick=0.003)
    setmat(Sh, texmat('lion_shorts', W + 'shorts_col.png', 0.5))
    _nv0 = len(Sh.data.vertices); piping(Sh, 0.006, smooth=6)
    Sh.data.materials.append(flat('shorts_gold', (0.62, 0.34, 0.03), 0.4)); Sh.data.materials.append(flat('shorts_band', (0.72, 0.68, 0.56), 0.7))
    for p in Sh.data.polygons:
        if min(p.vertices) >= _nv0:
            p.material_index = 2 if p.center[2] > 1.05 else 1
    # fur on the hands instead of one flat colour
    exec('def fur_hands' + _w2.split('def fur_hands')[1].split('fur_hands(hands, fur)')[0], globals())
    fur_hands(hands, fur)
    # ---------- gloves: clean red leather with a white ribbed cuff (the photo texture was smeared at the cuff)
    _d = np.load(W + 'maps.npz'); _valid = _d['valid']; _vi = np.nonzero(_valid); _P = _d['pos'][_vi].astype(np.float32); del _d
    _ph = np.asarray(Image.open(W + 'col.png').convert('RGB'))[::-1].astype(np.float32)[_vi] / 255; _lm = _ph @ np.array((.3, .59, .11), np.float32)
    _out = np.tile(np.array((0.45, 0.03, 0.04), np.float32), (len(_P), 1)); _gco = np.array([v.co[:] for v in Gl.data.vertices])
    for S, sg in (('L', 1), ('R', -1)):
        fb = arm.data.bones['Forearm.' + S]; f = np.array((fb.tail_local - fb.head_local).normalized()[:], np.float32); H = np.array(arm.data.bones['Hand.' + S].head_local[:], np.float32)
        gs_ = _gco[_gco[:, 0] * sg > 0]; tmin = float(((gs_ - H) @ f).min()); m = (_P[:, 0] * sg > 0.15) & (np.linalg.norm(_P - H, axis=1) < 0.36)
        t = (_P[m] - H) @ f; red = (_ph[m, 0] > 1.6 * _ph[m, 1]) & (_ph[m, 0] > 0.25); mr = float(_lm[m][red].mean()) if red.sum() else 0.3
        sh = np.where(red, np.clip(_lm[m] / mr, 0.55, 1.6), 1.0); c = np.array((0.50, 0.025, 0.035), np.float32)[None] * sh[:, None]
        cuff = t < tmin + 0.06; rib = 0.88 + 0.12 * np.sin((t - tmin) * 2 * np.pi / 0.007)
        c[cuff] = np.array((0.80, 0.79, 0.74), np.float32)[None] * rib[cuff, None]
        c *= (1 - 0.7 * np.exp(-((t - tmin - 0.06) / 0.0025) ** 2))[:, None]; _out[m] = c
    _im = np.zeros(_valid.shape + (3,), np.float32); _im[_vi] = np.clip(_out, 0, 1) ** (1 / 2.2)
    Image.fromarray((_im * 255 + 0.5).astype(np.uint8)[::-1]).resize((2048, 2048), Image.LANCZOS).save(W + 'gloves_col.png'); del _im, _P, _ph, _out
    setmat(Gl, texmat('lion_gloves', W + 'gloves_col.png', 0.38))

    # ---------- cloth details as real geometry laid on the garments: stripe, seams, pocket, drawstrings
    from mathutils.bvhtree import BVHTree
    def _bvh(ob):
        return BVHTree.FromPolygons([v.co[:] for v in ob.data.vertices], [list(q.vertices) for q in ob.data.polygons])
    def _attach(name, verts, faces, mat, target, allow):
        m_ = bpy.data.meshes.new(name); m_.from_pydata([tuple(v) for v in verts], [], faces); m_.update(); m_.uv_layers.new(name='UVMap'); m_.materials.append(mat)
        ob = bpy.data.objects.new(name, m_); bpy.context.scene.collection.objects.link(ob); GM.recalc(ob)
        for q in m_.polygons:
            q.use_smooth = True
        Pb_, Wm_, names_, ws_ = GM.body_arrays(o); GM.skin(ob, arm, Pb_, Wm_, names_, np.ones(len(Pb_), bool), allow, k=6, smooth=2)
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); target.select_set(True); bpy.context.view_layer.objects.active = target; bpy.ops.object.join()
    def _side_strip(target, width, mat, name, ztop, zbot, lift=0.0025):
        bv_ = _bvh(target); V_ = []; F_ = []
        for sg in (1, -1):
            rows = []
            for z in np.arange(ztop, zbot, -0.015):
                best = None
                for y in np.linspace(-0.16, 0.22, 20):
                    h = bv_.ray_cast(Vector((sg * 1.0, y, z)), Vector((-sg, 0, 0)))
                    if h[0] is not None and h[0].x * sg > 0.05 and (best is None or h[0].x * sg > best[0].x * sg):
                        best = h
                if best is None:
                    continue
                yc = best[0].y; row = []
                for yy in (yc - width / 2, yc, yc + width / 2):
                    h = bv_.ray_cast(Vector((sg * 1.0, yy, z)), Vector((-sg, 0, 0)))
                    row.append(np.array(h[0]) + np.array((sg * lift, 0, 0)) if h[0] is not None else None)
                if all(r is not None for r in row):
                    rows.append(row)
            R = np.array(rows)
            if len(R) < 3:
                continue
            from scipy.ndimage import gaussian_filter1d as _g1
            R = _g1(R, 2, axis=0, mode='nearest'); b0 = len(V_); V_ += [p_ for row in R for p_ in row]
            for i in range(len(R) - 1):
                for k in range(2):
                    F_.append((b0 + i * 3 + k, b0 + i * 3 + k + 1, b0 + (i + 1) * 3 + k + 1, b0 + (i + 1) * 3 + k))
        _attach(name, V_, F_, mat, target, ['Hips', 'UpLeg', 'LowLeg'])
    _side_strip(Pn, 0.038, flat('pants_stripe', (0.82, 0.82, 0.80), 0.85), '_stripe', 1.17, 0.34)
    _side_strip(Jn, 0.007, flat('jeans_stitch', (0.50, 0.33, 0.12), 0.8), '_seam', 1.17, 0.16, lift=0.002)
    # hoodie: kangaroo pocket (a lifted panel with slanted hand openings) and two drawstrings
    bvh_ = _bvh(Hd); V_ = []; F_ = []; zs = np.linspace(1.150, 0.975, 9); nx = 13
    for z in zs:
        hw = 0.105 + 0.055 * (1.150 - z) / 0.175
        for x in np.linspace(-hw, hw, nx):
            h = bvh_.ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0))); V_.append(np.array(h[0]) + np.array((0, -0.007, 0)) if h[0] is not None else np.array((x, -0.2, z)))
    for i in range(len(zs) - 1):
        for k in range(nx - 1):
            F_.append((i * nx + k, i * nx + k + 1, (i + 1) * nx + k + 1, (i + 1) * nx + k))
    _attach('_pocket', V_, F_, flat('hoodie_pocket', (0.27, 0.28, 0.30), 0.9), Hd, ['Hips', 'Spine', 'Chest'])
    V_ = []; F_ = []; K_ = 6
    for sg in (1, -1):
        path = []
        for i, z in enumerate(np.linspace(1.50, 1.30, 12)):
            x = sg * (0.035 + 0.012 * i / 11); h = bvh_.ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0)))
            if h[0] is not None:
                path.append(np.array(h[0]) + np.array((0, -0.006, 0)))
        if len(path) < 4:
            continue
        b0 = len(V_)
        for i, p_ in enumerate(path):
            r_ = 0.0042 if i < len(path) - 1 else 0.0075
            V_ += [p_ + r_ * np.array((np.cos(a_), np.sin(a_) * 0.8, 0)) for a_ in np.linspace(0, 2 * np.pi, K_, endpoint=False)]
        for i in range(len(path) - 1):
            for k in range(K_):
                F_.append((b0 + i * K_ + k, b0 + i * K_ + (k + 1) % K_, b0 + (i + 1) * K_ + (k + 1) % K_, b0 + (i + 1) * K_ + k))
    if V_:
        _attach('_strings', V_, F_, flat('hoodie_string', (0.80, 0.80, 0.78), 0.8), Hd, ['Spine', 'Chest', 'Neck'])
    parts = [hands, bands, Gl, Sh, Hd, Tk, Jn, Pn, Sn]
else:
    # --- cut the sculpted hands off at the wrist: they are replaced by the shared rigged hands
    cutm = np.zeros(nV, bool)
    for S, sg in (('L', 1), ('R', -1)):
        fb = arm.data.bones['Forearm.' + S]; f = np.array((fb.tail_local - fb.head_local).normalized()[:]); H = np.array(arm.data.bones['Hand.' + S].head_local[:])
        cutm |= (((co - (H - f * 0.045)) @ f) > 0) & (co[:, 0] * sg > 0.25) & (geo < 0.55)
    leather = (vc[:, 0] > vc[:, 2] + 0.02) & (co[:, 2] > 0.30) & (co[:, 2] < 1.10)
    torso = (co[:, 2] > 1.00) & (co[:, 2] < 1.62) & (headw < 0.30) & ~cutm & ~mouth & ((armw > 0.3) | (np.abs(co[:, 0]) < 0.42))
    torso = smooth_mask(torso, 1)
    trunks = (co[:, 2] > 0.60) & (co[:, 2] < 1.12) & (geo > 0.5) & (armw < 0.2)
    legfur = (co[:, 2] > 0.26) & (co[:, 2] < 0.68) & (legw > 0.5)
    Jk = split(torso, 'Wolf_Jacket', True); Tr = split(trunks, 'Wolf_Trunks', True); Lf = split(legfur, 'Wolf_LegFur', True)
    junk = split(cutm, '_oldhands', False); bpy.data.objects.remove(junk)
    arrays()
    holes, fur = wrist_holes()
    hands, bands = HN.make_hands(arm, o, NAME, W, tuple(fur), (0.02, 0.02, 0.022), band_rgb=(0.50, 0.05, 0.06), holes=holes)
    # leather jacket, open at the front
    bpy.data.objects.remove(Jk); jm = fabric('jacket', (0.040, 0.026, 0.020), 0.42, tile=18, bump=0.3, weave=11)
    Jk = GM.upper(arm, o, 'Wolf_Jacket', jm, hem=1.0, neck=1.56, margin=0.024, cuff=1.12, open_front=True, rib=False, hood=False, collar=0.035)
    cuts(Tr, [((0, 0, 1.10), (0, 0, 1)), ((0, 0, 0.64), (0, 0, -1))])
    shell(Tr, 0.014, 6, 0.5, thick=0.006); setmat(Tr, fabric('trunks', (0.42, 0.02, 0.03), 0.5, tile=30, bump=0.25))
    cuts(Lf, [((0, 0, 0.66), (0, 0, 1)), ((0, 0, 0.28), (0, 0, -1))])
    shell(Lf, 0.006, 2, 0.4); setmat(Lf, fabric('legfur', tuple(fur), 0.9, tile=60, bump=0.6, weave=64))
    # boxing gloves: the lion's pair, moved onto the wolf's hands
    with bpy.data.libraries.load('/home/user/lion/ai/work/outfit.blend') as (src, dst):
        dst.objects = ['Lion_Gloves']
    Gl = dst.objects[0]; bpy.context.scene.collection.objects.link(Gl); Gl.name = 'Wolf_Gloves'; Gl.data.name = 'Wolf_Gloves'
    LH = {'L': (Vector((0.435, -0.045, 1.03)), Vector((0.44, -0.04, 0.86))), 'R': (Vector((-0.435, -0.045, 1.03)), Vector((-0.44, -0.04, 0.86)))}
    for v in Gl.data.vertices:
        S = 'L' if v.co.x > 0 else 'R'; h0, t0 = LH[S]; hb = arm.data.bones['Hand.' + S]
        q = (t0 - h0).normalized().rotation_difference((hb.tail_local - hb.head_local).normalized())
        v.co = hb.head_local + q @ (v.co - h0) + (hb.tail_local - hb.head_local).normalized() * 0.01
    for g in list(Gl.vertex_groups):
        if g.name not in [b.name for b in arm.data.bones]:
            Gl.vertex_groups.remove(g)
    Gl.parent = arm
    # the lion's cuffs carry a little orange fur: repaint it in the wolf's fur colour on a copy of the texture
    gm = Gl.data.materials[0].copy(); gm.name = 'wolf_gloves'; Gl.data.materials[0] = gm
    for nd in gm.node_tree.nodes:
        if nd.type == 'TEX_IMAGE' and nd.image and nd.image.colorspace_settings.name == 'sRGB':
            from PIL import Image as PI
            A = np.asarray(PI.open(bpy.path.abspath(nd.image.filepath)).convert('RGB')).astype(np.float32) / 255
            r, g, b_ = A[..., 0], A[..., 1], A[..., 2]
            org = (r > g) & (g > b_ + 0.04) & (g > r * 0.42) & ((r - b_) > 0.15)
            lin = np.array(fur); srgb = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)
            A[org] = srgb[None] * (0.6 + 0.8 * A[org].mean(-1, keepdims=True))
            PI.fromarray((np.clip(A, 0, 1) * 255).astype(np.uint8)).resize((2048, 2048), PI.LANCZOS).save(W + 'gloves.png'); nd.image = bpy.data.images.load(W + 'gloves.png')
            print('glove texture recoloured', int(org.sum()), 'texels from', nd.image.filepath)
    for m in Gl.modifiers:
        if m.type == 'ARMATURE':
            m.object = arm
    parts = [hands, bands, Gl, Jk, Tr, Lf]
for n in parts:
    for p in n.data.polygons:
        p.use_smooth = True
    print(n.name, len(n.data.polygons), 'tris', 'parent', n.parent.name if n.parent else None, [m.type for m in n.modifiers])
print('body tris', len(me.polygons))
bpy.ops.wm.save_as_mainfile(filepath=W + 'outfit.blend')
