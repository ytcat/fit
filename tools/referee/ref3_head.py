"""paste a photo rhino head onto a body picture: ref3_head.py body.png head.png out.png x0 x1 ytop ychin width [cut]
erases the body picture's head box (x0..x1, ytop..ychin) to the background colour, pastes the head (its own white background cut away,
the lower `cut` part kept) centred with its bottom at ychin+overlap, and puts the body's bow tie / collar band back on top."""
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
b, h, out = sys.argv[1:4]; x0, x1, yt, yc, W = map(int, sys.argv[4:9]); cut = float(sys.argv[9]) if len(sys.argv) > 9 else .8
B = np.array(Image.open(b).convert('RGB')).astype(float); orig = B.copy()
bg = np.median(np.concatenate([B[yt:yc, max(0, x0 - 40):x0 - 5].reshape(-1, 3), B[yt:yc, x1 + 5:x1 + 40].reshape(-1, 3)]), 0)
gy = np.linspace(0, 1, yc - yt)[:, None, None]   # keep the background's slight vertical gradient
top, bot = B[max(0, yt - 5), x0 - 30], bg
if not __import__('os').environ.get('NOERASE'): B[yt:yc, x0:x1] = np.median(B[yt:yc, 3:30], 1)[:, None, :] if __import__('os').environ.get('ROWBG') else bg   # ROWBG: per-row background from the left margin
H = np.array(Image.open(h).convert('RGB')); H = H[:, ::-1].copy() if __import__('os').environ.get('MIRROR') else H; m = H.min(-1) < int(__import__('os').environ.get('THR', 225))
m = ndimage.binary_opening(m, iterations=2); lab, n = ndimage.label(m); m = lab == np.argmax(np.bincount(lab.ravel())[1:]) + 1; m = ndimage.binary_erosion(ndimage.binary_fill_holes(m), iterations=4)   # no white halo
ys, xs = np.nonzero(m); m[int(ys.min() + (ys.max() - ys.min()) * cut):] = False; ys, xs = np.nonzero(m)
c = H[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; c = np.repeat(c.mean(-1, keepdims=True), 3, -1).astype(np.uint8) if __import__('os').environ.get('GREY') else c; cm = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
s = W / c.shape[1]; w, hh = W, int(c.shape[0] * s)
hi = Image.fromarray(c).resize((w, hh), Image.LANCZOS)
fade = np.ones(cm.shape); n = int(cm.shape[0] * float(__import__('os').environ.get('FADE', .12))); fade[-n:] = np.linspace(1, 0, n)[:, None]   # the neck fades into the collar
hm = Image.fromarray((cm * fade * 255).astype(np.uint8)).resize((w, hh), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.5))
R = float(__import__('os').environ.get('ROT', 0))
if R: hi = hi.rotate(R, Image.BICUBIC, expand=True); hm = hm.rotate(R, Image.BICUBIC, expand=True); w, hh = hi.size   # tilt the head (negative = snout-left head lifts its snout)
o = Image.fromarray(B.astype(np.uint8)); cx = (x0 + x1) // 2 + int(__import__('os').environ.get('XOFF', 0)); o.paste(hi, (cx - w // 2, yc + int(__import__('os').environ.get('DROP', 12)) - hh), hm)
O = np.array(o).astype(float)
tie = (orig.max(-1) < 60); tie[:yc - 8] = False; tie[yc + 45:] = False; tie[:, :x0] = False; tie[:, x1:] = False   # bow tie back on top
O[tie] = orig[tie]; Image.fromarray(O.astype(np.uint8)).save(out); print('head', w, hh, 'at', cx - w // 2, yc + 12 - hh)
