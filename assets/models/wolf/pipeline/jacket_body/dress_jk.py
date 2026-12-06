"""bpy: jacket wolf v9 - jointed black leather gloves (finger bones), real gold chains, tail coming out from under the jacket hem.
reads jk/rig.blend, writes jk/outfit.blend and jk/hand_axes.json"""
import bpy, bmesh, numpy as np, json, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
sys.path.insert(0, '/home/user/lion/ai')
import hands as HN
W = '/home/user/wolf/ai/jk/'
bpy.ops.wm.open_mainfile(filepath=W + 'rig.blend')
sc = bpy.context.scene
o = bpy.data.objects['Wolf']; me = o.data; arm = bpy.data.objects['Armature']
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def flat(name, rgb, rough, metallic=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; bs = m.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (*rgb, 1); bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metallic
    m.use_backface_culling = False
    return m


def texmat(name, colpng, rough, nrmpng=None, bump=1.0, metallic=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metallic
    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = bpy.data.images.load(colpng); nt.links.new(tc.outputs['Color'], bs.inputs['Base Color'])
    if nrmpng:
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(nrmpng); tn.image.colorspace_settings.name = 'Non-Color'
        nmn = nt.nodes.new('ShaderNodeNormalMap'); nmn.inputs['Strength'].default_value = bump; nt.links.new(tn.outputs['Color'], nmn.inputs['Color']); nt.links.new(nmn.outputs['Normal'], bs.inputs['Normal'])
    m.use_backface_culling = False
    return m


def hand_frame(S):
    sg = 1 if S == 'L' else -1; hb = arm.data.bones['Hand.' + S]; H = hb.head_local.copy(); u = (hb.tail_local - H).normalized()
    v = Vector((0, -1, 0)); v = (v - u * v.dot(u)).normalized(); n = Vector((-sg, 0, 0)); n = (n - u * n.dot(u) - v * n.dot(v)).normalized()
    return np.array(H[:]), np.array([u[:], v[:], n[:]]).T


# ---------- 1. the sculpted open gloves are cut off with a clean plane just above the wrist
co = np.array([v.co[:] for v in me.vertices]); ed = np.array([e.vertices[:] for e in me.edges])
w_ = np.linalg.norm(co[ed[:, 0]] - co[ed[:, 1]], axis=1)
G = coo_matrix((np.r_[w_, w_], (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(len(co), len(co))).tocsr()
CUT = float(__import__('os').environ.get('CUT', 0.012))
for S, sg in (('L', 1), ('R', -1)):
    cand = np.nonzero((co[:, 0] * sg > 0.33) & (co[:, 2] < 1.0) & (co[:, 2] > 0.66))[0]; seed = cand[np.argmin(co[cand, 2])]
    geo = dijkstra(G, indices=int(seed))
    fb = arm.data.bones['Forearm.' + S]; f = (fb.tail_local - fb.head_local).normalized(); pco = arm.data.bones['Hand.' + S].head_local - f * CUT
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    near = {v for v in bm.verts if geo[v.index] < 0.62 and v.co.x * sg > 0.25}
    g = [x for x in bm.faces if all(v in near for v in x.verts)]
    g = list({e for x in g for e in x.edges}) + list({v for x in g for v in x.verts}) + g
    bmesh.ops.bisect_plane(bm, geom=g, dist=1e-5, plane_co=pco, plane_no=f, clear_outer=True, clear_inner=False)
    # loose bits below the plane that were not reached (fingers touching nothing else): remove by connectivity
    bm.verts.ensure_lookup_table(); seen = set(); comps = []
    for v in bm.verts:
        if v in seen: continue
        st = [v]; comp = []; seen.add(v)
        while st:
            x = st.pop(); comp.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y not in seen: seen.add(y); st.append(y)
        comps.append(comp)
    comps.sort(key=len)
    bmesh.ops.delete(bm, geom=[v for c in comps[:-1] for v in c if len(c) < 5000 and not any(fc.material_index == 1 for fc in v.link_faces)], context='VERTS')
    bm.to_mesh(me); bm.free(); me.update()
    co = np.array([v.co[:] for v in me.vertices]); ed = np.array([e.vertices[:] for e in me.edges])
    w_ = np.linalg.norm(co[ed[:, 0]] - co[ed[:, 1]], axis=1)
    G = coo_matrix((np.r_[w_, w_], (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(len(co), len(co))).tocsr()

# cuff: turn the cut edge inward (a lining band), so the open sleeve end has a rolled edge, not a paper-thin rim
bm = bmesh.new(); bm.from_mesh(me); holes = {}
for S, sg in (('L', 1), ('R', -1)):
    fb = arm.data.bones['Forearm.' + S]; f = (fb.tail_local - fb.head_local).normalized(); H = arm.data.bones['Hand.' + S].head_local
    be = [e for e in bm.edges if e.is_boundary and all((v.co - H).length < 0.16 for v in e.verts)]
    vs = list({v for e in be for v in e.verts}); P = np.array([v.co[:] for v in vs]); c = P.mean(0)
    r = float(np.percentile(np.linalg.norm(P - c, axis=1), 95))
    ex = bmesh.ops.extrude_edge_only(bm, edges=be); nv = [x for x in ex['geom'] if isinstance(x, bmesh.types.BMVert)]
    for v in nv:
        d = Vector(c) - v.co; v.co = v.co + d * 0.22 - f * 0.018
    Hh, M = hand_frame(S); fn = np.array(f[:])
    p0 = (c - fn * 0.012 - Hh) @ M
    holes[S] = (tuple(p0), r * 0.62)
    print('cuff', S, 'centre', np.round(c, 3), 'r', round(r, 3), 'boundary edges', len(be))
bm.to_mesh(me); bm.free(); me.update()

# ---------- 2. jointed gloves: shared procedural hand (finger bones Fingers1-3 / Thumb1-2), black leather
glove = (0.016, 0.016, 0.018)
hands, bands = HN.make_hands(arm, o, 'Wolf', W, glove, (0.026, 0.026, 0.029), band_rgb=(0.05, 0.05, 0.05), holes=holes, claw_rgb=glove, SC=float(__import__('os').environ.get('HSC', 1.12)))
bpy.data.objects.remove(bands)
hands.name = 'Wolf_Gloves'; hands.data.name = 'Wolf_Gloves'
# leather (v10): one flat black, claws included (no light specks); a unique UV with a baked normal map of pebble grain
# plus creases across the fingers, knuckles and wrist, so the gloves read as worn leather, not rubber
hd = hands.data
for l_ in list(hd.uv_layers): hd.uv_layers.remove(l_)
hd.uv_layers.new(name='UVMap')
bpy.ops.object.select_all(action='DESELECT'); hands.select_set(True); bpy.context.view_layer.objects.active = hands
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.006, area_weight=0.0, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
bkm = bpy.data.materials.new('glove_bake'); bkm.use_nodes = True; nt = bkm.node_tree; bsd = nt.nodes['Principled BSDF']
geo = nt.nodes.new('ShaderNodeNewGeometry')
def node(t, **kw):
    n_ = nt.nodes.new(t)
    for k_, v_ in kw.items():
        setattr(n_, k_, v_)
    return n_
wav = node('ShaderNodeTexWave', wave_type='BANDS', bands_direction='Z', wave_profile='SIN'); wav.inputs['Scale'].default_value = 1.4; wav.inputs['Distortion'].default_value = 7.0; wav.inputs['Detail'].default_value = 3.0; wav.inputs['Detail Scale'].default_value = 1.5
msk = node('ShaderNodeTexNoise'); msk.inputs['Scale'].default_value = 28.0; msk.inputs['Detail'].default_value = 2.0
mr = node('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.48; mr.inputs['From Max'].default_value = 0.62
peb = node('ShaderNodeTexVoronoi', feature='SMOOTH_F1'); peb.inputs['Scale'].default_value = 1400.0
pw = node('ShaderNodeMath', operation='POWER'); pw.inputs[1].default_value = 6.0
mul = node('ShaderNodeMath', operation='MULTIPLY'); add = node('ShaderNodeMath', operation='MULTIPLY_ADD'); add.inputs[1].default_value = 0.25
for t_ in (wav, msk, peb):
    nt.links.new(geo.outputs['Position'], t_.inputs['Vector'])
sc_ = node('ShaderNodeVectorMath', operation='SCALE'); sc_.inputs['Scale'].default_value = 40.0
nt.links.new(geo.outputs['Position'], sc_.inputs[0]); nt.links.new(sc_.outputs[0], wav.inputs['Vector'])
nt.links.new(wav.outputs['Color'], pw.inputs[0]); nt.links.new(msk.outputs['Fac'], mr.inputs['Value'])
nt.links.new(pw.outputs[0], mul.inputs[0]); nt.links.new(mr.outputs['Result'], mul.inputs[1])
nt.links.new(peb.outputs['Distance'], add.inputs[0]); nt.links.new(mul.outputs[0], add.inputs[2])
bp_ = node('ShaderNodeBump'); bp_.invert = True; bp_.inputs['Distance'].default_value = 0.0009
nt.links.new(add.outputs[0], bp_.inputs['Height']); nt.links.new(bp_.outputs['Normal'], bsd.inputs['Normal'])
gimg = bpy.data.images.new('glove_nrm10', 2048, 2048, alpha=False); gimg.colorspace_settings.name = 'Non-Color'
gt_ = nt.nodes.new('ShaderNodeTexImage'); gt_.image = gimg; nt.nodes.active = gt_
hd.materials.clear(); hd.materials.append(bkm)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; sc.render.bake.use_selected_to_active = False; sc.render.bake.margin = 8; sc.render.bake.use_clear = True
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
gimg.filepath_raw = W + 'glove_nrm10.png'; gimg.file_format = 'PNG'; gimg.save()
mat = bpy.data.materials.new('wolf_gloves'); mat.use_nodes = True; nt2 = mat.node_tree; b2 = nt2.nodes['Principled BSDF']
b2.inputs['Base Color'].default_value = (*glove, 1); b2.inputs['Roughness'].default_value = 0.46
tn2 = nt2.nodes.new('ShaderNodeTexImage'); tn2.image = bpy.data.images.load(W + 'glove_nrm10.png'); tn2.image.colorspace_settings.name = 'Non-Color'
nm2 = nt2.nodes.new('ShaderNodeNormalMap'); nm2.inputs['Strength'].default_value = 1.0; nt2.links.new(tn2.outputs['Color'], nm2.inputs['Color']); nt2.links.new(nm2.outputs['Normal'], b2.inputs['Normal'])
mat.use_backface_culling = False
hd.materials.clear(); hd.materials.append(mat); bpy.data.materials.remove(bkm)
print('gloves', len(hands.data.polygons), 'tris')

# ---------- 3. gold chains: two curb chains on the tank, under the lapels at the sides, under the collar at the back
fb_ = [list(p.vertices) for p in me.polygons if p.material_index == 0]
bvh = BVHTree.FromPolygons([v.co[:] for v in me.vertices], fb_)
gold = flat('gold', (1.0, 0.72, 0.30), 0.22, 1.0)
kd = cKDTree(co); names = [g.name for g in o.vertex_groups]
allow = [i for i, n in enumerate(names) if n.split('.')[0] in ('Chest', 'Neck', 'Spine')]
Wv = np.zeros((len(me.vertices), len(names)), np.float32)
for v in me.vertices:
    for g in v.groups:
        Wv[v.index, g.group] = g.weight


def chain(name, zb, zf, pitch, a_, b_, r_, lift, sx=0.080):
    C = np.array((0.0, 0.03)); N_ = 360; ph = np.linspace(0, 2 * np.pi, N_, endpoint=False)
    zc = zb + (zf - zb) * ((1 + np.cos(ph)) / 2) ** 1.15
    el = np.radians(20) * (1 - np.cos(ph)) / 2 + np.radians(28) * np.abs(np.sin(ph)) ** 1.2
    pts = []; push = []
    for i in range(N_):
        dd = Vector((np.sin(ph[i]) * np.cos(el[i]), -np.cos(ph[i]) * np.cos(el[i]), np.sin(el[i])))
        org = Vector((C[0], C[1], zc[i] - 0.05 * np.abs(np.sin(ph[i])))); hit = bvh.ray_cast(org, dd)
        pts.append(np.array(hit[0]) + np.array(dd) * lift if hit[0] is not None else np.full(3, np.nan))
    Pp = np.array(pts); ok = ~np.isnan(Pp[:, 0])
    rr = np.linalg.norm(Pp[:, :2] - C[None], axis=1); far = ok & (rr > 0.16)
    Pp[far, :2] = C[None] + (Pp[far, :2] - C[None]) * (0.16 / rr[far])[:, None]
    for j in range(3):
        Pp[:, j] = gaussian_filter1d(np.interp(np.arange(N_), np.nonzero(ok)[0], Pp[ok, j], period=N_), 4, mode='wrap')
    # hidden where the lapels or the collar lie on top: sink those parts into the body
    sink = np.maximum(ss(np.abs(Pp[:, 0]), sx, sx + 0.03), ss(Pp[:, 1], 0.0, 0.05))
    radial = np.stack([np.sin(ph), -np.cos(ph), np.zeros(N_)], 1)
    Pp = Pp - radial * (0.016 * sink)[:, None]
    seg = np.linalg.norm(np.roll(Pp, -1, 0) - Pp, axis=1); s = np.r_[0, np.cumsum(seg)]; L = s[-1]; n = int(round(L / pitch)); n += n % 2
    sv = np.arange(n) * L / n; Pc = np.stack([np.interp(sv, s, np.r_[Pp[:, j], Pp[0, j]]) for j in range(3)], 1); phc = np.interp(sv, s, np.r_[ph, 2 * np.pi])
    # v10: where a link is not meant to be under a lapel, keep its centre `lift` out from the body (no half-buried dashes)
    skc = np.interp(sv, s, np.r_[sink, sink[0]]); nout = 0
    for i in range(n):
        q, nn, _, _ = bvh.find_nearest(Vector(Pc[i]))
        if q is None or skc[i] > 0.3: continue
        sd_ = (Vector(Pc[i]) - q).dot(nn)
        if sd_ < lift:
            Pc[i] = Pc[i] + np.array(nn) * (lift - sd_) * (1 - skc[i] / 0.3); nout += 1
    for j in range(3):
        Pc[:, j] = gaussian_filter1d(Pc[:, j], 1.0, mode='wrap')
    print(name, 'links lifted out of the body', nout)
    verts = []; faces = []; NU, NVv = 12, 6
    for i in range(n):
        T = Pc[(i + 1) % n] - Pc[i - 1]; T /= np.linalg.norm(T); Nn = np.array((np.sin(phc[i]), -np.cos(phc[i]), 0.25)); Nn -= T * Nn.dot(T); Nn /= np.linalg.norm(Nn); B = np.cross(T, Nn)
        M = B if i % 2 == 0 else Nn; O = Nn if i % 2 == 0 else -B; cen = Pc[i] + Nn * (0.0 if i % 2 == 0 else r_ * 1.3); base = len(verts)
        for u in np.linspace(0, 2 * np.pi, NU, endpoint=False):
            c = T * a_ * np.cos(u) + M * b_ * np.sin(u); rad = T * b_ * np.cos(u) + M * a_ * np.sin(u); rad /= np.linalg.norm(rad)
            for v_ in np.linspace(0, 2 * np.pi, NVv, endpoint=False):
                verts.append(tuple(cen + c + r_ * (np.cos(v_) * rad + np.sin(v_) * O)))
        for u in range(NU):
            for v_ in range(NVv):
                a0 = base + u * NVv + v_; a1 = base + u * NVv + (v_ + 1) % NVv; b0 = base + ((u + 1) % NU) * NVv + v_; b1 = base + ((u + 1) % NU) * NVv + (v_ + 1) % NVv
                faces.append((a0, b0, b1, a1))
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); m.update(); m.uv_layers.new(name='UVMap')
    ob = bpy.data.objects.new(name, m); sc.collection.objects.link(ob); m.materials.append(gold)
    for p in m.polygons: p.use_smooth = True
    # each link moves as one piece with the weights of the body under its centre (chest / neck / spine only)
    per = NU * NVv; _, ii = kd.query(Pc, k=6); wl = Wv[ii].mean(1)[:, allow]; wl /= np.maximum(wl.sum(1, keepdims=True), 1e-6)
    gs = [ob.vertex_groups.new(name=names[a]) for a in allow]
    for li in range(n):
        for k, g in enumerate(gs):
            if wl[li, k] > 0.005: g.add(list(range(li * per, (li + 1) * per)), float(wl[li, k]), 'REPLACE')
    ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
    print(name, 'links', n, 'length', round(L, 3))
    return ob


ch1 = chain('Wolf_Chain', 1.665, 1.540, 0.0150, 0.0112, 0.0062, 0.0024, 0.0085)
ch2 = chain('Wolf_Chain2', 1.650, 1.505, 0.0128, 0.0096, 0.0054, 0.0021, 0.0115, sx=0.088)
bpy.ops.object.select_all(action='DESELECT'); ch2.select_set(True); ch1.select_set(True); bpy.context.view_layer.objects.active = ch1; bpy.ops.object.join()

# ---------- 4. tail: comes out from under the jacket hem (no hole in the trousers needed)
N = 512; rng = np.random.default_rng(3); fy = np.fft.fftfreq(N)[:, None]; fx = np.fft.fftfreq(N)[None, :]
def noise(su, sv):
    F = np.fft.fft2(rng.standard_normal((N, N))) * np.exp(-2 * np.pi ** 2 * ((fx * su) ** 2 + (fy * sv) ** 2)); n = np.real(np.fft.ifft2(F)); return n / n.std()
n = 0.55 * noise(16, 1.3) + 0.35 * noise(45, 7) + 0.25 * noise(4, 0.9)
fur = np.array((0.17, 0.168, 0.172)) ** 2.2
im = fur[None, None] * (1 + 0.30 * n[..., None])
Image.fromarray((np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(W + 'handfur.png')
hgt = 0.5 + 0.5 * np.tanh(0.8 * (0.6 * noise(40, 1.1) + 0.4 * noise(90, 3)))
gx = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1); gy = np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)
tn_ = np.stack([-gx * 2, -gy * 2, np.ones_like(hgt)], -1); tn_ /= np.linalg.norm(tn_, axis=-1, keepdims=True)
Image.fromarray(((tn_ * .5 + .5) * 255).astype(np.uint8)).save(W + 'tailfur_nrm.png')


def wolf_tail():
    TP = [Vector(p) for p in ((0, 0.200, 1.065), (0, 0.300, 1.000), (0, 0.400, 0.900), (0, 0.475, 0.780), (0, 0.520, 0.660), (0, 0.535, 0.545))]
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
        if 0 < k < 4 or (k == 0 and f > 0.5) or (k == 4 and f < 0.5):
            k2 = k + (1 if f > 0.5 else -1); ax = (ax * (1 - abs(f - 0.5)) + (TP[min(k2, 4) + 1] - TP[min(k2, 4)]).normalized() * abs(f - 0.5)).normalized() if 0 <= k2 <= 4 else ax
        r = 0.030 + 0.050 * float(np.sin(np.pi * min(1.0, t / 0.62) * 0.5)) if t < 0.62 else 0.080 * float(np.cos(0.5 * np.pi * (t - 0.62) / 0.38) ** 0.75) + 0.002
        e1 = ax.cross(Vector((1, 0, 0))).normalized(); e2 = ax.cross(e1); ring = []
        for j in range(NA):
            a = 2 * np.pi * j / NA
            clump = 1 + 0.10 * np.sin(5 * a + ph[0] + 9 * t) * np.sin(13 * t + ph[1]) + 0.07 * np.sin(9 * a + ph[2] - 17 * t) + 0.05 * np.sin(3 * a + ph[3] + 5 * t)
            ring.append(bm.verts.new(c + (e1 * np.cos(a) + e2 * np.sin(a)) * r * clump * (0.86 if abs(np.sin(a)) > 0.7 else 1.0)))
        rings.append(ring); w = np.zeros(5); w[k] = 1 - max(0.0, f - 0.5)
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
    m = bpy.data.meshes.new('Wolf_Tail'); bm.to_mesh(m); bm.free(); T = bpy.data.objects.new('Wolf_Tail', m); sc.collection.objects.link(T)
    m.materials.append(texmat('wolf_tail', W + 'handfur.png', 0.9, W + 'tailfur_nrm.png', 0.8))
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


# ---------- 5. fur cards over the head / neck seam (front and sides): strands hang over the crossing line, so it reads as a ruff
def fur_cards():
    rng_ = np.random.default_rng(11); HM = [m.name for m in me.materials].index('wolf_head')
    co = np.array([v.co[:] for v in me.vertices]); kd = cKDTree(co)
    Wv = np.zeros((len(me.vertices), len(names)), np.float32)
    for v in me.vertices:
        for g in v.groups:
            Wv[v.index, g.group] = g.weight
    hv = np.zeros(len(me.vertices), bool)
    for p in me.polygons:
        if p.material_index == HM:
            hv[list(p.vertices)] = True
    P0_ = np.array((0.0, -0.10, 1.64)); NV_ = np.array((0.0, -0.08, 0.25)); NV_ /= np.linalg.norm(NV_)
    dpl = (co - P0_) @ NV_; dli = -0.017 + 0.065 * ss(co[:, 1], -0.02, 0.05)
    mid = hv & (np.abs(co[:, 0]) < 0.03); PNs = co[mid][np.argmin(co[mid][:, 1])]
    cand = np.nonzero(hv & (dpl > dli + 0.002) & (dpl < dli + 0.055) & (co[:, 1] < 0.04) & (np.abs(co[:, 0]) < 0.21) & (co[:, 2] > 1.50))[0]
    rng_.shuffle(cand); seeds = []
    for i in cand:
        if all(np.linalg.norm(co[i] - co[j]) > 0.0075 for j in seeds[-600:]):
            seeds.append(i)
    allb = BVHTree.FromPolygons(co.tolist(), [list(p.vertices) for p in me.polygons])
    verts = []; faces = []; uvs = []; roots = []; NS_ = 5
    for i in seeds:
        p = co[i]; q, n, _, _ = allb.find_nearest(Vector(p)); n = np.array(n)
        fl_ = (p - PNs) / max(np.linalg.norm(p - PNs), 1e-6) * 0.5 + np.array((0, 0, -1.0)); fl_ -= n * fl_.dot(n); fl_ /= max(np.linalg.norm(fl_), 1e-6)
        L = rng_.uniform(0.026, 0.056); w = rng_.uniform(0.011, 0.018); col_ = rng_.integers(0, 4)
        pts = [p]; cur = p.copy()
        for k in range(1, NS_ + 1):
            cur = cur + fl_ * L / NS_; q, nn, _, _ = allb.find_nearest(Vector(cur)); nn = np.array(nn)
            cur = np.array(q) + nn * (0.0015 + 0.0045 * k / NS_); pts.append(cur)
            fl_ = fl_ - nn * fl_.dot(nn); fl_ /= max(np.linalg.norm(fl_), 1e-6)
        pts = np.array(pts); base = len(verts)
        for k, c in enumerate(pts):
            t = (pts[min(k + 1, NS_)] - pts[max(k - 1, 0)]); t /= np.linalg.norm(t); q, nn, _, _ = allb.find_nearest(Vector(c)); b = np.cross(np.array(nn), t); b /= max(np.linalg.norm(b), 1e-6)
            hw = w / 2 * (1 - 0.45 * k / NS_)
            verts += [tuple(c - b * hw), tuple(c + b * hw)]
            uvs += [((col_ + 0.02) / 4, 1 - k / NS_), ((col_ + 0.98) / 4, 1 - k / NS_)]
            roots += [i, i]
        for k in range(NS_):
            a0 = base + 2 * k; faces.append((a0, a0 + 1, a0 + 3, a0 + 2))
    m_ = bpy.data.meshes.new('Wolf_FurCards'); m_.from_pydata(verts, [], faces); m_.update()
    ul_ = m_.uv_layers.new(name='UVMap')
    for l in m_.loops:
        ul_.data[l.index].uv = uvs[l.vertex_index]
    ob = bpy.data.objects.new('Wolf_FurCards', m_); sc.collection.objects.link(ob)
    for p in m_.polygons: p.use_smooth = True
    # strand texture: 4 card variants, roots opaque, tips thin and fading
    TW = 1024; img = np.zeros((TW, TW, 4), np.float32); XX = np.arange(TW)[None, :].astype(np.float32)
    for c4 in range(4):                                   # tapering tufts (clumps of hair), 0.3-0.6 mm wide at the root on the model
        for _ in range(16):
            x0 = rng_.uniform(c4 * 256 + 20, c4 * 256 + 236); bend = rng_.uniform(-30, 30); ln = rng_.uniform(0.55, 1.0) * TW; w0 = rng_.uniform(6, 12)
            v = 0.17 + 0.04 * rng_.standard_normal()
            for yv in range(int(ln)):
                t = yv / ln; xc = x0 + bend * t ** 2; hw = w0 * (1 - t) ** 0.8 + 0.6
                a_ = np.clip(hw - np.abs(XX[0, max(int(xc - 16), 0):int(xc + 17)] - xc), 0, 1)
                sl = slice(max(int(xc - 16), 0), max(int(xc - 16), 0) + len(a_)); row = yv               # PIL row 0 = v 1 = the root
                img[row, sl, :3] = np.where((a_ > img[row, sl, 3])[:, None], v * (0.85 + 0.3 * t), img[row, sl, :3]); img[row, sl, 3] = np.maximum(img[row, sl, 3], a_)
    img[..., :3] = np.where(img[..., 3:] > 0, img[..., :3], 0.16)
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(W + 'furcard.png')
    mat_ = bpy.data.materials.new('wolf_furcards'); mat_.use_nodes = True; nt_ = mat_.node_tree; b_ = nt_.nodes['Principled BSDF']
    ti = nt_.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(W + 'furcard.png')
    rd = nt_.nodes.new('ShaderNodeMath'); rd.operation = 'ROUND'
    nt_.links.new(ti.outputs['Color'], b_.inputs['Base Color']); nt_.links.new(ti.outputs['Alpha'], rd.inputs[0]); nt_.links.new(rd.outputs[0], b_.inputs['Alpha'])
    b_.inputs['Roughness'].default_value = 0.75; mat_.use_backface_culling = False
    try:
        mat_.surface_render_method = 'DITHERED'
    except Exception:
        pass
    m_.materials.append(mat_)
    # skin: each card follows the body vertices around its root
    _, ii = kd.query(co[np.array(roots)], k=4); wl = Wv[ii].mean(1); wl /= np.maximum(wl.sum(1, keepdims=True), 1e-6)
    used = np.nonzero(wl.max(0) > 0.005)[0]; gs = {a: ob.vertex_groups.new(name=names[a]) for a in used}
    for vi in range(len(verts)):
        for a in used:
            if wl[vi, a] > 0.005: gs[a].add([vi], float(wl[vi, a]), 'REPLACE')
    ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
    print('fur cards', len(seeds))
    return ob


FC = fur_cards()
for p in o.data.polygons: p.use_smooth = True
bpy.ops.wm.save_as_mainfile(filepath=W + 'outfit.blend'); print('saved outfit', len(arm.data.bones), 'bones')
