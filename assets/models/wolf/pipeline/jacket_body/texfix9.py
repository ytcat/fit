"""repair unseen areas: label texels by material, synthesise leather / fur / glove texture where the front picture did not see.
reads maps.npz col.png conf.npy -> col.png (orig kept as col_proj.png), h.npy, r.npy, m.npy"""
import numpy as np, os, time
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree
W = '/home/user/wolf/ai/jk/'; t0 = time.time()
d = np.load(W + 'maps.npz'); valid = d['valid']; R = valid.shape[0]
idx = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True)
pos = d['pos'][idx[0], idx[1]].reshape(-1, 3).astype(np.float32); nrm = d['nrm'][idx[0], idx[1]].reshape(-1, 3).astype(np.float32)
ao = np.asarray(Image.fromarray((np.clip(d['ao'], 0, 1) * 255).astype(np.uint8)).resize((R, R), Image.BILINEAR), np.float32).reshape(-1) / 255
if not os.path.exists(W + 'col_proj.png'):
    os.rename(W + 'col.png', W + 'col_proj.png')
col = np.asarray(Image.open(W + 'col_proj.png').convert('RGB'))[::-1].reshape(-1, 3).astype(np.float32) / 255
conf = np.load(W + 'conf.npy').reshape(-1)
X, Y, Z = pos[:, 0] + 0.018, pos[:, 1], pos[:, 2]
lum = col @ np.array((.3, .59, .11), np.float32); sat = col.max(1) - col.min(1)
JK, PA, FU, GL, GO = 0, 1, 2, 3, 4
lab = np.full(len(col), JK, np.int8)
fur_geo = ((Z > 1.62) & (np.abs(X) < 0.23) & (Y < 0.02)) | ((Z > 1.545) & (np.abs(X) < 0.13) & (Y < 0.0)) | (Z > 1.80) | (Z < 0.075)
glove_geo = (np.abs(X) > 0.355) & (Z < 0.965) & (Z > 0.70)
brown = (col[:, 0] > col[:, 2] + 0.035) & (Z < 1.12) & (Z > 0.06)
gold = (sat > 0.13) & (col[:, 0] > col[:, 2] + 0.10) & (lum > 0.22) & (Z > 1.40)
lab[brown] = PA; lab[fur_geo] = FU; lab[glove_geo] = GL; lab[gold] = GO
good = conf > 0.6
# unseen texels take the majority label of seen texels nearby in (x, z) with a little depth
F = np.stack([X, Z, 0.25 * Y], 1)
sub = np.nonzero(good & valid.reshape(-1))[0][::9]
tr = cKDTree(F[sub]); bad = np.nonzero(~good)[0]
_, ii = tr.query(F[bad], k=9, workers=-1)
votes = lab[sub][ii]; cnt = np.stack([(votes == k).sum(1) for k in range(5)], 1)
nl = cnt.argmax(1).astype(np.int8); nl[nl == GO] = JK                   # no chain on the back
nl[fur_geo[bad]] = FU; nl[glove_geo[bad]] = GL
nl[(Z[bad] > 1.05) & (Z[bad] < 1.60) & (nl == PA)] = JK                # back of the jacket is jacket
nl[(Z[bad] > 1.62) & (Z[bad] < 1.80) & (Y[bad] > 0.02) & (nl == FU) & (np.abs(X[bad]) > 0.17)] = JK   # collar back
zb, yb, xb = Z[bad], Y[bad], np.abs(X[bad])
legs = (zb < 1.03) & (zb > 0.075) & ~glove_geo[bad]
nl[legs] = PA
armz = (xb > 0.335) & (zb > 0.70) & (zb < 1.30) & ~glove_geo[bad]
nl[armz] = JK
nl[(zb >= 1.03) & (zb < 1.71) & ~glove_geo[bad] & (nl != GL)] = JK
nl[(yb > 0.03) & (zb >= 1.71)] = FU
nl[(yb > 0.03) & (zb >= 1.62) & (zb < 1.71)] = JK
lab[bad] = nl
print('labels', np.bincount(lab, minlength=5), time.time() - t0)
legz = (Z < 0.97) & (Z > 0.075) & ~glove_geo & (np.abs(X) < 0.36) & ~((X > -0.33) & (X < -0.13) & (Z > 0.76) & (Y < 0.02))
lab[legz] = PA
foot = (Z < 0.135) & (Y < 0.07) & (nrm[:, 2] > 0.22) & (np.abs(X) > 0.12)
lab[foot | (Z < 0.085)] = FU
# material base colours from the seen, non-highlight texels
base = {}
for k in range(5):
    m = good & (lab == k) & valid.reshape(-1) & ((-nrm[:, 1] > 0.6) | (k == GO))
    c = col[m]; l = lum[m]; sel = (l > np.percentile(l, 25)) & (l < np.percentile(l, 70))
    base[k] = np.median(c[sel], 0); print('base', k, base[k].round(3))


