"""cut the picked pictures out of their background (rembg) -> WD/{front,right,back}.png + 2.5x hi_*.png"""
import sys, os, numpy as np
from PIL import Image
from rembg import remove, new_session
WD = os.environ['WD']; s = new_session('u2net')
for k, f in zip(('front', 'right', 'back'), sys.argv[1:4]):
    im = Image.open(f).convert('RGB'); o = remove(im, session=s); a = np.asarray(o)[..., 3]; print(k, round((a > 128).mean(), 3))
    o.save(WD + k + '.png'); im.resize((int(im.width * 2.5), int(im.height * 2.5)), Image.LANCZOS).save(WD + 'hi_' + k + '.png')
