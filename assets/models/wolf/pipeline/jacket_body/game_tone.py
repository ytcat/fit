# Game palette pass: charcoal grey wolf with light muzzle/cheeks/throat/chest, matte black leather with grain, matte trousers.
import numpy as np, bpy
from scipy import ndimage
from game_raster import raster
W = '/home/user/wolf/ai/jk/'
DARK, LIGHT = 0.33, 0.62          # sRGB median targets (Fang fur #767a7e = 0.47, light #d6d0c4)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def px(im):
    a = np.zeros(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)
def put(im, a): im.pixels.foreach_set(a.ravel()); im.update()
def light_mask(P, N, eye_z, eye_y=-0.2):
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    head = (1 - ss(eye_z - 0.035, eye_z - 0.004, z)) * (1 - ss(0.35, 0.75, N[..., 2])) * (1 - ss(-0.06, 0.02, y)) * ss(1.58, 1.64, z)
    muzzle = ss(eye_y - 0.015, eye_y - 0.09, y) * ss(eye_z + 0.03, eye_z - 0.02, z) * (1 - 0.45 * ss(0.5, 0.9, N[..., 2]))
    head = np.maximum(head, 0.85 * muzzle)
    chest = 0.8 * ss(0.04, -0.06, y) * ss(1.30, 1.58, z) * (1 - ss(0.02, 0.11, np.abs(x)))
    return np.maximum(head, chest)
def grain(shape, seed):
    r = np.random.default_rng(seed); g = r.standard_normal(shape)
    g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1) + np.roll(np.roll(g, 1, 0), 1, 1)) / 2
    return g
def nblur(a, m, sg):
    return ndimage.gaussian_filter(a * m, sg) / np.maximum(ndimage.gaussian_filter(m.astype(np.float32), sg), 1e-4)
def fur_tone(c, Lm, keep, fur=None):
    lum = np.maximum(c[..., :3].mean(-1), 1e-3); m = (~keep if fur is None else fur).astype(np.float32)
    k = c.shape[0] / 2048
    low = np.maximum(nblur(lum, m, 22 * k), 0.02); mid = np.maximum(nblur(lum, m, 2.5 * k), 0.01)
    rel = 1 + 0.30 * (mid / low - 1) + 0.85 * (lum / mid - 1)      # blotches damped, strand detail kept
    Lm = nblur(Lm, m, 6 * k) if True else Lm
    tgt = DARK + (LIGHT - DARK) * Lm
    g = tgt * np.clip(rel, 0.55, 1.6) / lum
    g = np.where(keep, 1.0, g)
    out = c.copy(); out[..., :3] = np.clip(c[..., :3] * g[..., None], 0, 1)
    tint = np.array([1.02, 1.0, 0.96]); out[..., :3] = np.clip(out[..., :3] * (1 + (tint - 1) * Lm[..., None]), 0, 1)
    return out
def run(me, imgs):
    R = imgs['col_h10.png'].size[0]
    Ph, Nh, Ch = raster(me, 2, R)
    ch = px(imgs['col_h10.png']); sat = ch[..., :3].max(-1) - ch[..., :3].min(-1)
    eyes = Ch & (sat > 0.25) & (Ph[..., 1] < -0.1)
    eye_z = float(np.median(Ph[eyes][:, 2])) if eyes.sum() > 20 else 1.80
    eye_y = float(np.median(Ph[eyes][:, 1])) if eyes.sum() > 20 else -0.2; print('eye y', eye_y)
    print('eye z', eye_z, 'eye texels', eyes.sum())
    Lm = light_mask(Ph, Nh, eye_z, eye_y) * Ch
    lum = ch[..., :3].mean(-1)
    keep = (sat > 0.18) | ((Ph[..., 1] < -0.27) & (lum < 0.08)) | ~Ch      # eyes, nose leather, empty atlas
    put(imgs['col_h10.png'], fur_tone(ch, Lm, keep))
    # body atlas: lab 0 jacket, 1 trousers, 2 fur, 3 glove
    cb = px(imgs['col10.png']); R = cb.shape[0]
    lab = np.load(W + 'lab.npy'); s = lab.shape[0] // R; lab = lab[::s, ::s]
    Pb, Nb, Cb = raster(me, 0, R)
    Lb = light_mask(Pb, Nb, eye_z, eye_y) * Cb
    fur = lab == 2
    xb, yb, zb = Pb[..., 0], Pb[..., 1], Pb[..., 2]
    fur |= Cb & (lab != 2) & (zb > 1.63) & (np.abs(xb) < 0.13) & (yb < 0.0)      # ragged collar texels under the chin -> fur
    lab = np.where(fur, 2, lab)
    nb = fur_tone(cb, Lb, ~fur, fur)
    gr = grain(lab.shape, 7)
    jk = lab == 0
    nb[jk, :3] = np.clip(cb[jk, :3] * (1.55 + 0.10 * gr[jk])[:, None], 0, 1)   # black leather lifted to ~0.15 sRGB with grain
    put(imgs['col10.png'], nb)
    o = px(imgs['orm.png']); Ro = o.shape[0]; lo = np.load(W + 'lab.npy'); s = lo.shape[0] // Ro; lo = lo[::s, ::s]
    go = grain(lo.shape, 11)
    o[lo == 0, 1] = np.clip(0.50 + 0.05 * go[lo == 0], 0.43, 0.58)
    o[lo == 1, 1] = np.clip(0.66 + 0.04 * go[lo == 1], 0.58, 0.74)
    put(imgs['orm.png'], o)
    # tail and ruff cards
    for n, t in (('handfur.png', DARK),):
        a = px(imgs[n]); m = a[..., 3] > 0.05 if n == 'furcard.png' else np.ones(a.shape[:2], bool)
        med = np.median(a[m][:, :3].mean(-1)); a[..., :3] = np.clip(a[..., :3] * t / max(med, 1e-3), 0, 1); put(imgs[n], a)
        print(n, 'median', round(float(med), 3), '->', t)
    gm = bpy.data.materials['wolf_gloves']; b = gm.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.028, 0.028, 0.030, 1); b.inputs['Roughness'].default_value = 0.52
    print('palette pass done; jacket orm G', round(float(o[lo == 0, 1].mean()), 3))
