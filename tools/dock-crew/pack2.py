"""Pack the workers' pose cells into the game atlas: pack2.py out.webp name1 .. name8 (dock-crew.js NAMES order).
Layout (dock-crew.js): worker n, pose p (POSES order), stored direction k = 0..4 (5..7 are drawn mirrored) -> cell
i = (n*6 + p)*5 + k at column i % 16, row floor(i / 16) of a 16 x 16 grid (240 of 256 cells used).
Transparent pixels get the colour of the nearest worker pixels (dilated), so mipmaps do not draw dark rims round the cards."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter
POSES = ['idle', 'raise', 'clapA', 'clapB', 'pumpMid', 'cheer']; DIRS = 5; GRID = 16
out, names = sys.argv[1], sys.argv[2:]; work = os.environ.get('WORK', 'work'); AT = os.environ.get('ATLAS', 'atlas2')  # town crowd: ATLAS=atlasT
def dilate(im):
    a = np.asarray(im).astype(np.float32); rgb, al = a[..., :3], a[..., 3:] / 255
    acc, wsum = rgb * (al > .5), (al > .5).astype(np.float32)
    for rad in (2, 4, 8, 16, 32):
        bl = lambda x: uniform_filter(x[..., 0], 2 * rad + 1)[..., None]
        num = np.concatenate([bl(acc[..., i:i + 1]) for i in range(3)], -1); den = bl(wsum)
        sel = (wsum[..., 0] == 0) & (den[..., 0] > 1e-4); acc[sel] = num[sel] / den[sel]; wsum[sel] = 1
    return Image.fromarray(np.concatenate([np.clip(acc, 0, 255), np.where(al > .5, 255, 0).astype(np.float32)], -1).astype(np.uint8), 'RGBA')
cw, ch = Image.open(f'{work}/{names[0]}/{AT}/idle_0.png').size
A = Image.new('RGBA', (cw * GRID, ch * GRID))
for n, name in enumerate(names):
    for p, pose in enumerate(POSES):
        for k in range(DIRS):
            i = (n * len(POSES) + p) * DIRS + k
            A.paste(dilate(Image.open(f'{work}/{name}/{AT}/{pose}_{k}.png').convert('RGBA')), ((i % GRID) * cw, (i // GRID) * ch))
A.save(out, 'WEBP', quality=86, method=6); print(out, A.size, os.path.getsize(out))
