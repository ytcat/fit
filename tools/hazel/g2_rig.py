"""Hazel stage G2 (Blender): skeleton, skin weights and clips, then the game GLB.
The skeleton carries Fang's bone names (adventure/story/cast-model.js) on Hazel's MakeHuman joints and her modelled hands, plus
Jaw, Lid.L/R, Ear.L/R, Tail1-2, Bag (under Hand.R) and Fruit (under Hand.L). Weights: MakeHuman weights of Hazel_Base for body,
dress and cardigan; sleeves along their own arm; skirt and apron share one leg blend; head and neck by planes; hands by the hand
frame; fur cards follow the skin they grow from. The arms are lowered from the model's A-pose to Fang's rest angle and that pose
becomes the rest pose. Clips: recorded movement from tools/motion (characters/hazel.json) and small hand, lid, mouth and ear clips."""
import bpy, os, sys, json, math, struct, numpy as np
from mathutils import Vector, Matrix, Quaternion
from scipy.spatial import cKDTree
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, D)
import rig4
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]; STATIC = A[2] if len(A) > 2 else os.path.join(D, 'out', 'hazel_static.blend')
E = lambda k, d: float(os.environ.get(k, d))
MOT = os.environ.get('MOTION', '/home/user/fit/tools/motion'); CHAR = os.environ.get('CHAR', os.path.join(MOT, 'characters', 'hazel.json'))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN)); sc = bpy.context.scene
def activate(o, others=()):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for x in others: x.select_set(True)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def co(o): a = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def iattr(o, n, dom=None):
    at = o.data.attributes[n]; a = np.zeros(len(at.data), np.int64); at.data.foreach_get('value', a); return a
ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((np.asarray(t, float) - a) / (b - a), 0, 1))
# ---- the full cloth parts (MakeHuman index per vertex, sleeve labels) as weight sources
with bpy.data.libraries.load(os.path.abspath(STATIC)) as (df, dt): dt.objects = ['Hazel_Cardigan', 'Hazel_Dress']
SRC = {}
for o in dt.objects:
    sc.collection.objects.link(o); SRC[o.name.split('.')[0]] = o; o.name = o.name.split('.')[0] + '_w'; o.hide_render = True
L = dict(np.load(os.path.join(os.path.dirname(os.path.abspath(STATIC)), 'hazel_static_lvl.npz')))
for o in bpy.data.objects:
    if o.type == 'MESH' and o.name.startswith('Hazel_') and not o.name.endswith('_w'): o.data.validate(); o.data.name = o.name
