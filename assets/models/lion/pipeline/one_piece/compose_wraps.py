"""wraps init from the owner picture itself: legs+shorts -> black track pants with a white side stripe, gloves -> white wrapped fists."""
import numpy as np, sys
from PIL import Image
from scipy import ndimage
view = sys.argv[1]
P = np.asarray(Image.open('/home/user/lion/ai/work/%s.png' % ('front' if view == 'F' else 'back')).convert('RGBA')).astype(np.float32) / 255
rgb, a = P[..., :3], P[..., 3]; H = W = 1024; yy, xx = np.mgrid[0:H, 0:W]
lum = rgb @ np.array((.3, .59, .11), np.float32); sat = rgb.max(-1) - rgb.min(-1)
body = a > 0.5
# boots: near black, low sat, below y 790
boot = body & (yy > 790) & (lum < 0.22)
legs = body & (yy >= 432) & (yy <= 845) & (xx > 385) & (xx < 640) & ~boot
if view == 'B':   # no tail
    tail = body & (yy > 430) & (np.abs(xx - 512) < 22) & (yy < 720)
    legs = legs & ~((yy > 650) & tail)
pants = ndimage.binary_closing(legs, iterations=6)
pants = ndimage.binary_dilation(pants, iterations=7) & (yy >= 432) & (yy <= 848) & (xx > 355) & (xx < 669)
pants &= ~(boot & (yy > 838))
if view == 'B': pants &= ~((np.abs(xx - 512) < 26) & (yy > 655) & (yy < 730))
# smooth the outer silhouette (no step at the old shorts hem)
from scipy.ndimage import minimum_filter1d, maximum_filter1d, gaussian_filter1d
rows = np.arange(432, 846); xl = np.full(1024, 9999.0); xr = np.full(1024, -1.0)
for y in rows:
    r = np.nonzero(pants[y])[0]
    if len(r): xl[y], xr[y] = r.min(), r.max()
ok = (xr > 0)
xls = gaussian_filter1d(minimum_filter1d(np.where(ok, xl, 9999), 70), 12); xrs = gaussian_filter1d(maximum_filter1d(np.where(ok, xr, -1), 70), 12)
for y in rows:
    if ok[y]:
        pants[y, int(xls[y]):int(xl[y]) + 1] = True; pants[y, int(xr[y]):int(xrs[y]) + 1] = True
if view == 'B':
    tz = (np.abs(xx - 512) < 24) & (yy > 440) & (yy < 740)
    for y in range(440, 740):
        lum[y, 488:537] = np.linspace(lum[y, 486], lum[y, 538], 49)
# shading from the picture, softened
L = ndimage.gaussian_filter(lum, 3); Lb = ndimage.gaussian_filter(np.where(legs, lum, 0), 22) / np.maximum(ndimage.gaussian_filter(legs.astype(np.float32), 22), 1e-3); sh = np.clip(0.13 + 0.45 * (L - Lb), 0.04, 0.26)
sh = ndimage.gaussian_filter(np.where(pants, sh, 0.12), 2)
out = rgb * a[..., None] + (1 - a[..., None])
col = np.stack([sh, sh, sh * 1.04], -1)
out = np.where(pants[..., None], col, out); alpha = np.where(pants, 1.0, a)
if view == 'B':
    tb = (np.abs(xx - 512) < 30) & (yy > 640) & (yy < 760) & ~pants; out[tb] = 1.0; alpha[tb] = 0
# waistband
wb = pants & (yy < 462); out[wb] = out[wb] * 0.85
# white side stripe along the outer edge of each leg
for side in (-1, 1):
    for y in range(470, 840):
        row = np.nonzero(pants[y])[0]
        if len(row) == 0: continue
        e = row.max() if side > 0 else row.min()
        x0 = e - side * 9; xs = np.arange(min(x0, x0 - side * 7), max(x0, x0 - side * 7) + 1)
        out[y, xs] = 0.93
# gloves -> white wrapped fists (shading kept), forearm wrap above the cuff
glove = body & (yy > 430) & (yy < 600) & ((xx < 372) | (xx > 652))
gl = ndimage.gaussian_filter(lum, 1.5)
wrap = glove.copy()
s = np.clip(0.88 + 0.45 * (gl - gl[glove].mean()), 0.55, 0.98)
band = 0.94 + 0.06 * np.cos((yy + 0.35 * xx) / 3.2)
out = np.where(wrap[..., None], np.stack([s * band, s * band * 0.99, s * band * 0.96], -1), out)
img = np.clip(out, 0, 1)
Image.fromarray((img * 255).astype(np.uint8)).save(f'init_wraps_{view}.png')
R = ndimage.binary_dilation(pants | wrap, iterations=3)
Image.fromarray((R * 255).astype(np.uint8)).save(f'mask_wraps_{view}.png')
Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8)).save(f'alpha_wraps_{view}.png')
print('wraps', view, pants.sum(), wrap.sum())
