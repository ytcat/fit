"""The jacket comes off: d3_jacket.py -- in.blend out.blend
Adds a second, loose copy of the jacket on its own bones (children of the body bones, so untouched it sits exactly like the worn one) and keys those
bones through Move_Jacket_Throw: the left sleeve slides down the left arm and drops behind him, the jacket slides down the right arm into the right
hand, he throws it down, it falls and lies flat. The body movement itself is the recorded one (tools/motion clips jacket_off + throw_down)."""
import bpy, sys, os, math, json, struct, numpy as np
from mathutils import Matrix, Vector, Quaternion
A = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = A[0], A[1]; E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(SRC)); sc = bpy.context.scene; O = bpy.data.objects
arm = [o for o in sc.objects if o.type == 'ARMATURE'][0]; ad = arm.animation_data
ACTION = 'Move_Jacket_Throw'; act = bpy.data.actions[ACTION]; f0, f1 = (int(x) for x in act.frame_range)
SHEET = ['Hips', 'Spine', 'Chest', 'Neck', 'Shoulder.L', 'Shoulder.R']; SLEEVE = ['UpperArm.L', 'Forearm.L', 'UpperArm.R', 'Forearm.R']; FRONT = ['Front.L', 'Front.R']
# ---- bones
bpy.context.view_layer.objects.active = arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); eb = arm.data.edit_bones
for n in SHEET + FRONT:
    par = eb[n] if n in eb else eb['Chest']; b = eb.new('Jk' + n); b.head = par.head; b.tail = par.head + Vector((0, 0, .1)); b.roll = 0; b.parent = par; b.use_connect = False
for n in SLEEVE:
    par = eb[n]; b = eb.new('Jk' + n); b.head = par.head; b.tail = par.tail; b.roll = par.roll; b.parent = par; b.use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')
PB = arm.pose.bones; RB = {b.name: b.matrix_local.copy() for b in arm.data.bones}
for n in SHEET + FRONT + SLEEVE: PB['Jk' + n].rotation_mode = 'QUATERNION'
# ---- the loose jacket: the same mesh, bound to the new bones; the front panels get their own bone (they swing open)
bpy.ops.object.select_all(action='DESELECT')
def dup(o): n = o.copy(); n.data = o.data.copy(); sc.collection.objects.link(n); return n
j = dup(O['Wolf_Jacket']); m = dup(O['Wolf_JacketMetal']); j.select_set(True); m.select_set(True); bpy.context.view_layer.objects.active = j; bpy.ops.object.join(); j.name = 'Wolf_JacketLoose'; j.data.name = 'Wolf_JacketLoose'
for g in list(j.vertex_groups):
    if g.name in SHEET + SLEEVE: g.name = 'Jk' + g.name
    else: j.vertex_groups.remove(g)
gi = {g.name: g.index for g in j.vertex_groups}; gf = {s: j.vertex_groups.new(name='JkFront.' + s) for s in 'LR'}
sm = lambda t: (lambda u: u * u * (3 - 2 * u))(min(1., max(0., t)))
FY0, FY1 = E('FY0', .0), E('FY1', .09); sheet_i = {gi['Jk' + n] for n in SHEET}
for v in j.data.vertices:
    wf = sm((FY1 - v.co.y) / (FY1 - FY0)); tot = 0.
    if wf <= 0: continue
    for g in v.groups:
        if g.group in sheet_i: tot += g.weight * wf; g.weight *= (1 - wf)
    if tot > 0: gf['L' if v.co.x > 0 else 'R'].add([v.index], tot, 'REPLACE')