# fewer fur cards (file size): a random share of the cards stays, each card is 4 corners in a row
import bmesh
fo_ = bpy.data.objects['Hazel_Fur']; nc = len(fo_.data.vertices) // 4; drop = np.random.default_rng(7).random(nc) > E('FURKEEP', .62)
bm = bmesh.new(); bm.from_mesh(fo_.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.where(np.repeat(drop, 4))[0]], context='VERTS'); bm.to_mesh(fo_.data); bm.free()
print('fur cards', nc, '->', len(fo_.data.vertices) // 4)
# ---- MakeHuman joints of the model (common.body_data, read from Hazel_Base)
base = bpy.data.objects['Hazel_Base']; BP = co(base); bmhi = iattr(base, 'mhi')
Vmh = np.load(os.path.join(os.path.dirname(os.path.abspath(STATIC)), 'body_mh.npy'))
tob = lambda Q: np.stack([Q[..., 0], -Q[..., 2], Q[..., 1]], -1) * .1
off = (BP[bmhi >= 0] - tob(Vmh[bmhi[bmhi >= 0]])).mean(0); JJ = {k: tob(v) + off for k, v in rig4.joints(Vmh).items()}
jp = lambda b, e='head': JJ[rig4.SK['bones'][b][e]].copy()
# ---- scale: the crown (top of the head on the midline; the ears stand above it) at HEIGHT metres
hd = bpy.data.objects['Hazel_Head']; HP = co(hd); CROWN = HP[np.abs(HP[:, 0]) < .03, 2].max(); S = E('HEIGHT', 1.60) / CROWN
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.data.transform(Matrix.Scale(S, 4)); o.data.update()
        if 'origin' in o: o['origin'] = [x * S for x in o['origin']]
for k in JJ: JJ[k] = JJ[k] * S
for k in ('shL', 'shR', 'hl', 'hr', 'eyes', 'nosep'): L[k] = L[k] * S
for k in ('handL', 'handR'): L[k] = L[k].copy(); L[k][0] = L[k][0] * S
for k in ('zc', 'zn', 'zw', 'hem', 'crotch', 'chz', 'cr', 'er', 'chem', 'zt'): L[k] = float(L[k]) * S
L['skull'] = L['skull'] * S
print('scale', round(S, 4), 'crown', round(CROWN, 3), '->', round(CROWN * S, 3))
BP = co(base)
# ---- bone layout (A-pose of the model)
def hand_frame(s_): F_ = L['handL' if s_ == 'L' else 'handR']; return [np.asarray(F_[i], float) for i in range(4)]
body = bpy.data.objects['Hazel_Body']; BOD = co(body)
def hand_coords(P, s_):
    w, Aa, Tt, Nn = hand_frame(s_); Q = (P - w) / S; return Q @ Aa, Q @ Tt, Q @ Nn
def hand_mask(P, s_):
    w = hand_frame(s_)[0]; a, t, n = hand_coords(P, s_); sx = 1 if s_ == 'L' else -1
    return (np.sign(P[:, 0]) == sx) & (np.linalg.norm(P - w, axis=1) < .17 * S) & (a > -.03) & (P[:, 2] > .55 * S)
DIG = {}
for s_ in 'LR':
    w, Aa, Tt, Nn = hand_frame(s_); m = hand_mask(BOD, s_); a, t, n = hand_coords(BOD, s_)
    fin = m & (a > .056) & (np.abs(t) < .03); thb = m & (t > .014) & (a < .06) & (a > 0)
    tip = a[fin].max(); p2 = w + S * (Aa * .036 + Tt * (.022 + .011 * .7)); far = BOD[thb][np.argmax(np.linalg.norm(BOD[thb] - p2, axis=1))]
    DIG[s_] = dict(tip=tip, thumb_tip=far); print('hand', s_, 'finger tip a', round(tip, 3), 'thumb tip', far.round(3))
# tail centre line: the tube's ring centres along its length
tl = bpy.data.objects['Hazel_Tail']; TP = co(tl); tax = TP.max(0) - TP.min(0)
tu = (TP[:, 1] - TP[:, 1].min()) / np.ptp(TP[:, 1]); TC = [TP[(tu >= a_) & (tu <= a_ + .12)].mean(0) for a_ in (0., .44, .88)]
# ears: the head outside the skull ellipsoid, above the eyes and behind the snout (the fur rule of stage 8)
sk = L['skull']
def ell(P): return np.sqrt((P[:, 0] / sk[0]) ** 2 + ((P[:, 1] - sk[3]) / sk[1]) ** 2 + ((P[:, 2] - sk[4]) / sk[2]) ** 2)
HP = co(hd); EYZ = float(L['eyes'][0][2]); EAR = (ell(HP) > 1.12) & (HP[:, 2] > EYZ) & (HP[:, 1] > -.14 * S)
EARB = {}
for s_, sx in (('L', 1), ('R', -1)):
    m = EAR & (np.sign(HP[:, 0]) == sx); e_ = ell(HP[m]); root = HP[m][e_ < np.percentile(e_, 8)].mean(0); tipv = HP[m][np.argmax(np.linalg.norm(HP[m] - root, axis=1))]
    EARB[s_] = (root, tipv)
# mouth: the dark inner walls of the mouth cut (stage 6 paints them through the head's colour attribute, read from the full head)
with bpy.data.libraries.load(os.path.abspath(STATIC)) as (df, dt): dt.objects = ['Hazel_Head']
hh = dt.objects[0]; sc.collection.objects.link(hh); HH = co(hh) * S; hc = np.zeros(len(HH) * 4); hh.data.color_attributes['fur'].data.foreach_get('color', hc); hc = hc.reshape(-1, 4)[:, :3]
MOUTH = HH[(hc.max(1) < .08) & (HH[:, 1] < -.15 * S) & (HH[:, 2] < 1.335 * S) & (HH[:, 1] > -.3 * S)]
bpy.data.objects.remove(hh)
MZ = np.polyfit(MOUTH[:, 1], MOUTH[:, 2], 1); MCX = np.abs(MOUTH[:, 0]).max(); MY0 = MOUTH[:, 1].max()
print('mouth line z = %.3f + %.3f y, corners x %.3f, back y %.3f' % (MZ[1], MZ[0], MCX, MY0))
eyes = {'L': np.asarray(L['eyes'][0]), 'R': np.asarray(L['eyes'][1])}
def gaze(s_): sx = 1 if s_ == 'L' else -1; g = np.array([sx * E('EYEOUT', .48), -.88, 0.]); return g / np.linalg.norm(g)
HJ = jp('head') + np.array([0, E('HEADJY', 0) * S, E('HEADJZ', 0) * S]); NB = jp('neck01')
V3 = lambda a: Vector([float(x) for x in a])
arm_data = bpy.data.armatures.new('Armature'); arm = bpy.data.objects.new('Armature', arm_data); sc.collection.objects.link(arm); arm_data.display_type = 'OCTAHEDRAL'
activate(arm); bpy.ops.object.mode_set(mode='EDIT'); eb = arm_data.edit_bones
def bone(name, h, t, parent=None, z=(0, -1, 0)):
    b = eb.new(name); b.head = V3(h); b.tail = V3(t); b.parent = eb[parent] if parent else None; b.use_connect = False; b.align_roll(V3(z)); return b
CROWNP = np.array([0, HJ[1], CROWN * S])
bone('Hips', jp('spine05'), jp('spine04', 'tail')); bone('Spine', jp('spine03'), jp('spine02', 'tail'), 'Hips'); bone('Chest', jp('spine01'), jp('spine01', 'tail'), 'Spine')
bone('Neck', NB, HJ, 'Chest'); bone('Head', HJ, CROWNP, 'Neck')
MP = np.array([0, MY0 + E('JAWBACK', .06) * S, np.polyval(MZ, MY0) + .01 * S]); CHIN = np.array([0, MOUTH[:, 1].min(), np.polyval(MZ, MOUTH[:, 1].min()) - .02 * S])
bone('Jaw', MP, CHIN, 'Head', (0, 0, -1))
for s_, sx in (('L', 1), ('R', -1)):
    k = s_
    bone(f'Shoulder.{k}', jp(f'clavicle.{k}'), jp(f'upperarm01.{k}'), 'Chest', (0, 0, 1))
    bone(f'UpperArm.{k}', jp(f'upperarm01.{k}'), jp(f'lowerarm01.{k}'), f'Shoulder.{k}', (0, 1, 0))
    w, Aa, Tt, Nn = hand_frame(k); bone(f'Forearm.{k}', jp(f'lowerarm01.{k}'), w, f'UpperArm.{k}', (0, 1, 0))
    kn = lambda a_: w + S * (Aa * a_ - Nn * .002)
    bone(f'Hand.{k}', w, kn(.062), f'Forearm.{k}', Nn)
    bone(f'Fingers1.{k}', kn(.062), kn(.081), f'Hand.{k}', Nn); bone(f'Fingers2.{k}', kn(.081), kn(.093), f'Fingers1.{k}', Nn); bone(f'Fingers3.{k}', kn(.093), kn(max(DIG[k]['tip'], .105)), f'Fingers2.{k}', Nn)
    p1 = w + S * (Aa * .026 + Tt * (.022 + .001 * .7)); p2 = w + S * (Aa * .036 + Tt * (.022 + .011 * .7)); hx = Aa * .6 + Tt * .8
    bone(f'Thumb1.{k}', p1, p2, f'Hand.{k}', np.cross(p2 - p1, hx)); bone(f'Thumb2.{k}', p2, DIG[k]['thumb_tip'], f'Thumb1.{k}', np.cross(DIG[k]['thumb_tip'] - p2, hx))
    hoof = L['hl' if k == 'L' else 'hr']; ank = jp(f'foot.{k}'); toe = np.array([hoof[0], -.115 * S, .02 * S])
    bone(f'UpLeg.{k}', jp(f'upperleg01.{k}'), jp(f'lowerleg01.{k}'), 'Hips', (0, 1, 0)); bone(f'LowLeg.{k}', jp(f'lowerleg01.{k}'), ank, f'UpLeg.{k}', (0, 1, 0))
    bone(f'Foot.{k}', ank, toe, f'LowLeg.{k}', (0, 0, -1))
    e0 = eyes[k]; bone(f'Lid.{k}', e0, e0 + gaze(k) * .03 * S, 'Head', (0, 0, 1))
    r0, t0 = EARB[k]; bone(f'Ear.{k}', r0, t0, 'Head', (0, -1, 0))
bone('Tail1', TC[0], TC[1], 'Hips', (0, 0, 1)); bone('Tail2', TC[1], TC[2], 'Tail1', (0, 0, 1))
GRIP = np.array(bpy.data.objects['Hazel_Bag']['origin']); PEAR = np.array(bpy.data.objects['Hazel_Fruit']['origin'])
bone('Bag', GRIP, GRIP - np.array([0, 0, .1 * S]), 'Hand.R', (0, 1, 0)); bone('Fruit', PEAR, PEAR + np.array([0, 0, .08 * S]), 'Hand.L', (0, 1, 0))
bpy.ops.object.mode_set(mode='OBJECT'); bones = [b.name for b in arm_data.bones]; BI = {b: i for i, b in enumerate(bones)}; NB_ = len(bones)
print('bones', len(bones))
# ---- weights
def mh2game(g):
    b = g.split('.')[0]; s_ = g.split('.')[1] if '.' in g else ''
    if b in ('root', 'pelvis', 'spine05', 'spine04'): return 'Hips'
    if b in ('spine03', 'spine02'): return 'Spine'
    if b in ('spine01', 'breast'): return 'Chest'
    if b.startswith('neck'): return 'Neck'
    if b in ('clavicle', 'shoulder01'): return 'Shoulder.' + s_
    if b.startswith('upperarm'): return 'UpperArm.' + s_
    if b.startswith('lowerarm'): return 'Forearm.' + s_
    if b == 'wrist' or b.startswith('metacarpal') or b.startswith('finger'): return 'Hand.' + s_
    if b.startswith('upperleg'): return 'UpLeg.' + s_
    if b.startswith('lowerleg'): return 'LowLeg.' + s_
    if b == 'foot' or b.startswith('toe'): return 'Foot.' + s_
    return 'Head'
WB = np.zeros((len(BP), NB_))
for g in base.vertex_groups:
    j = BI[mh2game(g.name)]
    for v in base.data.vertices:
        for x in v.groups:
            if x.group == g.index: WB[v.index, j] += x.weight
WB /= np.maximum(WB.sum(1, keepdims=True), 1e-9)
def nearest_w(P, srcP, srcW, k=4):
    d, i = cKDTree(srcP).query(P, k=k); w = 1 / np.maximum(d, 1e-5); w /= w.sum(1, keepdims=True); return (srcW[i] * w[:, :, None]).sum(1)
# the cloth parts were remeshed, their index attribute no longer names a body vertex: the body under them gives the weights
def from_body(o): return nearest_w(co(o), BP, WB, 6)
def put(o, W):
    o.vertex_groups.clear(); gs = [o.vertex_groups.new(name=b) for b in bones]
    for j in range(NB_):
        nz = np.where(W[:, j] > 1e-4)[0]
        for i in nz: gs[j].add([int(i)], float(W[i, j]), 'REPLACE')
def getw(o):
    W = np.zeros((len(o.data.vertices), NB_)); ix = {g.index: BI[g.name] for g in o.vertex_groups if g.name in BI}
    for v in o.data.vertices:
        for g in v.groups:
            if g.group in ix: W[v.index, ix[g.group]] = g.weight
    return W
def transfer(dst, src):
    activate(dst); dst.vertex_groups.clear(); m = dst.modifiers.new('dt', 'DATA_TRANSFER'); m.object = src; m.use_vert_data = True; m.data_types_verts = {'VGROUP_WEIGHTS'}
    m.vert_mapping = 'POLYINTERP_NEAREST'; m.layers_vgroup_select_src = 'ALL'; m.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.datalayout_transfer(modifier='dt'); bpy.ops.object.modifier_apply(modifier='dt'); return getw(dst)
def col(*names): return [BI[n] for n in names]
ARMB = lambda s_: col(f'UpperArm.{s_}', f'Forearm.{s_}', f'Hand.{s_}')
def no_arms(W, keep=None):
    """Arm bones' share moved onto the chest (cloth on the trunk does not follow the arms); keep: 0..1 how much stays."""
    W = W.copy(); k = 1 - (keep if keep is not None else np.zeros(len(W)))
    for s_ in 'LR':
        a = W[:, ARMB(s_)] * k[:, None]; W[:, ARMB(s_)] -= a; W[:, BI[f'Shoulder.{s_}']] += a.sum(1) * .3; W[:, BI['Chest']] += a.sum(1) * .7
    return W
def head_w(P, W):
    """Head and neck by two planes: chest to neck at the collar, neck to head through the head joint (tilted so the chin is head)."""
    nh = np.array([0, -E('HEADTILT', .7), 1.]); nh /= np.linalg.norm(nh); nn = np.array([0, -.25, 1.]); nn /= np.linalg.norm(nn)
    gh = ss(-E('HEADBL', .025) * S, E('HEADBL', .025) * S, (P - HJ) @ nh); zc = np.array([0, NB[1], E('NECKZ', 1.205) * S])
    gn = ss(-.03 * S, .03 * S, (P - zc) @ nn)
    W = W.copy(); W[:] = 0; W[:, BI['Head']] = gh; W[:, BI['Neck']] = (1 - gh) * gn; W[:, BI['Chest']] = (1 - gh) * (1 - gn); return W
def skirt_w(P, W, hem):
    """Skirt: from the hip line down a growing share follows the thigh of its own side, the rest the hips;
    the front follows more (a knee comes forward), the back less (it stays down over the seat)."""
    H = jp('upperleg01.L')[2] + .03 * S; v = np.clip((H - P[:, 2]) / (H - hem), 0, 1) ** E('SKIRTP', .8); side = ss(-E('SKIRTX', .06) * S, E('SKIRTX', .06) * S, P[:, 0])
    fr = ss(.03 * S, -.05 * S, P[:, 1] - jp('upperleg01.L')[1]); wl = (E('SKIRTKB', .5) + (E('SKIRTKF', .95) - E('SKIRTKB', .5)) * fr) * v; out = np.zeros_like(W); out[:, BI['UpLeg.L']] = wl * side; out[:, BI['UpLeg.R']] = wl * (1 - side); out[:, BI['Hips']] = 1 - wl
    k = ss(H + .02 * S, H - .03 * S, P[:, 2])[:, None]; return W * (1 - k) + out * k
WT = {}
# body: MakeHuman weights; modelled hands by the hand frame; below the ankle the foot; the neck under the collar as the head
base.vertex_groups.clear(); put(base, WB); W = transfer(body, base)
P = BOD
for s_ in 'LR':
    m = hand_mask(P, s_); a, t, n = hand_coords(P, s_); h = np.zeros((len(P), NB_))
    fo = 1 - ss(-.02, .008, a); h[:, BI[f'Forearm.{s_}']] = fo; rest = 1 - fo
    fin = (a > .05) & (np.abs(t) < .03); thb = (t > .014) & (a < .06) & (a > 0) & ~fin
    f1, f2, f3 = ss(.058, .066, a), ss(.078, .084, a), ss(.090, .096, a)
    for j, val in ((f'Hand.{s_}', 1 - f1), (f'Fingers1.{s_}', f1 - f2), (f'Fingers2.{s_}', f2 - f3), (f'Fingers3.{s_}', f3)): h[fin, BI[j]] = rest[fin] * val[fin]
    t1, t2 = ss(.022, .03, a), ss(.033, .039, a)
    for j, val in ((f'Hand.{s_}', 1 - t1), (f'Thumb1.{s_}', t1 - t2), (f'Thumb2.{s_}', t2)): h[thb, BI[j]] = rest[thb] * val[thb]
    pal = ~fin & ~thb; h[pal, BI[f'Hand.{s_}']] = rest[pal]
    W[m] = h[m]
for s_, sx in (('L', 1), ('R', -1)):
    az = jp(f'foot.{s_}')[2]; m = (np.sign(P[:, 0]) == sx) & (P[:, 2] < az + .04 * S); f = ss(az + .015 * S, az - .015 * S, P[:, 2])
    W[m] *= (1 - f[m])[:, None]; W[m, BI[f'Foot.{s_}']] += f[m]
nk = P[:, 2] > E('NECKCUT', 1.14) * S; W[nk] = head_w(P[nk], W[nk]); WT['Hazel_Body'] = W
# head: planes, then ears, jaw and lids carved out of the head's share
W = head_w(HP, np.zeros((len(HP), NB_)))
for s_, sx in (('L', 1), ('R', -1)):
    e = EAR & (np.sign(HP[:, 0]) == sx); f = ss(1.12, E('EARRAMP', 1.32), ell(HP)) * e; W[:, BI[f'Ear.{s_}']] = W[:, BI['Head']] * f; W[:, BI['Head']] *= 1 - f
low = HP[:, 2] < np.polyval(MZ, HP[:, 1]) - .0008 * S; inside = np.abs(HP[:, 0]) < MCX
jf = ss(MY0 + E('JAWRAMP', .05) * S, MY0 - .005 * S, HP[:, 1]) * np.where(inside, low, ss(MCX + .02 * S, MCX, np.abs(HP[:, 0])) * ss(np.polyval(MZ, HP[:, 1]), np.polyval(MZ, HP[:, 1]) - .015 * S, HP[:, 2]))
jf *= ss(1.235 * S, 1.26 * S, HP[:, 2]); W[:, BI['Jaw']] = W[:, BI['Head']] * jf; W[:, BI['Head']] *= 1 - jf
for g in hd.vertex_groups:
    s_ = g.name[-1].upper(); m = np.zeros(len(HP), bool)
    for v in hd.data.vertices:
        if any(x.group == g.index and x.weight > 0 for x in v.groups): m[v.index] = True
    W[m] = 0; W[m, BI[f'Lid.{s_}']] = 1
WT['Hazel_Head'] = W
# cloth: dress and cardigan from their full parts (body underneath, sleeve label), then onto the game meshes
cw = SRC['Hazel_Cardigan']; CP = co(cw); Wc = from_body(cw)
pf = iattr(cw, 'part'); vp = np.zeros(len(CP)); cnt = np.zeros(len(CP))
for p in cw.data.polygons:
    for v in p.vertices: vp[v] += pf[p.index]; cnt[v] += 1
vp = vp / np.maximum(cnt, 1)
SL = np.abs(vp) > .5; tree_sl = cKDTree(CP[SL])
for s_, sx in (('L', 1), ('R', -1)):
    m = SL & (np.sign(vp) == sx); sh, el, wr = jp(f'upperarm01.{s_}'), jp(f'lowerarm01.{s_}'), hand_frame(s_)[0]
    def seg(P_, a_, b_): d_ = b_ - a_; t = np.clip(((P_ - a_) @ d_) / (d_ @ d_), 0, 1); return t, np.linalg.norm(P_ - (a_ + t[:, None] * d_), axis=1)
    Q = CP[m]; tu, du = seg(Q, sh, el); tf, df = seg(Q, el, wr); along = np.where(du < df, tu * np.linalg.norm(el - sh), np.linalg.norm(el - sh) + tf * np.linalg.norm(wr - el))
    U = np.linalg.norm(el - sh); fe = ss(U - E('ELBOW', .035) * S, U + E('ELBOW', .035) * S, along); h = np.zeros((len(Q), NB_)); h[:, BI[f'UpperArm.{s_}']] = 1 - fe; h[:, BI[f'Forearm.{s_}']] = fe
    # the sleeve top keeps the trunk's weights where it meets the cardigan body
    top = (1 - ss(E('CAP0', .02) * S, E('CAP1', .09) * S, along * (du < df) + 1e3 * (du >= df)))[:, None]
    mh = Wc[m].copy(); keep = np.zeros(NB_, bool); keep[col(f'Shoulder.{s_}', f'UpperArm.{s_}', 'Chest', 'Spine', 'Neck')] = True; mh[:, ~keep] = 0; mh /= np.maximum(mh.sum(1, keepdims=True), 1e-9)
    Wc[m] = mh * top + h * (1 - top)
TR = ~SL; dsl = tree_sl.query(CP[TR])[0]; Wc[TR] = no_arms(Wc[TR], 1 - ss(.01 * S, .045 * S, dsl))
put(cw, Wc); WT['Hazel_Cardigan'] = transfer(bpy.data.objects['Hazel_Cardigan'], cw)
dw = SRC['Hazel_Dress']; DP = co(dw); Wd = no_arms(from_body(dw))
Wd = skirt_w(DP, Wd, L['hem']); put(dw, Wd); WT['Hazel_Dress'] = transfer(bpy.data.objects['Hazel_Dress'], dw)
# apron and towel: the nearest trunk cloth, the shared skirt blend below the hips
TRP = np.concatenate([CP[TR], DP]); TRW = np.concatenate([Wc[TR], Wd])
ap = bpy.data.objects['Hazel_Apron']; AP = co(ap); Wa = no_arms(nearest_w(AP, TRP, TRW)); Wa = skirt_w(AP, Wa, L['hem']); WT['Hazel_Apron'] = Wa
tw = bpy.data.objects['Hazel_Towel']; WT['Hazel_Towel'] = nearest_w(co(tw), AP, Wa, 8)
def smooth_w(P, W, r):
    """Weights averaged within r: layers lying on each other (pockets, bands, frills) move as one."""
    T_ = cKDTree(P); out = np.zeros_like(W)
    for i, nb in enumerate(T_.query_ball_point(P, r)): out[i] = W[nb].mean(0)
    return out
for n in ('Hazel_Cardigan', 'Hazel_Dress', 'Hazel_Apron'): WT[n] = smooth_w(co(bpy.data.objects[n]), WT[n], E('CLOTHSMOOTH', .012) * S)
WT['Hazel_Towel'] = nearest_w(co(tw), co(ap), WT['Hazel_Apron'], 8)
# rigid and small parts
def rigid(o, b): W = np.zeros((len(o.data.vertices), NB_)); W[:, BI[b]] = 1; return W
WT['Hazel_Bag'] = rigid(bpy.data.objects['Hazel_Bag'], 'Bag'); WT['Hazel_Fruit'] = rigid(bpy.data.objects['Hazel_Fruit'], 'Fruit')
WT['Hazel_Key'] = rigid(bpy.data.objects['Hazel_Key'], 'Chest'); WT['Hazel_Eyes'] = rigid(bpy.data.objects['Hazel_Eyes'], 'Head')
ho = bpy.data.objects['Hazel_Hooves']; Wh = np.zeros((len(ho.data.vertices), NB_)); Wh[co(ho)[:, 0] > 0, BI['Foot.L']] = 1; Wh[co(ho)[:, 0] <= 0, BI['Foot.R']] = 1; WT['Hazel_Hooves'] = Wh
TP = co(tl); u = (TP[:, 1] - TC[0][1]) / (TC[2][1] - TC[0][1]); Wt = np.zeros((len(TP), NB_)); a1 = ss(-.05, .12, u); a2 = ss(.38, .55, u)
Wt[:, BI['Hips']] = 1 - a1; Wt[:, BI['Tail1']] = a1 - a2; Wt[:, BI['Tail2']] = a2; WT['Hazel_Tail'] = Wt
# fur cards: each card (4 corners, root first) takes the weights of the skin under its root
fo_ = bpy.data.objects['Hazel_Fur']; FP = co(fo_); root = FP.reshape(-1, 4, 3)[:, :2].mean(1)
SP = np.concatenate([co(body), HP, TP]); SW = np.concatenate([WT['Hazel_Body'], WT['Hazel_Head'], WT['Hazel_Tail']])
cw_ = SW[cKDTree(SP).query(root)[1]]; WT['Hazel_Fur'] = np.repeat(cw_, 4, 0)
def setw(o, W):
    W = W.copy(); np.put_along_axis(W, np.argsort(W, axis=1)[:, :-4], 0, axis=1); s = W.sum(1, keepdims=True); W = np.where(s > 1e-6, W / np.maximum(s, 1e-9), 0); W[s[:, 0] <= 1e-6, BI['Chest']] = 1
    put(o, W)
    for m in list(o.modifiers): o.modifiers.remove(m)
    o.parent = arm; o.matrix_parent_inverse = arm.matrix_world.inverted(); am = o.modifiers.new('Armature', 'ARMATURE'); am.object = arm
for n, W in WT.items(): setw(bpy.data.objects[n], W)
for o in list(bpy.data.objects):
    if o.name.endswith('_w') or o.name == 'Hazel_Base': bpy.data.objects.remove(o)
for me in list(bpy.data.meshes):
    if not me.users: bpy.data.meshes.remove(me)
for o in bpy.data.objects:
    if o.type == 'MESH': o.data.name = o.name
print('weights', {n: len(W) for n, W in WT.items()})
# ---- the arms lowered to Fang's rest angle, then that pose is the rest pose
PB = arm.pose.bones
for p_ in PB: p_.rotation_mode = 'QUATERNION'
ARMDOWN = math.radians(E('ARMDOWN', 70.4))
for s_ in 'LR':
    b = arm_data.bones[f'UpperArm.{s_}']; d = (b.tail_local - b.head_local).normalized(); now = math.asin(-d.z); ax = Vector((d.x, d.y, 0)).normalized().cross(Vector((0, 0, 1)))
    R = Matrix.Rotation(-(ARMDOWN - now), 4, ax); h = b.head_local.copy(); PB[b.name].matrix = Matrix.Translation(h) @ R @ Matrix.Translation(-h) @ PB[b.name].matrix
    bpy.context.view_layer.update(); print('upper arm', s_, 'from', round(math.degrees(now), 1), 'to', round(math.degrees(ARMDOWN), 1), 'degrees below horizontal')
def plumb(name, d=Vector((0, 0, -1))):
    """A hanging thing (bone along its y axis) turned about its head to point along d."""
    M = PB[name].matrix.copy(); h = M.translation.copy(); R = M.col[1].xyz.normalized().rotation_difference(d).to_matrix().to_4x4()
    PB[name].matrix = Matrix.Translation(h) @ R @ Matrix.Translation(-h) @ M; bpy.context.view_layer.update()
plumb('Bag')                                                    # the bag still hangs straight down from the lowered hand
for o in bpy.data.objects:
    if o.type == 'MESH': activate(o); bpy.ops.object.modifier_apply(modifier='Armature')
activate(arm); bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode='OBJECT')
for o in bpy.data.objects:
    if o.type == 'MESH': am = o.modifiers.new('Armature', 'ARMATURE'); am.object = arm
