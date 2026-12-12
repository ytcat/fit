"""shirt collar band at the neck base + black shoes: ref3_collar.py in.png out.png cx cy rx ry shoeY"""
import sys, numpy as np
from PIL import Image
i, o = sys.argv[1:3]; cx, cy, rx, ry, sy = map(int, sys.argv[3:8])
A = np.array(Image.open(i).convert('RGB')).astype(float); orig = A.copy(); H, W, _ = A.shape
yy, xx = np.mgrid[:H, :W]; d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
d2 = ((xx - cx) / (rx * .9)) ** 2 + ((yy - (cy - ry * .9)) / ry) ** 2
band = (d < 1) & (d2 > 1)                                  # crescent: the collar curving round the front of the neck
shade = 240 - 22 * np.clip(d2 - 1, 0, 1.5) - 26 * np.abs(xx - cx) / rx
A[band] = np.stack([shade] * 3, -1)[band]
tie = (orig.max(-1) < 60) & (abs(yy - cy) < ry * 2) & (abs(xx - cx) < rx); A[tie] = orig[tie]
shoe = (yy > sy) & (orig.max(-1) - orig.min(-1) > 12) & (orig.mean(-1) < 120)   # brown shoes -> black leather
A[shoe] = (orig[shoe].mean(-1, keepdims=True) * .45)
Image.fromarray(A.clip(0, 255).astype(np.uint8)).save(o)
