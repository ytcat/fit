"""Tileable pattern pictures drawn with numpy/PIL: floral print, cable-knit height map, rib height map, striped linen."""
import numpy as np, math, os, sys
from PIL import Image, ImageDraw, ImageFilter
def floral(path, S=1024, n=560, seed=3):
    rng = np.random.default_rng(seed)
    im = Image.new('RGB', (S * 3, S * 3), (236, 218, 186)); d = ImageDraw.Draw(im)
    pal = [(214, 98, 52), (226, 120, 88), (236, 146, 110), (205, 118, 60), (222, 104, 90), (240, 170, 120)]
    leaf = [(104, 130, 70), (86, 114, 62)]
    pts = rng.random((n, 2)) * S
    for (px, py) in pts:
        r = rng.uniform(9, 15); col = pal[rng.integers(len(pal))]; a0 = rng.uniform(0, 6.3)
        for ox in (0, S, 2 * S):
            for oy in (0, S, 2 * S):
                cx, cy = px + ox, py + oy
                for j in range(2):                                   # two leaves
                    a = a0 + j * 2.6 + .8; lx, ly = cx + math.cos(a) * r * 1.25, cy + math.sin(a) * r * 1.25
                    d.ellipse((lx - r * .45, ly - r * .22, lx + r * .45, ly + r * .22), fill=leaf[j])
                for k in range(5):                                   # five round petals
                    a = a0 + k * 2 * math.pi / 5; qx, qy = cx + math.cos(a) * r * .5, cy + math.sin(a) * r * .5
                    d.ellipse((qx - r * .42, qy - r * .42, qx + r * .42, qy + r * .42), fill=col)
                d.ellipse((cx - r * .2, cy - r * .2, cx + r * .2, cy + r * .2), fill=(236, 200, 110))
    im = im.crop((S, S, 2 * S, 2 * S)).filter(ImageFilter.GaussianBlur(.8)); im.save(path)
def cable(path, S=512):
    """Height map, one tile = one cable column flanked by moss and purl stripes; u across, v along the knit."""
    u, v = np.meshgrid(np.linspace(0, 1, S, endpoint=False), np.linspace(0, 1, S, endpoint=False))
    h = np.zeros((S, S))
    # two crossing ropes of the cable (centre band u .3-.7), twisting with v
    for ph in (0, math.pi):
        c = .5 + .11 * np.sin(2 * math.pi * 2 * v + ph); w = np.exp(-((u - c) / .085) ** 2)
        front = .8 + .2 * np.sin(2 * math.pi * 2 * v + ph + math.pi / 2)
        h = np.maximum(h, w * front)
    # knit stitches: small V bumps everywhere
    st = .5 + .5 * np.cos(2 * math.pi * (u * 16 + np.abs(((v * 24) % 1) - .5)))
    h = h * .8 + .12 * st * (1 - h)
    # purl ridges either side of the cable and a plain rib between columns
    for c in (.17, .83): h += .45 * np.exp(-((u - c) / .025) ** 2)
    h = np.clip(h, 0, 1); Image.fromarray((h * 255).astype(np.uint8)).save(path)
def rib(path, S=256):
    u, v = np.meshgrid(np.linspace(0, 1, S, endpoint=False), np.linspace(0, 1, S, endpoint=False))
    h = .5 + .5 * np.cos(2 * math.pi * u * 8); h = h ** .6
    Image.fromarray((h * 255).astype(np.uint8)).save(path)
def towel(path, S=512):
    im = np.zeros((S, S, 3)) + np.array([236, 228, 210]) / 255
    yy = np.arange(S)[:, None] / S
    for c in (.07, .10): im[np.abs(yy[:, 0] - c) < .007] = np.array([176, 52, 48]) / 255
    for c in (.12, .15, .85, .88): im[:, np.abs(np.arange(S) / S - c) < .006] = np.array([176, 52, 48]) / 255
    rng = np.random.default_rng(1); im *= (1 - .06 * rng.random((S, S, 1)))
    Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(path)
def make_all(d):
    os.makedirs(d, exist_ok=True)
    for n, f in (('floral', floral), ('cable', cable), ('rib', rib), ('towel', towel)):
        p = os.path.join(d, n + '.png')
        if not os.path.exists(p): f(p)
if __name__ == '__main__': make_all(sys.argv[1] if len(sys.argv) > 1 else 'out/tex')
