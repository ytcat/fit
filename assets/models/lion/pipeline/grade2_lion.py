import numpy as np, os
from PIL import Image
from scipy import ndimage
W = '/home/user/lion/ai/work/'
d = np.load(W + 'maps.npz'); valid = d['valid']; vi = np.nonzero(valid)
P = d['pos'][vi].astype(np.float32); Nn = d['nrm'][vi].astype(np.float32); del d
conf = np.load(W + 'conf.npy')[vi]
colim = np.asarray(Image.open(W + 'col.png').convert('RGB'))[::-1].astype(np.float32) / 255
C = colim[vi]
X, Y, Z = P[:, 0], P[:, 1], P[:, 2]; NX, NY, NZ = Nn[:, 0], Nn[:, 1], Nn[:, 2]; ax = np.abs(X)
lum = C @ np.array((.3, .59, .11), np.float32)
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def noise3(p, seed):
    i = np.floor(p).astype(np.int64); f = (p - i).astype(np.float32); f = f * f * (3 - 2 * f)
    def h(a, b, c):
        n = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791) ^ (seed * 2654435761)
        n = (n ^ (n >> 13)) * 1274126177; n = n ^ (n >> 16)
        return ((n & 0xFFFF) / 65535.0).astype(np.float32)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + w * h(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz)
    return out


def vox_mean(val, m, h):
    """mean of val[m] in 3D cells of size h (3 shifted grids averaged): a blur that follows the surface, not the UV islands"""
    out = np.zeros(len(val), np.float32); cnt = np.zeros(len(val), np.float32)
    for sh in (0.0, 0.33, 0.66):
        q = np.floor(P / h + sh).astype(np.int64); key = (q[:, 0] + 512) + (q[:, 1] + 512) * 1024 + (q[:, 2] + 512) * 1048576
        u, inv = np.unique(key[m], return_inverse=True); mean = np.bincount(inv, weights=val[m]) / np.bincount(inv)
        idx = np.clip(np.searchsorted(u, key), 0, len(u) - 1); ok = u[idx] == key
        out += np.where(ok, mean[idx], 0); cnt += ok
    return np.where(cnt > 0, out / np.maximum(cnt, 1), np.nan)


# ================= ring shorts (same UVs: the shorts are the sculpted ones, split off the body) =================
cy = float(np.median(Y[(Z > 0.8) & (Z < 1.1) & (ax < 0.3)]))
reg = (Z > 0.5) & (Z < 1.22) & (ax < 0.42)
white = (C.max(1) - C.min(1) < 0.16 * np.maximum(C.max(1), 1e-3)) & (lum > 0.5) & reg & (Z > 0.98)
zt = float(np.percentile(Z[white], 97)); zw = zt - 0.068; print('white z percentiles', np.percentile(Z[white], [5, 25, 50, 75, 97]).round(3))
print('waistband from z', round(zw, 3), 'white texels', int(white.sum()))
navyp = (C[:, 2] > C[:, 0] + 0.03) & (lum < 0.45) & reg
base = vox_mean(lum, navyp, 0.05); det = np.where(np.isfinite(base) & navyp & (conf > 0.3), lum / np.maximum(base, 1e-3), 1.0)
det = np.clip(det, 0.6, 1.5)
fold = 0.5 * noise3(np.stack([X * 9, Y * 9, Z * 30], 1), 5) + 0.5 * noise3(np.stack([X * 22, Y * 22, Z * 60], 1), 6)
navy = np.array((0.022, 0.036, 0.13), np.float32); col = navy[None] * (det ** 0.9)[:, None] * (0.82 + 0.36 * fold)[:, None]
col += (np.clip(det - 1.3, 0, 1) * 0.10)[:, None] * np.array((0.35, 0.45, 0.8), np.float32)[None]          # satin sheen on fold tops
# gold side stripes and a gold band above the hem
ang = np.arctan2(Y - cy, X); side = np.minimum(np.abs(ang), np.abs(np.abs(ang) - np.pi)); sx = side * 0.19      # metres round the hip
gold = np.array((0.78, 0.55, 0.12), np.float32); stripe = 1 - ss(sx, 0.030, 0.036)
col = col * (1 - stripe[:, None]) + gold[None] * (0.8 + 0.4 * fold)[:, None] * stripe[:, None]
edge = (ss(sx, 0.037, 0.039) - ss(sx, 0.041, 0.043)); col *= (1 - 0.5 * edge)[:, None]                           # stitch shadow beside the stripe
# pale waistband: gathered elastic with vertical ribs and two stitch rows
wb = (Z > zw).astype(np.float32); rib = 0.5 + 0.5 * np.sin(ang * 95 + 6 * noise3(np.stack([X * 30, Y * 30, Z * 30], 1), 8))
pale = np.array((0.86, 0.83, 0.74), np.float32)[None] * (0.72 + 0.28 * rib)[:, None]
for zz in (zw + 0.018, zw + 0.052):
    pale *= (1 - 0.35 * np.exp(-((Z - zz) / 0.0022) ** 2))[:, None]