for s_ in 'LR':
    for n in ('UpperArm', 'Forearm', 'Hand'):
        b = arm_data.bones[f'{n}.{s_}']; d = (b.tail_local - b.head_local).normalized(); print('rest', b.name, 'below horizontal', round(math.degrees(math.asin(-d.z)), 1))
sc.frame_set(0)
# ---- clips
ad = arm.animation_data or arm.animation_data_create(); ACT = {}
def use(act):
    ad.action = act
    if hasattr(ad, 'action_slot') and act is not None and len(act.slots): ad.action_slot = act.slots[0]
def grab(): return {p_.name: (np.array(p_.rotation_quaternion), np.array(p_.location)) for p_ in PB}
REST = {p_.name: (np.array([1., 0, 0, 0]), np.zeros(3)) for p_ in PB}
def write(name, poses):
    """poses: list of (frame, pose)."""
    act = bpy.data.actions.new(name); use(None); ad.action = act
    for f, P_ in poses:
        for p_ in PB:
            q, l = P_.get(p_.name, REST[p_.name]); p_.rotation_quaternion = Quaternion(q); p_.location = Vector(l)
        for p_ in PB:
            p_.keyframe_insert('rotation_quaternion', frame=f)
            if p_.name == 'Hips': p_.keyframe_insert('location', frame=f)
    tr = ad.nla_tracks.new(); tr.name = name; tr.strips.new(name, int(poses[0][0]), act); ACT[name] = act; use(None); print('clip', name, len(poses), 'frames')
