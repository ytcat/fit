"""Stage 2 (Blender): deer limbs on the human layout. Feet: the human foot is cut above the ankle and the leg's rim is extruded
(Extrude + ring placement) down a slim pastern with a slight raised heel onto a cloven hoof (Hazel_Hooves: two toes from lofted
rings + Subdivision, dewclaws). Hands: the human hand goes; each hand is a Skin-modifier skeleton (palm, thumb, two fingers,
separate joints) + Subdivision, with dark hoof tips. Tail: a tapered tube lofted along a curve from under the cardigan hem (Hazel_Tail)."""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
sc = bpy.context.scene; x, y, z = P.T
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def new_obj(name, verts, faces=(), edges=()):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], list(edges), list(faces)); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def join(objs, name):
    activate(objs[0]); [o.select_set(True) for o in objs]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; return o
def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
def setmat(o, idx):
    for p in o.data.polygons: p.material_index = idx
# material slots shared by every furred mesh: 0 fur, 1 hoof (the final stage fills them)
MATS = [bpy.data.materials.get(n) or bpy.data.materials.new(n) for n in ('fur', 'hoof')]
for m in MATS: m.use_nodes = True
body.data.materials.clear(); [body.data.materials.append(m) for m in MATS]
# ---------------- legs: cut above the ankle, shape the lower shin, extrude the rim down to the hoof
AN = {s: jp('foot.' + ('L' if s > 0 else 'R'), 'head') for s in (1, -1)}
ZC = AN[1][2] + E('ANKLECUT', .03)
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < ZC], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
# sturdy deer shin: the lower leg flattens front-back toward the ankle, the heel's bulge goes
for v in bm.verts:
    if v.co.z < .34:
        s = 1 if v.co.x > 0 else -1; c = AN[s]; k = np.clip((.34 - v.co.z) / (.34 - ZC), 0, 1) ** 1.3
        v.co.x = c[0] + (v.co.x - c[0]) * (1 + .08 * k); v.co.y = (c[1] + .004) + (v.co.y - c[1] - .004) * (1 - .04 * k)
        hk = math.exp(-((v.co.z - (ZC + .035)) / .03) ** 2) * max(0., v.co.y - c[1]) / .03       # hock: a bump at the back above the cut
        v.co.y += .009 * min(hk, 1.)
bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table()
HOOF = {}
for s in (1, -1):
    rim = [e for e in bm.edges if e.is_boundary and abs(e.verts[0].co.z - ZC) < .03 and np.sign(e.verts[0].co.x) == s]
    rv = list({v for e in rim for v in e.verts}); C0 = np.mean([v.co[:] for v in rv], 0)
    ang = {v: math.atan2(v.co.x - C0[0], -(v.co.y - C0[1])) for v in rv}
    # ring path: (drop below the rim, forward shift, half width x, half depth y)
    path = [(.016, .001, .024, .026), (.032, -.003, .0225, .0235), (.050, -.008, .021, .021), (.066, -.013, .0200, .0200),
            (.080, -.018, .0200, .0205), (.092, -.022, .0215, .022)]
    edges = rim; prev = rv
    for dz, dy, rx, ry in path:
        ex = bmesh.ops.extrude_edge_only(bm, edges=edges); nv = [g for g in ex['geom'] if isinstance(g, bmesh.types.BMVert)]
        mp = {}
        for g in ex['geom']:
            if isinstance(g, bmesh.types.BMEdge): pass
        # extruded verts follow their source verts in order: map by nearest previous position
        for v in nv:
            src = min(prev, key=lambda u: (u.co - v.co).length); a_ = ang[src]; ang[v] = a_
            v.co = Vector((C0[0] + rx * math.sin(a_), C0[1] + dy - ry * math.cos(a_), ZC - dz))
        edges = [g for g in ex['geom'] if isinstance(g, bmesh.types.BMEdge) and all(u in nv for u in g.verts)]; prev = nv
    HOOF[s] = np.array([C0[0], C0[1] + path[-1][1], ZC - path[-1][0]])
    bmesh.ops.contextual_create(bm, geom=edges)
