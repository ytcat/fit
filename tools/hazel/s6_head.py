"""Stage 6 (Blender): doe head. The head shape (HEAD_SRC: an untextured sculpt of the head and long neck) is turned to face -y,
cleaned (Voxel Remesh, Symmetrize, Smooth), scaled so the crown is at HTOP, cut above the collar (Bisect) and joined to the body
neck (Bridge Edge Loops on the body). Eye sockets cut by Boolean; eyeballs (Hazel_Eyes) with iris, pupil and highlight from an
eye-space attribute; upper lids (sphere shells that rotate shut) with lashes; mouth line cut by Boolean with a dark inner mouth.
Fur colours painted as a colour attribute: tan, cream muzzle/chin/throat/eye rings, white spots, pink ears with cream rims and
dark backs, black nose."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
D = os.path.dirname(os.path.abspath(__file__))
HEAD_SRC = os.environ.get('HEAD_SRC', os.path.join(D, 'src', 'head_shape.glb'))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
L = dict(np.load(os.path.splitext(os.path.abspath(IN))[0] + '_lvl.npz')); ZN = float(L['zn'])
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
def co(o): a = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def loops_of(bm):
    out, seen = [], set()
    for e in bm.edges:
        if not e.is_boundary or e.index in seen: continue
        L_, v0, e0 = [], e.verts[0], e
        while True:
            seen.add(e0.index); L_.append(v0); v1 = e0.other_vert(v0)
            nxt = [x for x in v1.link_edges if x.is_boundary and x.index not in seen]
            if not nxt: break
            v0, e0 = v1, nxt[0]
        out.append(L_)
    return sorted(out, key=len, reverse=True)
def srgb(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
# ---------------- import, face -y, centre, scale
for o in list(sc.objects): o.select_set(False)
bpy.ops.import_scene.gltf(filepath=HEAD_SRC)
hs_ = [o for o in bpy.context.selected_objects if o.type == 'MESH']
for o in list(bpy.context.selected_objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)
for o in hs_: o.parent = None
ho = join(hs_, 'Hazel_Head') if len(hs_) > 1 else hs_[0]; ho.name = 'Hazel_Head'; ho.data.name = 'Hazel_Head'
apply_all(ho); ho.data.materials.clear()
H = co(ho); zb, zt = H[:, 2].min(), H[:, 2].max(); hh = zt - zb
yaw = math.radians(E('HYAW', 0))                                    # the sculpt already looks down -y
c0 = H.mean(0)
ho.matrix_world = Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Translation(-Vector((c0[0], c0[1], 0))); apply_all(ho)
H = co(ho); mid = (H[:, 0].min() + H[:, 0].max()) / 2
# crown: the highest point near the middle (the ears stand to the sides)
w_ = H[:, 0].max() - H[:, 0].min(); crown = H[np.abs(H[:, 0] - mid) < .12 * w_, 2].max()
top = H[H[:, 2] > crown - .35 * (crown - zb)]; yt = H[:, 1].min()
chin = H[(H[:, 1] < yt + E('CHINF', .45) * (top[:, 1].max() - yt)) & (H[:, 2] < crown - .15 * (crown - zb)), 2].min()
S = E('HEADC', .285) / (crown - chin)                                # crown to chin in metres
HTOP = ZN + E('HTOPN', .385)                                         # crown height kept relative to the collar
nb = H[H[:, 2] < zb + .03 * hh]; nc = nb.mean(0)                    # neck tube bottom centre
bn = P[np.abs(P[:, 2] - ZN) < .01]; ncy = (bn[:, 1].min() + bn[:, 1].max()) / 2
ho.matrix_world = Matrix.Translation((0, ncy + E('HY', 0), HTOP)) @ Matrix.Rotation(math.radians(E('HPITCH', 0)), 4, 'X') @ Matrix.Scale(S, 4) @ Matrix.Translation(-Vector((mid, nc[1], crown)))
apply_all(ho)
crown_z = HTOP
print('head scale', round(S, 4), 'chin z', round(HTOP - (crown - chin) * S, 3), 'yaw', round(math.degrees(yaw), 1), 'neck bottom z', round(HTOP - (crown - zb) * S, 3))
# ---------------- clean: Voxel Remesh, Symmetrize (left half onto right), gentle Smooth
rm = ho.modifiers.new('remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = E('HVOX', .0042); rm.use_smooth_shade = True
apply_all(ho)
activate(ho); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.symmetrize(direction='POSITIVE_X'); bpy.ops.object.mode_set(mode='OBJECT')
cs = ho.modifiers.new('relax', 'CORRECTIVE_SMOOTH'); cs.iterations = int(E('HSMOOTH', 4)); cs.use_only_smooth = True; cs.smooth_type = 'LENGTH_WEIGHTED'; apply_all(ho)
bpy.ops.object.shade_smooth()
H = co(ho); w_ = ss(crown_z - .035, crown_z - .01, H[:, 2]) * ss(.07, .045, np.abs(H[:, 0]))       # the crown between the ears
g = ho.vertex_groups.new(name='crown')
for i_ in np.where(w_ > 0)[0]: g.add([int(i_)], float(w_[i_]), 'REPLACE')
lp = ho.modifiers.new('crown', 'SMOOTH'); lp.vertex_group = 'crown'; lp.iterations = int(E('CROWNSM', 40)); lp.factor = 1.0; apply_all(ho)
ho.vertex_groups.remove(ho.vertex_groups['crown']) if 'crown' in ho.vertex_groups else None
H = co(ho)
# ---------------- fawn proportions: a longer tapering muzzle, a flatter forehead, larger ears
EZ0 = HTOP - E('EYEZ', .16); x_, y_, z_ = H.T
YE = y_[(np.abs(np.abs(x_) - E('EYEX', .080)) < .012) & (np.abs(z_ - EZ0) < .012)].min() + .01
YT0 = y_.min(); t_ = np.clip((YE - y_) / (YE - YT0), 0, 1); wz = ss(EZ0 + .045, EZ0 + .005, z_)
H[:, 1] -= E('MUZZLE', .048) * t_ ** 1.15 * wz                                   # muzzle forward
H[:, 0] *= 1 - E('MUZTAPER', .14) * t_ * wz                                     # and narrower toward the nose
wf = ss(EZ0 + .015, EZ0 + .05, z_) * ss(HTOP + .01, HTOP - .03, z_) * ss(.10, .055, np.abs(x_)) * ss(YE + .01, YE - .03, y_)
H[:, 1] += E('BROW', .016) * wf                                                 # forehead set back into a straight bridge
ew = ss(.075, .115, np.abs(x_)) * ss(HTOP - .085, HTOP - .04, z_)
eb = np.c_[np.sign(x_) * .09, np.full(len(H), .0), np.full(len(H), HTOP - .045)]
H = H + (H - eb) * (E('EARSCALE', .12) * ew)[:, None]                             # ears grown about their roots
# fawn head: a lower, narrower cranium, fuller cheeks and jaw, a deeper muzzle, the ears a little lower on the sides; then the
# whole head a little larger and lower, and its own neck thicker
CHZ = HTOP - (crown - chin) * S; ZNOSE = H[np.argmin(H[:, 1]), 2]
NY = H[np.abs(H[:, 2] - (CHZ - .01)) < .004, 1]; NYC = (NY.min() + NY.max()) / 2 if len(NY) else 0.
SK0 = np.array((.118, .16, .12, -.04, HTOP - .11))                               # skull ellipsoid: radii, centre y, z
def ell_(P, sk): return np.sqrt((P[:, 0] / sk[0]) ** 2 + ((P[:, 1] - sk[3]) / sk[1]) ** 2 + ((P[:, 2] - sk[4]) / sk[2]) ** 2)
CRS, CRX, CHK, MUZD, GS, HDOWN, NECKS = (E(k, d) for k, d in (('CRS', .2), ('CRX', .16), ('CHK', .15), ('MUZD', .35), ('GS', 1.08), ('HDOWN', .016), ('NECKS', 1.35)))
def skull(P, tt):
    x, y, z = P.T.copy(); k = ss(EZ0 - .005, EZ0 + .05, z)
    z = z - CRS * k * (z - EZ0); x = x * (1 - CRX * k)
    kc = ss(EZ0 + .015, EZ0 - .025, z) * ss(CHZ - .015, CHZ + .03, z) * (1 - ss(.25, .6, tt)) * ss(-.02, -.08, y); x = x * (1 + CHK * kc)
    m = ss(.15, .55, tt) * ss(EZ0 - .02, EZ0 - .045, z); z = ZNOSE + (z - ZNOSE) * (1 + MUZD * m)
    return np.c_[x, y, z]
def whole(P):
    c = np.array((0, NYC, CHZ)); w = ss(CHZ - .03, CHZ + .01, P[:, 2])[:, None]
    P = P + (c + (P - c) * GS - P) * w
    wn = ss(CHZ + .03, CHZ, P[:, 2]) * ss(NYC - .17, NYC - .12, P[:, 1]) * (NECKS - 1); P[:, 0] *= 1 + wn; P[:, 1] = NYC + (P[:, 1] - NYC) * (1 + wn)
    return P - (0, 0, HDOWN)
def tfun(P):
    tt = np.clip((YE - P[:, 1]) / (YE - YT0), 0, 1); P1 = skull(P, tt)
    er_ = ss(1.0, 1.12, ell_(P, SK0)) * ss(EZ0 + .02, EZ0 + .06, P[:, 2])            # ears move as their roots do
    R = np.c_[np.sign(P[:, 0]) * .09, np.zeros(len(P)), np.full(len(P), HTOP - .045)]
    dR = skull(R, np.zeros(len(P))) - R - (0, 0, E('EARDROP', .01))
    return whole(P1 * (1 - er_[:, None]) + (P + dR) * er_[:, None])
H = tfun(H)
ho.data.vertices.foreach_set('co', H.ravel()); ho.data.update()
sm_ = ho.modifiers.new('even', 'CORRECTIVE_SMOOTH'); sm_.iterations = 3; sm_.use_only_smooth = True; apply_all(ho)
H = co(ho)
LM = tfun(np.array([(E('EYEX', .080), YE - .01, EZ0), (0, YT0 + .02, HTOP - E('MOUTHZ', .262))]))     # eye and mouth landmarks, reshaped
c_s = np.array(SK0); c_s[:3] *= GS * np.array((1 - CRX, 1, 1 - CRS)); cz_ = tfun(np.array([(0, 0, SK0[4])]))[0]; c_s[3] = SK0[3]; c_s[4] = cz_[2]
SKULL = c_s; CHZ = CHZ - HDOWN
# ---------------- neck: head cut above the collar, body cut below it, the gap bridged inside Hazel_Head
ZH, ZB = max(ZN + .014, CHZ - E('HCUT', .025)), ZN - E('BCUT', .008)          # the sculpt's own neck ends under the jaw
activate(ho); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.bisect(plane_co=(0, 0, ZH), plane_no=(0, 0, 1), clear_inner=True); bpy.ops.object.mode_set(mode='OBJECT')
bm = bmesh.new(); bm.from_mesh(ho.data)                               # keep only the main shell (drop crumbs below the cut)
bm.verts.ensure_lookup_table(); isl = []; seen = set()
for v in bm.verts:
    if v.index in seen: continue
    st, cur = [v], []
    seen.add(v.index)
    while st:
        a = st.pop(); cur.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b.index not in seen: seen.add(b.index); st.append(b)
    isl.append(cur)
isl.sort(key=len, reverse=True)
bmesh.ops.delete(bm, geom=[v for c in isl[1:] for v in c], context='VERTS')
hl = loops_of(bm)[0]; bm.to_mesh(ho.data); bm.free()
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, ZB), plane_no=(0, 0, 1), clear_outer=True)
bl = [l for l in loops_of(bm) if np.mean([v.co.z for v in l]) > ZB - .003]
bl = max(bl, key=len); BL = np.array([v.co[:] for v in bl]); bm.to_mesh(body.data); bm.free()
bm = bmesh.new(); bm.from_mesh(ho.data); n0 = len(bm.verts)
nv = [bm.verts.new(p) for p in BL]
for i in range(len(nv)): bm.edges.new((nv[i], nv[(i + 1) % len(nv)]))
bm.to_mesh(ho.data); bm.free()
activate(ho); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='EDGE'); bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.mesh.select_non_manifold(extend=False, use_wire=True, use_boundary=True, use_multi_face=False, use_non_contiguous=False, use_verts=False)
bpy.ops.mesh.bridge_edge_loops(number_cuts=int(E('BRIDGECUTS', 7)), interpolation='SURFACE', smoothness=1.0)
bpy.ops.object.mode_set(mode='OBJECT')
# the neck runs smoothly from the back of the head down to the body (no step at the jaw, no rings from the bridge)
H = co(ho); ZT_ = CHZ + .05; q_ = H[:, :2] - (0, NYC); th_ = np.arctan2(q_[:, 1], q_[:, 0]); r_ = np.linalg.norm(q_, axis=1)
def ring_r(z0):                                            # radius of the neck by angle at one height
    m = np.abs(H[:, 2] - z0) < .004; b = np.round((th_[m] + math.pi) / (2 * math.pi) * 36).astype(int) % 36; out = np.full(36, np.nan)
    for k in range(36):
        if (b == k).any(): out[k] = r_[m][b == k].max()
    ok = ~np.isnan(out); return np.interp(np.arange(36), np.arange(36)[ok], out[ok], period=36)
RB_, RT_ = ring_r(ZB + .002), ring_r(ZT_); bi = np.round((th_ + math.pi) / (2 * math.pi) * 36).astype(int) % 36
t_n = np.clip((H[:, 2] - ZB) / (ZT_ - ZB), 0, 1); rl = RB_[bi] * (1 - t_n) + RT_[bi] * t_n
wb = ss(-.3, .25, np.sin(th_)) * (H[:, 2] > ZB) * (H[:, 2] < ZT_)                   # back and sides only: no waist under the head
H[:, :2] = np.where((wb > 0)[:, None], (0, NYC) + q_ * (1 + wb * np.clip(rl / np.maximum(r_, 1e-4) - 1, 0, None))[:, None], H[:, :2])
ho.data.vertices.foreach_set('co', H.ravel()); ho.data.update()
H = co(ho); wn_ = ss(ZB, ZB + .02, H[:, 2]) * ss(CHZ + .06, CHZ + .02, H[:, 2]) * ss(NYC - .14, NYC - .09, H[:, 1])
gn = ho.vertex_groups.new(name='necksm')
for i_ in np.where(wn_ > 0)[0]: gn.add([int(i_)], float(wn_[i_]), 'REPLACE')
lp = ho.modifiers.new('necksm', 'LAPLACIANSMOOTH'); lp.vertex_group = 'necksm'; lp.iterations = int(E('NECKSM', 25)); lp.lambda_factor = 1.0; lp.use_volume_preserve = True
apply_all(ho); ho.vertex_groups.remove(ho.vertex_groups['necksm'])
# ---------------- landmarks (metres below the crown, from the turnaround's front view)
H = co(ho); CR = H[np.abs(H[:, 0]) < .03, 2].max(); YT = H[:, 1].min()
EZ, EX, ER = LM[0][2], LM[0][0], E('EYER', .0357)
BV = BVHTree.FromObject(ho, bpy.context.evaluated_depsgraph_get())
def hit(o_, d_):
    r = BV.ray_cast(Vector(o_), Vector(d_).normalized()); return np.array(r[0]) if r[0] else None
EYES = []
for s_ in (1, -1):
    yaw_ = math.radians(E('EYEYAW', 28)) * s_; d_ = np.array((-math.sin(yaw_), math.cos(yaw_), 0))
    p_ = hit((s_ * EX, -1, EZ), (0, 1, 0))
    g_ = -d_; g_ = g_ + np.array((0, 0, E('EYEUP', .05))); g_ /= np.linalg.norm(g_)
    EYES.append((p_ + d_ * ER * E('EYEIN', .55), g_, s_))
print('eyes', [(np.round(c, 3).tolist()) for c, _, _ in EYES])
def frame(g):
    sd = np.cross(g, (0, 0, 1)); sd /= np.linalg.norm(sd); up = np.cross(sd, g); return sd, up
# eye sockets
for c_, g_, s_ in EYES:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=ER * 1.03, location=tuple(c_)); ct = bpy.context.object
    bo = ho.modifiers.new('socket', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = ct; bo.solver = 'EXACT'; bo.use_self = True; apply_all(ho); bpy.data.objects.remove(ct)
# mouth line: a thin smiling slab cut into the muzzle, the slit walls painted dark as the inner mouth
MZ, MW, MD = LM[1][2], E('MOUTHW', .022), E('MOUTHD', .016)
sl = []
for u in np.linspace(-1, 1, 21):
    x_ = MW * u; z_ = MZ + E('SMILE', .006) * u * u
    yf = hit((x_, -1, z_), (0, 1, 0)); yf = yf[1] if yf is not None else YT + .02
    sl.append((x_, yf, z_))
sl = np.array(sl); TH = E('MOUTHT', .0011); vs, fs = [], []
for k, (x_, yf, z_) in enumerate(sl):
    for dy in (-.01, MD * (1 - .35 * abs(x_) / MW)):
        for dz in (-TH, TH): vs.append((x_ * (1.06 if dy > 0 else 1), yf + dy, z_ + dz))
n_ = len(sl)
q = lambda k, a, b: 4 * k + 2 * a + b
for k in range(n_ - 1):
    for (a0, b0), (a1, b1) in (((0, 0), (1, 0)), ((1, 0), (1, 1)), ((1, 1), (0, 1)), ((0, 1), (0, 0))):
        fs.append((q(k, a0, b0), q(k, a1, b1), q(k + 1, a1, b1), q(k + 1, a0, b0)))
fs += [(q(0, 0, 0), q(0, 0, 1), q(0, 1, 1), q(0, 1, 0)), (q(n_ - 1, 0, 0), q(n_ - 1, 1, 0), q(n_ - 1, 1, 1), q(n_ - 1, 0, 1))]
slab = new_obj('slab', vs, fs); activate(slab); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
bo = ho.modifiers.new('mouth', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = slab; bo.solver = 'EXACT'; bo.use_self = True; apply_all(ho)
SLAB = BVHTree.FromObject(slab, bpy.context.evaluated_depsgraph_get()); bpy.data.objects.remove(slab)
# ---------------- upper lids (sphere caps that turn shut about the eye's side axis) with lash cards
bm = bmesh.new(); bm.from_mesh(ho.data); lid_groups = {}; LINE, LASHV = [], []
for c_, g_, s_ in EYES:
    sd, up = frame(g_); RL = ER * E('LIDR', 1.07); OPEN = math.radians(E('LIDOPEN', 62)); NU, NV = 24, 10
    BACKL = math.radians(35)                                    # the lid runs back under the brow so it can turn shut
    rows = []
    for j in range(NV + 1):
        ph = -BACKL + (OPEN + BACKL) * j / NV; row = []
        for i_ in range(NU + 1):
            t = math.radians(-90 + 180 * i_ / NU)              # corner to corner over the top of the eye
            v_ = up * math.cos(ph) + g_ * math.sin(ph)          # from the top of the eye forward to the lid edge
            w_ = v_ * math.cos(t) + sd * math.sin(t)
            row.append(bm.verts.new(c_ + w_ / np.linalg.norm(w_) * RL))
        rows.append(row)
    for j in range(NV):
        for i_ in range(NU): bm.faces.new((rows[j][i_], rows[j][i_ + 1], rows[j + 1][i_ + 1], rows[j + 1][i_]))
    lid = [v for r in rows for v in r]
    # lashes: a few long curled cards from the lid edge, longest toward the outer corner
    edge = rows[-1]; LINE.extend(rows[-1] + rows[-2] + rows[-3])
    for o_ in np.linspace(.18, .95, int(E('LASHES', 8))):
        i_ = int(round((1 - o_) * NU if s_ > 0 else o_ * NU)); b_ = np.array(edge[i_].co)
        n_ = b_ - c_; n_ /= np.linalg.norm(n_); ln = E('LASH', .011) * (.75 + .9 * o_)
        out_ = -sd * s_                                             # toward the outer corner
        mid = b_ + n_ * ln * .5 + up * ln * .1 + out_ * ln * .12 * o_
        tip = b_ + n_ * ln * .62 + up * ln * .62 + out_ * ln * .35 * o_
        sdw = sd * E('LASHW', .0021)
        quad = [bm.verts.new(b_ - sdw), bm.verts.new(b_ + sdw), bm.verts.new(mid + sdw * .6), bm.verts.new(mid - sdw * .6)]
        tp = bm.verts.new(tip)
        bm.faces.new(quad); bm.faces.new((quad[3], quad[2], tp)); lid += quad + [tp]; LASHV.extend(quad + [tp])
    lid_groups['lid.' + ('L' if s_ > 0 else 'R')] = lid
bm.verts.index_update(); lid_idx = {k: [v.index for v in vv] for k, vv in lid_groups.items()}; line_i = [v.index for v in LINE]; lash_i = [v.index for v in LASHV]
bm.to_mesh(ho.data); bm.free()
for k, ids in lid_idx.items(): ho.vertex_groups.new(name=k).add(ids, 1.0, 'REPLACE')
LIDV = np.zeros(len(ho.data.vertices), bool); LIDV[[i for v in lid_idx.values() for i in v]] = True
# ---------------- Hazel_Eyes: dark brown iris almost filling the eye, black pupil, catch light, glossy coat (shaded from a
# per-vertex direction in the eye's own frame, -y along the gaze)
eyes = []
for c_, g_, s_ in EYES:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=ER, location=(0, 0, 0)); e_ = bpy.context.object
    V = co(e_); sd, up = frame(g_); M3 = np.c_[sd * s_, -g_, up]
    at = e_.data.attributes.new('eyedir', 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', (V / ER * (s_, 1, 1)).ravel())
    e_.data.vertices.foreach_set('co', (V @ M3.T + c_).ravel()); e_.data.update(); eyes.append(e_)
ey = join(eyes, 'Hazel_Eyes'); activate(ey); bpy.ops.object.shade_smooth()
me_ = bpy.data.materials.new('eye'); me_.use_nodes = True; nt = me_.node_tree; b = nt.nodes['Principled BSDF']
at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'eyedir'
sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(at.outputs['Vector'], sp.inputs[0])
ng = nt.nodes.new('ShaderNodeMath'); ng.operation = 'MULTIPLY'; ng.inputs[1].default_value = -1; nt.links.new(sp.outputs['Y'], ng.inputs[0])
cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp; e.interpolation = 'EASE'
stops = ((0, '#efe6da'), (.56, '#efe6da'), (.60, '#0e0805'), (.65, '#3a200f'), (.86, '#22120a'), (.915, '#160c06'), (.93, '#060404'), (1, '#060404'))
e.elements[0].position, e.elements[0].color = stops[0][0], (*srgb(stops[0][1]), 1); e.elements[1].position, e.elements[1].color = stops[-1][0], (*srgb(stops[-1][1]), 1)
for p_, h_ in stops[1:-1]: el = e.elements.new(p_); el.color = (*srgb(h_), 1)
nt.links.new(ng.outputs[0], cr.inputs['Fac'])
dt = nt.nodes.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; dt.inputs[1].default_value = tuple(np.array((-.38, -.82, .43)) / np.linalg.norm((-.38, -.82, .43)))
nt.links.new(at.outputs['Vector'], dt.inputs[0])
hr = nt.nodes.new('ShaderNodeMapRange'); hr.inputs['From Min'].default_value = .975; hr.inputs['From Max'].default_value = .99; nt.links.new(dt.outputs['Value'], hr.inputs['Value'])
mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['B'].default_value = (1, 1, 1, 1)
nt.links.new(hr.outputs['Result'], mx.inputs['Factor']); nt.links.new(cr.outputs['Color'], mx.inputs['A']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = .5; b.inputs['Specular IOR Level'].default_value = .15
b.inputs['Coat Weight'].default_value = .25; b.inputs['Coat Roughness'].default_value = .02
ey.data.materials.append(me_)
# ---------------- fur colours on the head
H = co(ho); N = np.zeros(len(H) * 3); ho.data.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
TAN, CREAM, WHITE, PINK, BACKE, NOSE, LASH, MOUTH = (srgb(h) for h in ('#c0804a', '#f1e4cc', '#fbf8f2', '#e9a8a0', '#4a2c1a', '#141110', '#0b0807', '#3a1c1a'))
col = np.tile(TAN, (len(H), 1)); bl_ = lambda c, k: col * (1 - k[:, None]) + c * k[:, None]
NECKC = (L['ncy'] if 'ncy' in L else ncy)
x_, y_, z_ = H.T
wob = lambda p: .5 * np.sin(p[:, 2] * 95 + p[:, 0] * 40) + .3 * np.sin(p[:, 2] * 210 + 1.3) + .2 * np.sin(p[:, 0] * 160 + p[:, 2] * 60)
# throat: cream only down the front of the neck, a soft ragged edge to the tan sides
th = ss(-.6, -.82, N[:, 1] + .08 * wob(H)) * ss(CHZ + .035, CHZ - .005, z_); col = bl_(CREAM, th)
# muzzle and chin cream, the nose bridge tan
mz = ss(E('MUZ0', .095), E('MUZ1', .055), y_ - YT + .35 * np.abs(x_)) * ss(EZ - .038, EZ - .07, z_ + .006 * wob(H)); col = bl_(CREAM, mz)
col = bl_(CREAM, ss(.07, .04, y_ - YT) * ss(MZ + .006, MZ - .01, z_))
# eye surrounds
for c_, g_, s_ in EYES:
    d_ = np.linalg.norm(H - c_, axis=1); col = bl_(CREAM, .9 * ss(ER * 1.62, ER * 1.18, d_ - .2 * (c_[2] - H[:, 2]).clip(0)) * (1 - LIDV))
# ears: the whole back dark brown; the front pink-grey inside a dark brown rim, pale at the root
ell = ell_(H, SKULL)
ear = ss(1.06, 1.2, ell) * ss(EZ - .01, EZ + .02, z_) * ss(-.16, -.12, y_)          # out beyond the skull
front = ss(-.05, -.35, N[:, 1]); EV_ = np.where((ear > .5) & (front < .3))[0]
from scipy.spatial import cKDTree
de = cKDTree(H[EV_]).query(H)[0] if len(EV_) else np.ones(len(H))
col = bl_(BACKE, ear * (1 - front))
col = bl_(srgb('#b9918d'), ear * front * ss(.016, .026, de))
col = bl_(srgb('#3a2418'), ear * front * ss(.022, .013, de))
col = bl_(CREAM, ear * front * ss(1.25, 1.1, ell) * ss(.02, .03, de) * .7)
# black nose pad (its faces get the glossy nose material)
NP = H[np.argmin(y_ + np.where(z_ > MZ, 0, 1))]
dn = np.linalg.norm((H - NP) * (1, 1.2, 1.35), axis=1); nose_k = ss(E('NOSER', .037), E('NOSER', .037) - .004, dn); col = bl_(NOSE, nose_k)
# inner mouth: the slit walls
dm = np.array([(lambda r: r[3] if r[0] else 1)(SLAB.find_nearest(Vector(p))) for p in H]); col = bl_(MOUTH, ss(.0016, .0006, dm))
# fawn spots: two small arcs over the brows, a few on the cheeks, sparse on the back of the head and neck
pts = []
for c_, g_, s_ in EYES:
    for k_, a_ in enumerate(np.linspace(math.radians(75), math.radians(135), 3)):
        for r_ in (ER * 2.6, ER * 3.4):
            q = c_ + np.array((math.cos(a_) * r_ * s_, 0, math.sin(a_) * r_)); h_ = hit((q[0], -1, q[2]), (0, 1, 0))
            if h_ is not None: pts.append((h_, .0052 if r_ < ER * 3 else .0046))
    for dz_, dx_ in ((-.045, .03), (-.03, .06)):
        h_ = hit((c_[0] + s_ * dx_, -1, c_[2] + dz_), (0, 1, 0))
        if h_ is not None: pts.append((h_, .0046))
rng = np.random.default_rng(int(E('SPOTSEED', 7))); back_ = np.where((ear < .05) & (y_ > .0) & (z_ > CHZ - .06) & (z_ < CR - .03) & (N[:, 1] > .2))[0]; bp_ = []
for i_ in rng.permutation(back_):
    if all(np.linalg.norm(H[i_] - q_) > E('SPOTGAP', .035) for q_ in bp_): bp_.append(H[i_])
    if len(bp_) >= int(E('SPOTS', 12)): break
pts += [(p, rng.uniform(.0038, .005)) for p in bp_]
for p, r_ in pts: col = bl_(WHITE, .95 * ss(r_, r_ * .6, np.linalg.norm(H - p, axis=1)))
LV = np.where(LIDV)[0]; col[LV] = srgb('#9a5e33')
col[line_i] = srgb('#24150d'); col[lash_i] = LASH
paint_ = ho.data.color_attributes.new('fur', 'FLOAT_COLOR', 'POINT'); paint_.data.foreach_set('color', np.c_[col, np.ones(len(col))].ravel())
fm = bpy.data.materials.get('fur') or bpy.data.materials.new('fur'); ho.data.materials.clear(); ho.data.materials.append(fm)
mn = bpy.data.materials.new('nose'); mn.use_nodes = True; bn_ = mn.node_tree.nodes['Principled BSDF']
bn_.inputs['Base Color'].default_value = (.012, .011, .011, 1); bn_.inputs['Roughness'].default_value = .22; bn_.inputs['Coat Weight'].default_value = .6
ho.data.materials.append(mn); nk_ = nose_k > .5
ho.data.polygons.foreach_set('material_index', np.array([1 if nk_[list(p.vertices)].mean() > .5 else 0 for p in ho.data.polygons], np.int32))
activate(ho); bpy.ops.object.shade_smooth()
H = co(ho); ring = H[np.abs(H[:, 2] - (ZN + .012)) < .004]
L['hcy'] = (ring[:, 1].min() + ring[:, 1].max()) / 2; L['hrx'] = (ring[:, 0].max() - ring[:, 0].min()) / 2; L['hry'] = (ring[:, 1].max() - ring[:, 1].min()) / 2
print('neck ring at the collar', round(float(L['hrx']), 4), round(float(L['hry']), 4), 'body loop', len(BL), 'head loop', len(hl))
np.save(os.path.splitext(OUT)[0] + '_headpts.npy', H)
L['eyes'] = np.array([c_ for c_, _, _ in EYES]); L['nosep'] = NP; L['chz'] = CHZ; L['cr'] = CR; L['er'] = ER; L['skull'] = SKULL
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', **L)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, len(H))
