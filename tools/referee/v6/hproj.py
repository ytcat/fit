"""Reference picture -> vertex colours on the AI head mesh, symmetry plane, canonical orientation (Blender frame: front -y, up z).
python3 hproj.py shape.glb front.png out.npz   (front.png = the RGBA cut-out the mesh was generated from)"""
import sys, numpy as np, trimesh
from PIL import Image
from scipy import ndimage, optimize
from scipy.spatial import cKDTree
shape, pic, out = sys.argv[1:4]
m = trimesh.load(shape, force='mesh', process=False)
V = np.asarray(m.vertices, float); F = np.asarray(m.faces); N = np.asarray(m.vertex_normals, float)
im = np.asarray(Image.open(pic).convert('RGBA')).astype(float) / 255; rgb, al = im[..., :3], im[..., 3]; R = al.shape[0]
ys, xs = np.nonzero(al > .5); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()


def rot(ps, th, ph):
    cy, sy, cx, sx_, cz, sz = np.cos(ps), np.sin(ps), np.cos(th), np.sin(th), np.cos(ph), np.sin(ph)
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx_], [0, sx_, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])


def pixof(X, Rr=R):
    u, v = X[:, 0], X[:, 1]
    s = ((x1 - x0) / (u.max() - u.min()) + (y1 - y0) / (v.max() - v.min())) / 2 * Rr / R
    return (x0 + x1) / 2 * Rr / R + (u - (u.max() + u.min()) / 2) * s, (y0 + y1) / 2 * Rr / R - (v - (v.max() + v.min()) / 2) * s


# the picture's camera: rotate the mesh (yaw, pitch, roll) until its outline matches the cut-out
r_ = 192; tm = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).resize((r_, r_))) > 127
tin = ndimage.distance_transform_edt(tm); tout = ndimage.distance_transform_edt(~tm)
Vs = V[np.random.default_rng(1).choice(len(V), 60000, replace=False)]


def sil(p):
    X = Vs @ rot(*p).T; px_, py_ = pixof(X, r_); mk = np.zeros((r_, r_), bool); mk[np.clip(py_.astype(int), 0, r_ - 1), np.clip(px_.astype(int), 0, r_ - 1)] = True
    mk = ndimage.binary_fill_holes(ndimage.binary_closing(mk, iterations=2)); return 1 - (mk & tm).sum() / (mk | tm).sum()


g = sorted((sil((ps, th, ph)), ps, th, ph) for ps in np.radians(np.arange(-180, 180, 10)) for th in np.radians((-12, 0, 12)) for ph in np.radians((-10, 0, 10)))
print('pose grid best', [(round(1 - a_[0], 3), [int(round(np.degrees(x_))) for x_ in a_[1:]]) for a_ in g[:5]])
cand = []
for a_ in g[:5]:
    r = optimize.minimize(sil, a_[1:], method='Nelder-Mead', options={'xatol': .003, 'fatol': 1e-4, 'maxiter': 150, 'initial_simplex': np.array(a_[1:]) + np.radians([[0, 0, 0], [5, 0, 0], [0, 5, 0], [0, 0, 5]])}); cand.append((r.fun, r.x))
cand.sort(key=lambda a_: a_[0]); pose = cand[0][1]; print('pose IoU', round(1 - cand[0][0], 3), 'yaw/pitch/roll', np.degrees(pose).round(1))
Rp = rot(*pose); V = V @ Rp.T; N = N @ Rp.T; sx = 1; px, py = pixof(V); depth = V[:, 2]
view = np.array([0, 0, sx]); facing = N @ view
ix, iy = np.clip(px.astype(int), 0, R - 1), np.clip(py.astype(int), 0, R - 1)
zb = np.full((R, R), -1e9); np.maximum.at(zb, (iy, ix), depth); zb = ndimage.maximum_filter(zb, 5)
size = np.ptp(V, axis=0).max(); vis = (depth > zb[iy, ix] - .012 * size) & (facing > .12)
edge = ndimage.distance_transform_edt(al > .5)
conf = np.where(vis, np.clip(facing, 0, 1) * np.clip(edge[iy, ix] / 10, 0, 1) * (al[iy, ix] > .9), 0)
col = np.stack([ndimage.map_coordinates(rgb[..., c], [py, px], order=1, mode='nearest') for c in range(3)], 1)
# dark picture areas (ear hollow, collar shadow) land on the wrong surface when the outline differs: drop them, except the eye and nostril
KEEP = [(float(a), float(b), float(c)) for a, b, c in (t.split(',') for t in sys.argv[7:])]
lum = col.mean(1); keepd = np.zeros(len(V), bool)
for kx, ky, kr in KEEP: keepd |= (px - kx) ** 2 + (py - ky) ** 2 < kr ** 2
conf = np.where((lum < float(__import__('os').environ.get('DARK', .17))) & ~keepd, 0, conf)
print('visible verts', int(vis.sum()), 'of', len(V), 'confident', int((conf > .2).sum()))
# ---- symmetry plane (normal n in the mesh frame, through point c + n*d)
c0 = V.mean(0); rng = np.random.default_rng(0); P = V[rng.choice(len(V), 12000, replace=False)]; T = cKDTree(V)


