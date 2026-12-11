"""Referee v4 body (numpy, no bpy): MakeHuman heavy man in Blender coords (m, z up, front -y), clothes as displacement,
region labels for the texture. build() -> dict."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mhbody, rig4
ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
def tob(P): return np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
def adjacency(nv, faces):
    nb = [set() for _ in range(nv)]
    for f in faces:
        for i in range(len(f)): a, b = f[i], f[(i + 1) % len(f)]; nb[a].add(b); nb[b].add(a)
    return [np.array(sorted(s), int) for s in nb]
def smooth(P, nb, mask, it, lam=.5, taubin=False):
    P = P.copy(); idx = np.where(mask)[0]
    for k in range(2 * it if taubin else it):
        avg = np.array([P[nb[i]].mean(0) if len(nb[i]) else P[i] for i in idx]); P[idx] += (lam if k % 2 == 0 or not taubin else -lam * 1.06) * (avg - P[idx])
    return P
def vnormals(P, faces):
    N = np.zeros_like(P)
    for f in faces:
        p = P[f]; n = np.cross(p[1] - p[0], p[2] - p[0]) + (np.cross(p[2] - p[0], p[3] - p[0]) if len(f) == 4 else 0)
        N[f] += n
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
def build(muscle=.7, weight=1.3):
    V, VT, F, FT, G = mhbody.body(muscle, weight)
    J = {k: tob(v[None] * .1)[0] for k, v in rig4.joints(V).items()}
    P = tob(V * .1); z0 = P[[i for f, g in zip(F, G) if g == 'body' for i in f]][:, 2].min(); P[:, 2] -= z0
    for k in J: J[k][2] -= z0
    jp = lambda b, e: J[rig4.SK['bones'][b][e]]
    W = rig4.weights(len(V))
    # MH .L is +x; the game's L arm is at -x: rename by side
    sw = lambda n: n[:-1] + ('R' if n[-1] == 'L' else 'L') if n[-1] in 'LR' and n not in ('hips', 'head') else n
    W = {sw(k): v for k, v in W.items()}
    BF = [f for f, g in zip(F, G) if g == 'body']; BFT = [t for t, g in zip(FT, G) if g == 'body']
    nb = adjacency(len(P), BF); used = np.zeros(len(P), bool); used[np.concatenate([np.array(f) for f in BF])] = True
    x, y, z = P.T; ax = np.abs(x)
    dom = max(W, key=lambda k: 0)  # placeholder
    names = list(W); M = np.stack([W[n] for n in names], 1); dom = np.array(names)[M.argmax(1)]
    isarm = np.char.startswith(dom.astype(str), 'upper') | np.char.startswith(dom.astype(str), 'fore') | np.char.startswith(dom.astype(str), 'clav')
    hand = np.char.startswith(dom.astype(str), 'hand'); foot = np.char.startswith(dom.astype(str), 'foot')
    leg = np.char.startswith(dom.astype(str), 'thigh') | np.char.startswith(dom.astype(str), 'shin')
    # arm parameter t: 0 shoulder joint .. 1 wrist (per side, by x sign)
    wsum = lambda pre: sum(v for k, v in W.items() if k.startswith(pre))
    armw = np.clip(wsum('upper') + wsum('fore') + wsum('hand') + wsum('clav'), 0, 1); handw = wsum('hand'); footw = wsum('foot')
    t = np.zeros(len(P))
    for s, mh in ((1, 'L'), (-1, 'R')):
        A = jp('upperarm01.' + mh, 'head'); B = jp('wrist.' + mh, 'head'); d = B - A
        tt = ((P - A) @ d) / (d @ d); m = (np.sign(x) == s); t[m] = tt[m]
    zb = jp('spine05', 'tail')[2] + .015                       # belt line (just above the hip bone joint)
    # --- body shape: a sturdy heavy man (belly, thick waist), MakeHuman proportions kept
    yc = jp('spine03', 'head')[1]
    belly = np.exp(-((z - (zb + .12)) / .13) ** 2) * ss(.0, -.10, y - yc) * (1 - ss(.10, .22, ax)) * (~isarm & ~hand)
    P[:, 1] -= .055 * belly
    waist = np.exp(-((z - (zb + .07)) / .14) ** 2) * (~isarm & ~hand & ~leg)
    P[:, 0] += np.sign(x) * .022 * waist * ss(.02, .12, ax)
    # --- regions
    sleeve_t = .40
    upperbody = (z > zb - .01) & ~hand & ~foot & ~leg
    shirt = upperbody & ~(isarm & (t > sleeve_t)) & ~(dom.astype(str) == 'head')
    trous = (~upperbody | leg) & ~foot & (z < zb + .005) & ~hand
    skinarm = isarm & (t > sleeve_t) & ~hand
    # clothes: shirt smooth (no nipples/abs), trousers smooth, shoes smooth (no toes)
    P = smooth(P, nb, shirt & used & (z > zb + .03), int(os.environ.get('SSM', 6)), .45, True)
    P = smooth(P, nb, trous & used, 10, .5, True)
    P = smooth(P, nb, foot & used, 90, .7)
    N = vnormals(P, BF)
    st = sleeve_t
    skin_w = ss(st - .012, st + .006, t) * ss(.3, .7, armw)
    glove_w = np.maximum(handw, ss(.95, .975, t) * ss(.3, .7, armw))
    hem = np.exp(-((t - st + .012) / .012) ** 2) * ss(.3, .7, armw)
    off = np.where(z > zb - .005, .011 + .005 * hem, float(os.environ.get('TOFF', .02))) * (1 - skin_w)
    off = off * (1 - glove_w) + .0025 * glove_w
    footw_ = np.clip(footw, 0, 1)
    off = off * (1 - footw_) + .0 * footw_
    belt = (np.abs(z - zb) < .022) & (armw < .5) & (glove_w < .5)
    off = off + .006 * np.exp(-((z - zb) / .016) ** 2) * (1 - ss(.3, .7, armw)) * (1 - glove_w)
    P += N * off[:, None]
    # trouser legs: clean straight tubes from the thigh to the hem (no knee/calf shape through the cloth)
    for s in (1, -1):
        mh = 'L' if s > 0 else 'R'
        hp = jp('upperleg01.' + mh, 'head'); an = jp('foot.' + mh, 'head')
        crotch = hp[2] - .09
        m = trous & (np.sign(x) == s) & (z < crotch + .03) & used & (footw < .5)
        if not m.any(): continue
        Q = P[m]; f_ = np.clip((Q[:, 2] - an[2]) / (hp[2] - an[2]), 0, 1)
        cc = an[:2] + (hp[:2] - an[:2]) * f_[:, None]
        cc[:, 0] = an[0] + (hp[0] + s * .01 - an[0]) * f_
        d = Q[:, :2] - cc; r = np.linalg.norm(d, axis=1) + 1e-9
        band = np.abs(Q[:, 2] - crotch) < .02
        rtop = np.percentile(r[band], 90) if band.sum() > 5 else .11
        rhem = float(os.environ.get('RHEM', .080))
        rt = rhem + (rtop * float(os.environ.get('RTOP', .92)) - rhem) * ss(.05, .62, (Q[:, 2] - .08) / (crotch - .08))
        inward = -s * d[:, 0] / r
        cap = np.where(inward > .2, (np.abs(cc[:, 0]) - .006) / np.maximum(inward, .2), 9)
        rt = np.minimum(rt, cap)
        rn = np.where(r < rt, rt + .15 * (r - rt), rt + .35 * (r - rt))
        w = ss(crotch + .03, crotch - .07, Q[:, 2])
        k = 1 + (rn / r - 1) * w
        Q[:, :2] = cc + d * k[:, None]; P[m] = Q
    P = smooth(P, nb, trous & used & (z < zb - .05), int(os.environ.get('TSM', 20)), .5, True)
    # shoes: a rounded shoe shell (super-ellipsoid) replaces the bare foot shape
    for s_ in (1, -1):
        m = (footw > .25) & (np.sign(x) == s_) & used & (P[:, 2] < .16)
        if not m.any(): continue
        Q = P[m]; core = Q[Q[:, 2] < .07]
        cx = np.median(core[:, 0]); y0, y1 = core[:, 1].min(), core[:, 1].max()
        cy = (y0 + y1) / 2 - .012; bl = (y1 - y0) / 2 + .022; aw = max(.052, (np.percentile(core[:, 0], 97) - np.percentile(core[:, 0], 3)) / 2 + .012)
        C = np.array([cx, cy, .045]); d = Q - C
        hup = np.where(d[:, 1] < 0, .045 + .03 * ss(-bl, 0, d[:, 1]), .075)   # lower at the toe
        hz = np.where(d[:, 2] > 0, hup, .045)
        pw = np.where(d[:, 2] > 0, 2.6, 7.0)
        k = (np.abs(d[:, 0] / aw) ** pw + np.abs(d[:, 1] / bl) ** pw + np.abs(d[:, 2] / hz) ** pw) ** (-1 / pw)
        S = C + d * k[:, None]; S[:, 2] = np.maximum(S[:, 2], 0)
        w = (1 - ss(.075, .13, Q[:, 2])) * ss(.25, .6, footw[m])
        P[m] = Q + (S - Q) * w[:, None]
    P = smooth(P, nb, (footw > .25) & used & (P[:, 2] < .14) & (P[:, 2] > .012), 4, .4)
    return dict(P=P, VT=VT, F=BF, FT=BFT, W=W, J=J, jp=jp, shirt=shirt, trous=trous, skinarm=skinarm, hand=hand, foot=foot,
                belt=belt, t=t, armw=armw, handw=handw, footw=footw, glove_w=glove_w, skin_w=skin_w, zb=zb, dom=dom, used=used, nb=nb, isarm=isarm, sleeve_t=sleeve_t)
