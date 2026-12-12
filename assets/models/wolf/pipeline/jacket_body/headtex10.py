"""bpy: v10 head and neck fur. reads jk/stage10a.blend (neck10.py), writes jk/stage10.blend + col_h10.png orm_h10.png nrm_h10.png
(head, own 4096 atlas) and col10.png h10.npy r10.npy (body: neck / throat / chest V repainted as the same fur).
Fur strokes are one 3D field shared by head and body (radial from the nose: along a strand slow, across it fast),
so the two meshes meet with the same strands. usage: headtex10.py"""
import bpy, bmesh, numpy as np, os, math, time
from mathutils import Vector
from PIL import Image
from scipy import ndimage
W = '/home/user/wolf/ai/jk/'; V7 = '/home/user/wolf/ai/work/'; RT = 4096; t0 = time.time()
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lw = np.array((.3, .59, .11), np.float32)
bpy.ops.wm.open_mainfile(filepath=W + 'stage10a.blend')
sc = bpy.context.scene; head = bpy.data.objects['head7']; hm = head.data; body = bpy.data.objects['body']

# ---------- picture fur level
pic = np.asarray(Image.open(W + 'hi_front.png').convert('RGB')).astype(np.float32) / 255
reg = pic[150:520, 820:1110].reshape(-1, 3); rl = reg @ lw; ok_ = (rl > 0.03) & ((reg.max(1) - reg.min(1)) < 0.08)
FUR = float(np.median(rl[ok_])); FQ = np.quantile(rl[ok_], [0.1, 0.9]); print('picture fur median', round(FUR, 3), 'p10/p90', FQ.round(3))

# ---------- shared 3D fur field
Pv = np.array([v.co[:] for v in hm.vertices])
cand = np.abs(Pv[:, 0] + 0.018) < 0.03; PN = Pv[cand][np.argmin(Pv[cand][:, 1])]          # nose tip = front-most point on the mid-line
print('nose tip', PN.round(3))
rng = np.random.default_rng(7); VOL = 256
vol = ndimage.gaussian_filter(rng.standard_normal((VOL,) * 3).astype(np.float32), 0.8, mode='wrap'); vol /= vol.std()
vol2 = ndimage.gaussian_filter(rng.standard_normal((VOL,) * 3).astype(np.float32), 0.8, mode='wrap'); vol2 /= vol2.std()
E3 = np.array((0.577, 0.577, 0.577), np.float32)


def fur(P, cell=0.0009, k=10.0, R0=0.12):
    """strand noise: across a strand the direction from the nose changes, along it only the distance does"""
    d = P - PN; r = np.linalg.norm(d, axis=1, keepdims=True); u = d / np.maximum(r, 1e-6)
    out = []
    for c, kk, v in ((cell, k, vol), (cell * 4.5, k * 0.45, vol2)):
        q = u * (R0 / c) + (r / (kk * c)) * E3[None]
        out.append(ndimage.map_coordinates(v, (q.T % VOL), order=1, mode='grid-wrap'))
    return out[0], out[1]


# ---------- head: own UV atlas (smart project), old UV kept for transfer
old = hm.uv_layers[0]; old.name = 'old'; new = hm.uv_layers.new(name='UVMap'); hm.uv_layers.active = new
bpy.ops.object.select_all(action='DESELECT'); head.select_set(True); bpy.context.view_layer.objects.active = head
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
for i, l in enumerate(hm.uv_layers):
    l.active_render = (l.name == 'UVMap')
print('head re-unwrapped', round(time.time() - t0), 's')
# low-frequency v7 tone per vertex (old texture at old UV, smoothed over the mesh: no blocks)
colh = np.asarray(Image.open(W + 'col_h.png').convert('RGB'))[::-1].astype(np.float32) / 255; CH = colh.shape[0]
Lh = colh @ lw
ou = np.zeros((len(hm.loops), 2)); old.data.foreach_get('uv', ou.ravel())
li = np.array([l.vertex_index for l in hm.loops])
Ls = ndimage.map_coordinates(Lh, (ou[:, 1] * CH - .5, ou[:, 0] * CH - .5), order=1, mode='nearest')
Lv = np.bincount(li, Ls, len(Pv)) / np.maximum(np.bincount(li, None, len(Pv)), 1)
Eh = np.array([e.vertices[:] for e in hm.edges])
for _ in range(12):
    a = np.zeros(len(Pv)); n = np.zeros(len(Pv)); np.add.at(a, Eh[:, 0], Lv[Eh[:, 1]]); np.add.at(a, Eh[:, 1], Lv[Eh[:, 0]]); np.add.at(n, Eh[:, 0], 1); np.add.at(n, Eh[:, 1], 1)
    Lv = 0.5 * Lv + 0.5 * a / np.maximum(n, 1)
