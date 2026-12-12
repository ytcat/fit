"""fit the v7 fur grade (picture colours -> v7 game colours) as a quadratic RGB map on fur texels."""
import numpy as np
from PIL import Image
a = np.asarray(Image.open('/home/user/lion/ai/work/col.png').convert('RGB'))[::4, ::4].reshape(-1, 3).astype(np.float32) / 255
b = np.asarray(Image.open('/home/user/lion/ai/work/col_g2.png').convert('RGB'))[::4, ::4].reshape(-1, 3).astype(np.float32) / 255
d = np.load('/home/user/lion/ai/work/maps.npz'); pos = d['pos'][::4, ::4].reshape(-1, 3); val = d['valid'][::4, ::4].reshape(-1)
conf = np.load('/home/user/lion/ai/work/conf.npy')[::4, ::4].reshape(-1)
warm = (a[:, 0] > a[:, 2] + 0.06) & (b[:, 0] > b[:, 2] + 0.06)
m = val & (conf > 0.8) & warm & (pos[:, 2] > 0.2) & (pos[:, 2] < 1.6) & ~((pos[:, 2] > 0.62) & (pos[:, 2] < 1.04) & (np.abs(pos[:, 0]) < 0.30))   # body fur, not shorts / head
def feats(c):
    r, g, bb = c[:, 0], c[:, 1], c[:, 2]
    return np.stack([np.ones_like(r), r, g, bb, r * r, g * g, bb * bb, r * g, g * bb, r * bb], 1)
A = feats(a[m]); coef, *_ = np.linalg.lstsq(A, b[m], rcond=None)
pred = A @ coef; print('fur texels', m.sum(), 'rms', np.sqrt(((pred - b[m]) ** 2).mean()).round(4), 'mean in', a[m].mean(0).round(3), 'out', b[m].mean(0).round(3))
np.save('lut.npy', coef)
