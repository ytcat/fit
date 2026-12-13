"""Stick-figure contact sheet of a neutral clip, to choose the part to cut.  python3 sheet.py in.npz out.jpg [t0 t1] [step s]"""
import numpy as np, sys
from PIL import Image, ImageDraw
d = np.load(sys.argv[1]); P = d['P']; J = list(d['joints']); ix = J.index; fps = int(d['fps']); t0 = float(sys.argv[3]) if len(sys.argv) > 3 else 0; t1 = float(sys.argv[4]) if len(sys.argv) > 4 else len(P) / fps; step = float(sys.argv[5]) if len(sys.argv) > 5 else max(.1, (t1 - t0) / 40)
BON = [('hips', 'spine'), ('spine', 'neck'), ('neck', 'head'), ('head', 'top'), ('hips', 'hipL'), ('hipL', 'kneeL'), ('kneeL', 'ankleL'), ('ankleL', 'toeL'), ('hips', 'hipR'), ('hipR', 'kneeR'), ('kneeR', 'ankleR'), ('ankleR', 'toeR'),
       ('neck', 'shL'), ('shL', 'elbowL'), ('elbowL', 'wristL'), ('wristL', 'handL'), ('neck', 'shR'), ('shR', 'elbowR'), ('elbowR', 'wristR'), ('wristR', 'handR')]
ts = np.arange(t0, t1, step); cw, ch = 150, 190; cols = 10; rows = int(np.ceil(len(ts) / cols)); W = Image.new('RGB', (cw * cols * 2, ch * rows), (245, 245, 245)); dr = ImageDraw.Draw(W)
for k, t in enumerate(ts):
    p = P[min(len(P) - 1, int(t * fps))]; c = p[ix('hips')]; s = 85
    side = p[ix('hipL')] - p[ix('hipR')]; yaw = np.arctan2(side[1], side[0]); cs, sn = np.cos(-yaw), np.sin(-yaw); q = p - c; q = np.c_[q[:, 0] * cs - q[:, 1] * sn, q[:, 0] * sn + q[:, 1] * cs, p[:, 2]]   # turned to face -y
    for v, (ax, sg) in enumerate(((0, 1), (1, -1))):      # front view (x), side view (y)
        ox = (k % cols) * cw * 2 + v * cw + cw // 2; oy = (k // cols) * ch + ch - 14
        for a_, b_ in BON:
            col = (200, 40, 40) if a_.endswith('L') or b_.endswith('L') else (40, 60, 200) if a_.endswith('R') or b_.endswith('R') else (30, 30, 30)
            dr.line([(ox + sg * q[ix(a_), ax] * s, oy - q[ix(a_), 2] * s), (ox + sg * q[ix(b_), ax] * s, oy - q[ix(b_), 2] * s)], fill=col, width=2)
    dr.text(((k % cols) * cw * 2 + 3, (k // cols) * ch + 2), f'{t:.2f}s', fill=(0, 0, 0))
W.save(sys.argv[2], quality=85); print(W.size, len(ts))
