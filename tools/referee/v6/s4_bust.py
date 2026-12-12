"""Stage 4 (Blender): the rhino head+neck bust (AI mesh shaped from the reference picture, colours projected from it by hproj.py)
-> scaled and set on the shoulders, low-poly copy (Decimate) with Smart UV, colour + normal maps baked from the dense mesh (Cycles,
selected to active), fold-down polo collar lofted round the neck (rays onto neck and shirt, Solidify, Subdivision)."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
A = sys.argv[sys.argv.index('--') + 1:]
IN, HEAD, OUT = A[0], A[1], A[2]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
L = np.load(os.path.splitext(os.path.abspath(IN))[0] + '_lvl.npz'); zneck = float(L['zneck'])
sc = bpy.context.scene
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
# ---- body: the human head and neck go (the rhino neck fills the shirt opening)
BV = np.array([v.co[:] for v in body.data.vertices])
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > zneck - .08 and abs(f.calc_center_median().x) < .22], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(body.data); bm.free()
cbx = jp('neck01', 'head'); cb = np.array([0, cbx[1], zneck])
# ---- dense head from the projection stage
D = np.load(HEAD); V = D['v'].astype(float); F = D['f']; C = D['col']
HS = E('HEADH', .47) / np.ptp(V[:, 2]); V = V * HS
SRC = D['src'].copy(); C = np.asarray(C, float).copy()
# horn: the picture sees one flank; the rest takes the picture's horn colour at the same height
zl = V[:, 2] - V[:, 2].min(); horn = (np.abs(V[:, 0]) < E('HORNX', .05)) & (zl > E('HORNZ', .20)) & (V[:, 1] < E('HORNY', -.20))
hp = horn & (SRC == 1); hq = horn & (SRC != 1)
if hp.sum() > 50:
    zb_ = np.linspace(zl[horn].min(), zl[horn].max(), 13); ix_ = np.clip(np.digitize(zl, zb_) - 1, 0, 11); glob = np.median(C[hp], 0)
    binc = np.array([np.median(C[hp & (ix_ == b)], 0) if (hp & (ix_ == b)).sum() > 8 else glob for b in range(12)]); zc_ = (zb_[:-1] + zb_[1:]) / 2
    C[hq] = np.stack([np.interp(zl[hq], zc_, binc[:, j]) for j in range(3)], 1)
print('horn verts', int(horn.sum()), 'from picture', int(hp.sum()))
# skin tones from the picture; the unseen back gets the same hide as the neck and arms, faded in
Cl = C[SRC == 1] ** 2.2; lum = Cl.mean(1); skin_base = np.median(Cl[(lum > np.percentile(lum, E('SKP0', 60))) & (lum < np.percentile(lum, E('SKP1', 88)))], 0); skin_dark = np.median(Cl[lum < np.percentile(lum, E('SKPD', 22))], 0)
import scipy.sparse as sp
E_ = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); Am = sp.coo_matrix((np.ones(len(E_)), (E_[:, 0], E_[:, 1])), shape=(len(V), len(V))).tocsr(); Am = Am + Am.T
dg_ = np.asarray(Am.sum(1)).ravel(); dg_[dg_ == 0] = 1; fillw = ((SRC == 3) & ~horn).astype(float)
for it in range(int(E('FILLSM', 25))): fillw = (Am @ fillw) / dg_
fillw = np.clip(fillw * E('FILLGAIN', 1.8), 0, 1)
if hp.sum() > 50:  # soften the horn's filled side into its picture side
    hw = hq.astype(float)[:, None]
    for it in range(int(E('HORNSM', 30))): C = C * (1 - hw) + ((Am @ C) / dg_[:, None]) * hw
pit = math.radians(E('HPITCH', 0)); Rm = np.array(Matrix.Rotation(pit, 3, 'X')); V = V @ Rm.T
V[:, 0] -= 0; V[:, 2] += (zneck + E('HZ', -.03)) - V[:, 2].min()
# back of the bust over the back of the neck: the rearmost point of the lower third goes to cb.y + HY
low = V[V[:, 2] < V[:, 2].min() + .45 * np.ptp(V[:, 2])]; V[:, 1] += (cb[1] + E('HY', .22)) - low[:, 1].max()
me = bpy.data.meshes.new('head_hi'); me.from_pydata(V.tolist(), [], F.tolist()); me.update()
hi = bpy.data.objects.new('head_hi', me); sc.collection.objects.link(hi)
ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[np.asarray(C, float) ** 2.2, np.ones(len(C))].ravel())
for p in me.polygons: p.use_smooth = True
mh = bpy.data.materials.new('hi'); mh.use_nodes = True; nt = mh.node_tree; at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'Col'
fa = me.attributes.new('fillw', 'FLOAT', 'POINT'); fa.data.foreach_set('value', fillw.astype(np.float32))
from common import hide_nodes
hcol, _h = hide_nodes(nt, tuple(skin_base), tuple(skin_dark), E)
fw = nt.nodes.new('ShaderNodeAttribute'); fw.attribute_name = 'fillw'
mu = nt.nodes.new('ShaderNodeMix'); mu.data_type = 'RGBA'; nt.links.new(fw.outputs['Fac'], mu.inputs['Factor']); nt.links.new(at.outputs['Color'], mu.inputs['A']); nt.links.new(hcol, mu.inputs['B'])
em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(mu.outputs['Result'], em.inputs['Color']); nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface']); me.materials.append(mh)
# ---- low-poly copy: Decimate, Smart UV Project
activate(hi); bpy.ops.object.duplicate(); ho = bpy.context.object; ho.name = 'head'; ho.data.name = 'head'
dm = ho.modifiers.new('dec', 'DECIMATE'); dm.ratio = E('HEADTRIS', 26000) / len(ho.data.polygons); apply_all(ho)
# stray fragments of the generated shape go (only the largest connected piece stays)
import bmesh
bm_ = bmesh.new(); bm_.from_mesh(ho.data); seen = set(); isl = []
for v0 in bm_.verts:
    if v0.index in seen: continue
    st = [v0]; seen.add(v0.index); grp = [v0]
    while st:
        v_ = st.pop()
        for e_ in v_.link_edges:
            o_ = e_.other_vert(v_)
            if o_.index not in seen: seen.add(o_.index); st.append(o_); grp.append(o_)
    isl.append(grp)
isl.sort(key=len); junk = [v_ for g_ in isl[:-1] for v_ in g_]; print('head pieces', len(isl), 'stray verts removed', len(junk))
bmesh.ops.delete(bm_, geom=junk, context='VERTS'); bm_.to_mesh(ho.data); bm_.free(); ho.data.update(); print('head mesh repaired' if ho.data.validate() else 'head mesh valid'); ho.data.update()
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.shade_smooth()
hmat = bpy.data.materials.new('rhino_head'); hmat.use_nodes = True; ho.data.materials.clear(); ho.data.materials.append(hmat)
hn = hmat.node_tree; bs = hn.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = .78
TR = int(E('HEADTEX', 2048)); ci = bpy.data.images.new('col_rhead', TR, TR); ni = bpy.data.images.new('nrm_rhead', TR // 2, TR // 2); ni.colorspace_settings.name = 'Non-Color'
tn = hn.nodes.new('ShaderNodeTexImage'); tn.image = ci; hn.nodes.active = tn
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
sc.render.bake.use_selected_to_active = True; sc.render.bake.cage_extrusion = E('CAGE', .012); sc.render.bake.max_ray_distance = E('RAYD', .03); sc.render.bake.margin = 8
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); ho.select_set(True); bpy.context.view_layer.objects.active = ho
bpy.ops.object.bake(type='EMIT', use_clear=True)
tn.image = ni; bpy.ops.object.bake(type='NORMAL', use_clear=True)
ai = bpy.data.images.new('ao_rhead', TR // 2, TR // 2); tn.image = ai; sc.cycles.samples = int(E('AOS', 24)); bpy.ops.object.bake(type='AO', use_clear=True); sc.cycles.samples = 1
sc.render.bake.use_selected_to_active = False
from PIL import Image as _Im
cp_ = np.array(ci.pixels[:], np.float32).reshape(TR, TR, 4); ap_ = np.array(ai.pixels[:], np.float32).reshape(TR // 2, TR // 2, 4)[..., 0]
ap_ = np.asarray(_Im.fromarray(ap_).resize((TR, TR), _Im.BILINEAR)); k_ = E('AOK', .6); ao_ = np.clip((ap_ - E('AO0', .25)) / (E('AO1', .85) - E('AO0', .25)), 0, 1)
cp_[..., :3] *= (1 - k_ + k_ * ao_)[..., None]; ci.pixels.foreach_set(cp_.ravel()); bpy.data.images.remove(ai)
tn.image = ci; hn.links.new(tn.outputs['Color'], bs.inputs['Base Color'])
t2 = hn.nodes.new('ShaderNodeTexImage'); t2.image = ni; nm = hn.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = E('HNRM', 1.0)
hn.links.new(t2.outputs['Color'], nm.inputs['Color']); hn.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
ci.pack(); ni.pack(); bpy.data.objects.remove(hi)
HV = np.array([v.co[:] for v in ho.data.vertices]); print('head', len(HV), 'verts', len(ho.data.polygons), 'faces; z', HV[:, 2].min().round(3), HV[:, 2].max().round(3), 'y', HV[:, 1].min().round(3), HV[:, 1].max().round(3), 'x', HV[:, 0].min().round(3), HV[:, 0].max().round(3))
# skin tones for the arms from the photo colours (stage 5 reads them)
# ---- ears: turned upright (rotation about the front-back axis through the ear base, fading in along the ear)
def ears(HV_):
    o_ = {}
    for k, sd in (('L', -1), ('R', 1)):
        S_ = HV_[HV_[:, 0] * sd > .04]; tip = S_[np.argmax(S_[:, 2] + .5 * S_[:, 0] * sd)]
        ring = S_[(np.linalg.norm(S_ - tip, axis=1) > E('EARLEN', .13) - .015) & (np.linalg.norm(S_ - tip, axis=1) < E('EARLEN', .13) + .015) & (S_[:, 0] * sd < tip[0] * sd)]
        o_[k] = (ring.mean(0) if len(ring) else tip - np.array([sd * .08, 0, .08]), tip)
    return o_
ss_ = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
for k, sd in (('L', -1), ('R', 1)):
    eb_, et_ = ears(HV)[k]; dr = et_ - eb_; ln = np.linalg.norm(dr); cur = math.atan2(dr[0] * sd, dr[2]); ang = (cur - math.radians(E('EARANG', 22))) * sd
    t_ = (HV - eb_) @ dr / ln ** 2; rr = np.linalg.norm(HV - eb_ - np.outer(t_, dr), axis=1); w_ = ss_(-.25, .25, t_) * ss_(.13, .09, rr) * (HV[:, 0] * sd > .03)
    for i in np.where(w_ > 0)[0]:
        a_ = -ang * w_[i]; q = HV[i] - eb_; HV[i] = eb_ + np.array([q[0] * math.cos(a_) + q[2] * math.sin(a_), q[1], -q[0] * math.sin(a_) + q[2] * math.cos(a_)])
    print('ear', k, 'was', round(math.degrees(cur)), 'deg from vertical')
    ge_ = ho.vertex_groups.get('earsm') or ho.vertex_groups.new(name='earsm')
    for i in np.where(w_ > .02)[0]: ge_.add([int(i)], float(w_[i]), 'REPLACE')
ho.data.vertices.foreach_set('co', HV.ravel()); ho.data.update()
# the generated ears are lumpy on the side the picture does not show: Smooth modifier on the ears only
if E('EARSM', 4) > 0:
    ls_ = ho.modifiers.new('earsm', 'SMOOTH'); ls_.iterations = int(E('EARSM', 4)); ls_.factor = E('EARLAM', .5); ls_.vertex_group = 'earsm'
    apply_all(ho); HV = np.array([v.co[:] for v in ho.data.vertices])
# ---- neck: a loft from the back opening of the skull down into the shirt (rings, quads, Subdivision), own UVs for the hide bake
an = np.array([0, E('NKAY', .72), -E('NKAZ', .69)]); an /= np.linalg.norm(an); hc_ = HV.mean(0); e1 = np.array([1., 0, 0]); e2 = np.cross(an, e1)
q = HV - hc_; s_ = q @ an; ph = np.arctan2(q @ e2, q @ e1); NS = 40; rim = []; tin = []
for i in range(NS):
    m_ = np.abs(((ph - (2 * math.pi * i / NS - math.pi)) + math.pi) % (2 * math.pi) - math.pi) < math.pi / NS * 1.3
    sm_ = s_[m_]; P_ = HV[m_]; rim.append(P_[np.argmax(sm_)]); inn = P_[(sm_ < sm_.max() - E('NKT0', .025)) & (sm_ > sm_.max() - E('NKT1', .06))]
    tin.append(inn.mean(0) if len(inn) else P_[np.argmax(sm_)] - an * .04)
rim = np.array(rim); tin = np.array(tin)
for it in range(3): rim = (np.roll(rim, 1, 0) + 2 * rim + np.roll(rim, -1, 0)) / 4; tin = (np.roll(tin, 1, 0) + 2 * tin + np.roll(tin, -1, 0)) / 4
# the neck leaves the skull along the skull's own surface direction (Hermite loft), so there is no step at the join
tg0 = rim - tin; tg0 /= np.linalg.norm(tg0, axis=1)[:, None]
for it in range(4): tg0 = (np.roll(tg0, 1, 0) + 2 * tg0 + np.roll(tg0, -1, 0)) / 4
tg0 /= np.linalg.norm(tg0, axis=1)[:, None]
rc = rim.mean(0); top = rc + (rim - rc) * E('NKIN', 1.0) - an * E('NKDEEP', .004)
az = np.arctan2(top[:, 0] - rc[0], -(top[:, 1] - rc[1]))
bc = np.array([0, cb[1] + E('NKY', .0), zneck - E('NKLOW', .05)]); bot = np.stack([bc[0] + E('NKRX', .165) * np.sin(az), bc[1] - E('NKRY', .135) * np.cos(az), np.full(NS, bc[2])], 1)
K = 9; NVt = []; NUV = []
for k_ in range(K):
    t_ = k_ / (K - 1); te = t_ * t_ * (3 - 2 * t_); cen = rc * (1 - te) + bc * te; h00 = 2 * t_ ** 3 - 3 * t_ ** 2 + 1; h10 = t_ ** 3 - 2 * t_ ** 2 + t_; h01 = -2 * t_ ** 3 + 3 * t_ ** 2; h11 = t_ ** 3 - t_ ** 2
    Ln = np.linalg.norm(bot - top, axis=1)[:, None]; ring_ = h00 * top + h10 * tg0 * Ln * E('NKTAN', .6) + h01 * bot + h11 * np.array([0, 0, -1.]) * Ln * E('NKTANB', .3)
    ring_ = cen + (ring_ - cen) * (1 + E('NKBULGE', .0) * math.sin(math.pi * t_))
    for i in range(NS + 1): NVt.append(tuple(ring_[i % NS])); NUV.append((i / NS, t_))
NF = [(k_ * (NS + 1) + i, k_ * (NS + 1) + i + 1, (k_ + 1) * (NS + 1) + i + 1, (k_ + 1) * (NS + 1) + i) for k_ in range(K - 1) for i in range(NS)]
nme = bpy.data.meshes.new('neck'); nme.from_pydata(NVt, [], NF); nko = bpy.data.objects.new('neck', nme); sc.collection.objects.link(nko)
uvl = nme.uv_layers.new(name='UVMap')
for l in nme.loops: uvl.data[l.index].uv = NUV[l.vertex_index]
activate(nko); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
sb_ = nko.modifiers.new('sub', 'SUBSURF'); sb_.levels = 1; apply_all(nko); bpy.ops.object.shade_smooth()
nmat = bpy.data.materials.new('neck'); nmat.use_nodes = True; nmat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .78; nko.data.materials.append(nmat)
# the skull's rear edge is laid onto the neck (Shrinkwrap on a vertex group that fades out 7 cm from the edge): no lip, no gap
from scipy.spatial import cKDTree
rd = np.concatenate([rim * (1 - f_) + np.roll(rim, -1, 0) * f_ for f_ in (0, .25, .5, .75)]); dr_, _ = cKDTree(rd).query(HV)
gw = ss_(E('RIMR', .09), .01, dr_); g_ = ho.vertex_groups.new(name='rim')
for i in np.where(gw > 0)[0]: g_.add([int(i)], float(gw[i]), 'REPLACE')
sw_ = ho.modifiers.new('lay', 'SHRINKWRAP'); sw_.target = nko; sw_.wrap_method = 'NEAREST_SURFACEPOINT'; sw_.wrap_mode = 'ABOVE_SURFACE'; sw_.offset = .0025; sw_.vertex_group = 'rim'
apply_all(ho)
# shading across the join: the skull's edge takes the neck's normals (custom normals, same fading weight), so no crease shows
HV = np.array([v.co[:] for v in ho.data.vertices]); VN = np.array([v.normal[:] for v in ho.data.vertices])
for i in np.where(gw > 0)[0]:
    ok_, _p, n_, _f = nko.closest_point_on_mesh(Vector(HV[i]))
    if ok_:
        n_ = np.array(n_[:]); n_ = n_ if n_ @ VN[i] > -.2 else -n_; v_ = VN[i] * (1 - gw[i]) + n_ * gw[i]; VN[i] = v_ / max(np.linalg.norm(v_), 1e-9)
ho.data.normals_split_custom_set_from_vertices([tuple(n_) for n_ in VN])
print('neck: rim centre', rc.round(3), 'rim radius', np.linalg.norm(rim - rc, axis=1).mean().round(3), 'base', bc.round(3))
# ---- face landmarks (stage 5 puts the eye and ear bones there)
LM = {}
eye = (np.asarray(D['eye'], float) * HS) @ Rm.T + (V[0] - (D['v'][0].astype(float) * HS) @ Rm.T) if 'eye' in D else None
for k, sd in (('L', -1), ('R', 1)):
    if eye is not None: LM['eye' + k] = np.array([sd * abs(eye[0]), eye[1], eye[2]])
    LM['earb' + k], LM['eart' + k] = ears(HV)[k]
    print('landmarks', k, {a: np.round(LM[a + k], 3) for a in ('eye', 'earb', 'eart') if a + k in LM})
np.savez(os.path.splitext(OUT)[0] + '_face.npz', **LM)
# ---- join: body (arms) + head
skin = bpy.data.materials.new('skin'); skin.use_nodes = True; ho.data.materials.append(skin)
nb0 = len(body.data.vertices); nh = len(ho.data.vertices)
body.data.materials.clear(); body.data.materials.append(hmat); body.data.materials.append(skin)
for p in body.data.polygons: p.material_index = 1
nn = len(nko.data.vertices); ho.data.materials.append(nmat); body.data.materials.append(nmat)
for p in nko.data.polygons: p.material_index = 0
# collar guide: a plain tube from 5 cm inside the skull opening to the neck base, so the collar outline does not depend on the visible neck's curve
gtop = rc + (rim - rc) * .99 - an * .05; GV = []
for k_ in range(K):
    t_ = k_ / (K - 1); te = t_ * t_ * (3 - 2 * t_); cen = rc * (1 - te) + bc * te; r_ = gtop * (1 - te) + bot * te; r_ = cen + (r_ - cen) * (1 + .10 * math.sin(math.pi * t_)); GV += [tuple(p) for p in r_]
GF = [(k_ * NS + i, k_ * NS + (i + 1) % NS, (k_ + 1) * NS + (i + 1) % NS, (k_ + 1) * NS + i) for k_ in range(K - 1) for i in range(NS)]
bvh = BVHTree.FromPolygons([v.co[:] for v in ho.data.vertices] + GV, [list(p.vertices) for p in ho.data.polygons] + [[i + nh for i in f_] for f_ in GF])
activate(body); ho.select_set(True); bpy.ops.object.join(); activate(body); nko.select_set(True); bpy.ops.object.join()
src = np.r_[np.zeros(nb0, int), np.ones(nh, int), np.full(nn, 2)]; print('materials', [m.name for m in body.data.materials])
# ---- polo collar: for each direction round the neck, the top edge hugs the neck, the fold rolls out and the leaf lies on the shirt
sh = bpy.data.objects['shirt']; dg = bpy.context.evaluated_depsgraph_get()
cc = np.array([0, cb[1] + E('COLCY', -.02)]); Nn = 72; rings = [[], [], [], []]; r_prev = None
ztb, ztf = zneck + E('COLZB', .055), zneck + E('COLZF', -.05)           # top edge height at the nape / at the throat
rad = []
for i in range(Nn):
    a = 2 * math.pi * i / Nn; d = np.array([math.sin(a), -math.cos(a)]); fr = (1 + math.cos(a)) / 2    # fr 1 = front
    zt = ztb * (1 - fr) + ztf * fr
    hit = bvh.ray_cast(Vector((cc[0] + d[0] * .6, cc[1] + d[1] * .6, zt)), Vector((-d[0], -d[1], 0)), .6)
    rad.append(.6 - hit[3] if hit[0] is not None else np.nan)
rad = np.array(rad); rad[rad < E('COLRMIN', .09)] = np.nan; bad = np.isnan(rad); print('collar: neck radius', np.nanmin(rad).round(3), np.nanmax(rad).round(3), 'misses', int(bad.sum()))
if bad.any(): rad[bad] = np.interp(np.where(bad)[0], np.where(~bad)[0], rad[~bad], period=Nn)
rad = np.minimum(rad, E('COLRMAX', .26))
for it in range(6): rad = (np.roll(rad, 1) + 2 * rad + np.roll(rad, -1)) / 4                         # round the outline
for i in range(Nn):
    a = 2 * math.pi * i / Nn; d = np.array([math.sin(a), -math.cos(a)]); fr = (1 + math.cos(a)) / 2
    zt = ztb * (1 - fr) + ztf * fr; r0 = rad[i] + E('COLGAP', .004); leaf = E('COLLEAF', .05) * (1 - .25 * fr)
    def onshirt(r, zdef):
        ok, loc, nor, _ = sh.ray_cast(Vector((cc[0] + d[0] * r, cc[1] + d[1] * r, zneck + .3)), Vector((0, 0, -1)))
        return (loc.z + .006) if ok else zdef
    pts = [(r0 - .004, zt - E('COLSTAND', .03)), (r0, zt), (r0 + .014, zt + .004), (r0 + leaf, None)]
    for k, (r, z_) in enumerate(pts):
        if z_ is None: z_ = max(min(onshirt(r, zt - .03), zt - .012), zt - E('COLDROP', .05))
        rings[k].append((cc[0] + d[0] * r, cc[1] + d[1] * r, z_))
CV = [p for r in rings for p in r]; gap = int(E('COLV', 5))                                           # V opening at the throat: skip the front quads
CF = [(k * Nn + i, k * Nn + (i + 1) % Nn, (k + 1) * Nn + (i + 1) % Nn, (k + 1) * Nn + i) for k in range(3) for i in range(Nn) if not (k >= 1 and (i < gap or i >= Nn - gap))]
cme = bpy.data.meshes.new('collar'); cme.from_pydata(CV, [], CF); col = bpy.data.objects.new('collar', cme); sc.collection.objects.link(col)
o_ = col.modifiers.new('thick', 'SOLIDIFY'); o_.thickness = .005; o_.offset = 1; o_.use_rim = True
u_ = col.modifiers.new('sub', 'SUBSURF'); u_.levels = 2
apply_all(col); bpy.ops.object.shade_smooth()
mt = bpy.data.materials.new('collar'); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.02, .02, .022, 1); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .85; col.data.materials.append(mt)
tgt = np.array([0, float(np.median(HV[:, 1])), float(HV[:, 2].mean())])
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', zb=L['zb'], crotch=L['crotch'], zneck=zneck, cb=cb, tgt=tgt, skin_base=skin_base, skin_dark=skin_dark)
np.save(os.path.splitext(OUT)[0] + '_src.npy', src)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, {o.name: len(o.data.vertices) for o in sc.objects if o.type == 'MESH'})
