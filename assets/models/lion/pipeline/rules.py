def bad_colour(c, x, y, z):
    lum = c @ np.array((0.3, 0.59, 0.11)); sat = c.max(1) - c.min(1); ax = np.abs(x)
    white = (sat < 0.16) & (lum > 0.5)
    red = (c[:, 0] - np.maximum(c[:, 1], c[:, 2])) > 0.22
    navy = (c[:, 2] > c[:, 0] + 0.04)
    b = white & (z > 0.62) & (z < 1.02) & (ax < 0.33)
    b |= red & (ax < 0.33)
    b |= navy & ((z > 1.07) | (z < 0.58))
    b |= white & (z > 1.11) & (z < 1.5) & (ax < 0.34)          # glove cuff / waistband leaking onto torso
    return b
_bc0 = bad_colour


def bad_colour(c, x, y, z):
    lum = c @ np.array((0.3, 0.59, 0.11)); ax = np.abs(x)
    return _bc0(c, x, y, z) | ((lum < 0.24) & (z > 1.12) & (z < 1.47) & (ax > 0.13) & (ax < 0.31))


def post_colour(col, pos, nrm):
    """underside of the shorts hem is unseen in every photo: dark navy lining instead of leaked skin"""
    m = (nrm[:, 2] < -0.55) & (pos[:, 2] > 0.63) & (pos[:, 2] < 0.78) & (np.abs(pos[:, 0]) < 0.34) & (np.abs(pos[:, 0]) > 0.0)
    lum = col @ np.array((0.3, 0.59, 0.11)); tan = (col[:, 0] > col[:, 2] + 0.08)
    k = m & tan
    col[k] = np.array((0.045, 0.06, 0.10)); print('hem lining texels', int(k.sum()))
    return col