# ---- the movement
for t in list(ad.nla_tracks): t.mute = True
ad.action = act
if len(act.slots): ad.action_slot = act.slots[0]
DOWN = Vector((0, 0, -1)); UP = Vector((0, 0, 1)); FPS = 30.
S0 = {s: RB['UpperArm.' + s].translation.copy() for s in 'LR'}; E0 = {s: RB['Forearm.' + s].translation.copy() for s in 'LR'}; W0 = {s: RB['Hand.' + s].translation.copy() for s in 'LR'}
LUP = (E0['L'] - S0['L']).length; LFO = (W0['L'] - E0['L']).length; LARM = LUP + LFO; LH = E('LH', .09); WID = (S0['L'] - S0['R']).length; AR0 = S0['R']
UB = {'UpperArm': LUP / 2, 'Forearm': LUP + LFO / 2}
def pos0(s, u): return S0[s] + (E0[s] - S0[s]).normalized() * u if u < LUP else E0[s] + (W0[s] - E0[s]).normalized() * (u - LUP)
T4 = Matrix.Translation
def body(): return {n: PB[n].matrix.copy() for n in SHEET + ['UpperArm.L', 'Forearm.L', 'Hand.L', 'UpperArm.R', 'Forearm.R', 'Hand.R']}
def chain(P, s, u):
    """A place on his arm, u metres from the shoulder (past the wrist: through the fist, then hanging), and how a sleeve piece is turned there."""
    S = P['UpperArm.' + s].translation; El = P['Forearm.' + s].translation; Wr = P['Hand.' + s].translation; hd = P['Hand.' + s].col[1].to_3d().normalized()
    qU = (P['UpperArm.' + s] @ RB['UpperArm.' + s].inverted()).to_quaternion(); qF = (P['Forearm.' + s] @ RB['Forearm.' + s].inverted()).to_quaternion()
    q = qU.slerp(qF, sm((u - LUP + .05) / .1))
    if u < LUP: p = S + (El - S).normalized() * u
    elif u < LARM: p = El + (Wr - El).normalized() * (u - LUP)
    else:
        e = u - LARM; p = Wr + hd * min(e, LH) + DOWN * max(0., e - LH); fd = (Wr - El).normalized(); q = fd.rotation_difference(fd.lerp(DOWN, sm(e / .12)).normalized()) @ q
    return p, q
def mix(M1, M2, k):
    if k <= 0: return M1
    if k >= 1: return M2
    l1, q1, s1 = M1.decompose(); l2, q2, s2 = M2.decompose(); return Matrix.LocRotScale(l1.lerp(l2, k), q1.slerp(q2, k), s1.lerp(s2, k))
ramp = lambda f, a, b: sm((f - a) / (b - a))
# when what happens (frames of the clip, 30 a second)
OPEN_L = (E('OL0', 28), E('OL1', 42)); SLIDE_L = (E('SL0', 32), E('SL1', 47)); FREE_L = E('FL', 47); OPEN_R = (E('OR0', 58), E('OR1', 70)); SLIDE_R = (E('SR0', 63), E('SR1', 84))
SHEETK = (E('SK0', 28), E('SK1', 40)); HANG = (E('HG0', 40), E('HG1', 60)); LIMP = (E('LP0', 78), E('LP1', 92)); REL = int(E('REL', 110)); TH = math.radians(E('THETA', 55)); HX, HY = E('HX', .26), E('HY', .1)
YB = max(v.co.y for v in j.data.vertices if any(g.group in sheet_i and g.weight > .3 for g in v.groups)); PV = Vector((AR0.x, YB, AR0.z)); BK, OUTK, THIN = E('BK', .22), E('OUTK', .16), E('THIN', .62); print('jacket back y', round(YB, 3))
frames = list(range(f0, f1 + 1)); BODY = []
for f in frames: sc.frame_set(f); BODY.append(body())
# pass 1: where the two armholes are (right one first: the jacket hangs on it)
ARw = []; grip = LARM + E('GRIP', .05)
for i, f in enumerate(frames):
    P = BODY[i]; ARw.append(chain(P, 'R', ramp(f, *SLIDE_R) * grip)[0] if f <= REL else None)
p_r = ARw[REL - f0]; v_r = (ARw[REL - f0] - ARw[REL - f0 - 2]) * (FPS / 2) * E('VREL', .8); G = 9.8; land = None; ZF = E('ZF', .07)
for i, f in enumerate(frames):
    if f <= REL: continue
    t = (f - REL) / FPS; p = p_r + v_r * t + DOWN * (.5 * G * t * t)
    if land is None and p.z <= E('ZL', .16): land = f; pl = p.copy()
    if land is not None: k = ramp(f, land, land + 3); p = Vector((pl.x + v_r.x * .02 * k, pl.y + v_r.y * .02 * k, pl.z + (ZF - pl.z) * k))
    ARw[i] = p
