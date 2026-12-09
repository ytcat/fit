"""bpy: wolf outfit v5 - the game Fang's clothes as real garments on the photo-built wolf.
Wolf (head, neck, arms) | Wolf_Top | Wolf_Jeans | Wolf_Shoes | Wolf_Chain | Wolf_Jacket | Wolf_Hands | Wolf_Bands | Wolf_Gloves
reads work/rig.blend, writes work/outfit.blend.   usage: dress2.py"""
import sys, os, math
sys.argv = sys.argv[:1] + ['wolf']
_src = open('/home/user/lion/ai/dress.py').read()
exec(_src.split("if WHO == 'lion':")[0])
from mathutils.bvhtree import BVHTree
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
LEG = {S: (np.array(arm.data.bones['LowLeg.' + S].head_local[:]), np.array(arm.data.bones['LowLeg.' + S].tail_local[:])) for S in 'LR'}


def leg_axis(P):
    """xy of the lower-leg axis at each point's height (vertical below the ankle)"""
    out = np.zeros((len(P), 2))
    for S, sg in (('L', 1), ('R', -1)):
        a, b = LEG[S]; t = np.clip((a[2] - P[:, 2]) / (a[2] - b[2]), -0.6, 1.0); m = P[:, 0] * sg > 0
        out[m] = (a[None, :2] + t[:, None] * (b - a)[None, :2])[m]
    return out


def f_top(P, armw, headw):
    x = np.abs(P[:, 0]); y = P[:, 1]; z = P[:, 2]
    xa = np.interp(z, [1.0, 1.33, 1.46, 1.585], [0.34, 0.30, 0.215, 0.168])
    frontk = ss(0.10 - y, 0.0, 0.08)                                          # 1 in front, 0 at the back
    hz = 0.085 + 0.125 * frontk                                               # neck opening is deeper in front
    neck = np.sqrt((x / 0.098) ** 2 + (np.maximum(1.625 - z, 0) / hz) ** 2) - 1
    f = np.minimum.reduce([z - 1.045, xa - x, np.where(z < 1.40, (0.5 - armw) * 0.25, 1.0), neck * 0.09, (0.35 - headw) * 0.2, 1.60 - z])
    return f


def f_jeans(P, armw):
    z = P[:, 2]; d = np.linalg.norm(P[:, :2] - leg_axis(P), axis=1)
    foot = 0.135 - d + np.maximum(0, z - 0.19) * 3
    return np.minimum.reduce([1.118 - z, z - 0.105, (0.5 - armw) * 0.25, foot, 0.40 - np.abs(P[:, 0])])


def obj_arrays(ob):
    m = ob.data; P = np.array([v.co[:] for v in m.vertices]); names = [g.name for g in ob.vertex_groups]

    def ws(*bases):
        idx = {i for i, n in enumerate(names) if n.split('.')[0] in bases}
        return np.array([sum(g.weight for g in v.groups if g.group in idx) for v in m.vertices])
    return P, ws


def iso_cut(ob, f):
    """cut the mesh along the zero line of f (per vertex) and keep the positive side: a clean, smooth garment edge"""
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    val = {v: float(f[v.index]) for v in bm.verts}; new = []
    for e in list(bm.edges):
        a, b = e.verts; fa, fb = val[a], val[b]
        if (fa > 0) != (fb > 0):
            ne, nv = bmesh.utils.edge_split(e, a, float(np.clip(fa / (fa - fb), 0.02, 0.98))); val[nv] = 0.0; new.append(nv)
    bmesh.ops.connect_verts(bm, verts=new)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if val.get(v, 0.0) < 0], context='VERTS')
    bmesh.ops.triangulate(bm, faces=[x for x in bm.faces if len(x.verts) > 3])
    bm.to_mesh(ob.data); bm.free(); ob.data.update()


