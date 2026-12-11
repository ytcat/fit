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
