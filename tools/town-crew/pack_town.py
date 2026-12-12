"""Pack one town figure's cells into its game picture: pack_town.py <who> <out.webp>  (town-crew.js layout)
Pose p (0 idle, 1..8 walk0..7), stored direction k (0..4) -> cell i = p*5 + k at column i % 8, row floor(i / 8) of 8 x 6 cells."""
import sys, os
sys.path.insert(0, '/home/user/dockcrew/src')
from PIL import Image
import importlib.util
spec = importlib.util.spec_from_file_location('pk', '/home/user/dockcrew/src/pack2.py')
who, out = sys.argv[1], sys.argv[2]; work = os.environ.get('WORK', '/home/user/dockcrew/work')
src = open('/home/user/dockcrew/src/pack2.py').read(); dilate_src = src[src.index('def dilate'):src.index('cw, ch =')]
import numpy as np
from scipy.ndimage import uniform_filter
exec(dilate_src)
POSES = ['idle'] + ['walk%d' % i for i in range(8)]; DIRS, COLS, ROWS = 5, 8, 6
cw, ch = Image.open(f'{work}/{who}/atlasT/idle_0.png').size
A = Image.new('RGBA', (cw * COLS, ch * ROWS))
for p, pose in enumerate(POSES):
    for k in range(DIRS):
        i = p * DIRS + k
        A.paste(dilate(Image.open(f'{work}/{who}/atlasT/{pose}_{k}.png').convert('RGBA')), ((i % COLS) * cw, (i // COLS) * ch))
A.save(out, 'WEBP', quality=86, method=6); print(out, A.size, os.path.getsize(out))
