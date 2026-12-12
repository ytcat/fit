"""background off a reference picture (rembg), keep the biggest piece, square pad.  cut.py in.png out.png"""
import sys, numpy as np
from PIL import Image
from rembg import remove, new_session
from scipy import ndimage
im = Image.open(sys.argv[1]).convert('RGB'); o = np.asarray(remove(im, session=new_session('u2net'))).copy()
m = o[..., 3] > 128; lab, n = ndimage.label(m)
if n > 1:
    k = 1 + np.argmax(ndimage.sum(m, lab, range(1, n + 1))); m = lab == k
m = ndimage.binary_fill_holes(m); o[..., 3] = np.where(m, np.maximum(o[..., 3], 0), 0); o[..., :3] = np.asarray(im)
Image.fromarray(o).save(sys.argv[2]); print('cut', sys.argv[2], 'coverage', m.mean().round(3))
