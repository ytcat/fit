"""numpy: project the front/side photos onto the AI mesh texels -> base colour, height, roughness."""
import numpy as np, time, os
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree
W = os.environ['WD']
t0 = time.time()
d = np.load(W + 'maps.npz'); pos = d['pos'].astype(np.float64); nrm = d['nrm'].astype(np.float64); valid = d['valid']
DOWN = int(os.environ.get('DOWN', 1)); pos = pos[::DOWN, ::DOWN]; nrm = nrm[::DOWN, ::DOWN]; valid = valid[::DOWN, ::DOWN]
R = pos.shape[0]
idx = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True)
pos = pos[idx[0], idx[1]].reshape(-1, 3); nrm = nrm[idx[0], idx[1]].reshape(-1, 3)
nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
dense = np.load(W + 'dense.npz'); DV = dense['v'].astype(np.float64)


def load(k):
    im = np.asarray(Image.open(W + k + '.png').convert('RGBA')).astype(np.float64) / 255
    return im[..., :3], im[..., 3]


def fit(mask, u, v):
    """map mesh view coords (u right, v up) to pixel coords by matching bounding boxes"""
    ys, xs = np.nonzero(mask > 0.5)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    su = (x1 - x0) / (u.max() - u.min()); sv = (y1 - y0) / (v.max() - v.min())
    p0 = np.array([su, sv, x0 - u.min() * su, y1 + v.min() * sv])
    tgt = mask > 0.5; H, Wd = mask.shape
    us, vs = u[::2], v[::2]

    def cost(p):
        xi = np.round(p[0] * us + p[2]).astype(int); yi = np.round(p[3] - p[1] * vs).astype(int)
        ok = (xi >= 0) & (xi < Wd) & (yi >= 0) & (yi < H)
        m = np.zeros((H, Wd), bool); m[yi[ok], xi[ok]] = True
        m = ndimage.binary_closing(m, iterations=2)
        return 1 - (m & tgt).sum() / max((m | tgt).sum(), 1)
    from scipy.optimize import minimize
    best = minimize(cost, p0, method='Powell', options={'xtol': 0.2, 'ftol': 1e-4, 'maxiter': 12})
    p = best.x; print('fit IoU', 1 - cost(p0), '->', 1 - best.fun, p.round(2))
    return (lambda uu: p[0] * uu + p[2]), (lambda vv: p[3] - p[1] * vv), (p[0], p[1])


