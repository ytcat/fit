"""Stage 3 (Blender): floral dress. Bodice from the body's torso surface (Displace, Corrective Smooth, Shrinkwrap); flared skirt from a
convex hull of the hips and a hem ring (Remesh, Bisect, Shrinkwrap, folds by Displace along the angle, Solidify); small rounded
collar (lofted band, Solidify, Subdivision) with a front opening. One object Hazel_Dress, floral print (box-projected picture)."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
import tex
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
sc = bpy.context.scene; x, y, z = P.T; OD = os.path.dirname(os.path.abspath(OUT))
tex.make_all(os.path.join(OD, 'tex'))
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def new_obj(name, verts, faces=()):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], list(faces)); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def dup_faces(src, name, keepv):
    bm = bmesh.new(); bm.from_mesh(src.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(keepv[v.index] for v in f.verts)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def bisect_all(o, co, no, inner):
    activate(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.bisect(plane_co=co, plane_no=no, clear_inner=inner, clear_outer=not inner); bpy.ops.object.mode_set(mode='OBJECT')
def join(objs, name):
    activate(objs[0]); [o.select_set(True) for o in objs]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; return o
st = lambda pre: np.char.startswith(dom.astype(str), pre)
arm = st('upper') | st('fore') | st('hand') | st('clav')
ZN = jp('neck01', 'head')[2] + E('NECKLINE', -.035)            # neckline height
ZW = jp('spine04', 'head')[2] + E('WAISTUP', .03)             # skirt waist seam
HEM = E('HEM', .45)
t = np.zeros(len(P))                                           # arm parameter 0 shoulder .. 1 wrist
for s, k in ((1, 'L'), (-1, 'R')):
    a_ = jp('upperarm01.' + k, 'head'); b_ = jp('wrist.' + k, 'head'); d = b_ - a_; m = np.sign(x) == s; t[m] = (((P - a_) @ d) / (d @ d))[m]
isarm = arm & (t > .02) | (np.abs(x) > .2) & (z > .8)
# ---------------- bodice: torso faces between the waist seam and the neckline, with short cap sleeves
keep = (z > ZW - .06) & (z < ZN + .02) & ~(isarm & (t > E('CAP', .16)))
top = dup_faces(body, 'bodice', keep)
bisect_all(top, (0, 0, ZN), (0, 0, 1), False)
m_ = top.modifiers
d = m_.new('ease', 'DISPLACE'); d.strength = .006; d.mid_level = 0
cs = m_.new('relax', 'CORRECTIVE_SMOOTH'); cs.iterations = 8; cs.use_only_smooth = True; cs.smooth_type = 'LENGTH_WEIGHTED'
sw = m_.new('clear', 'SHRINKWRAP'); sw.target = body; sw.wrap_mode = 'OUTSIDE'; sw.offset = .004; sw.wrap_method = 'NEAREST_SURFACEPOINT'
sm = m_.new('soften', 'SMOOTH'); sm.factor = .4; sm.iterations = 4
apply_all(top)
# ---------------- skirt: hull of the hips + a flared hem ring
crotch = z[(np.abs(x) < .012) & (z < ZW) & (z > .5)].min()
hip = (z > crotch - .03) & (z < ZW + .02) & ~isarm & (np.abs(x) < .3)
yc = (y[hip].min() + y[hip].max()) / 2 + .005
RX, RY = E('HEMRX', .215), E('HEMRY', .20)
ring = [[RX * math.sin(a), yc - RY * math.cos(a), HEM - .02] for a in np.linspace(0, 2 * math.pi, 64, endpoint=False)]
o = new_obj('skirt', np.r_[P[hip], ring]); bm = bmesh.new(); bm.from_mesh(o.data)
bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(o.data); bm.free()
sk = o; rm = sk.modifiers.new('remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = E('VOX', .0115)
sm = sk.modifiers.new('smooth', 'CORRECTIVE_SMOOTH'); sm.iterations = 10; sm.use_only_smooth = True; apply_all(sk)
bisect_all(sk, (0, 0, ZW + .012), (0, 0, 1), False); bisect_all(sk, (0, 0, HEM), (0, 0, 1), True)
sw = sk.modifiers.new('clear', 'SHRINKWRAP'); sw.target = body; sw.wrap_mode = 'OUTSIDE'; sw.offset = .007; sw.wrap_method = 'NEAREST_SURFACEPOINT'
apply_all(sk)
# soft folds: the radius ripples with the angle round the body, more toward the hem
NF = E('FOLDS', 11); FA = E('FOLDA', .009)
for v in sk.data.vertices:
    c = np.array(v.co); r = np.hypot(c[0], c[1] - yc); a = math.atan2(c[0], -(c[1] - yc))
    k = np.clip((ZW - c[2]) / (ZW - HEM), 0, 1) ** 1.6
    ph = .6 * math.sin(a * 3.1 + 1.3)                            # irregular, not a perfect star
    dr = FA * k * (math.sin(a * NF + ph) + .35 * math.sin(a * NF * 1.9 + 2.)) + .006 * k
    v.co = Vector((c[0] + dr * c[0] / max(r, 1e-4), c[1] + dr * (c[1] - yc) / max(r, 1e-4), c[2] - .004 * k * math.sin(a * NF + ph)))
sm = sk.modifiers.new('soft', 'SMOOTH'); sm.factor = .5; sm.iterations = 3; apply_all(sk)
# ---------------- collar: two rounded flaps round the neckline, open at the front
BP = np.array([v.co[:] for v in top.data.vertices]); nk = BP[BP[:, 2] > ZN - .006]
ccx, ccy = 0., (nk[:, 1].min() + nk[:, 1].max()) / 2; rx0 = np.abs(nk[:, 0]).max() + .003; ry0 = (nk[:, 1].max() - nk[:, 1].min()) / 2 + .003
CV, CF = [], []; N = 28
for side in (1, -1):
    base = len(CV)
    for i in range(N + 1):
        u = i / N; a = side * (.10 + u * (math.pi - .10))            # from the front opening to the nape
        wid = E('COLW', .024) * (1 - .55 * u ** 2) * (.55 + .45 * min(1, u * 6))    # wide in front, round end, narrower at the back
        for j, f in enumerate((0, .5, 1)):
            rr = 1 + f * wid / rx0 * .55
            CV.append((ccx + rx0 * rr * math.sin(a), ccy - ry0 * rr * math.cos(a), ZN - .002 - f * wid * .85))
    for i in range(N):
        for j in range(2):
            a_, b_ = base + i * 3 + j, base + (i + 1) * 3 + j; CF.append((a_, b_, b_ + 1, a_ + 1) if side > 0 else (a_, a_ + 1, b_ + 1, b_))
col = new_obj('collar', CV, CF)
so = col.modifiers.new('thick', 'SOLIDIFY'); so.thickness = .0025; so.offset = 1
sd = col.modifiers.new('sub', 'SUBSURF'); sd.levels = 2
sw = col.modifiers.new('clear', 'SHRINKWRAP'); sw.target = top; sw.wrap_mode = 'OUTSIDE'; sw.offset = .002; sw.wrap_method = 'NEAREST_SURFACEPOINT'
apply_all(col)
# ---------------- thickness, join, material
for o_, th, sub in ((top, .0025, 1), (sk, .003, 0)):
    s_ = o_.modifiers.new('thick', 'SOLIDIFY'); s_.thickness = th; s_.offset = -1; s_.use_rim = True
    if sub: u_ = o_.modifiers.new('sub', 'SUBSURF'); u_.levels = sub
    apply_all(o_)
dress = join([top, sk, col], 'Hazel_Dress'); bpy.ops.object.shade_smooth()
mt = bpy.data.materials.new('dress_floral'); mt.use_nodes = True; nt = mt.node_tree; b = nt.nodes['Principled BSDF']
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / E('PRINT', .32),) * 3
ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(os.path.join(OD, 'tex', 'floral.png')); ti.projection = 'BOX'; ti.projection_blend = .02
nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], ti.inputs['Vector']); nt.links.new(ti.outputs['Color'], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = .85; b.inputs['Sheen Weight'].default_value = .3
dress.data.materials.append(mt)
L0 = dict(np.load(os.path.splitext(os.path.abspath(IN))[0] + '_lvl.npz'))
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', **L0, zn=ZN, zw=ZW, hem=HEM, yc=yc, crotch=crotch, ncy=ccy, nrx=rx0, nry=ry0)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, {o.name: len(o.data.vertices) for o in sc.objects if o.type == 'MESH'})