ca = hm.color_attributes.new('lowL', 'FLOAT_COLOR', 'POINT')
buf = np.ones((len(Pv), 4), np.float32); buf[:, 0] = Lv; ca.data.foreach_set('color', buf.ravel())

# ---------- bakes into the new atlas: position, normal, old UV, low tone, coverage
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
sc.render.bake.use_selected_to_active = False; sc.render.bake.margin = 8; sc.render.bake.use_clear = True
lo, hi = Pv.min(0) - 0.01, Pv.max(0) + 0.01
bm = bpy.data.materials.new('bake'); bm.use_nodes = True; bt = bm.node_tree; bt.nodes.clear()
em = bt.nodes.new('ShaderNodeEmission'); bo = bt.nodes.new('ShaderNodeOutputMaterial'); bt.links.new(em.outputs[0], bo.inputs['Surface'])
geo = bt.nodes.new('ShaderNodeNewGeometry'); uvo = bt.nodes.new('ShaderNodeUVMap'); uvo.uv_map = 'old'
att = bt.nodes.new('ShaderNodeAttribute'); att.attribute_name = 'lowL'
mapr = bt.nodes.new('ShaderNodeVectorMath'); mapr.operation = 'MULTIPLY_ADD'
mapr.inputs[1].default_value = tuple(1 / (hi - lo)); mapr.inputs[2].default_value = tuple(-lo / (hi - lo))
nrmm = bt.nodes.new('ShaderNodeVectorMath'); nrmm.operation = 'MULTIPLY_ADD'; nrmm.inputs[1].default_value = (.5, .5, .5); nrmm.inputs[2].default_value = (.5, .5, .5)
bt.links.new(geo.outputs['Position'], mapr.inputs[0]); bt.links.new(geo.outputs['Normal'], nrmm.inputs[0])
tgt = bt.nodes.new('ShaderNodeTexImage'); bt.nodes.active = tgt
keepm = [m for m in hm.materials]; hm.materials.clear(); hm.materials.append(bm)


