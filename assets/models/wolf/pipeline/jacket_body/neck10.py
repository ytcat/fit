"""bpy: v10 neck seam. reads jk/stage9.blend, writes jk/stage10a.blend.
The transplanted head's ragged lower edge hung outside the body under the jaw (shards), and the body's cut edge sat
just outside the head. Here each edge is buried inside the other surface with a smooth falloff, so the visible
surface is one clean crossing line. usage: neck10.py"""
import bpy, bmesh, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
W = '/home/user/wolf/ai/jk/'
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bpy.ops.wm.open_mainfile(filepath=W + 'stage9.blend')
body = bpy.data.objects['body']; head = bpy.data.objects['head7']


def arrays(me):
    P = np.array([v.co[:] for v in me.vertices]); E = np.array([e.vertices[:] for e in me.edges]); F = [list(p.vertices) for p in me.polygons]
    cnt = np.zeros(len(E), int); ek = {tuple(sorted(e)): i for i, e in enumerate(E.tolist())}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]):
            cnt[ek[tuple(sorted((a, b)))]] += 1
    bnd = np.zeros(len(P), bool); bnd[E[cnt == 1].ravel()] = True
    return P, E, F, bnd


def geod(P, E, src, lim):
    wl = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1)
    G = coo_matrix((np.r_[wl, wl], (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(len(P), len(P))).tocsr()
    return dijkstra(G, indices=np.nonzero(src)[0], min_only=True, limit=lim)


def bury(me, other_bvh, band, depth, zmin, label):
    """move this mesh's open edge (and a smooth band behind it) to `depth` under the other surface"""
    P, E, F, bnd = arrays(me)
    bnd &= (P[:, 2] > zmin)
    gd = geod(P, E, bnd, band); w = np.where(np.isfinite(gd), 1 - ss(np.nan_to_num(gd, posinf=1.0), 0.0, band), 0.0)
    D = np.zeros_like(P); has = np.zeros(len(P))
    for i in np.nonzero(w > 1e-3)[0]:
        q, n, _, dd = other_bvh.find_nearest(Vector(P[i]))
        if q is None or dd > 0.06:
            continue
        s = (Vector(P[i]) - q).dot(n)
        if s > -depth:                                     # outside, or not deep enough: target is `depth` under the other surface
            D[i] = np.array(n) * (-depth - s); has[i] = 1
    for _ in range(10):                                    # smooth the push so neighbours move alike (no new folds)
        acc = np.zeros_like(D); cnt = np.zeros(len(P)); m = (w > 1e-3).astype(float)
        np.add.at(acc, E[:, 0], D[E[:, 1]] * m[E[:, 1], None]); np.add.at(acc, E[:, 1], D[E[:, 0]] * m[E[:, 0], None])
        np.add.at(cnt, E[:, 0], m[E[:, 1]]); np.add.at(cnt, E[:, 1], m[E[:, 0]])
        D = np.where(m[:, None] > 0, np.maximum(0, 1) * (0.5 * D + 0.5 * acc / np.maximum(cnt, 1)[:, None]), 0)
    P2 = P + D * w[:, None]
    # relax the band itself (the ragged edge lumps), keeping the edge loop where it is buried
    rw = w * 0.6
    for _ in range(15):
        acc = np.zeros_like(P2); cnt = np.zeros(len(P2)); np.add.at(acc, E[:, 0], P2[E[:, 1]]); np.add.at(acc, E[:, 1], P2[E[:, 0]]); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1)
        P2 = P2 + rw[:, None] * 0.5 * (acc / np.maximum(cnt, 1)[:, None] - P2)
    for i in np.nonzero(w > 1e-3)[0]:
        me.vertices[i].co = Vector(P2[i])
    me.update()
    print(label, 'edge verts', int(bnd.sum()), 'band verts', int((w > 1e-3).sum()), 'pushed', int(has.sum()))


def mkbvh(me):
    return BVHTree.FromPolygons([v.co[:] for v in me.vertices], [list(p.vertices) for p in me.polygons])


# first smooth the head's lower band: v7's neck tufts made the crossing line with the body ragged
_P, _E, _F, _b = arrays(head.data); _b &= _P[:, 2] > 1.40
_gd = geod(_P, _E, _b, 0.04); _ws = np.where(np.isfinite(_gd), 1 - ss(np.nan_to_num(_gd, posinf=1.0), 0.012, 0.04), 0.0)
for _ in range(40):
    _acc = np.zeros_like(_P); _cnt = np.zeros(len(_P)); np.add.at(_acc, _E[:, 0], _P[_E[:, 1]]); np.add.at(_acc, _E[:, 1], _P[_E[:, 0]]); np.add.at(_cnt, _E[:, 0], 1); np.add.at(_cnt, _E[:, 1], 1)
    _P = _P + 0.5 * _ws[:, None] * (_acc / np.maximum(_cnt, 1)[:, None] - _P)
for i in np.nonzero(_ws > 0)[0]:
    head.data.vertices[i].co = Vector(_P[i])
head.data.update(); print('head lower band smoothed', int((_ws > 0).sum()))
# an explicit crossing line just under the old cut plane: below it the head goes under the body, above it the body goes under the head
XC = 0.018; P0 = np.array((0.0, -0.10, 1.64)); NV = np.array((0.0, -0.08, 0.25)); NV /= np.linalg.norm(NV)
def dplane(P):
    q = P.copy(); q[:, 0] += XC; return (q - P0) @ NV
dline = lambda P: -0.017 + 0.065 * ss(P[:, 1], -0.02, 0.05)


def push(me, other, w, depth, near, label, smooth=8):
    P, E, F, _ = arrays(me); bv = mkbvh(other); D = np.zeros_like(P); act = np.zeros(len(P))
    for i in np.nonzero(w > 1e-3)[0]:
        q, n, _, dd = bv.find_nearest(Vector(P[i]))
        if q is None or dd > near: continue
        s_ = (Vector(P[i]) - q).dot(n)
        if s_ > -depth:
            D[i] = np.array(n) * (-depth - s_); act[i] = 1
    m = (w > 1e-3).astype(float)
    for _ in range(smooth):
        acc = np.zeros_like(D); cnt = np.zeros(len(P)); np.add.at(acc, E[:, 0], D[E[:, 1]] * m[E[:, 1], None]); np.add.at(acc, E[:, 1], D[E[:, 0]] * m[E[:, 0], None])
        np.add.at(cnt, E[:, 0], m[E[:, 1]]); np.add.at(cnt, E[:, 1], m[E[:, 0]])
        D = np.where(m[:, None] > 0, np.where(act[:, None] > 0, np.maximum(1, 1) * (0.3 * D + 0.7 * np.where(np.linalg.norm(acc / np.maximum(cnt, 1)[:, None], axis=1, keepdims=True) > np.linalg.norm(D, axis=1, keepdims=True), acc / np.maximum(cnt, 1)[:, None], D)), 0.5 * acc / np.maximum(cnt, 1)[:, None]), 0)
    for i in np.nonzero(m > 0)[0]:
        me.vertices[i].co = Vector(P[i] + D[i] * w[i])
    me.update(); print(label, 'band', int(m.sum()), 'pushed', int(act.sum()))


lab = np.load(W + 'lab.npy'); R = lab.shape[0]; bm_ = body.data
uv = np.zeros((len(bm_.vertices), 2)); ul = bm_.uv_layers[0].data
for l in bm_.loops:
    uv[l.vertex_index] = ul[l.index].uv[:]
lv = lab[np.clip((uv[:, 1] * R).astype(int), 0, R - 1), np.clip((uv[:, 0] * R).astype(int), 0, R - 1)]
# smooth the body's throat / chest fur (projection lumps made a ragged crossing line and a carpet-like shading)
Pb = np.array([v.co[:] for v in bm_.vertices]); _, Eb, _, _ = arrays(bm_)
hb0 = mkbvh(head.data); nearh = np.zeros(len(Pb), bool)
for i in np.nonzero((Pb[:, 2] > 1.55) & (np.abs(Pb[:, 0] + XC) < 0.26))[0]:
    q, n, _, dd = hb0.find_nearest(Vector(Pb[i]))
    nearh[i] = q is not None and dd < 0.05
side = nearh & (np.abs(Pb[:, 0] + XC) > 0.06) & (Pb[:, 1] < 0.08) & (Pb[:, 2] > 1.58)                 # crumpled collar / neck junction beside the head
wsm = (((lv == 2) & (Pb[:, 2] > 1.44) & (Pb[:, 2] < 1.72) & (np.abs(Pb[:, 0] + XC) < 0.17) & (Pb[:, 1] < 0.02)) | side).astype(float)
for _ in range(4):
    a1 = np.zeros(len(Pb)); a2 = np.zeros(len(Pb)); np.add.at(a1, Eb[:, 0], wsm[Eb[:, 1]]); np.add.at(a1, Eb[:, 1], wsm[Eb[:, 0]]); np.add.at(a2, Eb[:, 0], 1); np.add.at(a2, Eb[:, 1], 1); wsm = np.minimum(wsm, a1 / np.maximum(a2, 1))
wsm_side = side.astype(float)
for _ in range(30):
    acc = np.zeros_like(Pb); cnt = np.zeros(len(Pb)); np.add.at(acc, Eb[:, 0], Pb[Eb[:, 1]]); np.add.at(acc, Eb[:, 1], Pb[Eb[:, 0]]); np.add.at(cnt, Eb[:, 0], 1); np.add.at(cnt, Eb[:, 1], 1)
    Pb = Pb + 0.5 * wsm[:, None] * (acc / np.maximum(cnt, 1)[:, None] - Pb)
for i in np.nonzero(wsm > 0)[0]:
    bm_.vertices[i].co = Vector(Pb[i])
for _ in range(70):                                                                  # the collar / cheek junction: extra relaxation (crumples)
    acc = np.zeros_like(Pb); cnt = np.zeros(len(Pb)); np.add.at(acc, Eb[:, 0], Pb[Eb[:, 1]]); np.add.at(acc, Eb[:, 1], Pb[Eb[:, 0]]); np.add.at(cnt, Eb[:, 0], 1); np.add.at(cnt, Eb[:, 1], 1)
    Pb = Pb + 0.5 * np.minimum(wsm, wsm_side)[:, None] * (acc / np.maximum(cnt, 1)[:, None] - Pb)
for i in np.nonzero(wsm > 0)[0]:
    bm_.vertices[i].co = Vector(Pb[i])
bm_.update(); print('body throat smoothed', int((wsm > 0).sum()))
for it in range(3):
    Ph = np.array([v.co[:] for v in head.data.vertices]); wh = ss(dline(Ph) - dplane(Ph), 0.0, 0.008) * (Ph[:, 2] > 1.40)
    push(head.data, body.data, wh, 0.005, 0.05, 'head under body %d' % it)
    Pb = np.array([v.co[:] for v in bm_.vertices]); wb = ss(dplane(Pb) - dline(Pb), 0.0, 0.008) * (Pb[:, 2] > 1.48) * (np.abs(Pb[:, 0] + XC) < 0.24) * (lv != 0)   # jacket collar stays where it is
    push(bm_, head.data, wb, 0.004, 0.025, 'body under head %d' % it)
bpy.ops.wm.save_as_mainfile(filepath=W + 'stage10a.blend'); print('saved stage10a')
