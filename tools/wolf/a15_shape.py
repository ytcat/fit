"""Wolf stage A1.5 (Blender): pose corrections on the sculpt with Hook modifiers (vertex-group falloff): head lifted and a little
larger, ears taller and pointed; trouser surface relaxed (Smooth modifier on the trouser mask). Saves out/a15.blend."""
import bpy, os, sys, math, numpy as np
from mathutils import Vector, Matrix, Euler
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
ob = bpy.data.objects['wolf']; me = ob.data; nv = len(me.vertices); sc = bpy.context.scene
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
P = np.zeros(nv * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); x, y, z = P.T
def get(n):
    a = np.zeros(nv); me.attributes[n].data.foreach_get('value', a); return a
arm = get('m_arm') > .5
def group(name, w):
    g = ob.vertex_groups.new(name=name)
    for i in np.where(w > .003)[0]: g.add([int(i)], float(w[i]), 'REPLACE')
    return g
def hook(name, w, pivot, rot=(0, 0, 0), scale=(1, 1, 1), basis=None):
    group(name, w); e = bpy.data.objects.new(name, None); sc.collection.objects.link(e)
    B = basis or Matrix.Identity(4); e.matrix_world = Matrix.Translation(pivot) @ B
    bpy.context.view_layer.update()
    h = ob.modifiers.new(name, 'HOOK'); h.object = e; h.vertex_group = name
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.object.hook_reset(modifier=name); bpy.ops.object.mode_set(mode='OBJECT')
    e.matrix_world = Matrix.Translation(pivot) @ B @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))
    bpy.context.view_layer.update(); bpy.ops.object.modifier_apply(modifier=name); bpy.data.objects.remove(e)
# face picture: front projection UVs (measured against a straight-on render: 1500 px/m, picture offset grows down the snout)
Nn = np.zeros(nv * 3); me.vertices.foreach_get('normal', Nn); Nn = Nn.reshape(-1, 3)
pxx = 450 + x * 1500 + E('FDX', 6); pyy = 450 - (z - 1.8) * 1500; pyy = pyy + np.clip(E('FDY', 5) + (pyy - 410) * .18, 5, 25)
nl = len(me.loops); lv = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
uvl = me.uv_layers.new(name='proj'); uvl.data.foreach_set('uv', np.stack([pxx[lv] / 900, 1 - pyy[lv] / 900], 1).ravel())
fm = ss(E('FN0', .05), E('FN1', .5), -Nn[:, 1]) * ss(1.60, 1.66, z) * ss(E('FZ1', 1.96), E('FZ0', 1.90), z) * ss(.19, .14, np.abs(x)) * (y < 0) * (~arm)
hm_ = (z > 1.6) & (np.abs(x) < .1) & (~arm); nose0 = P[hm_][np.argmin(P[hm_][:, 1])]; print('nose (sculpt)', nose0.round(3))
dn = np.linalg.norm((P - nose0) * [1, .55, 1], axis=1)          # the whole muzzle and chin take the picture, whatever way they face
fm = np.maximum(fm, ss(E('MUZR1', .125), E('MUZR0', .085), dn) * (y < nose0[1] + E('MUZDEPTH', .16)) * (~arm))
fm = fm * ss(nose0[2] - E('CHIN1', .135), nose0[2] - E('CHIN0', .085), z)       # stops at the chin: the throat is plain fur
at = me.attributes.new('m_face', 'FLOAT', 'POINT'); at.data.foreach_set('value', fm)
chreg0 = get('m_chreg')
# head: everything above the shoulder line near the axis; shoulders (wide x) stay
wh = ss(E('HZ0', 1.585), E('HZ1', 1.70), z) * ss(E('HX1', .27), E('HX0', .19), np.abs(x)) * (~arm)
wh = np.maximum(wh, (z > 1.80).astype(float))
hs = E('HEADS', 1.10)
hook('head', wh, Vector((0, E('HPY', .03), E('HPZ', 1.62))), rot=(E('HEADUP', -10), 0, 0), scale=(hs, hs, hs))
me.vertices.foreach_get('co', P.ravel()); P = P.reshape(-1, 3); x, y, z = P.T
at = me.attributes.new('m_head', 'FLOAT', 'POINT'); at.data.foreach_set('value', wh)
# ears: taller, pointed
top = z.max(); print('top', round(top, 3))
for sg in (1, -1):
    m = (np.sign(x) == sg) & (z > top - .16) & (np.abs(x) > .05) & (wh > .9)
    tip = P[m][np.argmax(P[m][:, 2])]; EB = E('EARB', .11)
    base = P[m & (z < tip[2] - EB + .02) & (z > tip[2] - EB - .02)].mean(0) if (m & (np.abs(z - (tip[2] - EB)) < .02)).any() else tip - [0, 0, EB]
    ax = tip - base; L = np.linalg.norm(ax); ax /= L
    t = (P - base) @ ax; r = np.linalg.norm(P - base - np.outer(t, ax), axis=1)
    we = ss(E('EART0', .0), E('EART1', .05), t) * ss(.085, .06, r) * m
    zq = Vector(ax); xq = Vector((1, 0, 0)); yq = zq.cross(xq).normalized(); xq = yq.cross(zq)
    Bm = Matrix((xq, yq, zq)).transposed().to_4x4()
    hook('ear' + 'LR'[sg > 0], we, Vector(base), scale=(E('EARW', .92), E('EARW', .92), E('EARS', 1.55)), basis=Bm)
    print('ear', sg, 'tip', tip.round(3), 'len', round(L, 3), 'verts', int((we > .5).sum()))
# the sculpt's painted chain left a ridge on the chest and neck: relaxed away (real chains are added in stage B2)
group('chs', np.clip(chreg0 * (1 - wh) * 1.0, 0, 1))
sm0 = ob.modifiers.new('relaxc', 'SMOOTH'); sm0.vertex_group = 'chs'; sm0.factor = .5; sm0.iterations = int(E('CHSM', 40)); bpy.ops.object.modifier_apply(modifier='relaxc')
# trousers: relax the sculpt's dents
group('trs', np.clip(get('m_trs'), 0, 1))
sm = ob.modifiers.new('relax', 'SMOOTH'); sm.vertex_group = 'trs'; sm.factor = .5; sm.iterations = int(E('TRSM', 10)); bpy.ops.object.modifier_apply(modifier='relax')
ob.vertex_groups.clear()
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT)
