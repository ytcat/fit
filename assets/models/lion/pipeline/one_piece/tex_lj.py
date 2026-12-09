"""numpy: graded colour + ORM for the generated body. usage: tex_lj.py look"""
import numpy as np, sys
from PIL import Image
from scipy import ndimage
look = sys.argv[1]; W = f'/home/user/lion/ai/lj/{look}/'
d = np.load(W + 'maps.npz'); valid = d['valid']; R = valid.shape[0]
idx = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True)
pos = d['pos'][idx[0], idx[1]].reshape(-1, 3)
ao = np.asarray(Image.fromarray((np.clip(d['ao'], 0, 1) * 255).astype(np.uint8)).resize((R, R), Image.BILINEAR), np.float32).reshape(-1) / 255
col = np.asarray(Image.open(W + 'col_proj.png').convert('RGB'))[::-1].reshape(-1, 3).astype(np.float32) / 255
X, Y, Z = pos.T
coef = np.load('/home/user/lion/ai/lj/lut.npy')
r, g, b = col.T
F = np.stack([np.ones_like(r), r, g, b, r * r, g * g, b * b, r * g, g * b, r * b], 1)
graded = np.clip(F @ coef, 0, 1)
warm = np.clip((r - b - 0.04) / 0.08, 0, 1) * np.clip((col.max(1) - 0.10) / 0.1, 0, 1)
warm = ndimage.gaussian_filter(warm.reshape(R, R), 1.0).reshape(-1)
out = col * (1 - warm[:, None]) + graded * warm[:, None]
lum = col @ np.array((.3, .59, .11), np.float32); sat = col.max(1) - col.min(1)
conf = np.load(W + 'conf.npy').reshape(-1)
nrm = d['nrm'][idx[0], idx[1]].reshape(-1, 3)
def noise3(P, scale, seed, oct=4):
    rng = np.random.default_rng(seed); o = np.zeros(len(P), np.float32); amp = 1.0; tot = 0
    for k in range(oct):
        for _ in range(3):
            v = rng.normal(0, 1, 3).astype(np.float32); v /= np.linalg.norm(v); f = scale * (2 ** k) * (0.8 + 0.4 * rng.random())
            o += amp * np.sin(P @ (v * f) + rng.random() * 6.28).astype(np.float32)
        tot += 3 * amp; amp *= 0.55
    return o / np.sqrt(tot)
P32 = pos.astype(np.float32)
streak = noise3(P32 * np.array((1, 1, 0.3), np.float32), 140.0, 5, 3); lo = noise3(P32, 9.0, 1, 3)
gr = ndimage.gaussian_filter(np.random.default_rng(3).standard_normal((R, R)).astype(np.float32), 0.8); gr = (gr / gr.std()).reshape(-1)
unseen = 1 - np.clip((conf - 0.3) / 0.5, 0, 1)
unseen = ndimage.gaussian_filter(unseen.reshape(R, R), 2).reshape(-1)
amp = np.where(warm > 0.5, 1.0, 0.45)
out = out * (1 + unseen[:, None] * amp[:, None] * (0.10 * streak + 0.06 * lo + 0.04 * gr)[:, None])
if look == 'wraps':
    # track pants: projected side stripes smear at grazing angles -> clean dark cloth + a stripe along each leg's outer side
    pants = (Z > 0.15) & (Z < 1.0) & (warm < 0.5) & (np.abs(X) < 0.36)
    lw_ = np.array((.3, .59, .11), np.float32)
    lumo = out @ lw_
    darkc = pants & (lumo < 0.22)
    base = np.median(out[darkc], 0); bl_ = float(base @ lw_)
    bright = pants & (lumo > bl_ + 0.10)
    sh = np.clip(ndimage.gaussian_filter(np.where(darkc, lumo, bl_).reshape(R, R), 6).reshape(-1) / max(bl_, 1e-3), 0.6, 1.4)
    out[bright] = base[None] * sh[bright, None]
    wb = (Z >= 1.0) & (Z < 1.12) & (warm < 0.5) & (np.abs(X) < 0.30) & (lumo > bl_ + 0.15); out[wb] = base[None] * sh[wb, None]   # old shorts waistband
    pz = (pants | wb) & (Z > 0.2); out[pz] = base[None] * np.clip(sh[pz, None], 0.85, 1.15) * (1 + 0.04 * gr[pz, None])   # even cotton, no projected streaks
    out[pants | wb] *= 1.3                                          # charcoal cotton, not glossy black
    stripe = np.zeros(len(col), np.float32)
    for sg in (1, -1):
        legs = [((sg * 0.15, 0.0, 1.00), (sg * 0.19, 0.02, 0.51)), ((sg * 0.19, 0.02, 0.51), (sg * 0.235, 0.045, 0.13))]
        m = pants & (X * sg > 0.02); mi = np.nonzero(m)[0]
        Pm = pos[m]; best = np.full(len(mi), 9.0)
        for A, B in legs:
            A = np.array(A); B = np.array(B); ab = B - A; t = ((Pm - A) @ ab) / (ab @ ab); tc = np.clip(t, 0, 1); r = Pm - (A + tc[:, None] * ab)
            u = np.array((sg, 0, 0.0)); u = u - ab * (u @ ab) / (ab @ ab); u /= np.linalg.norm(u); w = np.cross(ab / np.linalg.norm(ab), u)
            ang = np.arctan2(r @ w, r @ u); arc = np.abs(ang) * np.linalg.norm(r, axis=1)
            best = np.minimum(best, np.where((t > -0.05) & (t < 1.05), arc, 9.0))
        stripe[mi] = np.maximum(stripe[mi], np.clip((0.013 - best) / 0.003, 0, 1))
    stripe[(Z > 0.985) | (Z < 0.17)] = 0
    stripe = ndimage.gaussian_filter(stripe.reshape(R, R), 0.7).reshape(-1)
    out = out * (1 - stripe[:, None]) + np.array((0.90, 0.90, 0.88), np.float32)[None] * (0.75 + 0.25 * sh[:, None]) * stripe[:, None]
    rough_pants = (Z > 0.14) & (Z < 1.16) & (warm < 0.5) & (np.abs(X) < 0.38) & (lumo < 0.3)
    print('pants texels', int(pants.sum()), 'bright replaced', int(bright.sum()), 'stripe', int((stripe > 0.5).sum()))
rough = np.full(len(col), 0.88, np.float32)
rough[(Z < 0.26) & (lum < 0.25) & (sat < 0.12)] = 0.42                      # boots / shoe leather
if look == 'ring':
    rough[(Z > 0.6) & (Z < 1.05) & (b > r + 0.04)] = 0.50                    # satin shorts
if look == 'street':
    rough[(Z < 0.2) & (lum > 0.6)] = 0.6                                      # sneakers
if look == 'wraps': rough[rough_pants & (Z > 0.26)] = 0.96                     # matte cotton track pants
rough = ndimage.gaussian_filter(rough.reshape(R, R), 1.5)
img = np.clip(out, 0, 1).reshape(R, R, 3)
Image.fromarray((img * 255 + .5).astype(np.uint8)[::-1]).save(W + 'col.png')
orm = np.stack([0.40 + 0.60 * ao.reshape(R, R), rough, np.zeros((R, R), np.float32)], -1)
Image.fromarray((np.clip(orm, 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(W + 'orm.png')
print('tex done', look, 'fur share', (warm > 0.5).mean().round(3))
