import numpy as np, sys
from PIL import Image
look = sys.argv[1]
a = np.load(f'{look}/dense.npz')['v']; b = np.load('v7/lion_co.npy')
img = np.full((700, 1100, 3), 255, np.uint8)
def put(P, ax, ox, col):
    u = ((P[:, ax] + 0.6) * 300 + ox).astype(int); v = (680 - P[:, 2] * 330).astype(int)
    ok = (u >= 0) & (u < 1100) & (v >= 0) & (v < 700); img[v[ok], u[ok]] = col
put(b[::2], 0, 0, (60, 60, 220)); put(a[::6], 0, 0, (220, 80, 40))
put(b[::2], 1, 500, (60, 60, 220)); put(a[::6], 1, 500, (220, 80, 40))
Image.fromarray(img).save(f'{look}/overlay.png')
