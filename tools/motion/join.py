"""Play one cut movement after another as a single clip.  python3 join.py a.npz b.npz out.npz [--a0 s] [--a1 s] [--b0 s] [--b1 s] [--blend s] [--name n]
The second movement starts where the first one stands and faces; the two are cross-faded over --blend seconds."""
import numpy as np, argparse
from scipy.spatial.transform import Rotation as Rr, Slerp
ap = argparse.ArgumentParser(); ap.add_argument('a'); ap.add_argument('b'); ap.add_argument('out')
for k_, v_ in (('a0', 0), ('a1', 1e9), ('b0', 0), ('b1', 1e9), ('blend', .3)): ap.add_argument('--' + k_, type=float, default=v_)
ap.add_argument('--name', default=''); ap.add_argument('--tags', default=''); a = ap.parse_args()
A, B = np.load(a.a, allow_pickle=True), np.load(a.b, allow_pickle=True); J = list(A['joints']); ix = J.index; fps = int(A['fps']); assert list(B['joints']) == J and int(B['fps']) == fps
def part(d, t0, t1): i, j = int(round(t0 * fps)), min(len(d['P']) - 1, int(round(min(t1, 1e6) * fps))); return d['P'][i:j + 1].copy(), np.concatenate([d['H'][:, None], d['W']], 1)[i:j + 1].copy()
PA, HA = part(A, a.a0, a.a1); PB, HB = part(B, a.b0, a.b1); n = max(1, int(round(a.blend * fps)))
head = lambda P: np.arctan2(*(P[ix('hipL')] - P[ix('hipR')])[[1, 0]])
k = len(PA) - 1 - n                                                             # the second movement starts n frames before the first one ends
psi = head(PA[k]) - head(PB[0]); c, s = np.cos(psi), np.sin(psi); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
PB = np.einsum('ij,nkj->nki', R, PB - PB[0, ix('hips')] * np.array([1, 1, 0])) + PA[k, ix('hips')] * np.array([1, 1, 0]); HB = np.einsum('ij,nmjk->nmik', R, HB)
w = np.arange(n + 1) / n; w = w * w * (3 - 2 * w)
P = np.concatenate([PA[:k], PA[k:] * (1 - w)[:, None, None] + PB[:n + 1] * w[:, None, None], PB[n + 1:]])
Hm = np.stack([[Slerp([0, 1], Rr.from_matrix(np.stack([HA[k + i, m], HB[i, m]])))(w[i]).as_matrix() for m in range(HA.shape[1])] for i in range(n + 1)])
H = np.concatenate([HA[:k], Hm, HB[n + 1:]])
o = P[0, ix('hips')] * np.array([1, 1, 0]); R0 = (lambda t: np.array([[np.cos(t), -np.sin(t), 0], [np.sin(t), np.cos(t), 0], [0, 0, 1]]))(-head(P[0])); P = np.einsum('ij,nkj->nki', R0, P - o); H = np.einsum('ij,nmjk->nmik', R0, H)
keep = {k_: A[k_] for k_ in A.files if k_ not in ('P', 'H', 'W', 'name', 'tags', 'cut', 'loop', 'speed', 'source')}
np.savez_compressed(a.out, P=P, H=H[:, 0], W=H[:, 1:], loop=False, speed=0., name=a.name, tags=a.tags, source=str(A['source']) + ' + ' + str(B['source']), cut=[a.a0, a.a1, a.b0, a.b1], **keep)
print('joined', a.out, 'frames', len(P), 'seconds', round((len(P) - 1) / fps, 2), 'second movement from frame', k, 'ends at', np.round(P[-1, ix('hips'), :2], 2))