def noise3(P, scale, seed, oct=4):
    rng = np.random.default_rng(seed); out = np.zeros(len(P), np.float32); amp = 1.0; tot = 0
    for o in range(oct):
        for _ in range(3):
            k = rng.normal(0, 1, 3).astype(np.float32); k /= np.linalg.norm(k); f = scale * (2 ** o) * (0.8 + 0.4 * rng.random())
            out += amp * np.sin(P @ (k * f) + rng.random() * 6.28).astype(np.float32)
        tot += 3 * amp; amp *= 0.55
    return out / np.sqrt(tot)


def tex_noise(sig, seed):
    rng = np.random.default_rng(seed); n = ndimage.gaussian_filter(rng.standard_normal((R, R)).astype(np.float32), sig); return (n / n.std()).reshape(-1)


lo = noise3(pos, 6.0, 1); mid = noise3(pos, 30.0, 2, 3); grain = tex_noise(0.8, 3); grain2 = tex_noise(2.5, 4)
streak = noise3(pos * np.array((1, 1, 0.25), np.float32), 120.0, 5, 2)
syn = np.zeros_like(col); hh = np.zeros(len(col), np.float32)
shade = 0.70 + 0.30 * ao
for k, (lv, mv, gv) in {JK: (0.10, 0.07, 0.035), PA: (0.10, 0.06, 0.03), FU: (0.12, 0.10, 0.10), GL: (0.08, 0.05, 0.03), GO: (0.1, 0.1, 0.05)}.items():
    m = lab == k
    v = 1 + lv * lo[m] + mv * mid[m] + gv * (grain[m] if k != FU else streak[m])
    syn[m] = base[k][None] * (shade[m] * v)[:, None]
    hh[m] = (0.5 * grain[m] + 0.5 * grain2[m]) if k != FU else streak[m]