pale = pale * (1 - 0.25 * np.exp(-((Z - zw) / 0.006) ** 2))[:, None]
col = col * (1 - wb[:, None]) + pale * wb[:, None]
col *= (1 - 0.75 * np.exp(-((Z - zw + 0.001) / 0.0022) ** 2))[:, None]                    # stitched seam where band meets satin
im = np.zeros(valid.shape + (3,), np.float32); im[vi] = np.clip(col, 0, 1) ** (1 / 2.2)
# the body keeps a strip of the photographed waistband above the shorts: repaint it as belly fur in col_g.png
gim = np.asarray(Image.open(W + 'col_g.png').convert('RGB'))[::-1].astype(np.float32) / 255; G = gim[vi].copy()
gl = G @ np.array((.3, .59, .11), np.float32); gs = (G.max(1) - G.min(1)) / np.maximum(G.max(1), 1e-3)
band = (Z > 0.98) & (Z < 1.26) & (ax < 0.45) & ((gs < 0.22) & (gl > 0.45) | (G[:, 2] > G[:, 0] + 0.02))
furok = (Z > 1.0) & (Z < 1.45) & (ax < 0.45) & ~band & (gs > 0.3)
rep = np.stack([vox_mean(G[:, k], furok, 0.16) for k in range(3)], 1); okr = np.isfinite(rep[:, 0]) & band
st = 0.86 + 0.28 * noise3(np.stack([X * 160, Y * 160, Z * 28], 1), 11)
G[okr] = np.clip(rep[okr] * st[okr, None], 0, 1)
# the top of the lower lip shows when the jaw drops: it was pale fur (a tan slab in the open mouth); real lip skin is near black
KY = np.array([-0.33, -0.292, -0.282, -0.268, -0.25, -0.225, -0.20]); KZ = np.array([1.702, 1.702, 1.692, 1.668, 1.656, 1.650, 1.646])
lz = np.interp(Y, KY, KZ); lipm = (Y > -0.35) & (Y < -0.17) & (ax < 0.10) & (Z < lz + 0.003) & (Z > lz - 0.04)
wl = lipm * ss(NZ, 0.25, 0.55) * ss(lz + 0.003 - Z, 0.0, 0.004)
lipc = np.array((0.11, 0.07, 0.075), np.float32)[None] * (0.8 + 0.4 * noise3(np.stack([X * 300, Y * 300, Z * 300], 1), 4))[:, None]
G = G * (1 - wl[:, None]) + lipc * wl[:, None]; print('lower lip top darkened:', int((wl > 0.5).sum()), 'texels')
# boots: the photo's black leather -> navy (same shading, new hue); the pale fur band above them -> the leg's fur colour
gl = G @ np.array((.3, .59, .11), np.float32); gs = (G.max(1) - G.min(1)) / np.maximum(G.max(1), 1e-3)
legs = (ax > 0.05) & (ax < 0.34)
boot = legs & (Z < 0.40) & (gl < 0.30) & (gs < 0.5)
G[boot] = np.array((0.10, 0.15, 0.36), np.float32)[None] * np.clip(gl[boot] / 0.13, 0.45, 1.6)[:, None]
ref = legs & (ax > 0.09) & (Z > 0.50) & (Z < 0.62) & (G[:, 0] > 1.5 * G[:, 2]) & (gl > 0.25)
patch = legs & (Z > 0.26) & (Z < 0.52) & ~boot
if patch.sum() and ref.sum():
    mu = G[ref].mean(0); wsk = ss(0.52 - Z, 0.0, 0.05) * patch; glp = gl / max(float(gl[patch].mean()), 1e-3)
    G = G * (1 - wsk[:, None]) + (mu[None] * np.clip(glp, 0.8, 1.2)[:, None]) * wsk[:, None]
    print('boots navy', int(boot.sum()), 'shin band', int(patch.sum()), 'fur ref', mu.round(2))
gim2 = gim.copy(); gim2[vi] = G
if not os.path.exists(W + 'col_g_v4.png'):
    Image.open(W + 'col_g.png').save(W + 'col_g_v4.png')
Image.fromarray((gim2 * 255 + 0.5).astype(np.uint8)[::-1]).save(W + 'col_g.png'); print('waistband on body repainted as fur:', int(okr.sum()), 'texels')
# fill outside the islands so mip-maps do not bleed black
m = valid.copy(); idx = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); im = im[idx[0], idx[1]]
Image.fromarray((im * 255 + 0.5).astype(np.uint8)[::-1]).resize((2048, 2048), Image.LANCZOS).save(W + 'shorts_col.png')
print('shorts texture', round(cy, 3))
