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
    # arm axis (bind A-pose joints): sleeve up to the wrist, hand beyond it (was a box cut that left grey up the cuff)
    A = np.array((0.30, 1.50)); Wr = np.array((0.79, 1.11)); dvec = Wr - A; Ln = np.linalg.norm(dvec)
    sarm = ((ax - A[0]) * dvec[0] + (z - A[1]) * dvec[1]) / Ln ** 2
    hand = (sarm > 0.985) & (ax > 0.6)
    upper = (z > 0.9) & ~hand
    shirt = upper & ((z < zn) | ((ax > 0.26) & (z < 1.62)) | ((ax > 0.22) & (z < zn + 0.012))) & (lum > 0.35)
    bib = upper & (z > 1.30) & (z < zn) & (ax < 0.26)                  # collar + bib: dark junk here is shirt too
    placket = (ax < 0.012) & (z < 1.40) & (nrm[:, 1] < -0.3)
    zc = float(os.environ.get("BOWZ", 1.421)); bx = 0.092   # on the bow-tie bump the mesh has (lobes z 1.40-1.445, |x|<.09)
    fr = (nrm[:, 1] < -0.15) & (y < 0)
    bow = fr & (ax < bx) & (np.abs(z - zc) < 0.010 + 0.015 * ax / bx)
    knot = fr & (ax < 0.016) & (np.abs(z - zc) < 0.011)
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
    # head: shirt white and pale photo patches on the nape, jaw and neck sides. Cap the regional brightness to the
    # skin's own (keeps wrinkles, eyes), take out the bluish cast.
    head = (z > zn + 0.01) & (ax < 0.30) & ~shirt
    lum2 = col @ np.array((0.3, 0.59, 0.11)); Lh = lum2.reshape(R, R); mh = head.reshape(R, R).astype(np.float32)
    ref = np.median(lum2[head & (z > 1.65) & (z < 1.85)])
    Bh = (_nd.gaussian_filter(Lh * mh, R / 150) / np.maximum(_nd.gaussian_filter(mh, R / 150), 1e-3)).reshape(-1)
    cap = ref * 1.10; k = np.where(head & (Bh > cap), cap / np.maximum(Bh, 1e-3), 1.0)
    col *= k[:, None]; lum3 = col @ np.array((0.3, 0.59, 0.11))
    over = head & (lum3 > 0.82); col[over] *= (0.82 / lum3[over])[:, None]
    lum3 = col @ np.array((0.3, 0.59, 0.11)); tint = np.array((1.02, 1.0, 0.97))
    col[head] = lum3[head, None] * tint + 0.35 * (col[head] - lum3[head, None])
    # the thick neck behind the jaw sticks out past the cheeks and catches the key light as a pale strip on either side
    # of the face: shade it like the hollow behind a jaw (painted occlusion)
    _s = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1)
    sideN = np.clip(nrm[:, 0] * np.sign(x), 0, 1)
    occ = head * _s(-0.04, 0.08, y) * _s(0.12, 0.18, ax) * (1 - _s(1.74, 1.84, z)) * (0.5 + 0.5 * sideN)
    col *= (1 - 0.32 * occ)[:, None]
    print('head ref', round(float(ref), 3), 'capped', int((k < 1).sum()))
    # trousers and shoes: one even cloth colour (the photo left lighter blotches that read as shiny vinyl patches)
    lumT = col @ np.array((0.3, 0.59, 0.11))
    trou = (z < 0.97) & (z > 0.10) & (ax < 0.45) & (lumT < 0.45)
    shoe = (z <= 0.10) & (ax < 0.45)
    for m_, base, lo, hi in ((trou, np.array((0.150, 0.150, 0.172)), 0.80, 1.20), (shoe, np.array((0.070, 0.068, 0.072)), 0.75, 1.35)):
        mm = m_.reshape(R, R).astype(np.float32); Lt = lumT.reshape(R, R)
        Bt = (_nd.gaussian_filter(Lt * mm, R / 200) / np.maximum(_nd.gaussian_filter(mm, R / 200), 1e-3)).reshape(-1)
        Bb = (_nd.gaussian_filter(Lt * mm, R / 40) / np.maximum(_nd.gaussian_filter(mm, R / 40), 1e-3)).reshape(-1)
        dt = np.clip(Bt / np.maximum(Bb, 1e-3), lo, hi)       # keep folds, drop the big blotches
        dd = np.clip(lumT / np.maximum(Bt, 1e-3), 0.85, 1.15)
        col[m_] = base * (dt * dd)[m_, None]
    print('trousers', int(trou.sum()), 'shoes', int(shoe.sum()))
    print('shirt', int(shirt.sum()), 'collar', int(collar.sum()), 'bow', int(bow.sum()))
    return np.clip(col, 0, 1)

_pr_town = post_rough if 'post_rough' in globals() else None
def post_rough(rough, img, pos):
    rough = _pr_town(rough, img, pos) if _pr_town else rough
    z = pos[:, 2]; ax = np.abs(pos[:, 0]); r = rough.reshape(-1).copy()
    r[(z < 0.97) & (z > 0.10) & (ax < 0.45)] = 0.88      # wool trousers, matte
    r[(z <= 0.10) & (ax < 0.45)] = 0.42                    # polished shoes
    return r.reshape(rough.shape)