# blend: keep the picture where it was seen (soft edge), synthetic elsewhere
face = np.clip((-nrm[:, 1] - 0.35) / 0.40, 0, 1)
cw = ndimage.gaussian_filter((np.clip((conf - 0.35) / 0.5, 0, 1) * face).reshape(R, R), 2.0).reshape(-1)
cw = cw * cw * (3 - 2 * cw)
syn = np.stack([ndimage.gaussian_filter(syn[:, c].reshape(R, R), 1.5).reshape(-1) for c in range(3)], 1)
headf = ((Z > 1.585) & (Y < 0.03) & (np.abs(X) < 0.26)).astype(np.float32)
headf = ndimage.gaussian_filter(headf.reshape(R, R), 3.0).reshape(-1)
# face and throat: picture where it faces the camera, elsewhere a smooth fill from the nearest well-seen fur (no synthetic tone step)
hz = headf > 0.01
hg = hz & (conf > 0.6) & (-nrm[:, 1] > 0.55) & (lab != GO)
ht = cKDTree(np.concatenate([pos, 0.25 * nrm], 1)[hg][::3]); hc = col[hg][::3]
dd, ii = ht.query(np.concatenate([pos, 0.25 * nrm], 1)[hz], k=12, workers=-1); ww = 1 / (dd + 0.004) ** 2
hfill = (hc[ii] * ww[..., None]).sum(1) / ww.sum(1, keepdims=True)
wh = np.clip((-nrm[hz, 1] - 0.55) / 0.30, 0, 1) * np.clip((conf[hz] - 0.3) / 0.5, 0, 1); wh = wh * wh * (3 - 2 * wh)
hcol = col[hz] * wh[:, None] + hfill * (1 - wh[:, None]) * (1 + 0.06 * grain[hz])[:, None]
# grey silhouette edge of the trousers in the picture: trust the picture less there
greyp = legz & (col[:, 0] - col[:, 2] < 0.035)
cw = cw * np.where(greyp, 0.2, 1.0)
cw = ndimage.gaussian_filter(cw.reshape(R, R), 1.5).reshape(-1)
out = col * cw[:, None] + syn * (1 - cw[:, None])
out[hz] = out[hz] * (1 - headf[hz, None]) + hcol * headf[hz, None]
# throat under the jaw: the chin hides it in the picture (hard occlusion line, stretched streaks) -> 3D-blurred fur with grain
ssr = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bw = ssr(Z, 1.585, 1.615) * (1 - ssr(Z, 1.715, 1.745)) * (1 - ssr(np.abs(X), 0.11, 0.16)) * (1 - ssr(Y, -0.04, 0.0)) * (lab != GO)
bz = bw > 0.01
src = np.nonzero(bz | ((Z > 1.55) & (Z < 1.78) & (np.abs(X) < 0.2) & (Y < 0.0) & (lab != GO)))[0][::2]
bt = cKDTree(pos[src]); dd, ii = bt.query(pos[bz], k=48, workers=-1)
wgt = np.exp(-(dd / 0.012) ** 2); bl = (out[src][ii] * wgt[..., None]).sum(1) / wgt.sum(1, keepdims=True)
bl = bl * (1 + 0.07 * grain[bz] + 0.05 * streak[bz])[:, None]
out[bz] = out[bz] * (1 - bw[bz, None]) + bl * bw[bz, None]
# ================= v9 surface pass =================
lw = np.array((.3, .59, .11), np.float32)
# (a) the projected chain is painted out: a real gold chain is added as geometry
gm = lab == GO
nz_ = np.nonzero((Z > 1.30) & (Z < 1.75) & (np.abs(X) < 0.28))[0]
gt = cKDTree(pos[gm]); dg, _ = gt.query(pos[nz_], k=1, distance_upper_bound=0.03, workers=-1)
g3 = np.zeros(len(col), bool); g3[nz_[dg < 0.0075]] = True
srcm = np.zeros(len(col), bool); srcm[nz_[(dg > 0.012) & (dg < 0.05)]] = True; srcm &= (lab != GO)
si = np.nonzero(srcm)[0][::2]; st = cKDTree(np.concatenate([pos[si], 0.3 * nrm[si]], 1))
dd, ii = st.query(np.concatenate([pos[g3], 0.3 * nrm[g3]], 1), k=24, workers=-1); ww = 1 / (dd + 0.003) ** 2
out[g3] = (out[si][ii] * ww[..., None]).sum(1) / ww.sum(1, keepdims=True) * (1 + 0.05 * grain[g3])[:, None]
vl = lab[si][ii]; lab[g3] = np.array([np.bincount(r, minlength=5).argmax() for r in vl], np.int8)
print('chain texels painted out', int(g3.sum()))
# (b) neck fur, mane, paws: neutral near-black like the transplanted head (histogram matched to the picture's fur, softened)
pic = np.asarray(Image.open(W + 'hi_front.png').convert('RGB')).astype(np.float32) / 255
reg = pic[150:520, 820:1110].reshape(-1, 3); rl = reg @ lw; ok_ = (rl > 0.03) & ((reg.max(1) - reg.min(1)) < 0.08)
qs = np.linspace(0, 1, 257); tq = np.quantile(rl[ok_], qs)
fz = lab == FU; Lf = out[fz] @ lw; sq = np.quantile(Lf, qs); Ln = np.interp(Lf, sq, tq); md = float(np.median(Ln)); Ln = md + 0.65 * (Ln - md)
out[fz] = Ln[:, None] * np.array((1.0, 1.0, 1.03), np.float32)[None] * (1 + 0.06 * streak[fz])[:, None]
# (c) leather tone: pants warmer and richer, as in the picture
pa = lab == PA; Lp = out[pa] @ lw
out[pa] = np.clip(Lp[:, None] + 1.35 * (out[pa] - Lp[:, None]), 0, 1) * np.array((1.04, 0.98, 0.95), np.float32)
# (d) unsharp mask where the picture is used (crisper zips, studs, creases)
img0 = out.reshape(R, R, 3); bl_ = np.stack([ndimage.gaussian_filter(img0[..., c], 2.2) for c in range(3)], -1).reshape(-1, 3)
out = out + (0.75 * cw)[:, None] * (out - bl_)
# (e) leather relief: pebble grain + soft wrinkles everywhere on leather, seams with welts and stitching on back, sides, sleeves and legs
tank = (np.abs(X) < 0.088) & (Y < -0.02) & (Z > 1.10) & (Z < 1.53) & (lab == JK)
leather = ((lab == JK) & ~tank) | (lab == PA) | (lab == GL)
peb = np.abs(tex_noise(0.9, 21)); peb = (peb - peb.mean()) / peb.std()
wr = noise3(pos * np.array((1.0, 1.0, 2.5), np.float32), 55.0, 22, 2)
relief = np.zeros(len(col), np.float32); relief[leather] = -0.045 * peb[leather] + 0.05 * wr[leather]
seam = np.zeros(len(col), np.float32); stitch = np.zeros(len(col), np.float32)
def add_seam(m, d, t):
    """m: texels the seam may touch, d: signed distance to the seam line (m), t: coordinate along it (m)"""
    a = np.abs(d)
    seam[m] = np.minimum(seam[m], -np.exp(-(a / 0.0016) ** 2) + 0.35 * np.exp(-((a - 0.0050) / 0.0028) ** 2))
    dash = ((t / 0.0072) % 1.0 < 0.62).astype(np.float32)
    stitch[m] = np.maximum(stitch[m], dash * np.exp(-((a - 0.0048) / 0.0009) ** 2))
