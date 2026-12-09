"""Pack the workers' atlas cells into the game atlas: pack.py out.webp name1 name2 ... (rows in this order; dock-crew.js NAMES).
Transparent pixels get the colour of the nearest worker pixels (dilated), so mipmaps do not draw dark rims round the cards."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter
out, names = sys.argv[1], sys.argv[2:]
cells = [[Image.open(f'work/{n}/atlas/f{k}.png').convert('RGBA') for k in range(8)] for n in names]
cw, ch = cells[0][0].size
A = Image.new('RGBA', (cw * 8, ch * len(names)))
for r, row in enumerate(cells):
    for k, im in enumerate(row):
        a = np.asarray(im).astype(np.float32); rgb, al = a[..., :3], a[..., 3:] / 255
        acc, wsum = rgb * (al > .5), (al > .5).astype(np.float32)
        for rad in (2, 4, 8, 16, 32):  # fill outward from the figure
            bl = lambda x: uniform_filter(x[..., 0], 2 * rad + 1)[..., None]
            num = np.concatenate([bl(acc[..., i:i + 1]) for i in range(3)], -1); den = bl(wsum)
            hole = wsum[..., 0] == 0; fill = den[..., 0] > 1e-4
            sel = hole & fill; acc[sel] = num[sel] / den[sel]; wsum[sel] = 1
        o = np.concatenate([np.clip(acc, 0, 255), np.where(al > .5, 255, 0).astype(np.float32)], -1).astype(np.uint8)
        A.paste(Image.fromarray(o, 'RGBA'), (k * cw, r * ch))
A.save(out, 'WEBP', quality=86, method=6); print(out, A.size, os.path.getsize(out))
