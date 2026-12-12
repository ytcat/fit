"""wolf texture pass 2: grey fur with pale muzzle / cheeks / throat, painted chain removed, fur detail where the photo had none,
jeans texture for the split-off trousers.   col.png -> col_g.png, orm.png, nrm.png, jeans_col.png"""
import numpy as np, os
from PIL import Image
from scipy import ndimage
W = '/home/user/wolf/ai/work/'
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


def to_img(v, fill=True):
    im = np.zeros(valid.shape + v.shape[1:], np.float32); im[vi] = v
    if fill:
        _i = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True); im = im[_i[0], _i[1]]
    return im


# ---- painted chain -> fur
gold_im = valid & (colim[..., 0] > colim[..., 2] + 0.07) & (colim[..., 1] > colim[..., 2] + 0.03) & (colim @ np.array((.3, .59, .11), np.float32) > 0.22)
gold_im = ndimage.binary_dilation(gold_im, iterations=14)
gold = gold_im[vi] & (Z > 1.30) & (Z < 1.66) & (ax < 0.26)
print('gold texels', int(gold.sum()))
bg = vox_mean(lum, ~gold, 0.04); lumf = np.where(gold & ~np.isnan(bg), bg, lum)
base = vox_mean(lumf, np.ones(len(lumf), bool), 0.014)
det = np.clip(lumf / np.maximum(base, 0.02), 0.72, 1.32); det = np.where(gold, 1.0, det)
st = noise3(P * np.array((520, 520, 70), np.float32), 1) * 0.6 + noise3(P * np.array((1100, 1100, 150), np.float32), 2) * 0.4
cl = noise3(P * np.array((60, 60, 22), np.float32), 3)
syn = 1 + 0.40 * (st - 0.5) + 0.20 * (cl - 0.5)
kc = np.where(gold, 0, np.clip(conf, 0, 1))
# the sculpt and photo detail are broken on the chest / throat and on the back of the head and neck: synthetic fur only there
RG = np.maximum(ss(Y, -0.02, 0.04) * ss(Z, 1.34, 1.40) * ss(1.84 - Z, 0, 0.04), ss(-Y, 0.0, 0.05) * ss(Z, 1.28, 1.32) * ss(1.62 - Z, 0, 0.04) * ss(0.24 - ax, 0, 0.04))
det = 1 + (det - 1) * (1 - RG); kc = kc * (1 - RG)
det = (det ** 1.2) * (1 + (0.35 + 0.65 * (1 - kc)) * (syn - 1))
# ---- colour zones (3D)
front = ss(-NY, 0.05, 0.6)
muz = ss(-Y, 0.185, 0.215) * ss(1.752 - Z, 0.0, 0.02) * ss(Z, 1.60, 1.64)
muz = np.maximum(muz, ss(-Y, 0.20, 0.24) * ss(1.775 - Z, 0, 0.015) * ss(ax, 0.028, 0.045) * ss(Z, 1.70, 1.72))
cheek = ss(-Y, 0.06, 0.13) * ss(1.775 - Z, 0, 0.03) * ss(Z, 1.585, 1.63) * ss(ax, 0.035, 0.06) * ss(0.165 - ax, 0, 0.03)
throat = 0.55 * front * ss(Z, 1.46, 1.56) * ss(1.665 - Z, 0, 0.04) * ss(0.115 - ax, 0, 0.05)
brow = np.exp(-(((ax - 0.050) / 0.016) ** 2 + ((Z - 1.846) / 0.008) ** 2)) * ss(-Y, 0.10, 0.14)
inear = ss(-NY, 0.3, 0.7) * ss(Z, 1.90, 1.93) * ss(ax, 0.05, 0.07)
pale = np.clip(np.maximum.reduce([muz, cheek * 0.9, throat, brow * 0.8, inear * 0.5]) * (0.85 + 0.3 * (cl - 0.5)), 0, 1)
dark = ss(NZ, 0.2, 0.8) * ss(Z, 1.80, 1.86) * 0.5 + ss(NY, 0.2, 0.7) * ss(Z, 1.35, 1.5) * 0.35
G0 = np.array((0.34, 0.365, 0.40), np.float32); G1 = np.array((0.19, 0.205, 0.23), np.float32); PL = np.array((0.74, 0.71, 0.65), np.float32)
furc = G0[None] * (1 - dark[:, None]) + G1[None] * dark[:, None]
furc = furc * (1 - pale[:, None]) + PL[None] * pale[:, None]
out = furc * det[:, None]
nose = ss(1 - np.sqrt((X / 0.030) ** 2 + ((Y + 0.293) / 0.034) ** 2 + ((Z - 1.764) / 0.027) ** 2), 0.0, 0.18)
lipz = np.interp(Y, [-0.32, -0.284, -0.26, -0.23, -0.20, -0.175], [1.716, 1.716, 1.712, 1.708, 1.706, 1.706])
lip = np.exp(-((Z - lipz) / 0.0045) ** 2) * ss(-Y, 0.168, 0.18)
kb = np.clip(np.maximum(nose, lip * 0.9), 0, 1)[:, None]
out = out * (1 - kb) + np.array((0.035, 0.033, 0.035), np.float32)[None] * (0.8 + 0.5 * np.clip(lum / 0.2, 0, 2)[:, None]) * kb
out = np.clip(out, 0, 1)


