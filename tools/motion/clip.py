"""Cut one movement out of a neutral recording.  python3 clip.py in.npz out.npz --t0 s --t1 s [--loop] [--reverse] [--mirror] [--name n] [--tags a,b]
One-shot: starts at the origin facing -y, keeps the steps the performer takes.  --loop: finds a clean cycle near t0..t1, takes out the travel
(speed is kept as a number) and closes the last frame onto the first."""
import numpy as np, argparse
from scipy.ndimage import gaussian_filter1d as gf
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('out'); ap.add_argument('--t0', type=float, default=0); ap.add_argument('--t1', type=float, default=1e9)
ap.add_argument('--loop', action='store_true'); ap.add_argument('--reverse', action='store_true'); ap.add_argument('--mirror', action='store_true'); ap.add_argument('--name', default=''); ap.add_argument('--tags', default=''); ap.add_argument('--smooth', type=float, default=20); ap.add_argument('--rate', type=float, default=1)
a = ap.parse_args(); d = np.load(a.src); P = d['P'].copy(); H = np.concatenate([d['H'][:, None], d['W']], 1); J = list(d['joints']); ix = J.index; fps = int(d['fps']); rest = d['rest'].copy()
def rz(t): c, s = np.cos(t), np.sin(t); R = np.zeros(t.shape + (3, 3)); R[..., 0, 0] = c; R[..., 0, 1] = -s; R[..., 1, 0] = s; R[..., 1, 1] = c; R[..., 2, 2] = 1; return R
def heading(P): s = P[:, ix('hipL')] - P[:, ix('hipR')]; return np.unwrap(np.arctan2(s[:, 1], s[:, 0]))
speed = 0.
# what the performer's own body does when simply standing: used to take their build and habits out later
L = lambda a_, b_: float(np.median(np.linalg.norm(P[:, ix(a_)] - P[:, ix(b_)], axis=1)))
ankle_h = float(np.percentile(np.minimum(P[:, ix('ankleL'), 2], P[:, ix('ankleR'), 2]), 3)); leg = (L('hipL', 'kneeL') + L('kneeL', 'ankleL') + L('hipR', 'kneeR') + L('kneeR', 'ankleR')) / 2
stand = leg + ankle_h + float(np.median(P[:, ix('hips'), 2] - (P[:, ix('hipL'), 2] + P[:, ix('hipR'), 2]) / 2)); half = L('hipL', 'hipR') / 2; habit = []; pitch = []
for S, sx in (('L', 1), ('R', -1)):
    fw = P[:, ix('toe' + S)] - P[:, ix('ankle' + S)]; flat = (P[:, ix('ankle' + S), 2] < ankle_h + .015) & (np.linalg.norm(np.gradient(P[:, ix('ankle' + S)], axis=0), axis=1) * fps < .15)
    if flat.sum() < 5: flat[:] = True
    ps = heading(P); loc = np.arctan2(fw[:, 1], fw[:, 0]) - ps + np.pi / 2; loc = (loc + np.pi) % (2 * np.pi) - np.pi; habit.append(float(np.median(loc[flat]) * sx)); pitch.append(float(np.median(np.arctan2(-fw[flat, 2], np.linalg.norm(fw[flat, :2], axis=1)))))
body = dict(stand=stand, ankle_h=ankle_h, leg=leg, half=half, toe_out=habit, foot_pitch=float(np.mean(pitch)))
if a.loop:
    psi = gf(heading(P), a.smooth); hs = gf(P[:, ix('hips'), :2], a.smooth, axis=0); R = rz(-psi); Q = P.copy(); Q[:, :, :2] -= hs[:, None]; Q = np.einsum('nij,nkj->nki', R, Q); HL = np.einsum('nij,nmjk->nmik', R, H)
    sp = np.linalg.norm(np.gradient(hs, axis=0), axis=1) * fps; turn = np.abs(np.gradient(psi)) * fps; gap = Q[:, ix('ankleL'), 1] - Q[:, ix('ankleR'), 1]; V = np.gradient(Q, axis=0)
    zc = [i for i in range(1, len(gap)) if gap[i - 1] >= 0 > gap[i] and a.t0 * fps <= i <= min(a.t1 * fps, len(gap) - 3)]; per = np.median(np.diff(zc)); best = []
    for i0, i1 in zip(zc[:-1], zc[1:]):
        if not .75 * per < i1 - i0 < 1.25 * per: continue
        for da in range(-2, 3):
            for db in range(-2, 3):
                i, j = i0 + da, i1 + db
                if i < 0 or j >= len(Q): continue
                best.append((np.linalg.norm(Q[i] - Q[j], axis=1).mean() + .45 * np.linalg.norm(V[i] - V[j], axis=1).mean() + .02 * turn[i:j].mean(), i, j))
    _, i, j = min(best); P = Q[i:j + 1]; H = HL[i:j + 1]; speed = float(sp[i:j].mean()); n = j - i; w = np.arange(n + 1) / n; P = P - w[:, None, None] * (P[n] - P[0])[None]
    from scipy.spatial.transform import Rotation as Rr
    H = np.stack([Rr.from_rotvec(-w[:, None] * Rr.from_matrix(H[n, m] @ H[0, m].T).as_rotvec()[None]).as_matrix() @ H[:, m] for m in range(3)], 1)
else:
    i, j = int(a.t0 * fps), min(len(P) - 1, int(a.t1 * fps)); P = P[i:j + 1]; H = H[i:j + 1]
    if a.reverse: P = P[::-1].copy(); H = H[::-1].copy()
    if a.rate != 1:                                                              # play faster or slower: frames are re-timed, the path stays
        from scipy.spatial.transform import Rotation as Rr, Slerp
        t0_ = np.arange(len(P)); t1_ = np.arange(0, len(P) - 1 + 1e-6, a.rate); P = np.stack([[np.interp(t1_, t0_, P[:, j_, c_]) for c_ in range(3)] for j_ in range(P.shape[1])]).transpose(2, 0, 1); H = np.stack([Slerp(t0_, Rr.from_matrix(H[:, m]))(t1_).as_matrix() for m in range(3)], 1)
    psi0 = heading(P)[0]; R = rz(np.array(-psi0)); o = P[0, ix('hips')] * np.array([1, 1, 0]); P = np.einsum('ij,nkj->nki', R, P - o); H = np.einsum('ij,nmjk->nmik', R, H)
if a.mirror:
    sw = [J.index(k[:-1] + ('R' if k.endswith('L') else 'L')) if k[-1] in 'LR' and k[:-1] + 'L' in J else n_ for n_, k in enumerate(J)]; P = P[:, sw] * np.array([-1, 1, 1]); S = np.diag([-1., 1, 1]); H = (S @ H @ S)[:, [0, 2, 1]]
    rest = rest[sw] * np.array([-1, 1, 1]); body['toe_out'] = body['toe_out'][::-1]
np.savez_compressed(a.out, P=P, H=H[:, 0], W=H[:, 1:], joints=J, rest=rest, fps=fps, loop=a.loop, speed=speed, name=a.name, tags=a.tags, source=str(d['source']), kind=str(d['kind']), cut=[a.t0, a.t1], **body)
print('clip', a.out, 'frames', len(P), 'seconds', round((len(P) - 1) / fps, 2), 'loop' if a.loop else 'one-shot', 'speed', round(speed, 3), 'ends at', np.round(P[-1, ix('hips'), :2] - P[0, ix('hips'), :2], 2))