def hinge(bname, ang, ref):
    """Local turn of a bone about its own x axis by ang (radians), signed so that ref(tail before, tail after) > 0 for ang > 0."""
    b = arm_data.bones[bname]; q = Quaternion((1, 0, 0), ang); t0 = b.tail_local - b.head_local; t1 = b.matrix_local.to_3x3() @ (q.to_matrix() @ (b.matrix_local.to_3x3().inverted() @ t0))
    if ref(t0, t1) < 0: q = Quaternion((1, 0, 0), -ang)
    return (np.array(q), np.zeros(3))
FIN = lambda s_: [f'{b}.{s_}' for b in ('Fingers1', 'Fingers2', 'Fingers3', 'Thumb1', 'Thumb2')]
def hand(s_, f, t):
    out = {}; pn = -arm_data.bones[f'Hand.{s_}'].matrix_local.col[2].xyz      # the palm side of the hand at rest
    for b, a in zip(FIN(s_)[:3], f): out[b] = hinge(b, a, lambda t0, t1: (t1 - t0).dot(pn))
    for b, a in zip(FIN(s_)[3:], t): out[b] = hinge(b, a, lambda t0, t1: (t1 - t0).dot(pn))
    return out
RELAX = lambda s_: hand(s_, (E('RLX1', .35), E('RLX2', .4), E('RLX3', .3)), (E('RLXT1', .25), E('RLXT2', .2)))
GRIPP = lambda s_: hand(s_, (E('GRP1', 1.15), E('GRP2', 1.05), E('GRP3', .8)), (E('GRPT1', .7), E('GRPT2', .55)))
CUP = lambda s_: hand(s_, (E('CUP1', .55), E('CUP2', .5), E('CUP3', .35)), (E('CUPT1', .45), E('CUPT2', .3)))
HOLD = {**RELAX('L'), **GRIPP('R')}
write('Hands_Grip', [(0, HOLD), (1, HOLD)]); write('Hands_Cup', [(0, {**CUP('L'), **GRIPP('R')}), (1, {**CUP('L'), **GRIPP('R')})])
def ease(t): t = min(1, max(0, t)); return t * t * (3 - 2 * t)
def lid(a): return {f'Lid.{s_}': hinge(f'Lid.{s_}', a, lambda t0, t1: t0.z - t1.z) for s_ in 'LR'}
BL = math.radians(E('BLINK', 88)); write('Blink', [(f, lid(BL * (ease(f / 3) if f <= 3 else 1 if f <= 4 else 1 - ease((f - 4) / 4)))) for f in range(9)])
def jaw(a): return {'Jaw': hinge('Jaw', a, lambda t0, t1: t0.z - t1.z)}
JA = math.radians(E('JAWOPEN', 9)); TK = [0, .9, .2, .65, 0, .8, .1, 0]
write('Talk', [(f, jaw(JA * np.interp(f, np.linspace(0, 24, len(TK)), TK))) for f in range(25)])
def ear(s_, a): return {f'Ear.{s_}': hinge(f'Ear.{s_}', a, lambda t0, t1: t1.y - t0.y)}
EF = math.radians(E('EARFLICK', 30)); FK = [0, 1, -.35, .15, 0]
write('Ear_Flick', [(f, {**ear('L', EF * np.interp(f, [0, 3, 6, 9, 13], FK)), **ear('R', .4 * EF * np.interp(f - 2, [0, 3, 6, 9, 13], FK))}) for f in range(14)])
# recorded movement through the movement library: one neutral clip + her body description (characters/hazel.json)
sys.path.insert(0, MOT); from retarget import retarget as _retarget
CH = json.load(open(CHAR)); FIX = os.path.join(os.path.dirname(os.path.abspath(OUT)), 'clips'); os.makedirs(FIX, exist_ok=True)
def clip_path(name):
    """A clip without the performer's body numbers (stand, leg, ...) gets them measured from its own frames, as clip.py does."""
    p = os.path.join(MOT, 'clips', name + '.npz'); d = dict(np.load(p, allow_pickle=True))
    if 'leg' in d: return p
    P_ = d['P']; J_ = list(d['joints']); ix = J_.index; fps = int(d['fps'])
    Lm = lambda a_, b_: float(np.median(np.linalg.norm(P_[:, ix(a_)] - P_[:, ix(b_)], axis=1)))
    ah = float(np.percentile(np.minimum(P_[:, ix('ankleL'), 2], P_[:, ix('ankleR'), 2]), 3)); leg = (Lm('hipL', 'kneeL') + Lm('kneeL', 'ankleL') + Lm('hipR', 'kneeR') + Lm('kneeR', 'ankleR')) / 2
    st = leg + ah + float(np.median(P_[:, ix('hips'), 2] - (P_[:, ix('hipL'), 2] + P_[:, ix('hipR'), 2]) / 2)); habit, pitch = [], []
    sv = P_[:, ix('hipL')] - P_[:, ix('hipR')]; ps = np.unwrap(np.arctan2(sv[:, 1], sv[:, 0]))
    for S_, sx in (('L', 1), ('R', -1)):
        fw = P_[:, ix('toe' + S_)] - P_[:, ix('ankle' + S_)]; flat = (P_[:, ix('ankle' + S_), 2] < ah + .015) & (np.linalg.norm(np.gradient(P_[:, ix('ankle' + S_)], axis=0), axis=1) * fps < .15)
        if flat.sum() < 5: flat[:] = True
        lc = np.arctan2(fw[:, 1], fw[:, 0]) - ps + np.pi / 2; lc = (lc + np.pi) % (2 * np.pi) - np.pi; habit.append(float(np.median(lc[flat]) * sx)); pitch.append(float(np.median(np.arctan2(-fw[flat, 2], np.linalg.norm(fw[flat, :2], axis=1)))))
    d.update(stand=st, ankle_h=ah, leg=leg, half=Lm('hipL', 'hipR') / 2, toe_out=habit, foot_pitch=float(np.mean(pitch))); q = os.path.join(FIX, name + '.npz'); np.savez_compressed(q, **d)
    print('body numbers measured for', name, {k: round(float(np.mean(d[k])), 3) for k in ('stand', 'ankle_h', 'leg', 'half')}); return q