bm.to_mesh(body.data); bm.free()
mh_ = np.zeros(len(body.data.vertices), np.int32); body.data.attributes['mhi'].data.foreach_get('value', mh_)
mh_[len(P):] = -1; body.data.attributes['mhi'].data.foreach_set('value', mh_)
print('ankle cut', round(ZC, 3), 'hoof tops', {s: HOOF[s].round(3) for s in HOOF})
# ---------------- cloven hooves: per toe, D-shaped rings lofted from the ground up to the pastern, Subdivision; dewclaws behind
hparts = []
for s in (1, -1):
    top = HOOF[s]
    for t in (1, -1):                                             # outer / inner toe
        V, F = [], []; N = 12
        rings = [(0., .074, .0255, -.020), (.003, .073, .0255, -.020), (.016, .064, .0240, -.015), (.030, .052, .0215, -.009), (top[2] + .004, .040, .0190, -.002)]
        for zz, L, Wd, fy in rings:
            for i in range(N):
                a_ = 2 * math.pi * i / N; cx_, cy_ = math.sin(a_), -math.cos(a_)
                xx = abs(cx_) ** (.8 if cx_ * t > 0 else .3) * np.sign(cx_)      # flat on the cleft side
                V.append((top[0] + t * .0014 + t * Wd * .5 + xx * Wd * .5, top[1] + fy + cy_ * L * .5 * (1.25 if cy_ < 0 else .8), zz))
        for r in range(len(rings) - 1):
            for i in range(N): F.append((r * N + i, r * N + (i + 1) % N, (r + 1) * N + (i + 1) % N, (r + 1) * N + i))
        F.append(tuple(range(N))[::-1]); F.append(tuple(range((len(rings) - 1) * N, len(rings) * N)))
        o = new_obj('toe', V, F); sd = o.modifiers.new('s', 'SUBSURF'); sd.levels = 2; apply_all(o); hparts.append(o)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1, location=(top[0] + t * .012, top[1] + .030, .050))
        d = bpy.context.object; d.scale = (.0055, .0075, .0095); d.rotation_euler = (math.radians(30), 0, 0); apply_all(d); hparts.append(d)
hooves = join(hparts, 'Hazel_Hooves'); bpy.ops.object.shade_smooth()
hooves.data.materials.append(MATS[1])
# ---------------- hands: remove the human hand, build a Skin skeleton per hand
WR = {s: jp('wrist.' + ('L' if s > 0 else 'R'), 'head') for s in (1, -1)}
bm = bmesh.new(); bm.from_mesh(body.data)
for s in (1, -1):
    k = 'L' if s > 0 else 'R'; el = jp('lowerarm01.' + k, 'head'); ax = unit(WR[s] - el); cut = WR[s] - ax * E('WRISTCUT', .01)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if np.sign(f.calc_center_median().x) == s and (np.array(f.calc_center_median()) - cut) @ ax > 0 and f.calc_center_median().z > .5], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(body.data); bm.free()
hands = []; FRAMES = {}
for s in (1, -1):
    k = 'L' if s > 0 else 'R'; w = WR[s]
    kn = jp('finger3-1.' + k, 'head'); th = jp('finger1-1.' + k, 'head')
    Aa = unit(kn - w); Tt = unit((th - w) - ((th - w) @ Aa) * Aa); Nn = unit(np.cross(Aa, Tt)) * s   # Nn: back of the hand
    if (np.array([s, 0, 1.]) @ Nn) < 0: Nn = -Nn
    L = E('HANDL', 1.0)
    def p(a, t, n=0.): return w + L * (Aa * a + Tt * t + Nn * n)
    # skeleton: index 0 wrist (inside the sleeve) .. palm .. knuckles; thumb; two fingers of three segments (the last one is the hoof)
    V = [p(-.035, 0), p(0, 0), p(.033, 0, .002), p(.062, .0095, .002), p(.062, -.0095, .002),
         p(.022, .021, -.006), p(.033, .030, -.010), p(.044, .034, -.013),                                     # thumb 5..7
         p(.076, .012, -.003), p(.087, .0125, -.008), p(.098, .013, -.013), p(.111, .0125, -.019),             # finger A 8..11
         p(.076, -.012, -.003), p(.087, -.0125, -.008), p(.098, -.013, -.013), p(.111, -.0125, -.019)]         # finger B 12..15
    Ed = [(0, 1), (1, 2), (2, 3), (2, 4), (1, 5), (5, 6), (6, 7), (3, 8), (8, 9), (9, 10), (10, 11), (4, 12), (12, 13), (13, 14), (14, 15)]
    R = [.021, .023, .024, .0125, .0125, .0105, .0090, .0068, .0112, .0094, .0092, .0060, .0112, .0094, .0092, .0060]
    o = new_obj('hand' + k, V, (), Ed); sk = o.modifiers.new('skin', 'SKIN'); sk.use_smooth_shade = True; sk.branch_smoothing = .4
    for i, r in enumerate(R): o.data.skin_vertices[0].data[i].radius = (r * L, r * L * (.62 if i in (1, 2) else .85))
    o.data.skin_vertices[0].data[0].use_root = True
    sd = o.modifiers.new('sub', 'SUBSURF'); sd.levels = 2; apply_all(o); bpy.ops.object.shade_smooth()
    # flatten the palm along the hand normal
    for v in o.data.vertices:
        q = np.array(v.co) - w; a_ = q @ Aa
        if -.03 < a_ < .075 * L: v.co = Vector(w + q - (q @ Nn) * Nn * .35 * min(1, (a_ + .03) / .04))
    o.data.materials.append(MATS[0]); o.data.materials.append(MATS[1])
    for i0, back in ((10, .003), (14, .003), (6, -.004)):               # dark horn: the last third of each finger and the thumb tip
        b_ = V[i0]; dv = unit(V[i0 + 1] - V[i0 - 1])
        for pl in o.data.polygons:
            if (np.array(pl.center) - b_) @ dv > back and np.linalg.norm(np.array(pl.center) - V[i0 + 1]) < .03: pl.material_index = 1
    hands.append(o); FRAMES[k] = np.stack([w, Aa, Tt, Nn])
    print('hand', k, 'wrist', w.round(3), 'axis', Aa.round(2), 'thumb side', Tt.round(2), 'back', Nn.round(2))
