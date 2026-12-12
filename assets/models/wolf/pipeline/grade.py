"""texture pass: stronger, warmer fur colour; soften muscle detail on the body. col.png -> col_g.png   usage: grade.py lion|wolf"""
import numpy as np, sys, colorsys
from PIL import Image
from scipy import ndimage
from skimage import color as _sc
class mc:
    rgb_to_hsv = staticmethod(lambda a: _sc.rgb2hsv(a))
    hsv_to_rgb = staticmethod(lambda a: _sc.hsv2rgb(a).astype(np.float32))
WHO = sys.argv[1]; W = '/home/user/%s/ai/work/' % WHO
d = np.load(W + 'maps.npz'); pos = d['pos']; valid = d['valid']
col = np.asarray(Image.open(W + 'col.png').convert('RGB'))[::-1].astype(np.float32) / 255
X, Y, Z = pos[..., 0], pos[..., 1], pos[..., 2]
lum = col @ np.array((.3, .59, .11), np.float32); sat = col.max(-1) - col.min(-1)


def mblur(img, m, s):
    w = ndimage.gaussian_filter(m.astype(np.float32), s)
    return ndimage.gaussian_filter(img * m[..., None], (s, s, 0)) / np.maximum(w, 1e-4)[..., None]


def paint_eyes(out, cx, cz, a, b, iris, r_iris, ymax, t0=0.0005, rim=(0.035, 0.022, 0.015), corner=(0.22, 0.13, 0.07)):
    """bigger, rounder, livelier eyes painted straight onto the texture (front projection around each eye)"""
    ss = lambda x, e0, e1: (lambda t: t * t * (3 - 2 * t))(np.clip((x - e0) / (e1 - e0), 0, 1))
    for sx in (1, -1):
        s = X - sx * cx; t = Z - cz
        reg = valid & (Y < ymax) & (np.abs(s) < a * 1.6) & (np.abs(t) < b * 1.9)
        s = s[reg]; t = t[reg]; c = out[reg]
        rho = np.sqrt((s / a) ** 2 + (t / b) ** 2) * (1 + 0.10 * np.clip(-t / b, 0, 1))        # slightly flatter lower lid
        r = np.sqrt(s ** 2 + (t - t0) ** 2)
        eye = np.array(corner)[None] * np.ones_like(c)
        g = np.clip(r / r_iris, 0, 1)[:, None]
        ir = np.array(iris)[None] * (1.18 - 0.55 * g ** 2) * (1 + 0.035 * np.sin(np.arctan2(t, s) * 23)[:, None])
        eye = eye + (ir - eye) * ss(-r, -r_iris * 1.04, -r_iris * 0.94)[:, None]
        eye = eye * (1 - 0.55 * ss(t, b * 0.25, b * 0.9))[:, None]                               # soft shadow under the upper lid
        eye = eye * (1 - ss(-r, -r_iris * 0.44, -r_iris * 0.36))[:, None]                        # pupil
        hl = ss(-np.sqrt((s + 0.0038) ** 2 + (t - 0.0036) ** 2), -0.0024, -0.0015)[:, None]
        eye = eye + (1.0 - eye) * hl
        k_in = ss(-rho, -1.0, -0.90)[:, None]
        k_rim = (ss(-rho, -1.22, -1.06) * (1 - ss(-rho, -0.98, -0.88)))[:, None]
        c = c + (np.array(rim)[None] - c) * k_rim * 0.92
        c = c + (eye - c) * k_in
        out[reg] = c
    return out


