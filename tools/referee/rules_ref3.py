# referee v3: town rules + no sleeve white on the trousers (the side picture's hanging sleeve was projected onto the hip)
exec(open('src/rules_town.py').read())
_pc_town = post_colour
def post_colour(col, pos, nrm):
    col = _pc_town(col, pos, nrm)
    lum = col @ np.array((0.3, 0.59, 0.11)); z = pos[:, 2]; x = pos[:, 0]
    legs = (z < 0.9) & (z > 0.15) & (np.abs(x) < 0.36)
    tr = np.median(col[legs & (lum < 0.3)], 0)   # the trousers' own colour
    leg = (z < 1.0) & (z > 0.10) & (np.abs(x) < 0.36) & (lum > 0.30)
    col[leg] = tr; print('trouser fix', int(leg.sum()), tr.round(3))
    return col

# v3 polish: one clean white shirt (the back photo was grey, shoulders had grey patches), a crisp collar band
# round the neck, and a drawn bow tie instead of the ragged dark projection.
from scipy import ndimage as _nd
_pc_trousers = post_colour
def post_colour(col, pos, nrm):
    col = _pc_trousers(col, pos, nrm)
    R = int(round(np.sqrt(len(col)))); x, y, z = pos[:, 0], pos[:, 1], pos[:, 2]
    lum = col @ np.array((0.3, 0.59, 0.11)); r = np.hypot(x, y) + 1e-6
    front = np.clip(-y / r, -1, 1)
    zn = 1.535 - 0.02 * front                       # neck line: low under the chin, high at the nape
    ax = np.abs(x)
    hand = (ax > 0.72) & (z < 1.25)
    upper = (z > 0.9) & ~hand
    shirt = upper & ((z < zn) | ((ax > 0.26) & (z < 1.62)) | ((ax > 0.19) & (z < zn + 0.025))) & (lum > 0.35)
    bib = upper & (z > 1.30) & (z < zn) & (ax < 0.26)                  # collar + bib: dark junk here is shirt too
    placket = (ax < 0.012) & (z < 1.40) & (nrm[:, 1] < -0.3)
    zc = 1.462; bx = 0.085
    fr = (nrm[:, 1] < -0.15) & (y < 0)
    bow = fr & (ax < bx) & (np.abs(z - zc) < 0.010 + 0.020 * ax / bx)
    knot = fr & (ax < 0.017) & (np.abs(z - zc) < 0.012)
    shirt = (shirt | bib) & ~placket & ~bow
    m = shirt.reshape(R, R).astype(np.float32); L = lum.reshape(R, R)
    s = R / 120
    B = _nd.gaussian_filter(L * m, s) / np.maximum(_nd.gaussian_filter(m, s), 1e-3)
    det = np.clip(L / np.maximum(B, 0.05), 0.92, 1.04).reshape(-1)
    bk = front < -0.2; det[bk] = np.clip(det[bk], 0.97, 1.02)          # the back photo's ghosts (ears, collar) out
    det[bib & (lum < 0.35)] = 0.97                                      # junk: plain white
    white = np.array((0.94, 0.945, 0.955))
    col[shirt] = white * det[shirt, None]
    collar = shirt & (ax < 0.26) & (z > zn - 0.05) & (z <= zn)
    edge = collar & ((zn - z) < 0.006)
    col[edge] *= 0.80                                                    # collar's top rim
    low = collar & ((z - (zn - 0.05)) < 0.004)
    col[low] *= 0.86                                                     # its lower fold
    col[bow] = np.array((0.055, 0.055, 0.065)) * (1 + 0.6 * (np.abs(z[bow] - zc) < 0.004))[:, None]
    col[knot] = np.array((0.035, 0.035, 0.04))
    head = (z > zn + 0.02) & (ax < 0.27) & (z < 1.82) & (front < 0.6)
    lum2 = col @ np.array((0.3, 0.59, 0.11)); hot = head & (lum2 > 0.70)
    col[hot] *= (0.70 + 0.25 * (lum2[hot] - 0.70))[:, None] / lum2[hot, None]   # shirt white projected onto the head's sides
    print('head cap', int(hot.sum()))
    print('shirt', int(shirt.sum()), 'collar', int(collar.sum()), 'bow', int(bow.sum()))
    return np.clip(col, 0, 1)
