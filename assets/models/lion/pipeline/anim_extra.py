# exec'd by anim.py after the clips exist: feet locked to the floor, walk/run with planted stance, face tracks.
ACTS = {tr.name: tr.strips[0].action for tr in arm.animation_data.nla_tracks}
RELQ = {n: ((REST[PARENT[n]].inverted() @ REST[n]) if PARENT[n] else REST[n]) for n in ORDER}
L1 = {S: LEN('UpLeg.' + S, 'LowLeg.' + S) for S in 'LR'}; L2 = {S: LEN('LowLeg.' + S, 'Foot.' + S) for S in 'LR'}


def use_action(act):
    arm.animation_data.action = act
    try:
        arm.animation_data.action_slot = act.slots[0]
    except Exception:
        pass


def sample(name):
    act = ACTS[name]; use_action(act); f1 = int(round(act.frame_range[1])); out = {}
    for f in range(1, f1 + 1):
        sc.frame_set(f)
        out[f] = {n: (arm.pose.bones[n].matrix.to_quaternion(), arm.pose.bones[n].head.copy(), arm.pose.bones[n].rotation_quaternion.copy()) for n in ('Hips', 'UpLeg.L', 'LowLeg.L', 'Foot.L', 'UpLeg.R', 'LowLeg.R', 'Foot.R')}
    return act, f1, out


def leg_ik(S, smp, T, footq):
    """basis rotations for one leg so the ankle sits at T (armature space) with the foot at world rotation footq"""
    Pw, _, _ = smp['Hips']; Wu, A, _ = smp['UpLeg.' + S]; _, Kc, _ = smp['LowLeg.' + S]; Wl = smp['LowLeg.' + S][0]
    u, l, ft = 'UpLeg.' + S, 'LowLeg.' + S, 'Foot.' + S
    K, T2 = two_bone(A, T, L1[S], L2[S], (Kc - A) + Vector((0, -0.06, 0)))
    Wu2 = (Kc - A).rotation_difference(K - A) @ Wu
    Wl1 = Wu2 @ RELQ[l] @ (RELQ[l].inverted() @ Wu.inverted() @ Wl)
    cur = Wl1 @ (REST[l].inverted() @ (HEAD[ft] - HEAD[l])); Wl2 = cur.rotation_difference(T2 - K) @ Wl1
    return {u: RELQ[u].inverted() @ Pw.inverted() @ Wu2, l: RELQ[l].inverted() @ Wu2.inverted() @ Wl2, ft: RELQ[ft].inverted() @ Wl2.inverted() @ footq}, (T2 - T).length


def write_legs(act, frames):
    use_action(act); prev = {}
    for f, bas in frames:
        for n, qb in bas.items():
            if n in prev and prev[n].dot(qb) < 0:
                qb = -qb
            prev[n] = qb.copy(); pb = arm.pose.bones[n]; pb.rotation_quaternion = qb; pb.keyframe_insert('rotation_quaternion', frame=f)
    arm.animation_data.action = None


def plant(name, f0=1, f1=None, fade=6):
    """feet stay exactly on their rest spots between f0 and f1 (fades out after f1 / in before f0 when the clip leaves the floor)"""
    act, fe, smp = sample(name); f1 = f1 or fe; out = []; miss = 0
    for f in range(1, fe + 1):
        w = 1.0 if f0 <= f <= f1 else max(0.0, 1 - min(abs(f - f0), abs(f - f1)) / fade)
        if w <= 0:
            continue
        bas = {}
        for S in 'LR':
            b, m = leg_ik(S, smp[f], HEAD['Foot.' + S], REST['Foot.' + S]); miss = max(miss, m)
            for n, qb in b.items():
                bas[n] = smp[f][n][2].slerp(qb, w) if w < 1 else qb
        out.append((f, bas))
    write_legs(act, out)
    return miss


