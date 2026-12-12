"""Wolf stage B1 (Blender): fur tufts. Card quads with the tuft picture (out/tuft.png) are set on the fur parts of the sculpt:
rooted in the surface, lying along the fur's flow (away from the nose on the head, down the limbs), lifted a little, shaded
with the body's own normals so they blend. Saves out/b1.blend (objects 'wolf' and 'fur')."""
import bpy, bmesh, os, sys, math, numpy as np
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
E3 = lambda k, d: tuple(float(a) for a in os.environ.get(k, ','.join(map(str, d))).split(','))
ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
ob = bpy.data.objects['wolf']; me = ob.data; nv = len(me.vertices); sc = bpy.context.scene
P = np.zeros(nv * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
Nv = np.zeros(nv * 3); me.vertices.foreach_get('normal', Nv); Nv = Nv.reshape(-1, 3)
def get(n):
    a = np.zeros(nv); me.attributes[n].data.foreach_get('value', a); return a
cloth = np.maximum.reduce([get('m_tank'), get('m_trs'), get('m_belt'), get('m_glove')]); face = get('m_face'); head = get('m_head'); arm = get('m_arm')
me.calc_loop_triangles(); nt_ = len(me.loop_triangles); T = np.zeros(nt_ * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3)
ar = np.zeros(nt_); me.loop_triangles.foreach_get('area', ar)
C = P[T].mean(1); Nf = Nv[T].mean(1); Nf /= np.linalg.norm(Nf, axis=1)[:, None]
f = lambda a: a[T].mean(1)
x, y, z = C.T
top = P[:, 2].max()
nose = P[np.argmin(P[:, 1] + 3 * np.abs(P[:, 2] - 1.80) * (P[:, 2] < 1.6))]; nose = P[(head > .9)][np.argmin(P[head > .9][:, 1])]
print('nose', nose.round(3))
furok = (f(cloth) < .15)
ishead = f(head) > .6; isarm = f(arm) > .5
ear = ishead & (z > top - .15) & (np.abs(x) > .06)
# density per region (cards per m2) and card length
dens = np.zeros(nt_); Ln = np.zeros(nt_); lift = np.full(nt_, 20.)
hd = ishead & ~ear & (f(face) < .35); cheek = hd & (z < nose[2] + .10) & (np.abs(x) > .07)
dens[hd] = E('DHEAD', 1500); Ln[hd] = .055; dens[cheek] = E('DCHEEK', 2600); Ln[cheek] = .085; lift[cheek] = 30
ruff = furok & ~ishead & ~isarm & (z > 1.45) & (z < 1.80); dens[ruff] = E('DRUFF', 1600); Ln[ruff] = .08; lift[ruff] = 24
sh = furok & isarm & (z > 1.25); dens[sh] = E('DSHOULDER', 1500); Ln[sh] = .085; lift[sh] = 24
fa = furok & isarm & (z <= 1.25); dens[fa] = E('DFORE', 1100) * (.45 + .55 * ss(-.2, .5, Nf[fa][:, 1] * 0 + np.abs(Nf[fa][:, 0])) if fa.any() else 1); Ln[fa] = .06
shin = furok & ~isarm & (z < .5) & (z > .11); dens[shin] = E('DSHIN', 1500); Ln[shin] = .075; lift[shin] = 22
back = furok & ~ishead & ~isarm & (z >= .5) & (z <= 1.45); dens[back] = E('DBODY', 900); Ln[back] = .06
dens[~furok] = 0; dens[ear] = 0
rng = np.random.default_rng(int(E('SEED', 7)))
exp = dens * ar; n_ = rng.poisson(exp); idx = np.repeat(np.arange(nt_), n_); print('cards', len(idx), {k: int(n_[m].sum()) for k, m in (('head', hd), ('ruff', ruff), ('shoulder', sh), ('fore', fa), ('shin', shin), ('body', back))})
# random point in each triangle
r1, r2 = rng.random(len(idx)), rng.random(len(idx)); s1 = np.sqrt(r1); bc = np.stack([1 - s1, s1 * (1 - r2), s1 * r2], 1)
p = (P[T[idx]] * bc[:, :, None]).sum(1); n = (Nv[T[idx]] * bc[:, :, None]).sum(1); n /= np.linalg.norm(n, axis=1)[:, None]
# flow: down; on the head away from the nose; on the arms toward the hand
flow = np.tile([0., 0., -1.], (len(idx), 1))
hm = ishead[idx]; d = p[hm] - nose; d[:, 2] -= .03; flow[hm] = d / np.linalg.norm(d, axis=1)[:, None] * .8 + [0, 0, -.45]
am = isarm[idx]
for sg in (1, -1):
    q = am & (np.sign(p[:, 0]) == sg); a_ = np.array([sg * .34, 0, 1.58]); b_ = np.array([sg * .47, -.03, .95]); flow[q] = (b_ - a_) / np.linalg.norm(b_ - a_)
flow += rng.normal(0, E('FJIT', .22), flow.shape)
t = flow - (flow * n).sum(1)[:, None] * n; t /= np.maximum(np.linalg.norm(t, axis=1), 1e-6)[:, None]
la = np.radians(lift[idx] + rng.normal(0, 8, len(idx))); dvec = t * np.cos(la)[:, None] + n * np.sin(la)[:, None]
w = np.cross(dvec, n); w /= np.maximum(np.linalg.norm(w, axis=1), 1e-6)[:, None]
L = Ln[idx] * rng.uniform(.7, 1.3, len(idx)) * E('LMUL', 1.0); Wd = L * E('WRATIO', .55)
root = p - n * .004
V = np.stack([root - w * Wd[:, None] / 2, root + w * Wd[:, None] / 2, root + dvec * L[:, None] + w * Wd[:, None] * .6, root + dvec * L[:, None] - w * Wd[:, None] * .6], 1).reshape(-1, 3)
F = (np.arange(len(idx))[:, None] * 4 + np.arange(4)[None, :])
fm = bpy.data.meshes.new('fur'); fm.from_pydata(V.tolist(), [], F.tolist()); fm.update()
uv = fm.uv_layers.new(name='UVMap'); flip = rng.random(len(idx)) < .5
U = np.tile(np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float), (len(idx), 1, 1)); U[flip, :, 0] = 1 - U[flip, :, 0]
uv.data.foreach_set('uv', U.reshape(-1, 2).ravel())
tint = fm.attributes.new('tint', 'FLOAT', 'POINT'); tint.data.foreach_set('value', np.repeat(rng.uniform(.8, 1.25, len(idx)), 4))
fm.polygons.foreach_set('use_smooth', np.ones(len(idx), bool))
nrm = np.repeat(n, 4, 0); nrm /= np.linalg.norm(nrm, axis=1)[:, None]
fm.normals_split_custom_set_from_vertices(nrm.tolist())
fo = bpy.data.objects.new('fur', fm); sc.collection.objects.link(fo); fo.visible_shadow = False
# material: fur colour from the tuft's light and dark, alpha from the tuft
mt = bpy.data.materials.new('furcards'); mt.use_nodes = True; nt = mt.node_tree; b = nt.nodes['Principled BSDF']
im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.abspath('out/tuft.png'))
mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*E3('FURD', (.03, .03, .035)), 1); mx.inputs[7].default_value = (*E3('FURL', (.13, .128, .14)), 1)
at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'tint'; at.attribute_type = 'GEOMETRY'
mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; nt.links.new(im.outputs['Color'], mu.inputs[0]); nt.links.new(at.outputs['Fac'], mu.inputs[1])
nt.links.new(mu.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[2], b.inputs['Base Color']); nt.links.new(im.outputs['Alpha'], b.inputs['Alpha'])
b.inputs['Roughness'].default_value = .85
# seen from behind, a card keeps the body's outward normal (Cycles would flip it and shade it dark)
g = nt.nodes.new('ShaderNodeNewGeometry'); sg_ = nt.nodes.new('ShaderNodeMath'); sg_.operation = 'MULTIPLY_ADD'; sg_.inputs[1].default_value = -2; sg_.inputs[2].default_value = 1
nt.links.new(g.outputs['Backfacing'], sg_.inputs[0]); vs = nt.nodes.new('ShaderNodeVectorMath'); vs.operation = 'SCALE'
nt.links.new(g.outputs['Normal'], vs.inputs[0]); nt.links.new(sg_.outputs[0], vs.inputs['Scale']); nt.links.new(vs.outputs[0], b.inputs['Normal'])
mt.blend_method = 'HASHED' if hasattr(mt, 'blend_method') else mt.blend_method
fm.materials.append(mt)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, 'card tris', len(idx) * 2)
