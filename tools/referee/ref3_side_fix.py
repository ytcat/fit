"""side-view cleanup: ref3_side_fix.py in.png out.png headbottom armx0 armx1 army0 army1
erases the generated head (rows above headbottom + the grey jaw left of the body) to the background,
repaints the grey forearm as white sleeve down to the wrist, keeps the hand below."""
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
i, o = sys.argv[1:3]; hb, ax0, ax1, ay0, ay1 = map(int, sys.argv[3:8])
A = np.array(Image.open(i).convert('RGB')).astype(float); H, W, _ = A.shape
L = np.median(A[:, 3:30], 1); R = np.median(A[:, W - 30:W - 3], 1); t = (np.arange(W) / (W - 1))[None, :, None]
BG = L[:, None, :] * (1 - t) + R[:, None, :] * t
yy, xx = np.mgrid[:H, :W]; m = A.mean(-1); sat = A.max(-1) - A.min(-1); diff = np.abs(A - BG).sum(-1) > 14
head = diff & ((yy < hb) | ((yy < hb + 50) & (m < 190) & (sat < 16)) ) & (yy < hb + 50) & ~((m > 200) & (yy > hb - 10))
head = ndimage.binary_dilation(head, iterations=3) & (yy < hb + 52) & ~((m > 200) & (yy > hb - 5)) & ~((m < 50) & (yy > hb))
A[head] = BG[head]
grey = (m > 80) & (m < 185) & (sat < 16) & diff & (xx > ax0) & (xx < ax1) & (yy > ay0) & (yy < ay1)
lab, n = ndimage.label(grey); grey = lab == np.argmax(np.bincount(lab.ravel())[1:]) + 1
grey = ndimage.binary_closing(ndimage.binary_dilation(grey, iterations=2), iterations=4) & (xx > ax0) & (xx < ax1) & (yy > ay0) & (yy < ay1)
ys = np.nonzero(grey)[0]; cut = ys.min() + int((ys.max() - ys.min()) * .62)
sl = grey & (yy < cut); A[sl] = np.clip(A[sl] - A[sl].mean() + 226, 0, 255); A[grey & (abs(yy - cut) < 3)] = 198
oi = Image.fromarray(A.astype(np.uint8)); b = oi.filter(ImageFilter.GaussianBlur(1.5))
edge = ndimage.binary_dilation(sl, iterations=3) ^ ndimage.binary_erosion(sl, iterations=2)
oi.paste(b, (0, 0), Image.fromarray((edge * 255).astype(np.uint8))); oi.save(o)