INFO = {}
# the skirt's reach around the hips at rest (dress, apron, towel), by height: the bag swings outside it
_Q = np.concatenate([co(bpy.data.objects[n]) for n in ('Hazel_Dress', 'Hazel_Apron', 'Hazel_Towel')]); RH0 = Vector((0, float(jp('upperleg01.L')[1]), 0)); HR0 = arm_data.bones['Hips'].head_local.copy()
_z = np.linspace(_Q[:, 2].min(), _Q[:, 2].max(), 40); _r = np.linalg.norm(_Q[:, :2] - np.array(RH0[:2]), axis=1); _t = np.arctan2(_Q[:, 1] - RH0.y, _Q[:, 0])
_a = np.linspace(-np.pi, np.pi, 25)[:-1]; _da = np.abs((_t[:, None] - _a[None] + np.pi) % (2 * np.pi) - np.pi) < .3
SKR = np.array([[_r[(np.abs(_Q[:, 2] - z) < .02 * S) & _da[:, j]].max(initial=0) for j in range(len(_a))] for z in _z])
def skirt_r(r_, z):
    j = int(round((math.atan2(r_.y, r_.x) + np.pi) / (2 * np.pi) * 24)) % 24; return np.interp(z, _z, SKR[:, j])
def setpose(P_):
    for p_ in PB:
        q, l = P_.get(p_.name, REST[p_.name]); p_.rotation_quaternion = Quaternion(q); p_.location = Vector(l)
    bpy.context.view_layer.update()