def warp_fit(tgt, px, py, name):
    """non-rigid 2D registration (demons on signed distance fields): mesh-silhouette pixel -> offset into photo"""
    import cv2
    H, Wd = tgt.shape
    xi = np.round(px).astype(int); yi = np.round(py).astype(int)
    ok = (xi >= 0) & (xi < Wd) & (yi >= 0) & (yi < H)
    M = np.zeros((H, Wd), bool); M[yi[ok], xi[ok]] = True
    M = ndimage.binary_fill_holes(ndimage.binary_closing(M, iterations=2)); A = tgt > 0.5
    sdf = lambda m: np.clip(ndimage.distance_transform_edt(~m) - ndimage.distance_transform_edt(m), -80, 80).astype(np.float32)
    sM, sA = sdf(M), sdf(A)
    D = None
    for lv, iters, sig in ((8, 150, 2.5), (4, 100, 2.0), (2, 60, 2.0)):
        h, w = H // lv, Wd // lv
        m = cv2.resize(sM, (w, h), interpolation=cv2.INTER_AREA) / lv; a = cv2.resize(sA, (w, h), interpolation=cv2.INTER_AREA) / lv
        D = np.zeros((h, w, 2), np.float32) if D is None else cv2.resize(D, (w, h), interpolation=cv2.INTER_LINEAR) * 2
        gy, gx = np.mgrid[0:h, 0:w].astype(np.float32)
        my, mx = np.gradient(m)
        for _ in range(iters):
            wa = cv2.remap(a, gx + D[..., 0], gy + D[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            ay, ax = np.gradient(wa); diff = wa - m
            g0, g1 = 0.5 * (mx + ax), 0.5 * (my + ay)
            den = g0 * g0 + g1 * g1 + diff * diff + 1e-6
            D[..., 0] -= np.clip(diff * g0 / den, -1, 1); D[..., 1] -= np.clip(diff * g1 / den, -1, 1)
            D[..., 0] = cv2.GaussianBlur(D[..., 0], (0, 0), sig); D[..., 1] = cv2.GaussianBlur(D[..., 1], (0, 0), sig)
    D = cv2.resize(D, (Wd, H), interpolation=cv2.INTER_LINEAR) * 2
    gy, gx = np.mgrid[0:H, 0:Wd].astype(np.float32)
    wA = cv2.remap(A.astype(np.float32), gx + D[..., 0], gy + D[..., 1], cv2.INTER_LINEAR) > 0.5
    print('warp', name, 'IoU', (M & A).sum() / (M | A).sum(), '->', (M & wA).sum() / (M | wA).sum(), 'max|D|', np.abs(D).max())
    Image.fromarray(np.stack([M, wA, A], -1).astype(np.uint8) * 255).save(W + 'warp_' + name + '.png')
    return D


def warped(D, px, py):
    dx = ndimage.map_coordinates(D[..., 0], [py, px], order=1, mode='nearest'); dy = ndimage.map_coordinates(D[..., 1], [py, px], order=1, mode='nearest')
    return px + dx, py + dy


def zbuf(px, py, depth, shape, r=2):
    """nearest depth per pixel by splatting dense vertices (smaller depth = closer to camera)"""
    H, Wd = shape
    z = np.full(H * Wd, np.inf)
    xi = np.clip(np.round(px).astype(int), 0, Wd - 1); yi = np.clip(np.round(py).astype(int), 0, H - 1)
    np.minimum.at(z, yi * Wd + xi, depth)
    z = z.reshape(H, Wd)
    z = ndimage.minimum_filter(z, size=2 * r + 1)
    return z


def sample(img, x, y):
    return np.stack([ndimage.map_coordinates(img[..., c], [y, x], order=1, mode='nearest') for c in range(img.shape[-1])], 1)


views = []
# front: camera at -Y looking +Y; image right = +X.   depth = y
rgbF, aF = load('front')
fx, fy, sF = fit(aF, DV[:, 0], DV[:, 2])
DF = warp_fit(aF, fx(DV[:, 0]), fy(DV[:, 2]), 'front')
zF = zbuf(fx(DV[:, 0]), fy(DV[:, 2]), DV[:, 1], aF.shape)
# right side: camera at -X looking +X; image right = -Y.  depth = x
rgbS, aS = load('right')
sx, sy, sS = fit(aS, -DV[:, 1], DV[:, 2])
DS = warp_fit(aS, sx(-DV[:, 1]), sy(DV[:, 2]), 'side')
zS = zbuf(sx(-DV[:, 1]), sy(DV[:, 2]), DV[:, 0], aS.shape)
zSm = zbuf(sx(-DV[:, 1]), sy(DV[:, 2]), -DV[:, 0], aS.shape)   # mirrored camera (+X side), same photo
rgbB, aB = load('back')
bx, by, sB = fit(aB, -DV[:, 0], DV[:, 2])
DB = warp_fit(aB, bx(-DV[:, 0]), by(DV[:, 2]), 'back')
zB = zbuf(bx(-DV[:, 0]), by(DV[:, 2]), -DV[:, 1], aB.shape)
print('fit scales px/m', sF, sS, sB)

X, Y, Z = pos[:, 0], pos[:, 1], pos[:, 2]
EPS = 0.014


HI = {}


def view(rgb, alpha, px, py, depth, zb, facing, D):
    qx, qy = warped(D, px, py)
    c = sample(HI[id(rgb)], qx * 2.5, qy * 2.5)
    a = ndimage.map_coordinates(ndimage.minimum_filter(alpha, 7), [qy, qx], order=1, mode='nearest')
    zf = np.where(np.isfinite(zb), zb, 1e3)
    zs = ndimage.map_coordinates(zf, [py, px], order=0, mode='nearest')
    zc = np.where(np.isfinite(zb), zb, 0.0)
    edge = (ndimage.maximum_filter(zc, 13) - ndimage.minimum_filter(zc, 13)) > 0.06
    ed = ndimage.map_coordinates(edge.astype(float), [py, px], order=1, mode='nearest')
    vis = (depth <= zs + EPS) & (a > 0.7)
    w = np.clip(facing, 0, 1) ** 2 * vis * (1 - 0.97 * ed)
    return c, w


for _k, _r in (('front', rgbF), ('right', rgbS), ('back', rgbB)):
    HI[id(_r)] = np.asarray(Image.open(W + 'hi_' + _k + '.png').convert('RGB')).astype(np.float32) / 255
cF, wF = view(rgbF, aF, fx(X), fy(Z), Y, zF, -nrm[:, 1], DF)
cB, wB = view(rgbB, aB, bx(-X), by(Z), -Y, zB, nrm[:, 1], DB)
cR, wR = view(rgbS, aS, sx(-Y), sy(Z), X, zS, -nrm[:, 0], DS)
cL, wL = view(rgbS, aS, sx(-Y), sy(Z), -X, zSm, nrm[:, 0], DS)
SW = float(os.environ.get('SW', 0.6)); wR *= SW; wL *= SW
if os.environ.get('NOBACK'): wB *= 0
bad_colour = lambda c, x, y, z: np.zeros(len(c), bool)
if os.environ.get('RULES'): exec(open(os.environ['RULES']).read())
ws = [wF, wB, wR, wL]; cs = [cF, cB, cR, cL]
for c_, w_ in zip(cs, ws):
    w_[bad_colour(c_, X, Y, Z)] = 0
wsum = sum(ws)
col = sum(c_ * w_[:, None] for c_, w_ in zip(cs, ws)) / np.maximum(wsum, 1e-6)[:, None]
conf = np.clip(wsum / 0.10, 0, 1)
good = conf > 0.8
feat = np.concatenate([pos, 0.25 * nrm], 1)
SUB = max(3, 12 // DOWN ** 2)
tree = cKDTree(feat[good][::SUB])
gc = col[good][::SUB]
bad = ~good
dist, ii = tree.query(feat[bad], k=8, workers=-1)
wgt = 1.0 / (dist + 0.01) ** 2
fill = (gc[ii] * wgt[..., None]).sum(1) / wgt.sum(1, keepdims=True)
col[bad] = col[bad] * conf[bad, None] + fill * (1 - conf[bad, None])
col = np.clip(col, 0, 1)
if 'post_colour' in globals():
    col = post_colour(col, pos, nrm)
img = col.reshape(R, R, 3)
print('projected', time.time() - t0, 'confident', good.mean())
# detail height from photo luminance (high-pass in texture space)
lum = img @ np.array((0.3, 0.59, 0.11))
hp = lum - ndimage.gaussian_filter(lum, R / 400)
hp = np.clip(hp / 0.12, -1, 1)
np.save(W + 'h.npy', (0.5 + 0.5 * hp).astype(np.float32))
sat = img.max(-1) - img.min(-1)
rough = (0.80 - 0.10 * np.clip(hp, 0, 1)).astype(np.float32)
rough = ndimage.gaussian_filter(rough, 1.5)
if 'post_rough' in globals(): rough = post_rough(rough, img, pos)
np.save(W + 'r.npy', rough)
np.save(W + 'conf.npy', conf.reshape(R, R).astype(np.float32))
Image.fromarray((img * 255 + 0.5).astype(np.uint8)[::-1]).save(W + 'col.png')
print('done', time.time() - t0)
