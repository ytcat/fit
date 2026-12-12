"""Cut the referee pictures (white shirt on a white background, which rembg cannot separate): the body silhouette comes from the
guide rendered on green (work/referee/m_<view>.png, town/guide2.html ?bg=00ff00), the head and everything not white from the picture.
Writes WD/{front,right,back}.png (RGBA) and hi_*.png like src/prep_imgs.py. python3 cut.py <front> <right> <back>"""
import sys, numpy as np; from PIL import Image; from scipy import ndimage
import os; WD = os.environ.get('WD', 'work/referee/')
for v, f in zip(('front', 'right', 'back'), sys.argv[1:4]):
    a = np.array(Image.open(f).convert('RGB')).astype(int); g = np.array(Image.open(WD + 'm_' + v + '.png').convert('RGB')).astype(int)
    gm = ~((g[..., 1] > 200) & (g[..., 0] < 60) & (g[..., 2] < 60)); top = np.nonzero(gm.any(1))[0][0]; gm[:top + 100] = False   # body below the guide's head
    fg = ndimage.binary_dilation(gm, iterations=3) | (a.min(-1) < 240)
    fg = ndimage.binary_opening(fg, iterations=1)
    lab, n = ndimage.label(fg); sz = np.bincount(lab.ravel()); sz[0] = 0; fg = np.isin(lab, np.nonzero(sz > 800)[0])
    al = (ndimage.gaussian_filter(fg.astype(float), .7) * 255).astype(np.uint8)
    Image.fromarray(np.dstack([a.astype(np.uint8), al]), 'RGBA').save(WD + v + '.png')
    im = Image.fromarray(a.astype(np.uint8)); im.resize((im.width * 5 // 2, im.height * 5 // 2), Image.LANCZOS).save(WD + 'hi_' + v + '.png'); print(v, round(fg.mean(), 3))
