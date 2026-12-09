# per-worker texture rules; the worker's spec comes in env SPEC (json): outfit, pal, flags
import json as _json
_S = _json.loads(os.environ['SPEC']); _PAL = dict(kv.split(':') for kv in _S['pal'].split(','))
_hx = lambda k: np.array([int(_PAL[k][i:i + 2], 16) / 255 for i in (0, 2, 4)]) if k in _PAL else None
_VIS = _S['outfit'] in ('vestTee', 'vestHoodie', 'hivisJacket')


def _hue(c):
    mx = c.max(1); mn = c.min(1); d = np.maximum(mx - mn, 1e-6); r, g, b = c[:, 0], c[:, 1], c[:, 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return h, (mx - mn) / np.maximum(mx, 1e-6), mx


def bad_colour(c, x, y, z):
    if _S.get('keep_white_face'): return np.zeros(len(c), bool)
    lum = c @ np.array((0.3, 0.59, 0.11)); sat = c.max(1) - c.min(1)
    return (sat < 0.12) & (lum > 0.72) & (z > 1.5) & (z < 1.75)


def post_colour(col, pos, nrm):
    from scipy import ndimage
    h, s, v = _hue(col); lum = col @ np.array((0.3, 0.59, 0.11)); z = pos[:, 2]; ax = np.abs(pos[:, 0]); R = int(np.sqrt(len(col)))
    tape = np.zeros(len(col), bool)
    if _VIS:
        tgt = _hx('7'); th, ts, tv = _hue(tgt[None])
        dh = np.minimum(np.abs(h - th[0]), 1 - np.abs(h - th[0]))
        viz = (z > 0.85) & (z < 1.62) & (dh < 0.06) & (s > 0.4) & (v > 0.45)
        vm = ndimage.binary_closing(viz.reshape(R, R), iterations=3); near = ndimage.binary_dilation(vm, iterations=6).reshape(-1)
        tape = (z > 0.85) & (z < 1.62) & near & ~viz & (s < 0.22) & (lum > 0.42)
        weave = 0.93 + 0.07 * np.sin(pos[:, 0] * 900) * np.sin(pos[:, 2] * 900)
        col[viz] = tgt * (np.clip(lum[viz] / max(0.5, tgt @ np.array((0.3, 0.59, 0.11))), 0.55, 1.08) * weave[viz])[:, None]
        col[tape] = np.array((0.66, 0.68, 0.69)) * np.clip(lum[tape] / 0.7, 0.75, 1.1)[:, None]
        if _S['outfit'] in ('vestTee', 'vestHoodie'):
            sh = _hx('6'); sleeve = (ax > 0.215) & (z > 1.0) & (z < 1.5) & (viz | tape | (s < 0.2) & (lum > 0.45))
            col[sleeve] = sh * np.clip(lum[sleeve] / 0.6, 0.7, 1.15)[:, None]; tape &= ~sleeve
        print('vest', int(viz.sum()), 'tape', int(tape.sum()))
    gl = _hx('14') if '14' in _PAL else np.array((0.42, 0.28, 0.17))
    hand = (ax > 0.22) & (z > 0.78) & (z < 1.08) & (col[:, 0] > col[:, 2] + 0.05) & (lum > 0.45) & (s < 0.55)
    col[hand] = gl * np.clip(lum[hand] / 0.6, 0.7, 1.1)[:, None]
    bt = _hx('10'); ankle = (z < 0.22) & ((s > 0.5) & (v > 0.6) | (s < 0.15) & (lum > 0.55))
    col[ankle] = bt; print('hand', int(hand.sum()), 'ankle', int(ankle.sum()))
    globals()['_tape'] = tape
    return np.clip(col, 0, 1)


def post_rough(rough, img, pos):
    lum = img.reshape(-1, 3) @ np.array((0.3, 0.59, 0.11)); z = pos[:, 2]
    k = (lum < 0.09) & (z > 1.55) & (z < 1.85); rough = rough.reshape(-1).copy(); rough[k] = 0.12; rough[_tape] = 0.3
    return rough.reshape(int(np.sqrt(len(rough))), -1)
