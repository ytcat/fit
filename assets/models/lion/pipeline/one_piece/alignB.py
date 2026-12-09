import numpy as np, json
from PIL import Image
from scipy.optimize import minimize
from scipy import ndimage
F = np.asarray(Image.open('/home/user/lion/ai/work/back.png').convert('RGBA')).astype(np.float32) / 255
R = np.asarray(Image.open('guideB_ring.png').convert('RGBA')).astype(np.float32) / 255
fa = F[..., 3] > 0.5; ra = R[..., 3] > 0.5
def bb(m):
    ys, xs = np.nonzero(m); return xs.min(), xs.max(), ys.min(), ys.max()
print('front bb', bb(fa), 'render bb', bb(ra))
fx0, fx1, fy0, fy1 = bb(fa); rx0, rx1, ry0, ry1 = bb(ra)
s0 = (fy1 - fy0) / (ry1 - ry0)
def warp(img, p, order=1):
    s, tx, ty = p   # out(y,x) = img((y-ty)/s, (x-tx)/s)
    H, W = img.shape[:2]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    sy, sx = (yy - ty) / s, (xx - tx) / s
    if img.ndim == 2: return ndimage.map_coordinates(img, [sy, sx], order=order, cval=0)
    return np.stack([ndimage.map_coordinates(img[..., c], [sy, sx], order=order, cval=0) for c in range(img.shape[2])], -1)
p0 = np.array([s0, fx0 - rx0 * s0, fy0 - ry0 * s0])
def cost(p):
    w = warp(R[::4, ::4, 3], (p[0], p[1] / 4, p[2] / 4)) > 0.5; f = fa[::4, ::4]
    return 1 - (w & f).sum() / (w | f).sum()
r = minimize(cost, p0, method='Powell', options={'xtol': 0.1, 'ftol': 1e-5}); p = r.x
print('IoU', 1 - cost(p0), '->', 1 - r.fun, p)
json.dump(p.tolist(), open('alignB.json', 'w'))
for look in ('ring', 'wraps', 'street'):
    G = np.asarray(Image.open(f'guideB_{look}.png').convert('RGBA')).astype(np.float32) / 255
    Image.fromarray((np.clip(warp(G, p), 0, 1) * 255).astype(np.uint8)).save(f'gaB_{look}.png')
