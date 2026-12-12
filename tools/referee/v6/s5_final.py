"""Stage 5 (Blender): materials (shirt pinstripes from shader nodes baked by Cycles; plain PBR colours elsewhere; head texture
multiplied darker), weights (MakeHuman weights on the body; clothes via Data Transfer from a weighted copy of the full body),
armature with the game bone names, one joined skinned mesh, GLB export."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
A = sys.argv[sys.argv.index('--') + 1:]
IN, BODY, OUT = A[0], A[1], A[2]
E = lambda k, d: float(os.environ.get(k, d))
E3 = lambda k, d: tuple(float(a) for a in os.environ.get(k, ','.join(map(str, d))).split(','))
ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
sc = bpy.context.scene; D = os.path.dirname(os.path.abspath(IN))
L = np.load(os.path.splitext(os.path.abspath(IN))[0] + '_lvl.npz'); cb, tgt, zneck = L['cb'], L['tgt'], float(L['zneck'])
src = np.load(os.path.splitext(os.path.abspath(IN))[0] + '_src.npy')
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
# ---------------- the weight source: the full MakeHuman body (stage 1) with game-bone vertex groups
with bpy.data.libraries.load(os.path.abspath(BODY)) as (df, dt): dt.objects = ['body']
ws = dt.objects[0]; ws.name = 'wsrc'; sc.collection.objects.link(ws)
_body = bpy.data.objects['body']; bpy.data.objects['body'].name = 'figure'; ws.name = 'body'
_, P, J, jp, W, dom = body_data(D); ws.name = 'wsrc'; _body.name = 'body'
for n, w in W.items():
    g = ws.vertex_groups.new(name=n)
    for i in np.where(w > .002)[0]: g.add([int(i)], float(w[i]), 'REPLACE')
BONES = ['hips', 'spine', 'head', 'eyeL', 'eyeR', 'earL', 'earR'] + [b + s for b in ('clav', 'upper', 'fore', 'hand', 'thigh', 'shin', 'foot') for s in 'LR']
def transfer(o):
    for n in BONES:
        if n not in o.vertex_groups: o.vertex_groups.new(name=n)
    dt_ = o.modifiers.new('w', 'DATA_TRANSFER'); dt_.object = ws; dt_.use_vert_data = True; dt_.data_types_verts = {'VGROUP_WEIGHTS'}
    dt_.vert_mapping = 'POLYINTERP_NEAREST'; dt_.layers_vgroup_select_src = 'ALL'; dt_.layers_vgroup_select_dst = 'NAME'
    apply_all(o)
def set_group(o, w):
    for n in BONES:
        g = o.vertex_groups.get(n) or o.vertex_groups.new(name=n)
        g.add(list(range(len(o.data.vertices))), w.get(n, 0.0), 'REPLACE')
# ---------------- materials
def pbr(name, col, rough=.8, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
hm = bpy.data.materials['rhino_head']; nt = hm.node_tree
col_node = [n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.name.startswith('col')][0]
img = col_node.image; px = np.array(img.pixels[:]).reshape(-1, 4)[:, :3]
HM = E('HEADMUL', 1.0); _m = np.median(px, 0); headgrey = (((_m + .055) / 1.055) ** 2.4) * HM * E('SKINMUL', 1.0)
mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
mix.inputs['B'].default_value = (HM, HM, HM, 1)
bsdf = nt.nodes['Principled BSDF']
nt.links.new(col_node.outputs['Color'], mix.inputs['A']); nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
skin = bpy.data.materials['skin']; sk = skin.node_tree.nodes['Principled BSDF']; sk.inputs['Base Color'].default_value = (*headgrey, 1); sk.inputs['Roughness'].default_value = .75
print('head grey', headgrey.round(3))
glove = pbr('glove', (.035, .045, .11), .55)
# shirt: pinstripes (Wave texture on the MakeHuman UV) baked to an image by Cycles
sh = bpy.data.objects['shirt']; sm = bpy.data.materials['shirt']; st = sm.node_tree; sb = st.nodes['Principled BSDF']
# pinstripes: sleeves split from the torso along the armhole (Edge Split, welded back after baking); each vertex stores its
# position in its part's frame (torso: body axis, sleeve: arm axis) as an attribute; the shader turns the angle around that axis
# into stripes (Attribute -> arctan2 -> sine), so they run down the torso and along each sleeve with no wrap seam
SV = np.array([v.co[:] for v in sh.data.vertices]); yc_ = SV[:, 1].mean()
def arm_axis(mh):
    a_ = jp('upperarm01.' + mh, 'head'); b_ = jp('wrist.' + mh, 'head'); return a_, b_ - a_
bm = bmesh.new(); bm.from_mesh(sh.data); bm.faces.ensure_lookup_table()
part = np.zeros(len(bm.faces), int)
frames = {}
for s_, mh, k in ((1, 'L', 1), (-1, 'R', 2)):
    a_, d_ = arm_axis(mh); n_ = d_ / np.linalg.norm(d_)
    z_ = n_; x_ = np.cross([0, 1, 0], z_); x_ /= np.linalg.norm(x_); y_ = np.cross(z_, x_)
    frames[k] = (a_, np.stack([x_, y_, z_]))
    for f in bm.faces:
        c = np.array(f.calc_center_median()); tt = (c - a_) @ n_; rr = np.linalg.norm(np.cross(c - a_, n_))
        if np.sign(c[0]) == s_ and tt > E('ARMHOLE', .02) and rr < .14: part[f.index] = k
seam = [e for e in bm.edges if len(e.link_faces) == 2 and part[e.link_faces[0].index] != part[e.link_faces[1].index]]
bmesh.ops.split_edges(bm, edges=seam)
bm.verts.ensure_lookup_table(); SP = np.zeros((len(bm.verts), 3))
for f in bm.faces:
    for v in f.verts:
        p = np.array(v.co)
        if part[f.index] == 0: SP[v.index] = [p[0], p[1] - yc_, p[2]]
        else: o_, R_ = frames[part[f.index]]; SP[v.index] = R_ @ (p - o_)
bm.to_mesh(sh.data); bm.free()
at_ = sh.data.attributes.new('sp', 'FLOAT_VECTOR', 'POINT'); at_.data.foreach_set('vector', SP.ravel())
# whole number of stripes around each part (no seam where the angle wraps): N = round(2*pi*median radius / spacing)
vp = np.zeros(len(SP), int)
for p in sh.data.polygons:
    for vi in p.vertices: vp[vi] = part[p.index]
NS = np.zeros(len(SP))
for k in range(3):
    m_ = vp == k; r_ = np.median(np.linalg.norm(SP[m_, :2], axis=1)); NS[m_] = round(2 * math.pi * r_ / E('SPACING', .016))
    print('part', k, 'radius', round(r_, 3), 'stripes', NS[m_][0] if m_.any() else 0)
an2 = sh.data.attributes.new('sn', 'FLOAT', 'POINT'); an2.data.foreach_set('value', NS)
print('stripe parts', np.bincount(part), 'seam edges', len(seam))
an_ = st.nodes.new('ShaderNodeAttribute'); an_.attribute_name = 'sp'; an_.attribute_type = 'GEOMETRY'
sep = st.nodes.new('ShaderNodeSeparateXYZ'); st.links.new(an_.outputs['Vector'], sep.inputs[0])
at2 = st.nodes.new('ShaderNodeMath'); at2.operation = 'ARCTAN2'; st.links.new(sep.outputs['X'], at2.inputs[0]); st.links.new(sep.outputs['Y'], at2.inputs[1])
# stripe count per part from its girth so the spacing is the same everywhere: k = 2*pi*r / spacing, r from the part's attribute
ln = st.nodes.new('ShaderNodeAttribute'); ln.attribute_name = 'sn'; ln.attribute_type = 'GEOMETRY'; cmb = st.nodes.new('ShaderNodeMath')
mul = st.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; st.links.new(at2.outputs[0], mul.inputs[0]); st.links.new(ln.outputs['Fac'], mul.inputs[1])
mul2 = st.nodes.new('ShaderNodeMath'); mul2.operation = 'MULTIPLY'; mul2.inputs[1].default_value = 1.0
st.links.new(mul.outputs[0], mul2.inputs[0])
wave = st.nodes.new('ShaderNodeMath'); wave.operation = 'COSINE'; st.links.new(mul2.outputs[0], wave.inputs[0])
uvn = st.nodes.new('ShaderNodeMath'); uvn.operation = 'MULTIPLY_ADD'; uvn.inputs[1].default_value = .5; uvn.inputs[2].default_value = .5
st.links.new(wave.outputs[0], uvn.inputs[0]); wave_out = uvn.outputs[0]
_extra = [an_, sep, at2, ln, cmb, mul2]
ramp = st.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = E('STRP0', .93); ramp.color_ramp.elements[1].position = E('STRP1', .975)
ramp.color_ramp.elements[0].color = (*E3('SHIRTLIN', (.36, .46, .66)), 1); ramp.color_ramp.elements[1].color = (*E3('STRIPELIN', (.80, .85, .93)), 1)
st.links.new(wave_out, ramp.inputs['Fac']); st.links.new(ramp.outputs['Color'], sb.inputs['Base Color'])
TEX = int(E('TEX', 2048))
bimg = bpy.data.images.new('shirt_col', TEX, TEX); tn = st.nodes.new('ShaderNodeTexImage'); tn.image = bimg; st.nodes.active = tn
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4
_tmpn = []
for _m in sh.data.materials:
    if _m and _m != sm: _n = _m.node_tree.nodes.new('ShaderNodeTexImage'); _n.image = bpy.data.images.new('bake_scrap', 64, 64); _m.node_tree.nodes.active = _n; _tmpn.append((_m, _n))
activate(sh); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=8, use_clear=True)
for _m, _n in _tmpn: _m.node_tree.nodes.remove(_n)
fp = os.path.abspath(os.path.splitext(OUT)[0] + '_shirt_col.png'); bimg.filepath_raw = fp; bimg.file_format = 'PNG'; bimg.save()
for n in [wave, uvn, ramp, mul] + _extra: st.nodes.remove(n)
activate(sh); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-6); bpy.ops.object.mode_set(mode='OBJECT')
sh.data.attributes.remove(sh.data.attributes['sp']); sh.data.attributes.remove(sh.data.attributes['sn'])
st.links.new(tn.outputs['Color'], sb.inputs['Base Color']); print('shirt baked', fp)
# ---------------- figure body: gloves on the hands (MakeHuman weights via mhi)
fig = bpy.data.objects['body']; me = fig.data
fig.data.materials.append(glove)
mhi = np.zeros(len(me.vertices), np.int32)
if 'mhi' in me.attributes: me.attributes['mhi'].data.foreach_get('value', mhi)
nb = int((src == 0).sum())
Wf = {k: v for k, v in W.items()}
# per-vertex game weights for the body part of the figure (index = position in the stage-1 body via mhi)
wm_ = np.zeros(len(ws.data.vertices), np.int32); ws.data.attributes['mhi'].data.foreach_get('value', wm_); mhi2pos = {int(m): i for i, m in enumerate(wm_)}
pos = np.array([mhi2pos.get(int(m), -1) for m in mhi[:nb]])
FV = np.array([v.co[:] for v in me.vertices])
G = {n: np.zeros(len(FV)) for n in BONES}
for n in BONES:
    if n in W: G[n][:nb] = W[n][pos]
handw = G['handL'] + G['handR']
zr = FV[:, 2]; zh = tgt[2]
isn = src == 2; ish = src == 1
fz = np.clip((zr - zneck) / max(zh - zneck, 1e-3), 0, 1)
hw_ = ss(zneck + E('HW0', -.03), zneck + E('HW1', .10), zr); G['head'][ish] = hw_[ish]; G['spine'][ish] = 1 - hw_[ish]   # the neck base stays with the shoulders
G['head'][isn] = ss(.15, .85, fz[isn]); G['spine'][isn] = 1 - G['head'][isn]
# face: eye bones (a vertical squash closes the eye) and ear bones (flick); game L = -x. Landmarks measured on the head.
LMK = np.load(os.path.splitext(os.path.abspath(IN))[0] + '_face.npz')   # measured in stage 4
EYE = {k: LMK['eye' + k] for k in 'LR'}; EARB = {k: LMK['earb' + k] for k in 'LR'}; EART = {k: LMK['eart' + k] for k in 'LR'}
for k in 'LR':
    d_ = np.linalg.norm(FV - EYE[k], axis=1); we = np.where(ish, ss(E('EYER1', .034), E('EYER0', .017), d_), 0)
    ax = EART[k] - EARB[k]; tt = (FV - EARB[k]) @ ax / (ax @ ax); rr = np.linalg.norm(FV - EARB[k] - np.outer(tt, ax), axis=1)
    wa = np.where(ish & (FV[:, 0] * (1 if k == 'R' else -1) > .06), ss(-.12, .18, tt) * ss(E('EARR1', .11), E('EARR0', .075), rr), 0)
    G['eye' + k] = we; G['ear' + k] = wa * (1 - we); G['head'] = G['head'] * (1 - we) * (1 - wa)
    print('face', k, 'eye verts', int((we > .5).sum()), 'ear verts', int((wa > .5).sum()))
tot = sum(G.values()); tot[tot == 0] = 1
for n in BONES:
    g = fig.vertex_groups.get(n) or fig.vertex_groups.new(name=n); w = G[n] / tot
    for i in np.where(w > .002)[0]: g.add([int(i)], float(w[i]), 'REPLACE')
# gloves: cut each wrist with a plane across the forearm (Blender Bisect; weights interpolate), glove material beyond it
for mh in ('L', 'R'):
    el = jp('lowerarm01.' + mh, 'head'); wr = jp('wrist.' + mh, 'head'); n_ = (wr - el) / np.linalg.norm(wr - el); c_ = wr - n_ * E('CUFF', .012)
    activate(fig); bpy.ops.object.mode_set(mode='EDIT'); bm_ = bmesh.from_edit_mesh(fig.data)
    for v in bm_.verts: v.select_set(bool(np.linalg.norm(np.array(v.co) - wr) < .14))
    bm_.select_flush(True); bmesh.update_edit_mesh(fig.data)
    bpy.ops.mesh.bisect(plane_co=tuple(c_), plane_no=tuple(n_)); bpy.ops.object.mode_set(mode='OBJECT')
    FV2 = np.array([v.co[:] for v in fig.data.vertices])
    for p in fig.data.polygons:
        cc = FV2[list(p.vertices)].mean(0)
        if p.material_index == 1 and np.linalg.norm(cc - wr) < .25 and (cc - c_) @ n_ > 0: p.material_index = fig.data.materials.find('glove')
# ---------------- rhino hide on the bare skin: procedural (warped Voronoi cracks + wave wrinkles) baked by Cycles to colour + normal maps
def bake_hide(obj, mat, base, dark, res):
    nt = mat.node_tree; b = nt.nodes['Principled BSDF']; N = nt.nodes.new; Lk = nt.links.new
    tc = N('ShaderNodeTexCoord'); nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 7; nz.inputs['Detail'].default_value = 5
    Lk(tc.outputs['Object'], nz.inputs['Vector'])
    sc_ = N('ShaderNodeVectorMath'); sc_.operation = 'SCALE'; sc_.inputs['Scale'].default_value = E('HIDEWARP', .035); Lk(nz.outputs['Color'], sc_.inputs[0])
    ad = N('ShaderNodeVectorMath'); ad.operation = 'ADD'; Lk(tc.outputs['Object'], ad.inputs[0]); Lk(sc_.outputs[0], ad.inputs[1])
    def crack(scale, w0):
        v = N('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = scale; Lk(ad.outputs[0], v.inputs['Vector'])
        m = N('ShaderNodeMapRange'); m.interpolation_type = 'SMOOTHSTEP'; m.inputs['From Min'].default_value = 0; m.inputs['From Max'].default_value = w0
        m.inputs['To Min'].default_value = 1; m.inputs['To Max'].default_value = 0; Lk(v.outputs['Distance'], m.inputs['Value']); return m.outputs['Result']
    c1 = crack(E('HIDE1', 26), E('HIDEW1', .05)); c2 = crack(E('HIDE2', 75), E('HIDEW2', .09))
    wv = N('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = E('HIDEWV', 16); wv.inputs['Distortion'].default_value = 7; wv.inputs['Detail'].default_value = 3
    wv.bands_direction = 'Z'; Lk(ad.outputs[0], wv.inputs['Vector'])
    def mth(op, a_, b_):
        m = N('ShaderNodeMath'); m.operation = op
        for i, x_ in enumerate((a_, b_)):
            if isinstance(x_, (int, float)): m.inputs[i].default_value = x_
            else: Lk(x_, m.inputs[i])
        return m.outputs[0]
    dent = mth('ADD', mth('ADD', mth('MULTIPLY', c1, E('HIDEA1', .55)), mth('MULTIPLY', c2, E('HIDEA2', .22))), mth('MULTIPLY', wv.outputs['Fac'], E('HIDEA3', .12)))
    hgt = mth('SUBTRACT', 1.0, dent)
    big = N('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 3; big.inputs['Detail'].default_value = 2; Lk(tc.outputs['Object'], big.inputs['Vector'])
    ramp = N('ShaderNodeMix'); ramp.data_type = 'RGBA'; ramp.inputs['A'].default_value = (*dark, 1); ramp.inputs['B'].default_value = (*base, 1); Lk(hgt, ramp.inputs['Factor'])
    tone = N('ShaderNodeMix'); tone.data_type = 'RGBA'; tone.blend_type = 'MULTIPLY'; tone.inputs['Factor'].default_value = 1; Lk(ramp.outputs['Result'], tone.inputs['A'])
    tv = N('ShaderNodeMapRange'); tv.inputs['To Min'].default_value = .80; tv.inputs['To Max'].default_value = 1.12; Lk(big.outputs['Fac'], tv.inputs['Value'])
    Lk(tv.outputs['Result'], tone.inputs['B'])
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = E('HIDEBUMP', .55); bp.inputs['Distance'].default_value = .004; Lk(hgt, bp.inputs['Height'])
    Lk(tone.outputs['Result'], b.inputs['Base Color']); Lk(bp.outputs['Normal'], b.inputs['Normal'])
    ci = bpy.data.images.new('skin_col', res, res); ni = bpy.data.images.new('skin_nrm', res, res); ni.colorspace_settings.name = 'Non-Color'
    tn_ = N('ShaderNodeTexImage'); nt.nodes.active = tn_
    scr = []
    for m_ in obj.data.materials:
        if m_ and m_ != mat:
            m_.use_nodes = True; n_ = m_.node_tree.nodes.new('ShaderNodeTexImage'); n_.image = bpy.data.images.new('bake_scrap', 64, 64); m_.node_tree.nodes.active = n_; scr.append((m_, n_))
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 2
    activate(obj)
    tn_.image = ci; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=8, use_clear=True)
    tn_.image = ni; bpy.ops.object.bake(type='NORMAL', margin=8, use_clear=True)
    for m_, n_ in scr: m_.node_tree.nodes.remove(n_)
    for n_ in list(nt.nodes):
        if n_ not in (b, tn_) and n_.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n_)
    tn_.image = ci; Lk(tn_.outputs['Color'], b.inputs['Base Color'])
    t2 = N('ShaderNodeTexImage'); t2.image = ni; nm = N('ShaderNodeNormalMap'); Lk(t2.outputs['Color'], nm.inputs['Color']); Lk(nm.outputs['Normal'], b.inputs['Normal'])
    ci.pack(); ni.pack(); print('hide baked', res)
_hb = E3('SKINLIN', tuple(L['skin_base']) if 'skin_base' in L else (.30, .215, .155)); _hd = E3('SKINDARK', tuple(L['skin_dark']) if 'skin_dark' in L else (.12, .085, .06))
if E('HIDE', 1) and 'neck' in bpy.data.materials: bake_hide(fig, bpy.data.materials['neck'], _hb, _hd, 512)
if E('HIDE', 1): bake_hide(fig, skin, E3('SKINLIN', tuple(L['skin_base']) if 'skin_base' in L else (.30, .215, .155)), E3('SKINDARK', tuple(L['skin_dark']) if 'skin_dark' in L else (.12, .085, .06)), int(E('SKINTEX', 1024)))
# ---------------- clothes weights
DECIMATE_LATER = True
for n in ('shirt', 'trims', 'trousers', 'belt'): transfer(bpy.data.objects[n])
for n in ('shirt', 'trims'):                       # soften the cloth weights (Blender Smooth Vertex Weights)
    activate(bpy.data.objects[n]); bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=int(E('WSMOOTH', 6)))
    bpy.ops.object.vertex_group_normalize_all(lock_active=False); bpy.ops.object.mode_set(mode='OBJECT')
for n in ('badge', 'badge_ring', 'badge_star', 'collar'): set_group(bpy.data.objects[n], {'spine': 1.0})
set_group(bpy.data.objects['buckle'], {'hips': 1.0})
set_group(bpy.data.objects['shoeL'], {'footL': 1.0}); set_group(bpy.data.objects['shoeR'], {'footR': 1.0})
for o in list(sc.objects):
    if o.type == 'MESH' and not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
bpy.data.objects.remove(ws)
# ---------------- armature
arm = bpy.data.armatures.new('rig'); ao = bpy.data.objects.new('rig', arm); sc.collection.objects.link(ao)
activate(ao); bpy.ops.object.mode_set(mode='EDIT'); eb = arm.edit_bones
def bone(n, a, b, par=None, conn=False):
    x = eb.new(n); x.head = Vector(a); x.tail = Vector(b)
    if par: x.parent = eb[par]; x.use_connect = conn
H = max(v.co.z for v in me.vertices)
hipc = (jp('upperleg01.L', 'head') + jp('upperleg01.R', 'head')) / 2
neckb = np.array([0, cb[1], zneck])
bone('hips', hipc + [0, 0, -.02], jp('spine03', 'head'))
bone('spine', jp('spine03', 'head'), neckb, 'hips', True)
bone('head', neckb, np.array([0, tgt[1], H]), 'spine', True)
for k in 'LR':
    bone('eye' + k, EYE[k], EYE[k] + np.array([0, 0, .03]), 'head'); bone('ear' + k, EARB[k], EART[k], 'head')
for mh, k in (('R', 'L'), ('L', 'R')):
    sh_ = jp('upperarm01.' + mh, 'head'); el = jp('lowerarm01.' + mh, 'head'); wr = jp('wrist.' + mh, 'head')
    bone('clav' + k, jp('clavicle.' + mh, 'head'), sh_, 'spine')
    bone('upper' + k, sh_, el, 'clav' + k, True); bone('fore' + k, el, wr, 'upper' + k, True)
    bone('hand' + k, wr, wr + (wr - el) / np.linalg.norm(wr - el) * .09, 'fore' + k, True)
    hp = jp('upperleg01.' + mh, 'head'); kn = jp('lowerleg01.' + mh, 'head'); an = jp('foot.' + mh, 'head')
    bone('thigh' + k, hp, kn, 'hips'); bone('shin' + k, kn, an, 'thigh' + k, True)
    bone('foot' + k, an, an + np.array([0, -.13, -.035]), 'shin' + k, True)
bpy.ops.object.mode_set(mode='OBJECT')
# ---------------- decimate the dense cloth (Blender Decimate, collapse)
for n, r in (('trousers', E('DECT', .08)), ('shirt', E('DECS', .5)), ('collar', .5), ('trims', .7)):
    o = bpy.data.objects.get(n)
    if o: d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = r; d.use_collapse_triangulate = False; apply_all(o)
# ---------------- join everything into one skinned mesh
meshes = [o for o in sc.objects if o.type == 'MESH']
activate(fig); [o.select_set(True) for o in meshes]; bpy.ops.object.join(); fig = bpy.context.object; fig.name = 'referee'
for g in list(fig.vertex_groups):
    if g.name not in BONES: fig.vertex_groups.remove(g)
mod = fig.modifiers.new('arm', 'ARMATURE'); mod.object = ao; fig.parent = ao
print('verts', len(fig.data.vertices), 'faces', len(fig.data.polygons), 'materials', [m.name for m in fig.data.materials], 'height', round(H, 3))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.splitext(OUT)[0] + '.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', use_selection=True, export_skins=True, export_animations=False,
                          export_image_format='JPEG', export_yup=True, export_apply=False)
print('exported', OUT, os.path.getsize(OUT))