def gait_ik(name, L, stance, lift, toe=30.0, width=0.85):
    """walk / run in place with a true stance phase: the planted foot travels straight back at constant speed L/(stance*N)"""
    act, N, smp = sample(name); N -= 1; out = []; miss = 0
    sm = lambda x: x * x * (3 - 2 * x)
    ball = Vector((0, -0.15, -(HEAD['Foot.L'].z - 0.03)))
    for f in range(1, N + 2):
        bas = {}
        for S, off in (('L', 0.0), ('R', 0.5)):
            p = ((f - 1) / N + off) % 1.0; a0 = HEAD['Foot.' + S]
            if p < stance:
                s = p / stance; y = -L / 2 + L * s; z = 0.0; th = toe * sm(max(0.0, (s - 0.72) / 0.28))
            else:
                s = (p - stance) / (1 - stance); y = L / 2 - L * (0.5 - 0.5 * math.cos(math.pi * s)); z = lift * math.sin(math.pi * s) ** 1.3
                th = toe * (1 - s) ** 2 - 14 * math.sin(math.pi * s) * s
            rq = Quaternion((1, 0, 0), math.radians(th))
            flat = Vector((a0.x * width, a0.y + y, a0.z + z))
            T = flat + ball - rq @ ball
            b, m = leg_ik(S, smp[f], T, rq @ REST['Foot.' + S]); miss = max(miss, m); bas.update(b)
        out.append((f, bas))
    write_legs(act, out)
    v = L / (stance * N / 30.0)
    return v, miss


def foot_report(name, f0=1, f1=None):
    act, fe, smp = sample(name); f1 = f1 or fe; arm.animation_data.action = None
    return max(max((smp[f]['Foot.' + S][1] - smp[f0]['Foot.' + S][1]).length for f in range(f0, f1 + 1)) for S in 'LR')


STAND = ['Idle_Stand', 'Talk', 'Roar', 'Laugh', 'Nod_Yes', 'Shake_No', 'Victory', 'Surprised', 'Sad', 'Angry', 'Tired', 'Dizzy', 'Hands_Fist']
for nm in STAND:
    before = foot_report(nm); miss = plant(nm); print('planted %-12s foot drift before %.3f m, after %.4f m, unreachable %.3f' % (nm, before, foot_report(nm), miss))
for nm, a, b in (('Knockout', 1, 12), ('Faint', 1, 50), ('Get_Up', 50, 58)):
    plant(nm, a, b); print('planted %-12s frames %d-%d, drift %.4f m' % (nm, a, b, foot_report(nm, a, b)))
SPEED = {}
for nm, L, st, lift in (('Walk', 0.60, 0.60, 0.07), ('Run', 0.74, 0.38, 0.17)):
    v, miss = gait_ik(nm, L, st, lift); SPEED[nm] = v; print('%s: move the character at %.2f m/s (30 fps) for zero foot slide; unreachable %.3f' % (nm, v, miss))
json.dump(SPEED, open(W + 'speeds.json', 'w'))
for nm in ('Guard_Idle', 'Jab', 'Cross', 'Hook', 'Uppercut', 'Block', 'Slip_Left', 'Roll', 'Hit_Head'):
    act, fe, smp = sample(nm); arm.animation_data.action = None
    zs = [min(smp[f]['Foot.' + S][1].z for f in smp) for S in 'LR']
    step = max(max((smp[f]['Foot.' + S][1] - smp[f - 1]['Foot.' + S][1]).length for f in range(2, fe + 1) if smp[f]['Foot.' + S][1].z < HEAD['Foot.' + S].z + 0.01 and smp[f - 1]['Foot.' + S][1].z < HEAD['Foot.' + S].z + 0.01) for S in 'LR')
    print('fight %-10s max grounded-foot move per frame %.4f m, lowest ankle z %.3f / %.3f (rest %.3f)' % (nm, step, zs[0], zs[1], HEAD['Foot.L'].z))

# ---------------- face tracks: expression + speech shapes, same track name as the body clip so they export as one animation
KEYS = ['Blink', 'Smile', 'Frown', 'MouthWide', 'MouthO', 'BrowUp', 'BrowInnerUp', 'BrowDown', 'EyeWide']
skey = o.data.shape_keys; skey.animation_data_create()


