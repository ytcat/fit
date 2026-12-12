"""spread the arms of a front/back picture: ref3_arms.py in.png alpha.png out.png xl xr ang [pivot_y]
the arm = everything outside the torso columns xl..xr (from the cut-out's alpha), rotated outward by ang degrees about its
root at the torso edge; what it leaves behind becomes background, so the 3D model gets a clear gap under each arm."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage
i, al, o = sys.argv[1:4]; xl, xr = int(sys.argv[4]), int(sys.argv[5]); ang = float(sys.argv[6]); py = int(sys.argv[7]) if len(sys.argv) > 7 else 225
A = np.array(Image.open(i).convert('RGB')).astype(float); H, W, _ = A.shape
M = np.array(Image.open(al))[..., 3] > 100
L = np.median(A[:, 3:30], 1); R = np.median(A[:, W - 30:W - 3], 1); t = (np.arange(W) / (W - 1))[None, :, None]
BG = L[:, None, :] * (1 - t) + R[:, None, :] * t
yy, xx = np.mgrid[:H, :W]; out = A.copy()
for s, edge in ((-1, xl), (1, xr)):
    arm = M & ((xx < edge) if s < 0 else (xx > edge)) & (yy > py - 50) & (yy < 520)
    lab, n = ndimage.label(arm); arm = lab == np.argmax(np.bincount(lab.ravel())[1:]) + 1
    arm = ndimage.binary_dilation(arm, iterations=2) & ((xx < edge) if s < 0 else (xx > edge))
    out[arm] = BG[arm]
    th = np.radians(ang) * s * -1 * -1   # outward: left arm counter-clockwise on screen, right arm clockwise
    c, sn = np.cos(-s * np.radians(ang)), np.sin(-s * np.radians(ang))
    px, pyv = edge, py
    # inverse map: for each target pixel, the source pixel rotated back
    dx, dy = xx - px, yy - pyv; sx = px + c * dx + sn * dy; sy = pyv - sn * dx + c * dy
    sxi, syi = np.clip(np.round(sx).astype(int), 0, W - 1), np.clip(np.round(sy).astype(int), 0, H - 1)
    take = arm[syi, sxi] & ((xx < edge + 3) if s < 0 else (xx > edge - 3))
    out[take] = A[syi[take], sxi[take]]
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(o)