def swing(poses, loop, fps=30):
    """The bag on its handles as a damped pendulum under the gripping hand (the clip's frames; a cycle is run twice to settle)."""
    piv, hip = [], []
    for P_ in poses: setpose(P_); piv.append(PB['Bag'].head.copy()); hip.append((PB['Hips'].head.copy(), (PB['Hips'].matrix.to_3x3() @ arm_data.bones['Hips'].matrix_local.to_3x3().inverted()).inverted()))
    ln = arm_data.bones['Bag'].length * E('BAGLEN', 1.4); g = Vector((0, 0, -9.81)); n_ = 4; dt = 1 / (fps * n_); damp = E('BAGDAMP', .9); mx = math.radians(E('BAGMAX', 35))
    bob = piv[0] + Vector((0, 0, -ln)); prev = bob.copy(); dirs = [None] * len(poses)
    for pas in range(2 if loop else 1):
        for i in range(len(poses)):
            a_, b_ = piv[i - 1] if i else piv[0], piv[i]
            for k in range(1, n_ + 1):
                pv = a_.lerp(b_, k / n_); v = (bob - prev) * damp; prev = bob.copy(); bob = bob + v + g * dt * dt
                d = (bob - pv).normalized(); ang = d.angle(Vector((0, 0, -1)))
                if ang > mx: d = Vector((0, 0, -1)).slerp(d, mx / ang).normalized()
                bob = pv + d * ln; hp_, hr_ = hip[i]; q_ = hr_ @ (bob - hp_) + HR0; r_ = Vector((q_.x - RH0.x, q_.y - RH0.y, 0)); need = skirt_r(r_, q_.z) + E('BAGM', .07) * S
                if r_.length < need:                    # not into the skirt: out to its reach, in the hips' own frame
                    q_ = q_ + r_.normalized() * (need - r_.length); bob = hp_ + hr_.inverted() @ (q_ - HR0); bob = pv + (bob - pv).normalized() * ln
            dirs[i] = d.copy()
    out = []
    for P_, d in zip(poses, dirs):
        setpose(P_); plumb('Bag', d); out.append({**P_, 'Bag': (np.array(PB['Bag'].rotation_quaternion), np.zeros(3))})
    return out