def limb_seam(m, A, B, side_dir):
    """seam along a limb segment A->B at the side the unit vector side_dir points to"""
    A = np.array(A, np.float32); B = np.array(B, np.float32); ab = B - A; L2 = ab @ ab
    P = np.stack([X, Y, Z], 1)[m]; tt = np.clip(((P - A) @ ab) / L2, 0, 1); r = P - (A + tt[:, None] * ab)
    u = side_dir - ab * (side_dir @ ab) / L2; u = u / np.linalg.norm(u); w = np.cross(ab / np.sqrt(L2), u)
    ang = np.arctan2(r @ w, r @ u); rad = np.linalg.norm(r, axis=1)
    sel = np.abs(ang) < 0.6
    idx = np.nonzero(m)[0][sel]; add_seam(idx, (ang * rad)[sel], (tt * np.sqrt(L2))[sel])
jk_ = (lab == JK) & ~tank; pa_ = lab == PA; ax = np.abs(X)
torso = jk_ & (ax < 0.31)
add_seam(np.nonzero(torso & (Y > 0.04) & (Z > 1.10) & (Z < 1.62))[0], X[torso & (Y > 0.04) & (Z > 1.10) & (Z < 1.62)], Z[torso & (Y > 0.04) & (Z > 1.10) & (Z < 1.62)])
m_ = torso & (Y > 0.06) & (np.abs(Z - 1.47) < 0.02); add_seam(np.nonzero(m_)[0], Z[m_] - 1.47, X[m_])          # back yoke
m_ = torso & (Y > 0.0) & (np.abs(Z - 1.115) < 0.02); add_seam(np.nonzero(m_)[0], Z[m_] - 1.115, X[m_])        # hem band
m_ = torso & (ax > 0.17) & (np.abs(Y - 0.075) < 0.02) & (Z > 1.10) & (Z < 1.42); add_seam(np.nonzero(m_)[0], Y[m_] - 0.075, Z[m_])   # side seams
m_ = jk_ & (ax > 0.12) & (ax < 0.30) & (Z > 1.50) & (np.abs(Y - 0.07) < 0.02); add_seam(np.nonzero(m_)[0], Y[m_] - 0.07, X[m_])   # shoulder seams
m_ = jk_ & (Z > 1.28) & (Z < 1.62) & (np.abs(ax - (0.305 + 0.08 * (1.55 - Z))) < 0.02); add_seam(np.nonzero(m_)[0], ax[m_] - (0.305 + 0.08 * (1.55 - Z[m_])), Z[m_])   # armholes
for sg in (1, -1):
    armm = jk_ & (X * sg > 0.30) & (Z > 0.95) & (Z < 1.52)
    limb_seam(armm, (sg * 0.30, 0.09, 1.50), (sg * 0.415, 0.06, 1.18), np.array((0, 1, 0), np.float32))
    limb_seam(armm, (sg * 0.415, 0.06, 1.18), (sg * 0.445, 0.0, 0.965), np.array((0, 1, 0), np.float32))
    m_ = armm & (np.abs(Z - 1.03) < 0.02); add_seam(np.nonzero(m_)[0], Z[m_] - 1.03, Y[m_])                   # cuff band
    legm = pa_ & (X * sg > 0.02)
    for A, B in (((sg * 0.13, 0.05, 1.00), (sg * 0.20, 0.04, 0.50)), ((sg * 0.20, 0.04, 0.50), (sg * 0.235, 0.12, 0.10))):
        limb_seam(legm, A, B, np.array((sg, 0, 0), np.float32)); limb_seam(legm, A, B, np.array((-sg, 0, 0), np.float32))
    m_ = pa_ & (X * sg > 0.03) & (Y > 0.05) & (np.abs(Z - (1.00 - 0.25 * (np.abs(X) - 0.02))) < 0.02); add_seam(np.nonzero(m_)[0], Z[m_] - (1.00 - 0.25 * (np.abs(X[m_]) - 0.02)), X[m_])   # back yoke
    for z0, z1, x0, x1 in ((0.83, 0.95, 0.06, 0.19),):                                                            # back pocket outline
        m_ = pa_ & (Y > 0.06) & (X * sg > x0 - 0.02) & (X * sg < x1 + 0.02) & (Z > z0 - 0.02) & (Z < z1 + 0.02)
        xx = X[m_] * sg; zz = Z[m_]
        dbox = np.maximum(np.maximum(x0 - xx, xx - x1), np.maximum(z0 - zz, zz - z1))
        add_seam(np.nonzero(m_)[0], dbox, np.where(np.abs(xx - x0) < np.abs(zz - z0), zz, xx))
