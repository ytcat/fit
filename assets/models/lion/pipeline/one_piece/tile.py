import sys
from PIL import Image
pre, names, out = sys.argv[1], sys.argv[2].split(','), sys.argv[3]
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 5
ims = [Image.open(pre + n + '.jpg').resize((262, 568)) for n in names]
rows = (len(ims) + cols - 1) // cols
c = Image.new('RGB', (262 * cols, 568 * rows)); [c.paste(im, (262 * (i % cols), 568 * (i // cols))) for i, im in enumerate(ims)]; c.save(out)
