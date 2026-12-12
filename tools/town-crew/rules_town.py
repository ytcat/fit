# town figures' texture rules (exec'd by project.py); spec in env SPEC: look.shoes, keep_white_face
import json as _json
_S = _json.loads(os.environ['SPEC'])
_shoe = np.array([int(_S['look']['shoes'][i:i + 2], 16) / 255 for i in (1, 3, 5)])
_tape = None

def bad_colour(c, x, y, z):
    if _S.get('keep_white_face'): return np.zeros(len(c), bool)
    lum = c @ np.array((0.3, 0.59, 0.11)); sat = c.max(1) - c.min(1)
    return (sat < 0.12) & (lum > 0.72) & (z > 1.5) & (z < 1.75)

def post_colour(col, pos, nrm):
    lum = col @ np.array((0.3, 0.59, 0.11)); s = col.max(1) - col.min(1); z = pos[:, 2]
    ankle = (z < 0.12) & ((s > 0.5) & (lum > 0.6) | (s < 0.15) & (lum > 0.6) & ~np.all(_shoe > 0.7))   # white background seen through the soles
    col[ankle] = _shoe; print('ankle', int(ankle.sum()))
    return np.clip(col, 0, 1)

def post_rough(rough, img, pos):
    lum = img.reshape(-1, 3) @ np.array((0.3, 0.59, 0.11)); z = pos[:, 2]
    k = (lum < 0.09) & (z > 1.55) & (z < 1.85); rough = rough.reshape(-1).copy(); rough[k] = 0.12
    return rough.reshape(int(np.sqrt(len(rough))), -1)
