# exec'd at the end of rig.py: face morphs (Blink + expression / speech shapes) and a friendlier resting face.
# needs o, me, co, EYES, CORN (mouth corners), FRIEND {smile, inner, wide, browup}
# eyelids: a copy of the skin over each eye, parked just under the surface; Blink brings it out over the eye
import bmesh as _bm
_b = _bm.new(); _b.from_mesh(me); _uvl = _b.loops.layers.uv.verify(); _b.verts.ensure_lookup_table()
from mathutils.bvhtree import BVHTree as _BVH
_tree = _BVH.FromBMesh(_b); _dl = _b.verts.layers.deform.verify(); _hg = o.vertex_groups['Head'].index
LIDNEW = []; EP = []
for sx in (1, -1):
    ec = Vector((sx * EYE[0], EYE[1], EYE[2]))
    anc = min((l for f in _b.faces if f.material_index == HEADMAT for l in f.loops), key=lambda l: (l.vert.co - Vector((sx * LIDFUR[0], l.vert.co.y, LIDFUR[1]))).length + (0 if l.vert.co.y < EYE[1] + 0.06 else 9))
    auv = anc[_uvl].uv.copy()
    NR, NT = 5, 18; grid = {}
    for ir in range(NR + 1):
        for it in range(NT if ir else 1):
            rho = ir / NR; th = 2 * math.pi * it / NT
            px = ec.x + LID[0] * rho * math.cos(th); pz = ec.z + LID[1] * rho * math.sin(th)
            hit = _tree.ray_cast(Vector((px, -1.0, pz)), Vector((0, 1, 0)))
            y = hit[0].y if hit[0] is not None else ec.y
            v = _b.verts.new((px, y, pz)); v[_dl][_hg] = 1.0
            grid[(ir, it)] = (v, rho, (LID[0] * rho * math.cos(th), LID[1] * rho * math.sin(th)))
    def _face(vs):
        try:
            f = _b.faces.new([grid[k][0] for k in vs])
        except ValueError:
            return
        f.normal_update()
        if f.normal.y > 0:
            f.normal_flip()
        f.material_index = HEADMAT; f.smooth = True
        for l, k in zip(f.loops, vs if f.loops[0].vert is grid[vs[0]][0] else vs):
            pass
        for l in f.loops:
            st = next(g[2] for g in grid.values() if g[0] is l.vert)
            l[_uvl].uv = (auv.x + st[0] * LIDUV, auv.y + st[1] * LIDUV)
    for it in range(NT):
        _face([(0, 0), (1, it), (1, (it + 1) % NT)])
        for ir in range(1, NR):
            _face([(ir, it), (ir + 1, it), (ir + 1, (it + 1) % NT), (ir, (it + 1) % NT)])
    LIDNEW.append([(v, rho) for v, rho, _ in grid.values()]); EP.append(np.array(ec))
    print('lid', sx, len(grid), 'verts')
_b.verts.index_update()
LIDI = [[(v.index, rho) for v, rho in g] for g in LIDNEW]
for g in LIDNEW:
    for v, rho in g:
        v.co.y += 0.004
_b.to_mesh(me); _b.free(); me.update()
co = np.array([v.co[:] for v in me.vertices])
o.shape_key_add(name='Basis')
BL = np.zeros_like(co)
for g in LIDI:
    for i, rho in g:
        BL[i] = (0, -0.0052 - 0.0022 * (1 - rho * rho), 0)
G_ = lambda c, r: np.exp(-((co - np.array(c)) ** 2).sum(1) / (2 * r * r))[:, None]
K = {k: np.zeros_like(co) for k in ('Smile', 'Frown', 'MouthWide', 'MouthO', 'BrowUp', 'BrowInnerUp', 'BrowDown', 'EyeWide')}
FS = FRIEND.get('scale', 1.0)
for e, C in zip(EP, sorted(CORN, key=lambda c: -c[0])):
    e = co[np.argmin(np.linalg.norm(co[:len(co) - sum(len(g) for g in LIDI)] - e, axis=1))]
    sx = 1.0 if e[0] > 0 else -1.0; C = np.array(C)
    g = G_(C, 0.032 * FS)
    K['Smile'] += G_(C, 0.038 * FS) * np.array((sx * 0.008, 0.008, 0.021)) * FS + G_(C + np.array((sx * 0.015, 0, 0.035)) * FS, 0.035 * FS) * np.array((sx * 0.002, -0.002, 0.004)) * FS
    K['Frown'] += g * np.array((0, 0.002, -0.010)) * FS
    K['MouthWide'] += g * np.array((sx * 0.009, 0.006, 0.001)) * FS
    K['MouthO'] += G_(C, 0.030 * FS) * np.array((-sx * 0.013, -0.008, 0)) * FS
    K['BrowUp'] += G_(e + np.array((0, -0.004, 0.030)), 0.030) * np.array((0, 0, 0.009))
    K['BrowInnerUp'] += G_((sx * max(0.016, abs(e[0]) - 0.034), e[1] - 0.012, e[2] + 0.028), 0.024) * np.array((0, 0, 0.011))
    K['BrowDown'] += G_((sx * (abs(e[0]) - 0.02), e[1] - 0.01, e[2] + 0.026), 0.028) * np.array((-sx * 0.004, -0.002, -0.008))
for e in EP:
    K['EyeWide'] += G_(e + np.array((0, 0, 0.014)), 0.012) * np.array((0, 0, 0.004)) + G_(e - np.array((0, 0, 0.012)), 0.010) * np.array((0, 0, -0.0015))
F = FRIEND['smile'] * K['Smile'] + FRIEND['inner'] * K['BrowInnerUp'] + FRIEND['wide'] * K['EyeWide'] + FRIEND['browup'] * K['BrowUp']
base = co + F
for i, v in enumerate(me.vertices):
    v.co = Vector(base[i])
for i, d_ in enumerate(o.data.shape_keys.key_blocks['Basis'].data):
    d_.co = Vector(base[i])
K['Blink'] = BL
for name in ('Blink', 'Smile', 'Frown', 'MouthWide', 'MouthO', 'BrowUp', 'BrowInnerUp', 'BrowDown', 'EyeWide'):
    kb = o.shape_key_add(name=name); kb.value = 0; D = K[name]; mv = np.nonzero(np.abs(D).max(1) > 2e-5)[0]
    for i in mv:
        kb.data[i].co = Vector(base[i] + D[i])
    print('key', name, len(mv), 'verts')
me.update()
