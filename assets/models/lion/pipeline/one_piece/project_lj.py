"""numpy: project the front/side photos onto the AI mesh texels -> base colour, height, roughness."""
import numpy as np, time, os
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree
import sys
W = '/home/user/lion/ai/lj/' + sys.argv[1] + '/'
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
    return np.stack([ndimage.map_coordinates(img[..., c], [y, x], order=3, mode='nearest') for c in range(img.shape[-1])], 1)



X, Y, Z = pos[:, 0], pos[:, 1], pos[:, 2]
EPS = 0.014
HI = {}


def view(rgb, alpha, px, py, depth, zb, facing, D):
    qx, qy = warped(D, px, py)
    c = sample(HI[id(rgb)], qx * 2.0, qy * 2.0)
    a = ndimage.map_coordinates(ndimage.minimum_filter(alpha, 7), [qy, qx], order=1, mode='nearest')
    zf = np.where(np.isfinite(zb), zb, 1e3)
    zs = ndimage.map_coordinates(zf, [py, px], order=0, mode='nearest')
    zc = np.where(np.isfinite(zb), zb, 0.0)
    edge = (ndimage.maximum_filter(zc, 13) - ndimage.minimum_filter(zc, 13)) > 0.06
    ed = ndimage.map_coordinates(edge.astype(float), [py, px], order=1, mode='nearest')
    vis = (depth <= zs + EPS) & (a > 0.7)
    w = np.clip(facing, 0, 1) ** 2 * vis * (1 - 0.97 * ed)
    return c, w


def hires(k):
    im = Image.open(W + k + '.png').convert('RGBA'); a = np.asarray(im).astype(np.float32) / 255
    rgb = a[..., :3] * a[..., 3:] + (1 - a[..., 3:])
    return np.asarray(Image.fromarray((rgb * 255).astype(np.uint8)).resize((im.width * 2, im.height * 2), Image.BICUBIC)).astype(np.float32) / 255


cs, ws = [], []
for k, sgn in (('front', 1), ('back', -1)):
    import os
    if not os.path.exists(W + k + '.png'):
        continue
    rgb_, a_ = load(k)
    u = sgn * DV[:, 0]; dep = sgn * DV[:, 1]
    fx, fy, _ = fit(a_, u, DV[:, 2])
    Dw = warp_fit(a_, fx(u), fy(DV[:, 2]), k)
    zb = zbuf(fx(u), fy(DV[:, 2]), dep, a_.shape)
    HI[id(rgb_)] = hires(k)
    c_, w_ = view(rgb_, a_, fx(sgn * X), fy(Z), sgn * Y, zb, -sgn * nrm[:, 1], Dw)
    cs.append(c_); ws.append(w_)
wsum = sum(ws)
col = sum(c_ * w_[:, None] for c_, w_ in zip(cs, ws)) / np.maximum(wsum, 1e-6)[:, None]
conf = np.clip(wsum / 0.10, 0, 1)
good = conf > 0.8
feat = np.concatenate([pos, 0.25 * nrm], 1)
SUB = 4
tree = cKDTree(feat[good][::SUB]); gc = col[good][::SUB]; bad = ~good
dist, ii = tree.query(feat[bad], k=8, workers=-1)
wgt = 1.0 / (dist + 0.01) ** 2
fill = (gc[ii] * wgt[..., None]).sum(1) / wgt.sum(1, keepdims=True)
col[bad] = col[bad] * conf[bad, None] + fill * (1 - conf[bad, None])
col = np.clip(col, 0, 1)
img = col.reshape(R, R, 3)
print('projected', time.time() - t0, 'confident', good.mean())
np.save(W + 'conf.npy', conf.reshape(R, R).astype(np.float32))
Image.fromarray((img * 255 + 0.5).astype(np.uint8)[::-1]).save(W + 'col_proj.png')
print('done', time.time() - t0)