# ---------------- tail: a tapered, slightly flattened tube from under the cardigan hem, out backward and a little up
TZ = E('TAILZ', .772); m = (np.abs(x) < .03) & (np.abs(z - TZ) < .02); by = y[m].max()
TL_, NS, NR = E('TAILLEN', .15), 18, 16
spine = [np.array((0, by - .02 + TL_ * (math.sin(math.radians(80 * t)) / math.sin(math.radians(80))), TZ - .004 + .07 * t ** 1.5 - .01 * math.sin(math.pi * t))) for t in np.linspace(0, 1, NS)]
V, F = [], []
for k_, c_ in enumerate(spine):
    t = k_ / (NS - 1); tg = spine[min(k_ + 1, NS - 1)] - spine[max(k_ - 1, 0)]; tg /= np.linalg.norm(tg)
    up = np.array((0, 0, 1.)) - tg[2] * tg; up /= np.linalg.norm(up); sd = np.array((1., 0, 0))
    r = .012 + .026 * math.sin(math.pi * min(1, t * 1.25) * .62) * (1 - t ** 3) + .004
    for i in range(NR):
        a_ = 2 * math.pi * i / NR; V.append(c_ + sd * math.sin(a_) * r * 1.25 + up * math.cos(a_) * r * .85)
for k_ in range(NS - 1):
    for i in range(NR): F.append((k_ * NR + i, k_ * NR + (i + 1) % NR, (k_ + 1) * NR + (i + 1) % NR, (k_ + 1) * NR + i))
V.append(spine[-1] + (spine[-1] - spine[-2]) * .6); tipv = len(V) - 1
for i in range(NR): F.append(((NS - 1) * NR + i, (NS - 1) * NR + (i + 1) % NR, tipv))
F.append(tuple(range(NR))[::-1])
tl = new_obj('Hazel_Tail', V, F); sd_ = tl.modifiers.new('s', 'SUBSURF'); sd_.levels = 1
tx = bpy.data.textures.new('tailfluff', 'CLOUDS'); tx.noise_scale = .02
dp = tl.modifiers.new('fluff', 'DISPLACE'); dp.texture = tx; dp.strength = .003
apply_all(tl); bpy.ops.object.shade_smooth(); tl.data.materials.append(MATS[0])
nb_ = len(body.data.vertices); body = join([body] + hands, 'body')
mh_ = np.zeros(len(body.data.vertices), np.int32); body.data.attributes['mhi'].data.foreach_get('value', mh_); mh_[nb_:] = -1; body.data.attributes['mhi'].data.foreach_set('value', mh_)
bpy.ops.object.shade_smooth()
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', shL=jp('upperarm01.L', 'head'), shR=jp('upperarm01.R', 'head'), zc=ZC, hl=HOOF[1], hr=HOOF[-1], handL=FRAMES['L'], handR=FRAMES['R'], handlen=E('HANDL', 1.0))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, {o.name: len(o.data.vertices) for o in sc.objects if o.type == 'MESH'})