def lib(clipname, stride=1., drop=.015):
    poses, info = _retarget(arm, CH, clip_path(clipname), stride, drop); INFO[clipname] = {k: v for k, v in info.items() if k not in ('ankles', 'planted')}
    poses = swing([{**p, **HOLD} for p in poses], bool(info.get('loop')))
    return list(enumerate(poses))
write('Idle', lib('lady_idle'))
write('Walk_Cycle', lib('lady_walk', E('WALKGAIN', 1.)))
for m in ('lady_talk_a', 'lady_talk_b', 'lady_call', 'lady_handover', 'lady_startle', 'lady_guarded', 'lady_tug', 'lady_offer', 'lady_reach_after'):
    write('Move_' + m.title(), lib(m))
use(None)
for p_ in PB: p_.rotation_quaternion = Quaternion(); p_.location = Vector()
sc.frame_set(0)
json.dump({k: {a: (round(b, 4) if isinstance(b, float) else b) for a, b in v.items()} for k, v in INFO.items()}, open(os.path.splitext(os.path.abspath(OUT))[0] + '.motion.json', 'w'), indent=1)
# ---- the game shows every rig mirrored in x: the name tag's lettering is mirrored here so that it reads HAZEL there
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def parts_of(o):
    me = o.data; ed = np.array([e.vertices[:] for e in me.edges]); return connected_components(coo_matrix((np.ones(len(ed)), (ed[:, 0], ed[:, 1])), shape=(len(me.vertices),) * 2), directed=False)[1]
ap = bpy.data.objects['Hazel_Apron']; me = ap.data; AP = co(ap); lab = parts_of(ap)
uv = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
lv = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', lv)
box = {c: (AP[lab == c].min(0), AP[lab == c].max(0)) for c in np.unique(lab)}
board = [c for c, (lo, hi) in box.items() if .09 * S < hi[0] - lo[0] < .14 * S and .03 * S < hi[2] - lo[2] < .055 * S and abs(lo[0] + hi[0]) < .02 * S]
assert len(board) == 1, board
lo, hi = box[board[0]]; cx = (lo[0] + hi[0]) / 2
front = [p for p in me.polygons if lab[p.vertices[0]] == board[0] and p.normal.y < -.8]; fl = np.array([i for p in front for i in p.loop_indices])
X = np.c_[AP[lv[fl]][:, [0, 2]], np.ones(len(fl))]; C, *_ = np.linalg.lstsq(X, uv[fl], rcond=None); err = np.abs(X @ C - uv[fl]).max()
assert err < 1e-3, err                                             # the board's face is one flat island
ink = []; th = hi[2] - lo[2]
for c, (l_, h_) in box.items():                                    # every piece of the raised letters (caps and walls) takes the board's
    if c == board[0] or l_[0] < lo[0] or h_[0] > hi[0] or l_[2] < lo[2] + .15 * th or h_[2] > hi[2] - .15 * th or l_[1] < lo[1] - .006 * S: continue
    ink.append(np.array([i for p in me.polygons if lab[p.vertices[0]] == c for i in p.loop_indices]))   # picture straight through