def paint_eyes(out, cx, cz, a, b, iris, r_iris, ymax, t0=0.0005, rim=(0.035, 0.022, 0.015), corner=(0.22, 0.13, 0.07)):
    for sx in (1, -1):
        s = X - sx * cx; t = Z - cz
        reg = (Y < ymax) & (np.abs(s) < a * 1.6) & (np.abs(t) < b * 1.9)
        s = s[reg]; t = t[reg]; c = out[reg]
        rho = np.sqrt((s / a) ** 2 + (t / b) ** 2) * (1 + 0.10 * np.clip(-t / b, 0, 1))
        r_ = np.sqrt(s ** 2 + (t - t0) ** 2)
        eye = np.array(corner)[None] * np.ones_like(c)
        g_ = np.clip(r_ / r_iris, 0, 1)[:, None]
        ir = np.array(iris)[None] * (1.18 - 0.55 * g_ ** 2) * (1 + 0.035 * np.sin(np.arctan2(t, s) * 23)[:, None])
        eye = eye + (ir - eye) * ss(-r_, -r_iris * 1.04, -r_iris * 0.94)[:, None]
        eye = eye * (1 - 0.55 * ss(t, b * 0.25, b * 0.9))[:, None]
        eye = eye * (1 - ss(-r_, -r_iris * 0.44, -r_iris * 0.36))[:, None]
        hl = ss(-np.sqrt((s + 0.0038) ** 2 + (t - 0.0036) ** 2), -0.0024, -0.0015)[:, None]
        eye = eye + (1.0 - eye) * hl
        k_in = ss(-rho, -1.0, -0.90)[:, None]
        k_rim = (ss(-rho, -1.22, -1.06) * (1 - ss(-rho, -0.98, -0.88)))[:, None]
        c = c + (np.array(rim)[None] - c) * k_rim * 0.92
        c = c + (eye - c) * k_in
        out[reg] = c
    return out


out = paint_eyes(out, 0.051, 1.815, 0.0175, 0.0108, (0.85, 0.58, 0.12), 0.0105, -0.10, t0=0.0012, rim=(0.02, 0.02, 0.022), corner=(0.20, 0.17, 0.14))
Image.fromarray((np.clip(to_img(out), 0, 1) * 255 + 0.5).astype(np.uint8)[::-1]).save(W + 'col_g.png')
if not os.path.exists(W + 'orm_v1.png'):
    Image.open(W + 'orm.png').save(W + 'orm_v1.png'); Image.open(W + 'nrm.png').save(W + 'nrm_v1.png')
