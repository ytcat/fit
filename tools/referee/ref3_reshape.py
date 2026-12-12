"""bpy: reshape the referee v3 body without touching UVs/texture (owner: "he looks very square").
The Hunyuan trunk came out a deep box as narrow as the head (half-width .23, depth .52). Smooth displacement field:
widen the trunk (arms shift out rigidly by the same edge offset), take some depth off, round the box corners of each
cross-section, slope the shoulders down from the neck. python3 ref3_reshape.py -- in.glb out.glb"""
import bpy, sys, os, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]; src, out = a[0], a[1]
E = lambda k, d: float(os.environ.get(k, d))
KX, KY, KR, KS, X0, YC = E('KX', .24), E('KY', .10), E('KR', .16), E('KS', .07), E('X0', .235), E('YC', .09)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
M = np.array(o.matrix_world); Mi = np.linalg.inv(M)
L = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', L); L = L.reshape(-1, 3)
P = L @ M[:3, :3].T + M[:3, 3]; x, y, z = P.T.copy()
ss = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1))
t = ss(.86, .98, z) * (1 - ss(1.44, 1.53, z))                           # trunk band, fades into hips and collar
g = np.interp(z, [.86, .98, 1.10, 1.25, 1.38, 1.53], [0, .55, 1, .95, .7, 0])   # widest at the belly/chest
ax = np.abs(x); sx = np.sign(x)
inner = ax < X0
# round the trunk's box corners (before widening, in trunk coordinates)
u = np.clip(ax / X0, 0, 1.6); v = (y - YC) / np.where(y < YC, .28, .26)
corner = np.clip(np.minimum(u, 1) * np.abs(v), 0, 1) ** 2
k = 1 - KR * corner * t * inner
x = x * k; y = YC + (y - YC) * k
# depth: a little less box from the side
y = YC + (y - YC) * (1 - KY * t * g)
# width: scale inside the trunk, constant shift outside (arms move out rigidly)
tz = lambda zz: ss(.86, .98, zz) * (1 - ss(1.44, 1.53, zz)) * np.interp(zz, [.86, .98, 1.10, 1.25, 1.38, 1.53], [0, .55, 1, .95, .7, 0])
arm = ss(X0, X0 + .06, ax)                                   # arms shift out as one piece: the armpit's offset all the way down
fa = np.where(z < 1.38, tz(np.full_like(z, 1.38)), t * g)
x = x + sx * KX * X0 * ((1 - arm) * t * g * np.minimum(ax, X0) / X0 + arm * fa)
# a heavy man's rounded upper back instead of a flat board
HB = E('HB', .035); y = y + HB * ss(YC, YC + .2, y) * np.exp(-((z - 1.30) / .12) ** 2) * (1 - ss(.16, .30, ax))
# shoulders slope down from the neck (shoulder top + arm top), above the armpit only
sh = ss(1.28, 1.50, z) * ss(.14, .46, ax)
z = z - KS * sh
# arms: taper from the upper arm to the wrist (elbow and forearm read, not one even tube); the cuff stays a little fuller
TA = E('TA', 1.0)
if TA:
    A = np.array((0.30, 1.50)); Wr = np.array((0.79, 1.11)); dv = Wr - A; Ln2 = dv @ dv
    ax0 = np.abs(P[:, 0]); sa = ((ax0 - A[0]) * dv[0] + (P[:, 2] - A[1]) * dv[1]) / Ln2
    qx = A[0] + sa * dv[0]; qz = A[1] + sa * dv[1]; dperp = np.hypot(ax0 - qx, P[:, 2] - qz)
    armv = (ax0 > X0 + .03) & (sa > .05) & (sa < 1.0) & (dperp < .19)   # near the arm axis only (not the hips below it)
    prof = np.interp(sa, [.15, .38, .52, .70, .90, .955, .985], [1, 1, .90, .86, .80, .86, 1.0])
    prof = 1 - TA * (1 - prof) * np.clip((.19 - dperp) / .05, 0, 1)
    nb = 40; cen = np.arange(nb) + .5
    for side in (-1, 1):
        ms = armv & (np.sign(P[:, 0]) == side); bins = np.clip((sa[ms] * nb).astype(int), 0, nb - 1)
        C = np.full((nb, 3), np.nan)
        for bi in range(nb):
            mm = bins == bi
            if mm.sum() >= 8: C[bi] = [x[ms][mm].mean(), y[ms][mm].mean(), z[ms][mm].mean()]
        ok = ~np.isnan(C[:, 0]); C = np.stack([np.interp(cen, cen[ok], C[ok, k]) for k in range(3)], 1)
        ker = np.ones(7) / 7; C = np.stack([np.convolve(np.pad(C[:, k], 3, mode='edge'), ker, 'valid') for k in range(3)], 1)
        sv = sa[ms] * nb; c = np.stack([np.interp(sv, cen, C[:, k]) for k in range(3)], 1)   # smooth centre line, no bin steps
        dirn = np.array([side * dv[0], 0, dv[1]]) / np.sqrt(Ln2)
        off = np.stack([x[ms], y[ms], z[ms]], 1) - c; along = off @ dirn; perp = off - along[:, None] * dirn
        new = c + along[:, None] * dirn + perp * prof[ms][:, None]
        x[ms], y[ms], z[ms] = new[:, 0], new[:, 1], new[:, 2]
P2 = np.stack([x, y, z], 1); L2 = (P2 - M[:3, 3]) @ np.linalg.inv(M[:3, :3]).T
o.data.vertices.foreach_set('co', L2.ravel()); o.data.update()
print('moved max', np.abs(P2 - P).max(0).round(3))
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True)
print('exported', os.path.getsize(out) / 1e6)