if WHO == 'lion':
    red = (col[..., 0] - np.maximum(col[..., 1], col[..., 2])) > 0.2
    navy = (col[..., 2] > col[..., 0] + 0.03) & (lum < 0.45) & (Z > 0.55) & (Z < 1.1)
    boot = (Z < 0.40)
    white = (sat < 0.14) & (lum > 0.5) & (Z < 1.12)
    glove = (np.abs(X) > 0.33) & (Z < 1.07) & (Z > 0.7)
    fur = valid & ~(red & (Z < 1.2)) & ~navy & ~boot & ~white & ~glove
    hsv = mc.rgb_to_hsv(np.clip(col, 0, 1))
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    hw = np.where(h > 0.5, h - 1, h)                         # wrap reds
    h2 = hw + (0.068 - hw) * 0.65
    s2 = np.clip(s * 1.32 + 0.08, 0, 0.86)
    v2 = np.clip(v ** 0.88 * 1.06, 0, 1)
    pale = np.clip((s - 0.0) / 0.25, 0, 1)                   # keep the white chin / muzzle fur pale but warm
    s2 = s2 * (0.45 + 0.55 * pale)
    g = mc.hsv_to_rgb(np.stack([np.mod(h2, 1), s2, v2], -1))
    out = np.where(fur[..., None], g, col)
    # nose, lips, eyes keep their own colours
    face = (Y < -0.17) & (Z > 1.60) & (Z < 1.86) & (np.abs(X) < 0.11)
    keep = face & ((lum < 0.22) | (hw < 0.03))
    kf = ndimage.gaussian_filter(keep.astype(np.float32), 3)[..., None]
    out = out * (1 - kf) + col * kf
    body = fur & (Z < 1.50) & (np.abs(Y + 0.02) < 0.5)
    bl = mblur(out, valid, 14)
    k = ndimage.gaussian_filter((body & ~((Z > 1.36) & (np.abs(X) < 0.2))).astype(np.float32), 6)[..., None] * 0.62
    out = out * (1 - k) + bl * k
    # calmer brow: fade the dark furrow strokes above and between the eyes
    brow = valid & (Y < -0.12) & (Z > 1.838) & (Z < 1.90) & (np.abs(X) < 0.10)
    kb = ndimage.gaussian_filter(brow.astype(np.float32), 8)[..., None] * 0.7
    out = out * (1 - kb) + np.clip(mblur(out, valid, 22) * 1.06, 0, 1) * kb
    tear = valid & (Y < -0.12) & (Z > 1.775) & (Z < 1.812) & (np.abs(np.abs(X) - 0.045) < 0.02)
    kt = ndimage.gaussian_filter(tear.astype(np.float32), 6)[..., None] * 0.55
    out = out * (1 - kt) + mblur(out, valid, 16) * kt
    out = paint_eyes(out, 0.0625, 1.8255, 0.0190, 0.0115, (0.72, 0.43, 0.10), 0.0118, -0.15, t0=0.0016)
    # shorts / gloves: a bit more punch
    hs = mc.rgb_to_hsv(np.clip(out, 0, 1)); cl = (navy | (red & (Z < 1.2))) & valid
    hs[..., 1] = np.where(cl, np.clip(hs[..., 1] * 1.15, 0, 1), hs[..., 1]); hs[..., 2] = np.where(navy, np.clip(hs[..., 2] * 1.25, 0, 1), hs[..., 2])
    out = mc.hsv_to_rgb(hs)
else:
    hsv = mc.rgb_to_hsv(np.clip(col, 0, 1)); h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    gold = (s > 0.25) & (h > 0.08) & (h < 0.2) & (v > 0.3)
    pants = (Z > 0.33) & (Z < 1.09) & (np.abs(X) < 0.34) & (col[..., 0] > col[..., 2] + 0.02)
    fur = valid & ~gold & ~pants
    v2 = np.where(fur, v ** 1.05 * 1.0, v)                   # dark grey, keeps highlights
    s2 = np.where(fur, s * 0.6, s)
    h2 = np.where(fur, 0.62, h); s2 = np.where(fur, np.maximum(s2, 0.10), s2)      # cool charcoal
    s2 = np.where(pants, np.clip(s * 1.5 + 0.08, 0, 0.9), s2); v2 = np.where(pants, np.clip(v * 1.05, 0, 1), v2)
    s2 = np.where(gold, np.clip(s * 1.4, 0, 0.95), s2); v2 = np.where(gold, np.clip(v * 1.2, 0, 1), v2)
    out = mc.hsv_to_rgb(np.stack([h2, s2, v2], -1))
    tank = fur & (Z > 1.05) & (Z < 1.52) & (np.abs(X) < 0.26)
    bl = mblur(out, valid, 14)
    body = fur & (Z < 1.55)
    k = ndimage.gaussian_filter(body.astype(np.float32), 6)[..., None] * 0.6 * (1 - ndimage.gaussian_filter(gold.astype(np.float32), 3)[..., None].clip(0, 0.5) * 2)
    out = out * (1 - k) + bl * k
    # calmer face: fade the scowl strokes round the eyes, then paint clear friendly eyes
    brow = valid & (Y < -0.10) & (Z > 1.795) & (Z < 1.875) & (np.abs(X) < 0.095)
    kb = ndimage.gaussian_filter(brow.astype(np.float32), 8)[..., None] * 0.8
    out = out * (1 - kb) + np.clip(mblur(out, valid, 26) * 1.12, 0, 1) * kb
    out = paint_eyes(out, 0.051, 1.815, 0.0175, 0.0108, (0.85, 0.58, 0.12), 0.0105, -0.10, t0=0.0012, rim=(0.02, 0.02, 0.022), corner=(0.20, 0.17, 0.14))
_i = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True)
out = out[_i[0], _i[1]]
Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)[::-1]).save(W + 'col_g.png')
print('graded', WHO)