orm = np.asarray(Image.open(W + 'orm_v1.png').convert('RGB'))[::-1].astype(np.float32) / 255
orm[..., 1] = to_img(0.92 - 0.5 * kb[:, 0]); orm[..., 2] = 0
Image.fromarray((orm * 255 + 0.5).astype(np.uint8)[::-1]).save(W + 'orm.png'); del orm
nm = np.asarray(Image.open(W + 'nrm_v1.png').convert('RGB'))[::-1].astype(np.float32) / 255
kg = ndimage.gaussian_filter(to_img(gold.astype(np.float32), False), 6)[..., None]
kg = np.maximum(kg, 0.9 * ndimage.gaussian_filter(to_img(RG.astype(np.float32), False), 4)[..., None])
nm = nm * (1 - kg) + np.array((0.5, 0.5, 1.0), np.float32)[None, None] * kg
Image.fromarray((nm * 255 + 0.5).astype(np.uint8)[::-1]).save(W + 'nrm.png'); del nm, kg
print('graded wolf v2')

# ================= jeans (same UVs: the trousers are the sculpted ones, split off the body) =================
jz = (Z < 1.16) & (Z > 0.08)
LA = np.array((0.19, 0.05, 0.5)); LB = np.array((0.21, 0.12, 0.17)); UA = np.array((0.14, 0.05, 0.93))
t = np.clip((0.5 - Z) / (0.5 - 0.17), -0.6, 1.0)
axx = np.where(Z < 0.5, LA[0] + t * (LB[0] - LA[0]), UA[0] + (0.93 - Z) / 0.43 * (LA[0] - UA[0]))
axy = np.where(Z < 0.5, LA[1] + t * (LB[1] - LA[1]), 0.05)
fold = np.clip(vox_mean(lum, np.ones(len(lum), bool), 0.006) / np.maximum(vox_mean(lum, np.ones(len(lum), bool), 0.05), 0.02), 0.6, 1.5)
fold = 1 + (fold - 1) * np.clip(conf, 0.25, 1) * 0.9
fine = noise3(P * 1400, 5); twill = noise3(P * np.array((300, 300, 2200), np.float32), 6); mott = noise3(P * 28, 7)
wear = 0.20 * ss(-NY, 0.2, 0.9) * (np.exp(-((Z - 0.80) / 0.13) ** 2) + 0.8 * np.exp(-((Z - 0.50) / 0.06) ** 2)) + 0.12 * ss(NY, 0.3, 0.9) * np.exp(-((Z - 0.96) / 0.08) ** 2)
den = np.array((0.105, 0.150, 0.265), np.float32)[None] * (fold * (0.86 + 0.16 * fine + 0.14 * twill + 0.16 * (mott - 0.5)) * (1 + wear))[:, None]
den = den + wear[:, None] * np.array((0.05, 0.06, 0.07), np.float32)[None]
TH = np.array((0.62, 0.50, 0.30), np.float32)                               # topstitch thread
dash = (np.sin(Z * 2 * np.pi / 0.0075) > -0.2)
def seam(dist, core=0.0016, off=0.0055, wst=0.0011):
    k_core = np.exp(-(dist / core) ** 2); k_st = np.exp(-((np.abs(dist) - off) / wst) ** 2)
    return k_core, k_st