def bake(src, name):
    img = bpy.data.images.new(name, RT, RT, alpha=True, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; tgt.image = img
    for l in list(em.inputs['Color'].links): bt.links.remove(l)
    if src is None:
        em.inputs['Color'].default_value = (1, 1, 1, 1)
    else:
        bt.links.new(src, em.inputs['Color'])
    bpy.ops.object.bake(type='EMIT')
    a = np.empty(RT * RT * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(RT, RT, 4)[..., :3]


sc.render.bake.margin = 0; cov = bake(None, 'cov')[..., 0] > 0.5; sc.render.bake.margin = 8
P = bake(mapr.outputs[0], 'pos') * (hi - lo) + lo
N = bake(nrmm.outputs[0], 'nrm') * 2 - 1; N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-6)
OU = bake(uvo.outputs['UV'], 'ouv')[..., :2]
LV = bake(att.outputs['Color'], 'lowL')[..., 0]
print('baked maps', round(time.time() - t0), 's, coverage', round(cov.mean(), 3))
hm.materials.clear(); [hm.materials.append(m) for m in keepm]

# ---------- head colour
fill = ndimage.binary_dilation(cov, iterations=8)
C_old = np.stack([ndimage.map_coordinates(colh[..., c], (OU[..., 1] * CH - .5, OU[..., 0] * CH - .5), order=3, mode='nearest') for c in range(3)], -1)
Lo = C_old @ lw; sat = C_old.max(-1) - C_old.min(-1)
X, Y, Z = P[..., 0] + 0.018, P[..., 1], P[..., 2]
eye = fill & (sat > 0.16) & (C_old[..., 0] > C_old[..., 2] + 0.12) & (Y < -0.12) & (Z > 1.74) & (Z < 1.86)
eye = ndimage.binary_dilation(eye, iterations=3)
d_n = np.linalg.norm(P - PN, axis=-1)
nose = fill & (d_n < 0.040) & (Lo < 0.55 * FUR) & (Z > PN[2] - 0.022)
nose = ndimage.binary_closing(ndimage.binary_opening(nose, iterations=2), iterations=4)
nose_s = ndimage.gaussian_filter(nose.astype(np.float32), 1.2)
mv = float(np.median(LV[fill & (Z > 1.62)]))
base = FUR * (1 + 0.30 * (LV - mv) / max(mv, 1e-3))                             # v7 markings kept at low contrast
muz = ss(-Y, 0.205, 0.245) * (1 - ss(Z, 1.79, 1.82))                              # muzzle: darker, like the picture
base = base * (1 - 0.12 * muz)
around_eye = np.exp(-((np.minimum(np.linalg.norm(P - np.array((0.0551 - 0.018, -0.1834, 1.8042)), axis=-1),
                                  np.linalg.norm(P - np.array((-0.0551 - 0.018, -0.1834, 1.8042)), axis=-1))) / 0.022) ** 2)
base = base * (1 - 0.25 * around_eye)
Lsm = ndimage.gaussian_filter(Lo, 1.2)
keepdark = ss(base - Lsm, 0.035, 0.10) * (1 - muz * 0.4)                         # lips, lid rims, nostrils stay dark
f1, f2 = fur(P.reshape(-1, 3)); f1 = f1.reshape(RT, RT); f2 = f2.reshape(RT, RT)
facing = np.clip(np.abs(N[..., 2]) * 0 + 1, 0, 1)
stroke = 1 + 0.30 * np.tanh(f1 * 0.8) + 0.12 * f2
L = base * stroke
L = L * (1 - keepdark) + Lsm * keepdark
L = L * (1 - nose_s) + (0.045 + 0.012 * f1) * nose_s
out = np.clip(L[..., None] * np.array((1.0, 1.0, 1.035), np.float32), 0, 1)
out[eye] = C_old[eye]
# inner ears a touch warmer, as in the picture
ear = fill & (Z > 1.90) & (Y < -0.02) & (N[..., 1] < -0.3)
out[ear] = out[ear] * np.array((1.10, 1.0, 0.97), np.float32)
idx = ndimage.distance_transform_edt(~fill, return_distances=False, return_indices=True)
out = out[idx[0], idx[1]]
Image.fromarray((out * 255 + .5).astype(np.uint8)[::-1]).save(W + 'col_h10.png')
hgt = 0.5 + 0.18 * np.tanh(f1 * 0.8) + 0.08 * f2
hgt = hgt * (1 - nose_s) + (0.5 + 0.05 * ndimage.gaussian_filter(rng.standard_normal((RT, RT)).astype(np.float32), 1.0) * 3) * nose_s
hgt = np.where(eye, 0.5, hgt)
orm_old = np.asarray(Image.open(W + 'orm_h.png').convert('RGB')).astype(np.float32)[::-1] / 255
O_old = np.stack([ndimage.map_coordinates(orm_old[..., c], (OU[..., 1] * CH - .5, OU[..., 0] * CH - .5), order=1, mode='nearest') for c in range(3)], -1)
rough = np.where(eye, O_old[..., 1], 0.80 - 0.42 * nose_s)
orm = np.stack([O_old[..., 0], rough, np.zeros_like(rough)], -1)[idx[0], idx[1]]
Image.fromarray((np.clip(orm, 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(W + 'orm_h10.png')
print('head textures written', round(time.time() - t0), 's')

# ---------- head normal map: v7 normal (old UV, softened) + strand bump, baked to the new atlas
hmat = hm.materials[0]; nt = hmat.node_tree; nt.nodes.clear()
bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); on = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], on.inputs['Surface'])
himg = bpy.data.images.new('hh', RT, RT, alpha=False, float_buffer=True); himg.colorspace_settings.name = 'Non-Color'
hb_ = np.ones((RT, RT, 4), np.float32); hb_[..., :3] = hgt[idx[0], idx[1]][..., None]; himg.pixels.foreach_set(hb_.ravel())
th = nt.nodes.new('ShaderNodeTexImage'); th.image = himg; th.interpolation = 'Cubic'
n7 = bpy.data.images.load(V7 + 'nrm.png'); n7.colorspace_settings.name = 'Non-Color'
t7 = nt.nodes.new('ShaderNodeTexImage'); t7.image = n7; uo = nt.nodes.new('ShaderNodeUVMap'); uo.uv_map = 'old'; nt.links.new(uo.outputs['UV'], t7.inputs['Vector'])
nm7 = nt.nodes.new('ShaderNodeNormalMap'); nm7.uv_map = 'old'; nm7.inputs['Strength'].default_value = 0.35; nt.links.new(t7.outputs['Color'], nm7.inputs['Color'])
bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = 0.0012; bp.inputs['Strength'].default_value = 1.0
nt.links.new(th.outputs['Color'], bp.inputs['Height']); nt.links.new(nm7.outputs['Normal'], bp.inputs['Normal']); nt.links.new(bp.outputs['Normal'], bs.inputs['Normal'])
nimg = bpy.data.images.new('nrm_h10', RT, RT, alpha=False); nimg.colorspace_settings.name = 'Non-Color'
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nimg; nt.nodes.active = tn
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT', uv_layer='UVMap')
nimg.filepath_raw = W + 'nrm_h10.png'; nimg.file_format = 'PNG'; nimg.save(); print('head normal baked', round(time.time() - t0), 's')
# final head material on the new atlas only
nt.nodes.clear()
bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); on = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], on.inputs['Surface'])
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = bpy.data.images.load(W + 'col_h10.png')
to = nt.nodes.new('ShaderNodeTexImage'); to.image = bpy.data.images.load(W + 'orm_h10.png'); to.image.colorspace_settings.name = 'Non-Color'
tq_ = nt.nodes.new('ShaderNodeTexImage'); tq_.image = bpy.data.images.load(W + 'nrm_h10.png'); tq_.image.colorspace_settings.name = 'Non-Color'
sep = nt.nodes.new('ShaderNodeSeparateColor'); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0
nt.links.new(tc.outputs['Color'], bs.inputs['Base Color']); nt.links.new(to.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])
nt.links.new(tq_.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
hm.uv_layers.remove(hm.uv_layers['old']); hm.color_attributes.remove(hm.color_attributes['lowL'])
bpy.data.materials.remove(bm)

# ---------- body: neck, throat and chest V become the same fur (replaces the patchy picture fur and the tan blotch)
d = np.load(W + 'maps.npz'); valid = d['valid']; R = valid.shape[0]
ii = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True)
pos = d['pos'][ii[0], ii[1]].astype(np.float32); bn = d['nrm'][ii[0], ii[1]].astype(np.float32)
lab = np.load(W + 'lab.npy'); col = np.asarray(Image.open(W + 'col.png').convert('RGB'))[::-1].astype(np.float32) / 255
bX, bY, bZ = pos[..., 0] + 0.018, pos[..., 1], pos[..., 2]
lum = col @ lw
vfur = (lab == 0) & (bZ > 1.47) & (bZ < 1.62) & (np.abs(bX) < 0.105) & (bY < -0.02) & (lum > 0.075)      # light (tan / grey) texels in the V
tan = (bZ > 1.50) & (bZ < 1.78) & (np.abs(bX) < 0.20) & (bY < 0.05) & (col[..., 0] > col[..., 2] + 0.03) & (lum > 0.08) & (lab != 4)   # tan picture patches by the neck
region = ((lab == 2) & (bZ > 1.40) & (np.abs(bX) < 0.26)) | vfur | ndimage.binary_dilation(tan, iterations=3)
region = ndimage.binary_closing(region, iterations=2) & (lab != 1) & (lab != 3)
rw = ndimage.gaussian_filter(region.astype(np.float32), 2.0)
g1, g2 = fur(pos.reshape(-1, 3)); g1 = g1.reshape(R, R); g2 = g2.reshape(R, R)
low = ndimage.gaussian_filter(lum, 6) / max(float(np.median(lum[region])), 1e-3)
bL = FUR * (1 + 0.04 * np.clip(low - 1, -1, 1)) * (1 + 0.30 * np.tanh(g1 * 0.8) + 0.05 * g2)
bc = np.clip(bL[..., None] * np.array((1.0, 1.0, 1.035), np.float32), 0, 1)
col10 = col * (1 - rw[..., None]) + bc * rw[..., None]
# shoulder tops: the picture's epaulette edge highlights were stretched into white lines on the upward faces -> damped
sh = (lab == 0) & (bZ > 1.50) & (np.abs(bX) > 0.14) & (bn[..., 2] > 0.05)
shw = ndimage.gaussian_filter(sh.astype(np.float32), 2.0)
L10 = col10 @ lw; cap = 0.13 + 0.15 * np.clip(L10 - 0.13, 0, None)
scale = np.where(L10 > 0.13, cap / np.maximum(L10, 1e-4), 1.0)
col10 = col10 * (1 - shw[..., None] + shw[..., None] * scale[..., None])
print('shoulder highlight texels damped', int((sh & (L10 > 0.25)).sum()))
Image.fromarray((col10 * 255 + .5).astype(np.uint8)[::-1]).save(W + 'col10.png')
h = np.load(W + 'h.npy')                                                           # h / r / lab .npy are in the maps' row order
h10 = h * (1 - rw) + (0.5 + 0.22 * np.tanh(g1 * 0.8) + 0.04 * g2) * rw
np.save(W + 'h10.npy', h10.astype(np.float32))
r = np.load(W + 'r.npy'); r10 = r * (1 - rw) + 0.80 * rw
r10 = r10 * (1 - shw) + np.maximum(r10, 0.55) * shw                                # shoulder tops less glossy: no white rim lines from the back light
np.save(W + 'r10.npy', r10.astype(np.float32))
print('body fur repainted texels', int(region.sum()), round(time.time() - t0), 's')
bpy.ops.wm.save_as_mainfile(filepath=W + 'stage10.blend'); print('saved stage10')
