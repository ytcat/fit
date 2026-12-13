"""Put a neutral movement clip on a character.  Runs in Blender.
  as a tool:    python3 retarget.py -- character.blend character.json out.blend clip.npz[:ActionName[:stride[:drop]]] ...
  as a module:  from retarget import retarget;  poses, info = retarget(armature_object, character_dict, 'clip.npz', stride=1, drop=.015)
The clip holds only joint positions of the performer. The character file names the bones and gives the few numbers that make the body different
(foot spacing, sole outline, how far the toes turn out, how far the arms must stay off the chest). Pelvis, chest and feet take their turn from
the performer, arms take their direction, legs are solved so the ankle follows the performer's ankle path scaled to the character's leg length."""
import bpy, numpy as np, math, json, sys, os
from mathutils import Vector, Matrix, Quaternion
from scipy.spatial.transform import Rotation as Rr, Slerp

def _fr(d, n):
    d = d.normalized(); n = (n - d * n.dot(d)).normalized(); return Matrix((d, n, d.cross(n))).transposed()
def _body(side, up):        # columns: side, front (-y when standing), up
    s = np.asarray(side, float); s /= np.linalg.norm(s); u = np.asarray(up, float); u = u - s * (u @ s); u /= np.linalg.norm(u); return np.stack([s, np.cross(s, u), u], 1)
def _half(D):               # half of a turn
    return Rr.from_rotvec(Rr.from_matrix(D).as_rotvec() * .5).as_matrix()