dy = Y - axy
outer = (ax > axx) & (Z < 1.07); inner = (ax < axx) & (Z < 0.80)
kc_, ks_ = seam(np.where(outer | inner, dy, 9.0))
den = den * (1 - 0.45 * kc_[:, None]); den = den + (TH[None] - den) * (ks_ * dash * 0.85)[:, None]
kc_, ks_ = seam(np.where((NY < -0.3) & (Z > 0.84) & (Z < 1.07), X, 9.0)); den = den * (1 - 0.45 * kc_[:, None]); den = den + (TH[None] - den) * (ks_ * dash * 0.85)[:, None]
kc_, ks_ = seam(np.where((NY > 0.3) & (Z > 0.80) & (Z < 1.07), X, 9.0)); den = den * (1 - 0.45 * kc_[:, None])
# hems
hem = np.exp(-((Z - 0.135) / 0.0012) ** 2); den = den + (TH[None] - den) * (hem * (np.sin(np.arctan2(dy, ax - axx) * 60) > -0.2) * 0.8)[:, None]
# back pockets and front pocket openings (stitch lines)
for sg in (1, -1):
    u = X * sg - 0.125; v = Z - 0.935
    box = np.maximum(np.abs(u) - 0.062, np.where(v < 0, -v - 0.07 + np.abs(u) * 0.35, v - 0.065))
    k = (np.exp(-(box / 0.0012) ** 2) + np.exp(-((box + 0.006) / 0.0012) ** 2)) * (NY > 0.25) * (np.sin((u + v) * 2 * np.pi / 0.0075) > -0.2)
    den = den + (TH[None] - den) * (np.clip(k, 0, 1) * 0.8)[:, None]
    rr = np.sqrt((X * sg - 0.265) ** 2 + (Z - 1.085) ** 2)
    k = (np.exp(-((rr - 0.115) / 0.0012) ** 2) + np.exp(-((rr - 0.121) / 0.0012) ** 2)) * (NY < -0.15) * (Z < 1.07) * (np.sin(np.arctan2(Z - 1.085, X * sg - 0.265) * 95) > -0.2)
    den = den + (TH[None] - den) * (np.clip(k, 0, 1) * 0.8)[:, None]
# ripped patches with pale cross threads (the game Fang's jeans)
rng = np.random.default_rng(4)
for cx, cz, w, h, rot in ((0.175, 0.83, 0.090, 0.066, 0.12), (-0.155, 0.615, 0.095, 0.085, -0.08), (0.205, 0.465, 0.085, 0.075, 0.05), (-0.20, 0.93, 0.062, 0.045, -0.2)):
    u = (X - cx) * np.cos(rot) + (Z - cz) * np.sin(rot); v = -(X - cx) * np.sin(rot) + (Z - cz) * np.cos(rot)
    rag = 0.006 * (noise3(P * 260, 11) - 0.5)
    box = np.maximum(np.abs(u) - w / 2, np.abs(v) - h / 2) + rag
    fr = (NY < -0.2)
    inside = ss(-box, 0.0, 0.003) * fr; edge = np.exp(-((box - 0.003) / 0.004) ** 2) * fr
    thr = 0.5 + 0.5 * np.sin(v * 2 * np.pi / 0.0052 + 3 * noise3(P * 90, 12))
    gap = ss(noise3(P * np.array((70, 70, 260), np.float32), 13), 0.55, 0.7)
    pc = np.array((0.74, 0.77, 0.80), np.float32)[None] * (0.55 + 0.45 * thr)[:, None] * (1 - 0.55 * gap)[:, None] + np.array((0.05, 0.06, 0.09), np.float32)[None] * (0.55 * gap)[:, None]
    inside = ss(-box, -0.012, 0.014) * fr; pc = np.clip(den * 1.75 + 0.05, 0, 1) * (0.93 + 0.07 * thr)[:, None]   # worn, faded denim instead of a pasted patch
    den = den + (pc - den) * inside[:, None]
# belt (sculpted in the trousers): dark leather, steel buckle
belt = ss(Z, 1.070, 1.076) * ss(1.118 - Z, 0.0, 0.004)
bc = np.array((0.07, 0.05, 0.04), np.float32)[None] * (0.7 + 0.6 * np.clip(lum / np.maximum(vox_mean(lum, np.ones(len(lum), bool), 0.03), 0.02), 0.5, 1.8))[:, None]
buck = belt * ss(0.034 - ax, 0, 0.004) * (NY < -0.5)
bc = bc + (np.array((0.55, 0.55, 0.56), np.float32)[None] - bc) * buck[:, None] * np.clip(lum / 0.15, 0.5, 1.4)[:, None]
den = den * (1 - belt[:, None]) + bc * belt[:, None]
den = np.where(jz[:, None], den, 0.1)
im = to_img(np.clip(den, 0, 1))
Image.fromarray((im * 255 + 0.5).astype(np.uint8)[::-1]).resize((2048, 2048), Image.LANCZOS).save(W + 'jeans_col.png')
print('jeans texture')