print('release frame', REL, 'at', [round(x, 2) for x in p_r], 'speed', [round(x, 2) for x in v_r], 'lands frame', land, 'at', [round(x, 2) for x in ARw[-1]])
acc = [Vector()] * len(frames)
for i in range(1, len(frames) - 1): acc[i] = (ARw[i + 1] - ARw[i] * 2 + ARw[i - 1]) * FPS * FPS
e = None; ev = Vector(); prevN = Vector((0, 1, 0)); prevq = {}; KEYS = []; Rland = None
for i, f in enumerate(frames):
    P = BODY[i]; D = {n: P[n] @ RB[n].inverted() for n in P}; ar = ARw[i]; flying = f > REL
    dL = ramp(f, *SLIDE_L) * (LARM + .12)
    ax = P['Hips'].translation; outv = Vector((ar.x - ax.x, ar.y - ax.y, 0)); backv = (D['Chest'].to_3x3() @ Vector((0, 1, 0))); backv.z = 0; backv.normalize(); rightv = (D['Chest'].to_3x3() @ Vector((-1, 0, 0))); rightv.z = 0; rightv.normalize()
    side = max(0., E('RAD', .36) - Vector((ar.x - ax.x, ar.y - ax.y, 0)).dot(rightv)); outv = (rightv + backv * .3).normalized()   # it hangs at his right side, a little behind: never in front of him or through him
    kfree = ramp(f, FREE_L + 1, FREE_L + 14); gone = 1 - (ramp(f, REL - 2, REL + 3) if f > REL - 2 else 0.)
    if f < FREE_L: al = chain(P, 'L', dL)[0]; e = (al - ar).normalized(); ev = Vector()
    else:                                                                       # the free side hangs from the held side and swings with it
        a_ = acc[i] if not flying else Vector(); tgt = (DOWN * G - a_ * E('SWING', .5)) + (outv * (G * E('OUTG', .3)) if not flying else Vector()); tgt = tgt.normalized() if tgt.length > 1e-6 else DOWN
        if land is not None and f >= land: tgt = Vector((e.x, e.y, 0)).normalized()                     # on the ground: lies along the ground
        ev = ev * (1 - E('PDAMP', .3)) + (tgt - e) * E('PK', .1); e = (e + ev).normalized(); al = ar + e * WID
    x = (al - ar).normalized(); cd = (D['Chest'].to_3x3() @ DOWN).normalized(); dn = cd.lerp(DOWN, ramp(f, *HANG)).normalized(); ns = x.cross(dn); s_ = ns.length
    n_ = (ns.normalized() * s_ + prevN * (1 - s_)) if s_ > 1e-4 else prevN.copy()
    if land is not None and f >= land - 2: n_ = n_.lerp(-UP if E('FACEUP', 1) else UP, ramp(f, land - 2, land + 3))
    if kfree > 0 and not (land is not None and f >= land - 2): n_ = n_.lerp(outv, kfree * gone + (1 - gone) * 0)
    n_ = (n_ - x * n_.dot(x)).normalized(); prevN = n_; up = x.cross(n_); Rf = Matrix((x, n_, up)).transposed()
    limp = ramp(f, *LIMP); flat = ramp(f, land - 1, land + 4) if land is not None else 0.
    thin = ramp(f, SHEETK[0] + 4, FREE_L + 8); Sv = Vector((1 - .2 * limp + .2 * flat, 1 - THIN * thin - .1 * flat, 1)); S4 = Matrix.Diagonal(Sv).to_4x4(); R4 = Rf.to_4x4()
    ars = ar + (backv * (BK * ramp(f, *SHEETK) * (1 - kfree)) + (outv * OUTK + rightv * side) * kfree) * gone   # off his back, then clear of his side: the jacket never passes through him
    Dsheet = T4(ars) @ R4 @ T4(PV - AR0) @ S4 @ T4(-PV); k = ramp(f, *SHEETK); tg = {}
    for n in SHEET: tg[n] = mix(D[n] @ RB['Jk' + n], Dsheet @ RB['Jk' + n], k)
    for s, sg, win in (('L', 1, OPEN_L), ('R', -1, OPEN_R)):
        th = sg * TH * ramp(f, *win) * (1 - .75 * flat) * (1 - .5 * limp * (s == 'R')); h = Vector((sg * HX, HY, 0)); hs = (PV - AR0) + Vector(((h.x - PV.x) * Sv.x, (h.y - PV.y) * Sv.y, (h.z - PV.z) * Sv.z))
        Df = T4(ars) @ R4 @ T4(hs) @ Matrix.Rotation(th, 4, 'Z') @ S4 @ T4(-h); tg['Front.' + s] = mix(D['Chest'] @ RB['JkFront.' + s], Df @ RB['JkFront.' + s], k)
    for s in 'LR':
        d = dL if s == 'L' else ramp(f, *SLIDE_R) * grip; loose = ramp(f, FREE_L - 2, FREE_L + 5) if s == 'L' else (ramp(f, REL, REL + 3) if flying else 0.)
        arm_hole = (al if s == 'L' else ar) + (ars - ar); rd = (E0[s] - S0[s]).normalized()
        for bn in ('UpperArm', 'Forearm'):
            ub = UB[bn]; p, q = chain(P, s, ub + d); M1 = T4(p) @ q.to_matrix().to_4x4() @ T4(-pos0(s, ub)) @ RB['Jk' + bn + '.' + s]
            if loose > 0:                                                       # off the arm: the sleeve dangles from its armhole
                hang_d = DOWN if not (land is not None and f >= land - 1) else (Rf @ rd - UP * (Rf @ rd).dot(UP)).normalized()
                qd = (Rf @ rd).rotation_difference(hang_d) @ Rf.to_quaternion(); pd = arm_hole + hang_d * ub
                if land is not None and f >= land - 1: pd.z = max(pd.z, ZF * .6) if flat < 1 else ZF * .6
                M2 = T4(pd) @ qd.to_matrix().to_4x4() @ Matrix.Diagonal(Vector((1, 1 - .5 * flat, 1))).to_4x4() @ T4(-pos0(s, ub)) @ RB['Jk' + bn + '.' + s]; M1 = mix(M1, M2, loose)
            tg[bn + '.' + s] = M1
    KEYS.append(tg)