def retarget(arm, ch, path, stride=1., drop=.015, verbose=True):
    d = np.load(path, allow_pickle=True); P = d['P'].astype(float); H = d['H']; J = list(d['joints']); ix = J.index; R0 = d['rest'].astype(float); loop = bool(d['loop']); n = len(P)
    BL = arm.data.bones; PB = arm.pose.bones; B = ch['bones']; nm = lambda key, s_='': B[key].replace('{s}', s_); M3 = lambda b: BL[b].matrix_local.to_3x3(); V = lambda i, j: Vector(P[i, ix(j)])
    up = lambda: bpy.context.view_layer.update()
    for p_ in PB: p_.rotation_mode = 'QUATERNION'
    L1 = BL[nm('upLeg', 'L')].length; L2 = BL[nm('lowLeg', 'L')].length; k = (L1 + L2) / float(d['leg']); a0 = BL[nm('foot', 'L')].head_local; hip0 = BL[nm('hips')].head_local; WID = ch['foot_spacing']
    stand, ankle_h, half = float(d['stand']), float(d['ankle_h']), float(d['half']); o = P[0, ix('hips')] * np.array([1, 1, 0]) if not loop else np.array([P[:, ix('hips'), 0].mean(), P[:, ix('hips'), 1].mean(), 0])
    # turns of pelvis and chest against the performer's own rest pose
    Fp = lambda X: _body(X[ix('hipL')] - X[ix('hipR')], X[ix('waist')] - X[ix('hips')]); Fc = lambda X: _body(X[ix('shL')] - X[ix('shR')], X[ix('neck')] - X[ix('waist')])
    Dp = np.array([Fp(P[i]) @ Fp(R0).T for i in range(n)]); Dc = np.array([Fc(P[i]) @ Fc(R0).T for i in range(n)])
    # feet: turn against a flat foot pointing forward; the performer's habitual toe-out is replaced by the character's
    pt = float(d['foot_pitch']); Fref = np.array(_fr(Vector((0, -math.cos(pt), -math.sin(pt))), Vector((0, 0, 1)))); Df = {}; kfix = {}
    for S, sx, hb in (('L', 1, float(d['toe_out'][0])), ('R', -1, float(d['toe_out'][1]))):
        F = np.array([np.array(_fr(V(i, 'toe' + S) - V(i, 'ankle' + S), V(i, 'knee' + S) - V(i, 'ankle' + S))) @ Fref.T for i in range(n)])
        fw = F @ np.array([0, -1, 0]); pf = Dp @ np.array([0, -1, 0]); ty = sx * ((np.arctan2(fw[:, 0], -fw[:, 1]) - np.arctan2(pf[:, 0], -pf[:, 1]) + np.pi) % (2 * np.pi) - np.pi)
        sh, sk, sa = P[:, ix('hip' + S)], P[:, ix('knee' + S)], P[:, ix('ankle' + S)]; sv = sa - sh; sv /= np.linalg.norm(sv, axis=1)[:, None]; kv = (sk - sh) - sv * ((sk - sh) * sv).sum(1)[:, None]; ky = np.arctan2(kv[:, 0] * sx, -kv[:, 1])
        if loop:
            t2 = np.clip(math.radians(ch['toe_out']) + ch['toe_follow'] * (ty - ty.mean()), math.radians(-2), math.radians(ch['toe_out_max'])); k2 = np.clip(math.radians(ch['knee_out']) + .5 * (ky - ky.mean()), math.radians(-4), math.radians(16))
            tf = -sx * (ty - t2); kfix[S] = -sx * (ky - k2)
        else:
            tf = np.full(n, -sx * (hb - math.radians(ch['toe_out']))); kfix[S] = np.zeros(n)
        Df[S] = np.array([np.array(Matrix.Rotation(float(tf[i]), 3, 'Z')) @ F[i] for i in range(n)])
    n0 = {}
    for s_ in 'LR':
        u0 = (BL[nm('upperArm', s_)].tail_local - BL[nm('upperArm', s_)].head_local).normalized(); f0 = (BL[nm('forearm', s_)].tail_local - BL[nm('forearm', s_)].head_local).normalized(); n0[s_] = u0.cross(f0).normalized()
    hands = 'W' in d.files and 'hand' in B; Wr = d['W'] if hands else None; HF = {}
    for s_, sx in (('L', 1), ('R', -1)):          # the character's own hand at rest: where the fingers point and where the palm faces
        if not hands: break
        fd = BL[nm('fingers', s_)].tail_local - BL[nm('hand', s_)].head_local; fa0 = BL[nm('forearm', s_)].tail_local - BL[nm('forearm', s_)].head_local; td = BL[nm('thumb', s_)].tail_local - BL[nm('thumb', s_)].head_local; HF[s_] = (fa0.normalized(), (fd.cross(td) * sx).normalized())   # measured along the forearm: a hand in line with the performer's forearm is the character's hand at rest
    def turn(b, D):
        M = (Matrix(D) @ M3(b)).to_4x4(); M.translation = PB[b].head.copy(); PB[b].matrix = M; up()
    def aim(b, head, d_, n_, nr):
        dd = (BL[b].tail_local - BL[b].head_local).normalized(); M = (_fr(d_, n_) @ _fr(dd, nr).inverted() @ M3(b)).to_4x4(); M.translation = head; PB[b].matrix = M; up()
    out = []; info = dict(stretch=0, lift=0, ankles=np.zeros((n, 2, 3)), planted=np.zeros((n, 2), bool))
    for i in range(n):
        for p_ in PB: p_.rotation_quaternion = Quaternion(); p_.location = Vector()
        up(); hq = P[i, ix('hips')]; M = (Matrix(Dp[i]) @ M3(nm('hips'))).to_4x4(); M.translation = Vector(((hq[0] - o[0]) * k, (hq[1] - o[1]) * k, hip0.z + (hq[2] - stand) * k - drop)) + Vector((hip0.x, hip0.y, 0)); PB[nm('hips')].matrix = M; up()
        Dh = H[i]; turn(nm('spine'), _half(Dc[i] @ Dp[i].T) @ Dp[i]); turn(nm('chest'), Dc[i]); turn(nm('neck'), _half(Dh @ Dc[i].T) @ Dc[i]); turn(nm('head'), Dh)
        cs = Vector(Dc[i] @ np.array([1., 0, 0])); cdn = Vector(Dc[i] @ np.array([0, 0, -1.]))
        for a_, (s_, sx) in enumerate((('L', 1), ('R', -1))):
            u = (V(i, 'elbow' + s_) - V(i, 'sh' + s_)).normalized(); f = (V(i, 'wrist' + s_) - V(i, 'elbow' + s_)).normalized(); fsrc = f.copy(); hang = max(0., min(1., (u.dot(cdn) - .5) / .35))   # the clearance only matters while the arm hangs by the body
            lack = ch['arm_clear'] * hang - u.dot(cs) * sx
            if lack > 0: u = (u + cs * sx * lack).normalized()
            lack = ch['forearm_clear'] - f.dot(cs) * sx
            if lack > 0 and hang > 0: f = (f + cs * sx * lack * hang).normalized()
            nn = u.cross(f) + u.cross(Vector(Dc[i] @ np.array([0, -1., 0]))) * .2; aim(nm('upperArm', s_), PB[nm('upperArm', s_)].head.copy(), u, nn, n0[s_]); aim(nm('forearm', s_), PB[nm('forearm', s_)].head.copy(), f, nn, n0[s_])
            if hands:                               # the hand takes the performer's wrist turn; the forearm carries half of the twist, as a real one does
                Ft = fsrc.rotation_difference(f).to_matrix() @ Matrix(Wr[i, a_]) @ _fr(Vector((sx, 0, 0)), Vector((0, 0, -1))); bend = Ft.col[0].angle(f); mx = math.radians(ch.get('wrist_bend_max', 35))   # the wrist bend is the performer's against their own forearm, and no more than the character's wrist allows
                if bend > mx: Ft = Matrix.Rotation(bend - mx, 3, Ft.col[0].cross(f).normalized()) @ Ft
                pn = Ft.col[1].copy(); fb = nm('forearm', s_); hd = PB[fb].head.copy(); fr0 = (BL[fb].tail_local - BL[fb].head_local).normalized(); tw = (pn - f * pn.dot(f)).length
                if tw > .3 and (HF[s_][1] - fr0 * HF[s_][1].dot(fr0)).length > .3:
                    qa = PB[fb].matrix.to_quaternion(); qb = (_fr(f, pn) @ _fr(fr0, HF[s_][1]).inverted() @ M3(fb)).to_quaternion(); T_ = qa.rotation_difference(qb).angle; T_ = min(T_, 2 * math.pi - T_); M = qa.slerp(qb, max(.5, 1 - math.radians(ch.get('wrist_twist_max', 35)) / max(T_, 1e-6)) * min(1., (tw - .3) / .3)).to_matrix().to_4x4(); M.translation = hd; PB[fb].matrix = M; up()
                hb_ = nm('hand', s_); M = (Ft @ _fr(*HF[s_]).inverted() @ M3(hb_)).to_4x4(); M.translation = PB[hb_].head.copy(); PB[hb_].matrix = M; up()
            h = PB[nm('upLeg', s_)].head.copy(); sh, sk, sa = V(i, 'hip' + s_), V(i, 'knee' + s_), V(i, 'ankle' + s_)
            if loop: an = Vector((sx * WID + k * (sa.x - o[0] - sx * half), hip0.y + k * stride * (sa.y - o[1]), a0.z + k * (sa.z - ankle_h)))
            else: an = Vector((hip0.x + k * (sa.x - o[0]), hip0.y + k * (sa.y - o[1]), a0.z + k * (sa.z - ankle_h)))
            D_ = Matrix(Df[s_][i]); lo = min((D_ @ Vector((sx * r_[0], r_[1], -a0.z))).z for r_ in ch['sole']) + an.z
            if lo < 0: an.z -= lo; info['lift'] += 1                               # no part of the sole under the ground
            v = an - h; Dl = min(v.length, L1 + L2 - .004); uu = v.normalized()
            if Dl < v.length - .002: info['stretch'] += 1
            an = h + uu * Dl; sv = (sa - sh).normalized(); kd = (sk - sh) - sv * (sk - sh).dot(sv)
            kd = Matrix.Rotation(float(kfix[s_][i]), 3, 'Z') @ kd.normalized() if kd.length > .02 * float(d['leg']) else Vector(Dp[i] @ np.array([0, -1., 0])); kp = (kd - uu * kd.dot(uu)).normalized()
            ca = (L1 * L1 + Dl * Dl - L2 * L2) / (2 * L1 * Dl); kn = h + (uu * ca + kp * math.sqrt(max(0, 1 - ca * ca))) * L1; nl_ = kp.cross(uu).normalized()
            aim(nm('upLeg', s_), h, kn - h, nl_, Vector((1, 0, 0))); aim(nm('lowLeg', s_), kn, an - kn, nl_, Vector((1, 0, 0)))
            M = (D_ @ M3(nm('foot', s_))).to_4x4(); M.translation = an; PB[nm('foot', s_)].matrix = M; up(); info['ankles'][i, a_] = an
        out.append({p_.name: (np.array(p_.rotation_quaternion), np.array(p_.location)) for p_ in PB})
    # how well the feet hold the ground: a foot counts as planted while the performer's is low and still
    fps = int(d['fps']); A = info['ankles'].copy(); sp_ = float(d['speed']) * k * stride
    if loop: A[:, :, 1] -= (np.arange(n) / fps * sp_)[:, None]                    # the ground moves under a cycle played in place
    for a_, S in enumerate('LR'):
        pa = P[:, ix('ankle' + S)].copy()
        if loop: pa[:, 1] -= np.arange(n) / fps * float(d['speed'])
        info['planted'][:, a_] = (pa[:, 2] < ankle_h + .02 * float(d['leg'])) & (np.linalg.norm(np.gradient(pa, axis=0), axis=1) * fps < .25 * float(d['leg']))
    sl = [np.linalg.norm(np.diff(A[:, a_, :2], axis=0), axis=1)[info['planted'][1:, a_] & info['planted'][:-1, a_]] * 1000 for a_ in (0, 1)]
    info.update(frames=n, fps=fps, scale=k, loop=loop, speed=sp_, stride=sp_ * (n - 1) / fps, slip_mm=[round(float(s.mean()), 1) if len(s) else 0 for s in sl], slip_max_mm=[round(float(s.max()), 1) if len(s) else 0 for s in sl],
                end=[float(x) for x in (P[-1, ix('hips'), :2] - P[0, ix('hips'), :2]) * k], name=str(d['name']))
    if verbose: print('retarget', os.path.basename(path), {k_: (round(v, 3) if isinstance(v, float) else v) for k_, v in info.items() if k_ not in ('ankles', 'planted')})
    return out, info