def piping(ob, r, K=6, smooth=3, lift=0.0):
    """a rolled edge (binding / hem) along every open edge of the garment"""
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update(); dl = bm.verts.layers.deform.verify(); uvl = bm.loops.layers.uv.verify()
    adj = {}
    for e in bm.edges:
        if e.is_boundary:
            a, b = e.verts; adj.setdefault(a, []).append(b); adj.setdefault(b, []).append(a)
    seen = set(); loops = []
    for st in list(adj):
        if st in seen:
            continue
        lp = [st]; seen.add(st); prev = None; cur = st
        while True:
            nx = [n for n in adj[cur] if n is not prev and n not in seen]
            if not nx:
                break
            prev = cur; cur = nx[0]; lp.append(cur); seen.add(cur)
        if len(lp) > 12:
            loops.append(lp)
    for lp in loops:
        n = len(lp); P = np.array([v.co[:] for v in lp]); Nn = np.array([v.normal[:] for v in lp])
        for _ in range(smooth):
            P = 0.5 * P + 0.25 * (np.roll(P, 1, 0) + np.roll(P, -1, 0)); Nn = 0.5 * Nn + 0.25 * (np.roll(Nn, 1, 0) + np.roll(Nn, -1, 0))
        for v, p in zip(lp, P):
            v.co = Vector(p)
        T = np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
        Nn /= np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-9
        B = np.cross(T, Nn); B /= np.linalg.norm(B, axis=1, keepdims=True) + 1e-9; Nn = np.cross(B, T)
        uv0 = [v.link_loops[0][uvl].uv.copy() for v in lp]
        rings = []
        for i in range(n):
            ring = []
            for k in range(K):
                a = 2 * math.pi * k / K
                nv = bm.verts.new(Vector(P[i] + Nn[i] * lift + r * (math.cos(a) * Nn[i] + math.sin(a) * B[i])))
                for key, w in lp[i][dl].items():
                    nv[dl][key] = w
                ring.append(nv)
            rings.append(ring)
        for i in range(n):
            j = (i + 1) % n
            for k in range(K):
                k2 = (k + 1) % K
                try:
                    f = bm.faces.new((rings[i][k], rings[j][k], rings[j][k2], rings[i][k2]))
                except ValueError:
                    continue
                f.smooth = True
                for l in f.loops:
                    l[uvl].uv = uv0[i]
    bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if len(f.verts) == 4])
    bmesh.ops.triangulate(bm, faces=[x for x in bm.faces if len(x.verts) > 3])
    bm.to_mesh(ob.data); bm.free(); ob.data.update(); print('piping', ob.name, len(loops), 'loops', [len(l) for l in loops])


