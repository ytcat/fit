"""Measure the inherited lower-back opening in matched actual WebGL cloth-only renders."""
from pathlib import Path
import json, sys
from PIL import Image

root = Path(sys.argv[1])
b, a = [Image.open(root / side / "walk_rear_mesh-only.png").convert("RGB") for side in ("before", "after")]
assert (393,852) == b.size == a.size
amb = b.getpixel((15,20))
assert a.getpixel((15,20)) == amb

def holes(im):
    # The known rear hem opening on the fixed diagnostic plan and camera.
    # Exclude the contour beyond the fabric, so this measures the opening
    # rather than silhouette drift when the shoulder layer is changed.
    return [(x,y) for y in range(518,532) for x in range(59,76)
            if max(abs(u-v) for u,v in zip(im.getpixel((x,y)),amb)) <= 5]

pre, after = holes(b), holes(a)
result = {"before_background_pixels_inside_hem":len(pre),
          "after_background_pixels_inside_hem":len(after),
          "threshold_rgb_max":5}
print(json.dumps(result))
assert len(pre)>=25 and len(after)<=len(pre)*.2, result
print("PASS the same rear hem does not show background through its interior")