def face(name, keys, blink=None):
    act = bpy.data.actions.new('F_' + name); skey.animation_data.action = act
    try:
        skey.animation_data.action_slot = act.slots[0]
    except Exception:
        pass
    keys = sorted(keys)
    for f, vals in keys:
        for k in KEYS:
            if k == 'Blink' and blink is not None:
                continue
            kb = skey.key_blocks[k]; kb.value = vals.get(k, 0.0); kb.keyframe_insert('value', frame=f)
    if blink is not None:
        kb = skey.key_blocks['Blink']; last = keys[-1][0]
        pts = [(1, 0)] + [p for b in blink for p in ((b - 2, 0), (b, 1), (b + 2, 1), (b + 5, 0))] + [(last, 0)]
        for f, v in pts:
            kb.value = v; kb.keyframe_insert('value', frame=max(1, min(last, f)))
    skey.animation_data.action = None
    tr = skey.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 1, act); st.name = name; tr.mute = True
    for k in KEYS:
        skey.key_blocks[k].value = 0


END = {n: int(round(a.frame_range[1])) for n, a in ACTS.items()}
CALM = {'Smile': 0.2}
vis = [{'MouthWide': 0.8, 'Smile': 0.35}, {'MouthO': 0.9}, {'MouthWide': 0.5, 'Smile': 0.5}, {'MouthO': 0.6, 'BrowUp': 0.3}]
tkf = []; k = 0
for f, a, h, y in TALK:
    if a >= 10:
        v = dict(vis[k % 4]); k += 1
    else:
        v = {'Smile': 0.3}
    if 28 <= f <= 46:
        v['BrowUp'] = max(v.get('BrowUp', 0), 0.7)
    if 52 <= f <= 62:
        v['BrowInnerUp'] = 0.6
    tkf.append((f, v))
face('Talk', tkf, blink=[23, 49])
face('Idle_Stand', [(1, CALM), (60, {'Smile': 0.3}), (END['Idle_Stand'], CALM)], blink=[40, 96])
face('Walk', [(1, CALM), (END['Walk'], CALM)], blink=[14]); face('Run', [(1, {'BrowDown': 0.25, 'MouthO': 0.3}), (END['Run'], {'BrowDown': 0.25, 'MouthO': 0.3})], blink=[9])
face('Roar', [(1, {}), (5, {'BrowDown': 0.6, 'Blink': 0.5}), (12, {'BrowDown': 1, 'MouthWide': 0.9, 'EyeWide': 0.3}), (32, {'BrowDown': 1, 'MouthWide': 0.8}), (END['Roar'], {})])
lf = [(1, CALM)]
for i in range(6):
    lf += [(6 + i * 6, {'Smile': 1, 'MouthWide': 0.6, 'Blink': 0.75, 'BrowUp': 0.5}), (9 + i * 6, {'Smile': 0.9, 'Blink': 0.6, 'BrowUp': 0.4})]