def texmat(name, colpng, rough, nrmpng=None, bump=1.0, metallic=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metallic
    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = bpy.data.images.load(colpng); nt.links.new(tc.outputs['Color'], bs.inputs['Base Color'])
    if nrmpng:
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(nrmpng); tn.image.colorspace_settings.name = 'Non-Color'
        nmn = nt.nodes.new('ShaderNodeNormalMap'); nmn.inputs['Strength'].default_value = bump; nt.links.new(tn.outputs['Color'], nmn.inputs['Color']); nt.links.new(nmn.outputs['Normal'], bs.inputs['Normal'])
    m.use_backface_culling = False
    return m


def flat(name, rgb, rough, metallic=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; bs = m.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (*rgb, 1); bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metallic
    m.use_backface_culling = False
    return m


# ---------- hands: the sculpted ones are cut off at the wrist and replaced by the shared rigged hands
cutm = np.zeros(nV, bool)
for S, sg in (('L', 1), ('R', -1)):
    fb = arm.data.bones['Forearm.' + S]; f = np.array((fb.tail_local - fb.head_local).normalized()[:]); H = np.array(arm.data.bones['Hand.' + S].head_local[:])
    cutm |= (((co - (H - f * 0.045)) @ f) > 0) & (co[:, 0] * sg > 0.25) & (geo < 0.55)
junk = split(cutm, '_oldhands', False); bpy.data.objects.remove(junk)
arrays()
holes, fur = wrist_holes()
hands, bands = HN.make_hands(arm, o, NAME, W, tuple(fur), (0.03, 0.03, 0.033), band_rgb=(0.86, 0.85, 0.80), holes=holes)

# ---------- hands get real fur: a tileable streaked fur tile, projected along each forearm; pads and claws are flat
def fur_hands(hands, fur):
    from PIL import Image
    N = 512; rng = np.random.default_rng(3); fy = np.fft.fftfreq(N)[:, None]; fx = np.fft.fftfreq(N)[None, :]
    def noise(su, sv):
        F = np.fft.fft2(rng.standard_normal((N, N))) * np.exp(-2 * np.pi ** 2 * ((fx * su) ** 2 + (fy * sv) ** 2)); n = np.real(np.fft.ifft2(F)); return n / n.std()
    n = 0.55 * noise(16, 1.3) + 0.35 * noise(45, 7) + 0.25 * noise(4, 0.9)
    im = np.array(fur)[None, None] * (1 + 0.20 * n[..., None]) * np.array((1.0, 1.0, 1.02))[None, None]
    Image.fromarray((np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(W + 'handfur.png')
    me = hands.data; mat = me.materials[0]; tx = [n_ for n_ in mat.node_tree.nodes if n_.type == 'TEX_IMAGE'][0]; tx.image = bpy.data.images.load(W + 'handfur.png')
    mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.92
    me.materials.append(flat('wolf_pad', (0.10, 0.10, 0.11), 0.8)); me.materials.append(flat('wolf_claw', (0.17, 0.12, 0.09), 0.35))
    ul = me.uv_layers.active.data; ax = {}
    for S, sg in (('L', 1), ('R', -1)):
        fb = arm.data.bones['Forearm.' + S]; a = np.array((fb.tail_local - fb.head_local).normalized()[:]); b = np.cross(a, (0, 1, 0)); b /= np.linalg.norm(b); ax[sg] = (a, b, np.cross(a, b))
    for p in me.polygons:
        band = int(np.clip(np.floor(np.mean([ul[l].uv[0] for l in p.loop_indices]) * 4), 0, 3))
        if band in (1, 2):
            p.material_index = band; continue
        a, b, c = ax[1 if p.center[0] > 0 else -1]; nn = np.array(p.normal[:]); e = b if abs(nn.dot(c)) > abs(nn.dot(b)) else c
        for l in p.loop_indices:
            q = np.array(me.vertices[me.loops[l].vertex_index].co[:]); ul[l].uv = (q.dot(a) / 0.14, q.dot(e) / 0.14)


fur_hands(hands, fur)
arrays()
headw = wsum('Head', 'Neck', 'Jaw'); armw = wsum('UpperArm', 'Forearm', 'Hand'); legw = wsum('UpLeg', 'LowLeg', 'Foot')
headonly = wsum('Head', 'Jaw')

# ---------- top: the sculpted vest becomes its own garment, cut on a smooth neckline / armhole line
ft = f_top(co, armw, headonly)
Tp = split(smooth_mask(ft > -0.03, 1) & ~mouth, 'Wolf_Top', True)
P, ws = obj_arrays(Tp); iso_cut(Tp, f_top(P, ws('UpperArm', 'Forearm', 'Hand'), ws('Head', 'Jaw')))
shell(Tp, 0.0045, 2, 0.4)
piping(Tp, 0.0042, lift=0.001)
setmat(Tp, fabric('top', (0.012, 0.013, 0.016), 0.82, tile=46, bump=0.45, weave=40))

# ---------- jeans: the sculpted trousers (folds, belt, fly) from waist to ankle, run down over the shoe as a straight leg
fj = f_jeans(co, armw)
Jn = split(smooth_mask(fj > -0.03, 1) & ~mouth, 'Wolf_Jeans', True)
P, ws = obj_arrays(Jn); iso_cut(Jn, f_jeans(P, ws('UpperArm', 'Forearm', 'Hand')))
P = np.array([v.co[:] for v in Jn.data.vertices]); A = leg_axis(P); d = P[:, :2] - A; r = np.linalg.norm(d, axis=1)
k = ss(0.52 - P[:, 2], 0.0, 0.10); rn = np.maximum(r, 0.100 - 0.004 * ss(0.30 - P[:, 2], 0, 0.2)); rn = r + (rn - r) * k
for i, v in enumerate(Jn.data.vertices):
    if k[i] > 0:
        v.co.x = A[i, 0] + d[i, 0] / max(r[i], 1e-5) * rn[i]; v.co.y = A[i, 1] + d[i, 1] / max(r[i], 1e-5) * rn[i]
Jn.data.update()
shell(Jn, lambda Q: np.where(Q[:, 2] > 1.0, 0.010, 0.0055), 1, 0.3)
piping(Jn, 0.0045)
setmat(Jn, texmat('jeans', W + 'jeans_col.png', 0.86, W + 'nrm.png', 1.0))
if os.path.exists(W + 'jeans_gen.blend') and not os.environ.get('OLDJN'):
    # the generated jeans (garm/fit.py: reference picture -> Hunyuan3D-2mv -> fitted) replace the sculpted ones
    bpy.data.objects.remove(Jn)
    with bpy.data.libraries.load(W + 'jeans_gen.blend') as (src, dst):
        dst.objects = ['Wolf_Jeans']
    Jn = dst.objects[0]; bpy.context.scene.collection.objects.link(Jn)
    Pb, Wm, names_, ws_ = GM.body_arrays(o)
    GM.skin(Jn, arm, Pb, Wm, names_, (ws_('UpperArm', 'Forearm', 'Hand', 'Fingers', 'Thumb') < 0.3) & (ws_('Head', 'Jaw') < 0.5), ['Hips', 'Spine', 'UpLeg', 'LowLeg', 'Foot'], k=8, smooth=8)

# ---------- shoes: black leather, rubber sole
shoe_m = flat('shoe', (0.010, 0.010, 0.011), 0.30); sole_m = flat('sole', (0.022, 0.021, 0.020), 0.85)
Sh = None
for S, sg in (('L', 1), ('R', -1)):
    ts = np.linspace(0, 1, 30); rings = []
    for t in ts:
        y = 0.205 - 0.375 * t; cx = sg * (0.212 + 0.024 * t)
        w = np.interp(t, [0, 0.07, 0.3, 0.62, 0.85, 0.95, 1], [0.022, 0.050, 0.060, 0.077, 0.071, 0.050, 0.020])
        h = np.interp(t, [0, 0.05, 0.30, 0.44, 0.6, 0.85, 0.95, 1], [0.12, 0.205, 0.205, 0.15, 0.098, 0.080, 0.062, 0.035])
        if 0.69 < t < 0.73:
            w += 0.0018; h += 0.0018                                         # toe-cap seam
        ring = []
        for a in np.linspace(0, 2 * np.pi, 28, endpoint=False):
            c, s_ = np.cos(a), np.sin(a)
            xx = w * np.sign(c) * abs(c) ** 0.6; zz = h / 2 * (1 + np.sign(s_) * abs(s_) ** (0.42 if s_ < 0 else 0.72))
            if zz < 0.024:
                xx *= 1.07                                                   # welt / outsole lip
            ring.append((cx + xx, y - (0.006 if zz < 0.024 and t > 0.9 else 0), zz))
        rings.append(ring)
    ob = GM.loft('Wolf_Shoes' if Sh is None else '_shoe', rings, shoe_m)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(ob.data); bm.free()
    ob.data.materials.append(sole_m)
    for p in ob.data.polygons:
        p.material_index = 1 if max(ob.data.vertices[i].co.z for i in p.vertices) < 0.0245 else 0; p.use_smooth = True
    ob.vertex_groups.new(name='Foot.' + S).add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')
    ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
    if Sh is None:
        Sh = ob
    else:
        join(Sh, ob)

# ---------- gold chain: real links lying on the neck and chest
def chain():
    V = []; F = []
    for ob in (o, Tp):
        base = len(V); V += [v.co[:] for v in ob.data.vertices]; F += [[base + i for i in p.vertices] for p in ob.data.polygons]
    bvh = BVHTree.FromPolygons(V, F); C = np.array((0.0, 0.075)); zb, zf = 1.585, 1.455; pts = []; N_ = 360
    from scipy.ndimage import gaussian_filter1d
    ph = np.linspace(0, 2 * np.pi, N_, endpoint=False); zc = zb + (zf - zb) * ((1 + np.cos(ph)) / 2) ** 1.15
    el = np.radians(22) * (1 - np.cos(ph)) / 2 + np.radians(30) * np.abs(np.sin(ph)) ** 1.2
    for i in range(N_):
        dd = Vector((np.sin(ph[i]) * np.cos(el[i]), -np.cos(ph[i]) * np.cos(el[i]), np.sin(el[i])))
        org = Vector((C[0], C[1], zc[i] - 0.05 * np.abs(np.sin(ph[i])))); hit = bvh.ray_cast(org, dd)
        pts.append(np.array(hit[0]) + np.array(dd) * 0.0068 if hit[0] is not None else np.full(3, np.nan))
    Pp = np.array(pts); ok = ~np.isnan(Pp[:, 0])
    for j in range(3):
        Pp[:, j] = gaussian_filter1d(np.interp(np.arange(N_), np.nonzero(ok)[0], Pp[ok, j], period=N_), 4, mode='wrap')
    seg = np.linalg.norm(np.roll(Pp, -1, 0) - Pp, axis=1); s = np.r_[0, np.cumsum(seg)]; L = s[-1]; pitch = 0.0165; n = int(round(L / pitch)); n += n % 2
    sv = np.arange(n) * L / n; Pc = np.stack([np.interp(sv, s, np.r_[Pp[:, j], Pp[0, j]]) for j in range(3)], 1); phc = np.interp(sv, s, np.r_[ph, 2 * np.pi])
    verts = []; faces = []; NU, NVv = 12, 6; a_, b_, r_ = 0.0125, 0.0068, 0.0026
    for i in range(n):
        T = Pc[(i + 1) % n] - Pc[i - 1]; T /= np.linalg.norm(T); Nn = np.array((np.sin(phc[i]), -np.cos(phc[i]), 0.25)); Nn -= T * Nn.dot(T); Nn /= np.linalg.norm(Nn); B = np.cross(T, Nn)
        M = B if i % 2 == 0 else Nn; O = Nn if i % 2 == 0 else -B; cen = Pc[i] + Nn * (0.0 if i % 2 == 0 else 0.0035); base = len(verts)
        for u in np.linspace(0, 2 * np.pi, NU, endpoint=False):
            c = T * a_ * np.cos(u) + M * b_ * np.sin(u); rad = T * b_ * np.cos(u) + M * a_ * np.sin(u); rad /= np.linalg.norm(rad)
            for v_ in np.linspace(0, 2 * np.pi, NVv, endpoint=False):
                verts.append(tuple(cen + c + r_ * (np.cos(v_) * rad + np.sin(v_) * O)))
        for u in range(NU):
            for v_ in range(NVv):
                a0 = base + u * NVv + v_; a1 = base + u * NVv + (v_ + 1) % NVv; b0 = base + ((u + 1) % NU) * NVv + v_; b1 = base + ((u + 1) % NU) * NVv + (v_ + 1) % NVv
                faces.append((a0, b0, b1, a1))
    m = bpy.data.meshes.new('Wolf_Chain'); m.from_pydata(verts, [], faces); m.update(); m.uv_layers.new(name='UVMap')
    ob = bpy.data.objects.new('Wolf_Chain', m); bpy.context.scene.collection.objects.link(ob)
    m.materials.append(flat('gold', (1.0, 0.70, 0.22), 0.26, 1.0)); GM.recalc(ob)
    for p in m.polygons:
        p.use_smooth = True
    Pb, Wm, names, ws = GM.body_arrays(o)
    GM.skin(ob, arm, Pb, Wm, names, np.ones(len(Pb), bool), ['Chest', 'Neck', 'Spine'], k=6, smooth=0)
    # each link moves as one piece: give all its vertices the weights of its centre
    per = NU * NVv; names_ = [g.name for g in ob.vertex_groups]; Wt = np.zeros((len(verts), len(names_)))
    for v in m.vertices:
        for g in v.groups:
            Wt[v.index, g.group] = g.weight
    Wl = Wt.reshape(n, per, -1).mean(1); Wl /= np.maximum(Wl.sum(1, keepdims=True), 1e-6)
    for gi, g in enumerate(ob.vertex_groups):
        for li in range(n):
            if Wl[li, gi] > 0.005:
                g.add(list(range(li * per, (li + 1) * per)), float(Wl[li, gi]), 'REPLACE')
            else:
                g.remove(list(range(li * per, (li + 1) * per)))
    print('chain links', n, 'tris', len(m.polygons) * 2, 'length', round(L, 3))
    return ob


Ch = chain()

# ---------- leather jacket (see jacket.py when present, else the cut garment)
GM.EXTRA = [Tp]
JKF = W + ('jacket_gen.blend' if os.path.exists(W + 'jacket_gen.blend') and not os.environ.get('OLDJK') else 'jacket_part.blend')
if os.path.exists(JKF) and not os.environ.get('NOJK'):
    with bpy.data.libraries.load(JKF) as (src, dst):
        dst.objects = ['Wolf_Jacket']
    Jk = dst.objects[0]; bpy.context.scene.collection.objects.link(Jk)
    # the cut edges of the generated jacket are stepped: trim the ears, then relax the border and the ring next to it
    bm = bmesh.new(); bm.from_mesh(Jk.data)
    # the generated left front panel was a bent flap and the hem carried belt ends: keep the flat half, cut the hem clean, mirror it
    GEN = bool(Jk.get('generated'))        # a whole garment generated on its own (garm/fit.py): no cutting, mirroring or edge repair needed
    if not GEN:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_outer=True)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, 1.085), plane_no=(0, 0, -1), clear_outer=True)
        bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='X', merge_dist=0.003)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for _ in range(0 if GEN else 5):
        ears = [f for f in bm.faces if sum(e.is_boundary for e in f.edges) >= 2]
        if not ears:
            break
        bmesh.ops.delete(bm, geom=ears, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    for _ in range(0 if GEN else 25):
        new = {}
        for v in bm.verts:
            if v.is_boundary:
                nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
                if len(nb) == 2:
                    new[v] = v.co * 0.4 + (nb[0].co + nb[1].co) * 0.3
            elif any(w.is_boundary for e in v.link_edges for w in e.verts):
                nb = [e.other_vert(v) for e in v.link_edges]; c = Vector(); 
                for w in nb:
                    c += w.co
                new[v] = v.co * 0.6 + c / len(nb) * 0.4
        for v, c in new.items():
            v.co = c
    if GEN:
        # the generated sleeves looked short: they are drawn down along the forearm
        for sd in ('L', 'R'):
            b_ = arm.data.bones['Forearm.' + sd]; h_ = b_.head_local.copy(); ax = (b_.tail_local - h_); L_ = ax.length; ax.normalize()
            u_ = arm.data.bones['UpperArm.' + sd]; t0 = -0.5 * (u_.tail_local - u_.head_local).length / L_
            sv = []
            for v in bm.verts:
                d = v.co - h_; t = d.dot(ax) / L_; r = (d - ax * (t * L_)).length
                if t > t0 and r < 0.16 and v.co.x * (1 if sd == 'L' else -1) > 0.12: sv.append((v, t))
            if not sv: continue
            te = max(t for v, t in sv); k_ = (te + 0.055 / L_ - t0) / (te - t0)      # the sleeve mouth sat at the wrist joint, above the thick fur of the wrist: 5.5 cm further down, to the base of the thumb
            print('sleeve', sd, 'ended at', round(te, 2), 'of the forearm; stretch', round(k_, 2))
            if 1.0 < k_ < 3.0:
                for v, t in sv:
                    v.co += ax * (((t - t0) * k_ + t0 - t) * L_)
        # ragged free edges (inner collar, hem, cuffs): the border loops are relaxed along themselves
        for _ in range(12):
            new = {}
            for v in bm.verts:
                if v.is_boundary:
                    nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
                    if len(nb) == 2: new[v] = v.co * 0.5 + (nb[0].co + nb[1].co) * 0.25
            for v, c in new.items(): v.co = c
    # nothing worn or grown under the jacket may come through it
    V_ = []; F_ = []
    for ob in ((o, hands, Tp) if GEN else (o, hands, Tp, Ch)):
        base = len(V_); V_ += [v.co[:] for v in ob.data.vertices]; F_ += [[base + i for i in p.vertices] for p in ob.data.polygons]
    bv = BVHTree.FromPolygons(V_, F_); moved = 0
    for _ in range(2):
        for v in bm.verts:
            loc, nrm, idx, dist = bv.find_nearest(v.co)
            if loc is not None and (dist < (0.004 if GEN else 0.008) or ((v.co - loc).dot(nrm) < 0 and dist < 0.05 and not GEN)):
                v.co = loc + nrm * 0.009; moved += 1
    print('jacket pushed clear at', moved, 'vertices')
    bm.to_mesh(Jk.data); bm.free(); Jk.data.validate(); Jk.data.update()
    Pb, Wm, names, ws = GM.body_arrays(o)
    aw = ws('UpperArm', 'Forearm', 'Hand', 'Fingers', 'Thumb'); hw = ws('Head', 'Jaw'); lw = ws('UpLeg', 'LowLeg', 'Foot')
    GM.skin(Jk, arm, Pb, Wm, names, (hw < 0.5) & (lw < 0.6), ['Hips', 'Spine', 'Chest', 'Neck', 'Shoulder', 'UpperArm', 'Forearm'], k=8, smooth=8)
    if not GEN:
        piping(Jk, 0.0045)
else:
    jm = fabric('jacket', (0.016, 0.014, 0.014), 0.38, tile=18, bump=0.3, weave=11)
    Jk = GM.upper(arm, o, 'Wolf_Jacket', jm, hem=1.0, neck=1.56, margin=0.024, cuff=1.12, open_front=True, rib=False, hood=False, collar=0.035)

# ---------- boxing gloves (the lion's pair), kept as an option
_g = _src.split("    # boxing gloves: the lion's pair, moved onto the wolf's hands\n")[1].split("    parts = [hands, bands, Gl, Jk, Tr, Lf]")[0]
exec('\n'.join(l[4:] for l in _g.split('\n')))

# ---------- the body under the clothes is removed so nothing can poke through
arrays(); armw = wsum('UpperArm', 'Forearm', 'Hand'); headonly = wsum('Head', 'Jaw'); legw = wsum('UpLeg', 'LowLeg', 'Foot')
hide = (f_top(co, armw, headonly) > 0.022) | (f_jeans(co, armw) > 0.03) | ((co[:, 2] < 0.26) & (legw > 0.5))
hide &= ~mouth
junk = split(hide, '_under', False); bpy.data.objects.remove(junk); print('body faces removed under clothes; body tris now', len(me.polygons))
# ---------- arms and shoulders that the jacket covers become Wolf_Arms: shown without the jacket, hidden with it
arrays(); headonly = wsum('Head', 'Jaw'); jv = [v.co[:] for v in Jk.data.vertices]; jb = BVHTree.FromPolygons(jv, [list(p.vertices) for p in Jk.data.polygons]); cov = np.zeros(nV, bool)
for i, v in enumerate(me.vertices):
    if headonly[i] < 0.5:
        cov[i] = (jb.ray_cast(v.co + v.normal * 0.001, v.normal, 0.09)[0] is not None) or (jb.ray_cast(v.co - v.normal * 0.001, -v.normal, 0.05)[0] is not None)
grow = cov.copy(); np.logical_or.at(grow, ed[:, 0], cov[ed[:, 1]]); np.logical_or.at(grow, ed[:, 1], cov[ed[:, 0]])
cov = smooth_mask(np.where(wsum('UpperArm', 'Forearm', 'Shoulder') > 0.3, grow, cov), 1) & ~mouth
Ar = split(cov, 'Wolf_Arms', False); print('Wolf_Arms tris', len(Ar.data.polygons), 'body tris', len(me.polygons))
# the wrist end of the hands that sits inside the sleeve goes with the arms
hm = hands.data; hc = np.zeros(len(hm.vertices), bool)
for i, v in enumerate(hm.vertices):
    hc[i] = (jb.ray_cast(v.co + v.normal * 0.001, v.normal, 0.09)[0] is not None) or (jb.ray_cast(v.co - v.normal * 0.001, -v.normal, 0.05)[0] is not None)
bpy.ops.object.select_all(action='DESELECT'); hands.select_set(True); bpy.context.view_layer.objects.active = hands
for coll in (hm.polygons, hm.edges, hm.vertices):
    for x in coll:
        x.select = False
for p_ in hm.polygons:
    p_.select = all(hc[i] for i in p_.vertices)
if any(p_.select for p_ in hm.polygons):
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    piece = [x for x in bpy.context.selected_objects if x != hands][0]
    bpy.ops.object.select_all(action='DESELECT'); piece.select_set(True); Ar.select_set(True); bpy.context.view_layer.objects.active = Ar; bpy.ops.object.join()
    print('hand cuffs moved to Wolf_Arms; hands tris', len(hands.data.polygons), 'arms tris', len(Ar.data.polygons))
# ---------- tail: Fang needs one. five bones off the hips (same names as the lion's, so the clips drive it), a bushy furred body
def wolf_tail():
    TP = [Vector(p) for p in ((0, 0.185, 1.03), (0, 0.285, 0.95), (0, 0.345, 0.83), (0, 0.375, 0.70), (0, 0.385, 0.57), (0, 0.375, 0.45))]
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    for i in range(5):
        b = arm.data.edit_bones.new('Tail%d' % (i + 1)); b.head = TP[i]; b.tail = TP[i + 1]; b.roll = 0; b.parent = arm.data.edit_bones['Hips' if i == 0 else 'Tail%d' % i]; b.use_connect = i > 0
    bpy.ops.object.mode_set(mode='OBJECT')
    NS, NA = 34, 18; rng = np.random.default_rng(11); bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); rings = []; W8 = []
    cum = np.concatenate([[0], np.cumsum([(TP[i + 1] - TP[i]).length for i in range(5)])]); LEN = cum[-1] + 0.05
    ph = rng.random(7) * 6.28
    for i in range(NS + 1):
        t = i / NS; s_ = -0.03 + t * (LEN + 0.03); k = int(np.clip(np.searchsorted(cum, s_) - 1, 0, 4)); f = (s_ - cum[k]) / (cum[k + 1] - cum[k])
        c = TP[k] + (TP[k + 1] - TP[k]) * f; ax = (TP[k + 1] - TP[k]).normalized()
        if 0 < k < 4 or (k == 0 and f > 0.5) or (k == 4 and f < 0.5):       # round the corners of the bone chain
            k2 = k + (1 if f > 0.5 else -1); ax = (ax * (1 - abs(f - 0.5)) + (TP[min(k2, 4) + 1] - TP[min(k2, 4)]).normalized() * abs(f - 0.5)).normalized() if 0 <= k2 <= 4 else ax
        r = 0.030 + 0.050 * float(np.sin(np.pi * min(1.0, t / 0.62) * 0.5)) if t < 0.62 else 0.080 * float(np.cos(0.5 * np.pi * (t - 0.62) / 0.38) ** 0.75) + 0.002
        e1 = ax.cross(Vector((1, 0, 0))).normalized(); e2 = ax.cross(e1); ring = []
        for j in range(NA):
            a = 2 * np.pi * j / NA
            clump = 1 + 0.10 * np.sin(5 * a + ph[0] + 9 * t) * np.sin(13 * t + ph[1]) + 0.07 * np.sin(9 * a + ph[2] - 17 * t) + 0.05 * np.sin(3 * a + ph[3] + 5 * t)
            ring.append(bm.verts.new(c + (e1 * np.cos(a) + e2 * np.sin(a)) * r * clump * (0.86 if abs(np.sin(a)) > 0.7 else 1.0)))
        rings.append(ring); w = np.zeros(5); w[k] = 1 - max(0.0, f - 0.5); 
        if f > 0.5 and k < 4: w[k + 1] = f - 0.5
        if f < 0.5 and k > 0: w[k - 1] = 0.5 - f; w[k] = 0.5 + f
        W8.append(w / w.sum())
    for i in range(NS):
        for j in range(NA):
            fc = bm.faces.new((rings[i][j], rings[i][(j + 1) % NA], rings[i + 1][(j + 1) % NA], rings[i + 1][j])); fc.smooth = True
            for l, (ii, jj) in zip(fc.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))):
                l[uvl].uv = (ii / NS * LEN / 0.14, jj / NA * 2.0)
    for ring, sgn in ((rings[0], -1), (rings[-1], 1)):
        cv = bm.verts.new(sum((v.co for v in ring), Vector()) / NA + (TP[-1] - TP[-2]).normalized() * (0.012 * max(sgn, 0)))
        for j in range(NA):
            fc = bm.faces.new((ring[j], ring[(j + 1) % NA], cv)); fc.smooth = True
            for l in fc.loops: l[uvl].uv = (LEN / 0.14 * max(sgn, 0), 0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    m = bpy.data.meshes.new('Wolf_Tail'); bm.to_mesh(m); bm.free(); T = bpy.data.objects.new('Wolf_Tail', m); bpy.context.scene.collection.objects.link(T)
    m.materials.append(texmat('wolf_tail', W + 'handfur.png', 0.92))
    gs = [T.vertex_groups.new(name='Tail%d' % (i + 1)) for i in range(5)]
    for i, ring in enumerate(rings):
        for j in range(NA):
            for b in range(5):
                if W8[i][b] > 0.01: gs[b].add([i * NA + j], float(W8[i][b]), 'REPLACE')
    for b in (0, 4):
        gs[b].add([(NS + 1) * NA + (0 if b == 0 else 1)], 1.0, 'REPLACE')
    T.parent = arm; T.modifiers.new('Armature', 'ARMATURE').object = arm
    return T
Tl = wolf_tail()
# the tail comes out through an opening in the jeans
_tb = BVHTree.FromPolygons([v.co[:] for v in Tl.data.vertices], [list(p.vertices) for p in Tl.data.polygons])
_bm = bmesh.new(); _bm.from_mesh(Jn.data)
_dl = [f for f in _bm.faces if (lambda h: h[0] is not None and h[3] < 0.012)(_tb.find_nearest(f.calc_center_median()))]
bmesh.ops.delete(_bm, geom=_dl, context='FACES'); _bm.to_mesh(Jn.data); _bm.free(); print('jeans tail opening', len(_dl), 'faces')
# fur that stood out through the tank top (ragged tabs at the armpit and shoulder blade) is laid under it
_pb = BVHTree.FromPolygons([v.co[:] for v in Tp.data.vertices], [list(p.vertices) for p in Tp.data.polygons])
for _ob in (o, Ar):
    _n = 0
    for v in _ob.data.vertices:
        h = _pb.ray_cast(v.co - v.normal * 0.0005, -v.normal, 0.03)
        if h[0] is not None: v.co = h[0] - v.normal * 0.005; _n += 1
        elif _pb.ray_cast(v.co, v.normal, 0.004)[0] is not None: v.co = v.co - v.normal * 0.004; _n += 1
    print(_ob.name, 'fur laid under the top at', _n, 'vertices')
parts = [hands, bands, Gl, Tp, Jn, Sh, Ch, Jk, Ar, Tl]
for n in parts:
    for p in n.data.polygons:
        p.use_smooth = True
    print(n.name, len(n.data.polygons), 'tris', 'parent', n.parent.name if n.parent else None, [m.type for m in n.modifiers])
print('body tris', len(me.polygons))
bpy.ops.wm.save_as_mainfile(filepath=W + 'outfit.blend')
