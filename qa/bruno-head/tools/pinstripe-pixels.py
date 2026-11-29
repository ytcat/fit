"""Verify matched studio frames: recoloured cap only, with real alternating pinstripes."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(sys.argv[1])
frames = ["front", "three-quarter", "side", "rear", "rear-raised", "cap-top", "other-side"]
limits = dict.fromkeys(frames, 378) | {"cap-top": 466}
report = {}
for frame in frames:
    a, b = (np.asarray(Image.open(root / k / (frame + ".png")).convert("RGB"), dtype=np.int16)
            for k in ("before", "after"))
    assert a.shape == b.shape == (852, 393, 3)
    diff = np.abs(a - b).max(axis=-1)
    report[frame] = {"changed": int((diff > 6).sum()), "pixel_limit": limits[frame],
                     "changed_below_cap": int(np.count_nonzero(diff[limits[frame]:]))}
    assert report[frame]["changed"] > 2500 and report[frame]["changed_below_cap"] == 0
    if frame != "front":
        continue
    ap, bp = (im[300:337, 113:281] for im in (a, b))
    old_chroma, new_chroma = (int(np.median(np.ptp(s, axis=2))) for s in (ap, bp))
    avg = bp.mean(axis=(0, 2))
    dark = [i for i in range(5, len(avg) - 5) if avg[i] == min(avg[i-4:i+5])
            and min(max(avg[i-5:i]), max(avg[i+1:i+6])) - avg[i] > 3]
    spacings = np.diff(dark)
    report[frame].update(old_chroma=old_chroma, new_chroma=new_chroma,
                         stripe_centres=dark, median_spacing=float(np.median(spacings)))
    assert old_chroma > 25 and new_chroma <= 5
    assert len(dark) >= 10 and (np.abs(spacings - 14) <= 2).mean() > .8
print(json.dumps(report, indent=2))
