#!/usr/bin/env python3
"""Exact-placement targets: where each game joint must be so it lands on the same pixel as in the video.
Usage: match-targets.py POSE.json OUTDIR   (OUTDIR holds skeleton.json and ref.json from skeleton-from-video.py)
Adds ref.exact (metres, fighter space) and ref.view (the straight-on camera) to OUTDIR/ref.json."""
import sys, json
import numpy as np, cv2
pose, out = sys.argv[1:3]
d = json.load(open(pose)); P = np.array([r['p'] for r in d['rows']], float); N = len(P)
k = json.load(open(out + '/skeleton.json')); X = np.array(k['joints']); at = {j: n for n, j in enumerate(k['ids'])}
ref = json.load(open(out + '/ref.json'))
PPM, WIDTH, HEIGHT = 260, 600, 720                       # video pixels per game metre
floor = np.percentile(P[:, [29, 30, 31, 32], 1].max(1), 90)
depth = X[:, [at[23], at[24]], 2].mean()
def local(p): return np.stack([-(p[..., 0] - WIDTH / 2) / PPM, (floor - p[..., 1]) / PPM + .025, -(p[..., 2] - depth) / PPM], -1)
J = {j: local(X[:, n]) for j, n in at.items()}

# Head turn: fit a face (nose, eyes, ears, mouth) to the face points of each frame.
FACE = [0, 2, 5, 7, 8, 9, 10]
MODEL = np.array([[0, 0, 0], [.032, -.035, .025], [-.032, -.035, .025], [.075, -.02, .11], [-.075, -.02, .11], [.025, .03, .02], [-.025, .03, .02]])
F = 8000.0; K = np.array([[F, 0, WIDTH / 2], [0, F, HEIGHT / 2], [0, 0, 1]])
turns, rv, tv = [], np.zeros(3), None
for i in range(N):
    if tv is None:
        tv = np.array([(P[i, 0, 0] - WIDTH / 2), (P[i, 0, 1] - HEIGHT / 2), F]) / np.linalg.norm(P[i, 7] - P[i, 8]) * .15
        tv[2] = F * .15 / np.linalg.norm(P[i, 7] - P[i, 8])
    _, rv, tv = cv2.solvePnP(MODEL, P[i, FACE], K, None, rv.copy().reshape(3, 1), tv.copy().reshape(3, 1), True, cv2.SOLVEPNP_ITERATIVE)
    rv, tv = rv.ravel(), tv.ravel()
    M = cv2.Rodrigues(rv)[0]; turns.append(M)
def smooth(a):
    w = np.array([-3, 12, 17, 12, -3]) / 35; pad = np.concatenate([a[:1]] * 2 + [a] + [a[-1:]] * 2)
    return sum(w[n] * pad[n:n + len(a)] for n in range(5))
turns = smooth(np.array(turns))
quats = []
for M in turns:
    u, _, vt = np.linalg.svd(M); M = u @ vt          # back to a pure rotation; same matrix in fighter space
    w = np.sqrt(max(0, 1 + np.trace(M))) / 2
    quats.append([(M[2, 1] - M[1, 2]) / (4 * w), (M[0, 2] - M[2, 0]) / (4 * w), (M[1, 0] - M[0, 1]) / (4 * w), w])
nose = local(np.concatenate([P[:, 0], X[:, [at[0]], 2]], 1))
hips = (J[23] + J[24]) / 2; neck = (J[11] + J[12]) / 2; up = neck - hips; up /= np.linalg.norm(up, axis=1, keepdims=True)
ref['exact'] = []
for i in range(N):
    chest = neck[i] - up[i] * .26
    f = {'hips': hips[i], 'spine': hips[i] + (chest - hips[i]) * .14 / .37, 'chest': chest, 'neck': neck[i] + up[i] * .10,
         'nose': nose[i], 'headTurn': quats[i]}
    for s, (a, e, h, t, kn, ft, heel, toe) in {'L': (11, 13, 15, 23, 25, 27, 29, 31), 'R': (12, 14, 16, 24, 26, 28, 30, 32)}.items():
        for name, j in (('arm', a), ('elbow', e), ('hand', h), ('thigh', t), ('knee', kn), ('foot', ft)): f[name + s] = J[j][i]
        f['sole' + s] = J[toe][i] - J[heel][i]
    ref['exact'].append({n: np.round(v, 4).tolist() for n, v in f.items()})
ref['view'] = {'ppm': PPM, 'floor': float(floor), 'width': WIDTH, 'height': HEIGHT}
json.dump(ref, open(out + '/ref.json', 'w'))
print('head turn left/right, degrees:', int(np.degrees(np.arctan2(turns[:, 0, 2], turns[:, 2, 2])).min()), 'to', int(np.degrees(np.arctan2(turns[:, 0, 2], turns[:, 2, 2])).max()))