def nrm_(th, ro): return np.array([np.cos(th) * np.cos(ro), np.sin(ro), np.sin(th) * np.cos(ro)])


def cost(p):
    n = nrm_(p[0], p[1]); d = (P - c0) @ n - p[2]; Q = P - 2 * d[:, None] * n
    dd, _ = T.query(Q); return np.minimum(dd, .08 * size).mean()


grid = [(cost((th, ro, dl)), th, ro, dl) for th in np.radians(np.arange(-90, 90, 6)) for ro in np.radians((-12, 0, 12)) for dl in np.array((-.06, 0, .06)) * size]
grid.sort(); cands = []
for g in grid[:6]:
    r = optimize.minimize(cost, g[1:], method='Nelder-Mead', options={'xatol': 1e-4, 'fatol': 1e-6, 'maxiter': 400}); cands.append((r.fun, r.x))
cands.sort(key=lambda a: a[0]); p = cands[0][1]; n = nrm_(p[0], p[1]); dpl = p[2]
print('symmetry cost', round(cands[0][0] / size, 4), 'yaw', round(np.degrees(p[0]), 1), 'roll', round(np.degrees(p[1]), 1), 'others', [round(c[0] / size, 4) for c in cands[1:4]])
# ---- mirror the seen side onto the unseen side, then fill the rest from the nearest coloured verts
d = (V - c0) @ n - dpl; Q = V - 2 * d[:, None] * n; dd, j = T.query(Q)
src = np.where(conf > .25, 1, 0)                                        # 1 photo, 2 mirror, 3 fill
mir = (src == 0) & (dd < .03 * size) & (conf[j] > .25)
col[mir] = col[j[mir]]; src[mir] = 2
# blend photo/mirror where both are weak-but-present so the seam down the middle is soft
both = (conf > .02) & (conf <= .25) & (conf[j] > .25) & (dd < .03 * size)
have = src > 0; okc = have & (col.mean(1) > np.percentile(col[have].mean(1), 30)); Tc = cKDTree(V[okc]); k = 12; dk, jk = Tc.query(V[~have], k=k); w = 1 / (dk + 1e-4) ** 2
med = np.median(col[src == 1], 0); fl = (col[okc][jk] * w[..., None]).sum(1) / w.sum(1)[:, None]; fade = np.clip(dk[:, 0] / (.06 * size), 0, 1)[:, None] * .8
col[~have] = fl * (1 - fade) + med * fade; src[~have] = 3
# soften: a few Laplacian passes on the colours of mirrored/filled verts and around source borders
import scipy.sparse as sp
E_ = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); A = sp.coo_matrix((np.ones(len(E_)), (E_[:, 0], E_[:, 1])), shape=(len(V), len(V))).tocsr(); A = A + A.T
deg = np.asarray(A.sum(1)).ravel(); deg[deg == 0] = 1
border = np.asarray(A @ (src == 1).astype(float)).ravel() / deg; mixz = (border > .02) & (border < .98)
for it in range(3): mixz = np.asarray(A @ mixz.astype(float)).ravel() > 0
wgt = np.where(src == 3, 1.0, np.where(mixz, .7, 0.0))[:, None]
for it in range(int(sys.argv[4]) if len(sys.argv) > 4 else 12): col = col * (1 - wgt) + (A @ col) / deg[:, None] * wgt
print('colour sources photo/mirror/fill', [(int((src == i).sum())) for i in (1, 2, 3)])
# ---- canonical frame: x = across (symmetry normal), z = up, front = -y
up = np.array([0, 1., 0]); up = up - (up @ n) * n; up /= np.linalg.norm(up)
f = np.cross(n, up); f /= np.linalg.norm(f)
if f[0] < 0: f = -f                                                         # in the picture the nose points to the right
by = -f; bz = up; bx = np.cross(by, bz); M = np.stack([bx, by, bz])           # rows
o = c0 + n * dpl; VB = (V - o) @ M.T; NB = N @ M.T
# landmark: the eye, given in picture pixels (argv 5,6) -> nearest visible vertex
lm = {}
if len(sys.argv) > 6:
    ex, ey = float(sys.argv[5]), float(sys.argv[6]); dpx = np.where(vis, (px - ex) ** 2 + (py - ey) ** 2, 1e9); i = int(np.argmin(dpx)); lm['eye'] = VB[i]; print('eye', VB[i].round(3))
np.savez_compressed(out, v=VB.astype(np.float32), f=F.astype(np.int32), col=np.clip(col, 0, 1).astype(np.float32), src=src.astype(np.int8), conf=conf.astype(np.float32), **lm)
print('saved', out, 'extent', np.ptp(VB, axis=0).round(3))