m_ = pa_ & (Y > 0.06) & (Z > 0.82) & (Z < 1.0) & (ax < 0.03); add_seam(np.nonzero(m_)[0], X[m_], Z[m_])             # centre back
print('seam texels', int((seam < -0.05).sum()), 'stitch texels', int((stitch > 0.3).sum()))
# colour: seams a touch darker, thread a touch lighter (black thread on the jacket, tan on the trousers)
dark = 1 + 0.45 * np.clip(seam, -1, 0)
out = out * dark[:, None]
thr = np.where(lab == PA, 0.55, 0.20)[:, None] * stitch[:, None]
thread_col = np.where((lab == PA)[:, None], np.array((0.42, 0.31, 0.22), np.float32)[None], np.array((0.16, 0.16, 0.17), np.float32)[None])
out = out * (1 - thr) + thread_col * thr
# the gold chain from the picture must not smear: seen gold stays, unseen gold impossible (label rule above)
img = np.clip(out, 0, 1).reshape(R, R, 3)
Image.fromarray((img * 255 + .5).astype(np.uint8)[::-1]).save(W + 'col.png')
# height: picture high-pass where seen, synthetic grain elsewhere
L = img @ np.array((.3, .59, .11)); hp = np.clip((L - ndimage.gaussian_filter(L, R / 400)) / 0.12, -1, 1).reshape(-1)
h = cw * hp * 0.8 + (1 - cw) * np.clip(hh * 0.05, -1, 1) + relief + 0.55 * seam + 0.30 * stitch
h = np.clip(h, -1, 1)
np.save(W + 'h.npy', (0.5 + 0.5 * h).reshape(R, R).astype(np.float32))
rough = np.choose(lab, [0.30, 0.36, 0.86, 0.40, 0.30]).astype(np.float32) - 0.08 * np.clip(hp, 0, 1) + 0.05 * wr
rough[tank] = 0.82; rough[stitch > 0.3] = 0.6
np.save(W + 'r.npy', ndimage.gaussian_filter(rough.reshape(R, R), 1.5))
np.save(W + 'm.npy', ndimage.gaussian_filter((lab == GO).astype(np.float32).reshape(R, R), 1.0))
np.save(W + 'lab.npy', lab.reshape(R, R))
print('done', time.time() - t0)
