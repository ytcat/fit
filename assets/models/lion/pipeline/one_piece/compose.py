"""init picture + replace mask per look/view: owner picture kept where it stays, v7 render guide elsewhere."""
import numpy as np, sys
from PIL import Image, ImageDraw
from scipy import ndimage
look, view = sys.argv[1], sys.argv[2]
src = '/home/user/lion/ai/work/%s.png' % ('front' if view == 'F' else 'back')
P = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32) / 255
G = np.asarray(Image.open(('ga_%s.png' if view == 'F' else 'gaB_%s.png') % look).convert('RGBA')).astype(np.float32) / 255
H, W = 1024, 1024
yy, xx = np.mgrid[0:H, 0:W]
def poly(pts):
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon(pts, fill=255); return np.asarray(im) > 0
if view == 'F':
    mane = poly([(395, 0), (630, 0), (630, 150), (625, 240), (600, 262), (570, 282), (535, 296), (512, 300), (490, 296), (455, 282), (425, 262), (400, 240), (395, 150)])
else:
    mane = poly([(408, 0), (612, 0), (612, 150), (610, 235), (590, 255), (550, 278), (512, 290), (470, 278), (430, 255), (410, 235), (408, 150)])
if look == 'street':
    pl = P[..., :3] @ np.array((.3, .59, .11), np.float32)
    skin = (pl > 0.50) & (yy > 215) & ~((yy < 262) & (np.abs(xx - 512) < 60))
    mane = mane & ~ndimage.binary_dilation(skin, iterations=2)
    mane = ndimage.binary_opening(mane, iterations=2)
    R = ~mane
else:
    pants = (yy >= 428) & (yy <= 850) & (xx >= 368) & (xx <= 657)
    hands = ((xx >= 255) & (xx <= 372) | (xx >= 652) & (xx <= 770)) & (yy >= 405) & (yy <= 600)
    R = pants | hands
g = G[..., :3]; ga = G[..., 3]
sat = g.max(-1) - g.min(-1)
if look == 'wraps':
    tail = (g[..., 0] > g[..., 2] + 0.15) & (sat > 0.2) & (yy > 560) & (xx > 470) & (xx < 560)   # tail between the legs
    ga = np.where(tail, 0, ga)
    blue = (g[..., 2] > g[..., 0] + 0.08) & (yy > 780)       # v7 boots -> picture boots
    R = R & ~blue
lum = g @ np.array((.3, .59, .11), np.float32)
warm = (g[..., 0] > g[..., 2] + 0.05) & (sat > 0.06) & (ga > 0.5) & (yy > 420) & (xx > 400) & (xx < 625)
cloth = (ga > 0.5) & ~warm
fillc = np.stack([ndimage.gaussian_filter(g[..., c] * cloth, 12) for c in range(3)], -1) / np.maximum(ndimage.gaussian_filter(cloth.astype(np.float32), 12), 1e-3)[..., None]
g = np.where((warm & (yy < 520))[..., None], fillc, g)
if look == 'street':
    hw = (g[..., 0] > g[..., 2] + 0.05) & (sat > 0.06) & (yy < 340) & (ga > 0.3)
    hood = (yy > 228) & (yy < 340) & (np.abs(xx - 512) < 135) & (ga < 0.5)
    cl2 = (ga > 0.5) & ~hw & (yy > 250) & (yy < 420)
    hc = g[cl2].mean(0) * 0.85
    g = np.where((hw | hood)[..., None], hc, g); ga = np.where(hood, 1.0, ga)
ga = np.where(warm & (yy >= 520), 0, ga)
pc = P[..., :3] * P[..., 3:] + (1 - P[..., 3:])
out = np.where(R[..., None], g * ga[..., None] + (1 - ga[..., None]), pc)
alpha = np.where(R, ga, P[..., 3])
if look == 'wraps':
    pr = P[..., :3]; glove = (pr[..., 0] > pr[..., 1] + 0.25) & (P[..., 3] > 0.5)
    glove = ndimage.binary_dilation(glove, iterations=3) | (hands & (P[..., 3] > 0.5) & (yy > 455) & ((pr @ np.array((.3, .59, .11))) > 0.7))   # red leather + white cuff
    wrap = (sat < 0.12) & (lum > 0.55) & (ga > 0.5)
    useg = hands & (wrap | (glove & (ga > 0.5)))
    usep = hands & ~useg & ~glove
    out = np.where(useg[..., None], g, np.where(usep[..., None], pc, np.where(hands[..., None], 1.0, out)))
    alpha = np.where(useg, 1.0, np.where(usep, P[..., 3], np.where(hands, 0.0, alpha)))
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(f'init_{look}_{view}.png')
Image.fromarray((R * 255).astype(np.uint8)).save(f'mask_{look}_{view}.png')
Image.fromarray((alpha * 255).astype(np.uint8)).save(f'alpha_{look}_{view}.png')
print('composed', look, view, R.mean())