ml = np.concatenate([fl] + ink); Q = AP[lv[ml]]
uv[ml] = np.c_[2 * cx - Q[:, 0], Q[:, 2], np.ones(len(ml))] @ C; me.uv_layers.active.data.foreach_set('uv', uv.ravel())
cn = np.array([n.vector[:] for n in me.corner_normals]); cn[np.concatenate(ink)] = np.mean([p.normal[:] for p in front], 0)
me.normals_split_custom_set(cn.tolist())                           # and shades as the board does, so the relief keeps no letters of its own
print('name tag: board face', len(front), 'faces, letter pieces', len(ink), 'mirrored in the picture (fit', '%.1e' % err, ')')
# ---- fur cards coloured through their picture: a palette of tinted tufts, each card on the tile nearest its colour, so the
# card colour is in the texture as on every other part (a material's own glow, emissive from its map, then keeps that colour)
from PIL import Image as _I
fo_ = bpy.data.objects['Hazel_Fur']; fme = fo_.data; nc = len(fme.vertices) // 4
fc = np.zeros(len(fme.vertices) * 4); fme.color_attributes['fur'].data.foreach_get('color', fc); fc = fc.reshape(nc, 4, 4)[:, :, :3].mean(1)
to_s = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, None) ** (1 / 2.4) - .055); to_l = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
from scipy.cluster.vq import kmeans2
NT = int(E('FURTILES', 8)); pal, ci = kmeans2(to_s(np.clip(fc, 0, 1)), NT * NT, seed=7, minit='++')
print('fur palette', NT * NT, 'colours, mean error (sRGB)', round(float(np.abs(pal[ci] - to_s(np.clip(fc, 0, 1))).mean()), 4))
tf = os.path.join(os.path.dirname(os.path.abspath(OUT)), 'game_tex', 'hazel_fur.png'); tu = _I.open(tf).convert('RGBA'); TW, TH = int(E('FURTW', 64)), int(E('FURTH', 128))
tu = np.asarray(tu.resize((TW, TH), _I.LANCZOS)).astype(np.float32) / 255; atlas = np.zeros((TH * NT, TW * NT, 4), np.float32)
for k in range(NT * NT):
    r_, c_ = divmod(k, NT); y0 = (NT - 1 - r_) * TH                 # tile k: column c_, row r_ counted from the bottom (UV v up)
    atlas[y0:y0 + TH, c_ * TW:(c_ + 1) * TW, :3] = to_s(to_l(tu[..., :3]) * to_l(np.clip(pal[k], 0, 1))); atlas[y0:y0 + TH, c_ * TW:(c_ + 1) * TW, 3] = tu[..., 3]
af = os.path.join(os.path.dirname(os.path.abspath(OUT)), 'game_tex', 'hazel_fur_atlas.png'); _I.fromarray((atlas * 255).round().astype(np.uint8)).save(af, optimize=True)
fu = np.zeros(len(fme.loops) * 2); fme.uv_layers.active.data.foreach_get('uv', fu); fu = fu.reshape(-1, 2)
fv = np.zeros(len(fme.loops), np.int64); fme.loops.foreach_get('vertex_index', fv); kk = ci[fv // 4]; e_ = .5 / np.array([TW, TH])
fu = (np.c_[kk % NT, kk // NT] + e_ + fu * (1 - 2 * e_)) / NT; fme.uv_layers.active.data.foreach_set('uv', fu.ravel())
fme.color_attributes.remove(fme.color_attributes['fur'])
fm = fo_.active_material; nt = fm.node_tree; ti = next(n for n in nt.nodes if n.type == 'TEX_IMAGE'); ti.image = bpy.data.images.load(af); ti.image.pack()
for n in [n for n in nt.nodes if n.type in ('VERTEX_COLOR', 'MIX')]: nt.nodes.remove(n)
nt.links.new(ti.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
# ---- save and export as Fang's GLB
for im in bpy.data.images:                                    # normal maps as JPEG too (size)
    if im.name.endswith('_nrm'):
        if im.packed_file: im.unpack(method='WRITE_LOCAL')
        p_ = bpy.path.abspath(im.filepath_raw)
        if p_.endswith('.png'):
            from PIL import Image as _I
            a_ = np.asarray(_I.open(p_).convert('RGB')).astype(np.float32) / 255; n_ = a_ * 2 - 1
            bad = n_[..., 2] < E('NRMZ', .3); n_[bad] = (0, 0, 1)           # texels the bake turned away from the surface: flat (they light black)
            print('normal map', os.path.basename(p_), 'flattened', round(float(bad.mean()) * 100, 2), '%')
            j_ = p_[:-4] + '.jpg'; _I.fromarray(((n_ + 1) / 2 * 255).round().astype(np.uint8)).save(j_, quality=int(E('NRMQ', 85))); im.filepath = j_; im.filepath_raw = j_; im.file_format = 'JPEG'; im.reload(); im.pack()
for o in list(bpy.data.objects):
    if o.type not in ('MESH', 'ARMATURE'): bpy.data.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, 'actions', len(bpy.data.actions))
GLB = os.path.abspath(OUT)[:-6] + '.glb'
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_optimize_animation_size=True,
                          export_image_format='AUTO', export_morph=False, export_skins=True, export_yup=True, export_apply=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
# small fix in the GLB header: fur cards are cut-out, two-sided
d = open(GLB, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); rest = d[20 + n:]
for m in j['materials']:
    if m['name'] == 'hazel_fur': m['alphaMode'] = 'MASK'; m['alphaCutoff'] = E('CUT', .35); m['doubleSided'] = True
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(GLB, 'wb').write(d[:8] + struct.pack('<I', 12 + 8 + len(js) + len(rest)) + struct.pack('<I', len(js)) + b'JSON' + js + rest)
print('glb', GLB, round(os.path.getsize(GLB) / 1e6, 2), 'MB', 'clips', len(j.get('animations', [])), 'joints', len(j['skins'][0]['joints']), [m['name'] for m in j['meshes']])