# pass 2: key the bones
for i, f in enumerate(frames):
    sc.frame_set(f)
    for n, M in KEYS[i].items():
        pb = PB['Jk' + n]; pb.matrix = M; q = pb.rotation_quaternion.copy()
        if n in prevq and prevq[n].dot(q) < 0: q.negate(); pb.rotation_quaternion = q
        prevq[n] = q
        for path in ('location', 'rotation_quaternion', 'scale'): pb.keyframe_insert(path, frame=f)
print('keyed', len(frames), 'frames', len(KEYS[0]), 'bones; arm', round(LUP, 3), round(LFO, 3), 'shoulders apart', round(WID, 3))
json.dump({'action': ACTION, 'frames': len(frames), 'release': REL, 'land': land, 'landed_at': [round(x, 3) for x in ARw[-1]], 'free_left': FREE_L}, open(os.path.abspath(OUT)[:-6] + '.jacket.json', 'w'))
ad.action = None
for pb in PB:
    pb.location = Vector(); pb.rotation_quaternion = Quaternion(); pb.scale = Vector((1, 1, 1))
sc.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT)
if os.environ.get('NOGLB'): sys.exit(0)
GLB = os.path.abspath(OUT)[:-6] + '.glb'
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_optimize_animation_size=True,
                          export_image_format='AUTO', export_morph=False, export_skins=True, export_yup=True, export_apply=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
d = open(GLB, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; jn = json.loads(d[20:20 + n]); rest = d[20 + n:]
for m_ in jn['materials']:
    if m_['name'] == 'wolf_fur': m_['alphaMode'] = 'MASK'; m_['alphaCutoff'] = E('CUT', .35); m_['doubleSided'] = True
js = json.dumps(jn, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(GLB, 'wb').write(d[:8] + struct.pack('<I', 12 + 8 + len(js) + len(rest)) + struct.pack('<I', len(js)) + b'JSON' + js + rest)
print('glb', GLB, round(os.path.getsize(GLB) / 1e6, 2), 'MB', 'clips', len(jn.get('animations', [])), 'joints', len(jn['skins'][0]['joints']))