face('Laugh', lf + [(END['Laugh'], CALM)])
face('Nod_Yes', [(1, CALM), (6, {'Smile': 0.7, 'BrowUp': 0.4}), (16, {'Smile': 0.7}), (END['Nod_Yes'], CALM)], blink=[10])
face('Shake_No', [(1, CALM), (6, {'Frown': 0.5, 'BrowDown': 0.4}), (24, {'Frown': 0.5, 'BrowDown': 0.4}), (END['Shake_No'], CALM)], blink=[14])
face('Victory', [(1, CALM), (10, {'Smile': 1, 'BrowUp': 0.7, 'MouthWide': 0.5}), (42, {'Smile': 1, 'BrowUp': 0.6, 'MouthWide': 0.4}), (END['Victory'], {'Smile': 0.5})], blink=[30])
face('Surprised', [(1, CALM), (5, {'EyeWide': 1, 'BrowUp': 1, 'MouthO': 0.9}), (20, {'EyeWide': 0.9, 'BrowUp': 0.9, 'MouthO': 0.7}), (END['Surprised'], CALM)])
face('Sad', [(1, CALM), (18, {'BrowInnerUp': 1, 'Frown': 1, 'Blink': 0.3}), (66, {'BrowInnerUp': 1, 'Frown': 1, 'Blink': 0.35}), (END['Sad'], CALM)])
face('Angry', [(1, CALM), (8, {'BrowDown': 1, 'Frown': 0.6}), (14, {'BrowDown': 1, 'MouthWide': 0.6}), (22, {'BrowDown': 1, 'Frown': 0.6}), (28, {'BrowDown': 1, 'MouthWide': 0.6}), (38, {'BrowDown': 1, 'Frown': 0.5}), (END['Angry'], CALM)])
face('Tired', [(1, CALM), (16, {'Blink': 0.55, 'BrowInnerUp': 0.6, 'MouthO': 0.4}), (72, {'Blink': 0.55, 'BrowInnerUp': 0.6, 'MouthO': 0.4}), (END['Tired'], CALM)])
face('Dizzy', [(1, CALM)] + [(1 + i * 10, {'Blink': 0.35 + 0.4 * (i % 2), 'BrowInnerUp': 0.7, 'MouthO': 0.3}) for i in range(1, 9)] + [(END['Dizzy'], CALM)])
face('Knockout', [(1, {}), (5, {'Blink': 1, 'Frown': 0.8, 'MouthO': 0.5}), (13, {'Blink': 0.7, 'BrowInnerUp': 0.8, 'MouthO': 0.4}), (29, {'Blink': 1, 'MouthO': 0.3}), (END['Knockout'], {'Blink': 1})])
face('Faint', [(1, CALM), (24, {'Blink': 0.5, 'BrowInnerUp': 0.7}), (48, {'Blink': 0.8, 'BrowInnerUp': 0.8}), (62, {'Blink': 1}), (END['Faint'], {'Blink': 1})])
face('Lying_Idle', [(1, {'Blink': 1}), (END['Lying_Idle'], {'Blink': 1})])
face('Get_Up', [(1, {'Blink': 1}), (10, {'Blink': 0.6, 'BrowInnerUp': 0.8}), (24, {'Blink': 0.2, 'BrowInnerUp': 0.6, 'Frown': 0.4}), (END['Get_Up'], CALM)])
face('Hands_Fist', [(1, CALM), (END['Hands_Fist'], CALM)], blink=[20])
FOCUS = {'BrowDown': 0.4}
for nm in POSES:
    e = END[nm]
    if nm == 'Hit_Head':
        face(nm, [(1, FOCUS), (6, {'Blink': 1, 'Frown': 0.9, 'MouthWide': 0.5}), (14, {'Blink': 0.8, 'Frown': 0.7}), (24, {'BrowDown': 0.6}), (e, FOCUS)])
    elif nm == 'Hit_Body':
        face(nm, [(1, FOCUS), (6, {'Blink': 0.7, 'MouthO': 0.9, 'BrowInnerUp': 0.6}), (16, {'MouthO': 0.5, 'BrowDown': 0.5}), (e, FOCUS)])
    elif nm in ('Guard_Idle', 'Step', 'Slip_Left', 'Slip_Right', 'Roll', 'Block'):
        face(nm, [(1, FOCUS), (e, FOCUS)], blink=[e // 2] if nm == 'Guard_Idle' else None)
    else:                                                # punches: effort at the hit
        pk = [17] if e < 50 else ([17, 40] if e < 70 else [17, 40, 66])
        ks = [(1, FOCUS)] + [x for p in pk for x in ((p - 5, FOCUS), (p, {'BrowDown': 0.9, 'MouthWide': 0.55}), (p + 6, {'BrowDown': 0.6}))] + [(e, FOCUS)]
        face(nm, ks)
print('face tracks', len(skey.animation_data.nla_tracks))