def write_action(arm, name, poses, fps=30):
    old = bpy.data.actions.get(name)
    if old: bpy.data.actions.remove(old)
    act = bpy.data.actions.new(name); arm.animation_data_create(); arm.animation_data.action = act; last = {}
    for f, Pz in enumerate(poses):
        for p_ in arm.pose.bones:
            if p_.name not in Pz: continue
            q = Quaternion(Pz[p_.name][0])
            if p_.name in last and last[p_.name].dot(q) < 0: q.negate()
            last[p_.name] = q; p_.rotation_quaternion = q; p_.location = Vector(Pz[p_.name][1]); p_.keyframe_insert('rotation_quaternion', frame=f); p_.keyframe_insert('location', frame=f)
    act.use_fake_user = True; return act

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.open_mainfile(filepath=a[0]); ch = json.load(open(a[1])); arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; rep = []
    for spec in a[3:]:
        s = spec.split(':'); poses, info = retarget(arm, ch, s[0], float(s[2]) if len(s) > 2 else 1., float(s[3]) if len(s) > 3 else .015)
        keep = ch.get('hands_from')       # finger bones keep the pose of a named action (a fist, say): the recording has no fingers
        if keep and keep.get('action') in bpy.data.actions:
            arm.animation_data.action = bpy.data.actions[keep['action']]; bpy.context.scene.frame_set(int(bpy.data.actions[keep['action']].frame_range[0])); bpy.context.view_layer.update()
            fz = {b: (np.array(arm.pose.bones[b].rotation_quaternion), np.array(arm.pose.bones[b].location)) for b in keep['bones'] if b in arm.pose.bones}
            for Pz in poses: Pz.update(fz)
        write_action(arm, s[1] if len(s) > 1 and s[1] else info['name'], poses); rep.append({k_: v for k_, v in info.items() if k_ not in ('ankles', 'planted')})
    arm.animation_data.action = None
    for p_ in arm.pose.bones: p_.rotation_quaternion = Quaternion(); p_.location = Vector()
    bpy.ops.wm.save_as_mainfile(filepath=a[2]); json.dump(rep, open(os.path.splitext(a[2])[0] + '.motion.json', 'w'), indent=1); print('saved', a[2])
