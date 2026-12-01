"""Pack 48 RGBA turntable renders into an 8 × 6 WebP atlas.
Run: python tools/blender/pack-town-loader-gloves.py /tmp/gloves assets/brand/town-loader-gloves.webp
"""
from pathlib import Path
from PIL import Image
import sys

folder, output = map(Path, sys.argv[1:3])
atlas = Image.new('RGBA', (192 * 8, 192 * 6))
for index in range(48):
    with Image.open(folder / f'{index:02}.png') as frame:
        if frame.size != (192, 192):
            raise SystemExit(f'Wrong size in frame {index}: {frame.size}')
        atlas.paste(frame.convert('RGBA'), (index % 8 * 192, index // 8 * 192))
atlas.save(output, 'WEBP', quality=88, alpha_quality=92, method=6)
