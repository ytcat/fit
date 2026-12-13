"""Wolf stage D2 (Blender): skeleton, skin weights and clips, then the game GLB.
The 35-bone skeleton and its 36 clips come from the earlier wolf (assets/models/wolf/wolf_rigged.glb, same sculpt, same rest pose).
Weights are copied with Blender's Data Transfer modifier (body from the old body parts, jacket from the old jacket);
small fixes after it: the lifted head follows the Head bone, every fur card and chain link moves as one piece, 4 bones per vertex."""
import bpy, bmesh, os, sys, json, struct, numpy as np
from scipy.spatial import cKDTree
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]; RIG = A[2] if len(A) > 2 else '/home/user/fit/assets/models/wolf/wolf_rigged.glb'
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN)); sc = bpy.context.scene
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'd15_dress.py')).read())   # tank top and boots as real pieces
DRESS = os.environ.get('DRESS', '1') == '1'
if DRESS: dress_meshes()
mine = [o for o in bpy.data.objects if o.type == 'MESH']
for im in bpy.data.images:                                    # normal maps as JPEG too (size)
    if im.name == 'wolf_body_nrm' and os.environ.get('NRMFIX', '1') == '1':   # baked normals gone wild inside creases (black gashes across the elbows, specks on the throat): those texels lie flat
        from PIL import Image as _In, ImageFilter as _Fn
        _p = bpy.path.abspath(im.filepath_raw); _p0 = _p.rsplit('.', 1)[0].replace('_fx', '') + '.png'; _a = np.asarray(_In.open(_p0).convert('RGB')).astype(np.float32) / 255
        _bad = _In.fromarray((((_a[..., 2] * 2 - 1) < float(os.environ.get('NRMZ', '.62'))) * 255).astype(np.uint8)).filter(_Fn.MaxFilter(7)).filter(_Fn.GaussianBlur(1.5)); _w = (np.asarray(_bad).astype(np.float32) / 255)[..., None]
        _a = _a * (1 - _w) + np.array([.5, .5, 1.], np.float32) * _w; _p1 = _p0[:-4] + '_fx.jpg'; _In.fromarray((_a * 255).clip(0, 255).astype(np.uint8)).save(_p1, quality=90)
        if im.packed_file: im.unpack(method='REMOVE')
        im.filepath = _p1; im.filepath_raw = _p1; im.file_format = 'JPEG'; im.reload(); print('normal map cleaned', round(float(_w.mean()), 4))
    if im.name.endswith('_nrm') and im.filepath_raw.endswith('.png'):
        sc.render.image_settings.quality = 92; im.filepath_raw = im.filepath_raw[:-4] + '.jpg'; im.file_format = 'JPEG'; im.save()
# colour grade (small fix), tuned in the game's own market film next to the lion: charcoal fur, dark brown leather. GRADE=0 turns it off
if os.environ.get('GRADE', '1') == '1':
    from PIL import Image as _I
    MAZ = json.load(open(os.path.join(os.path.dirname(os.path.abspath(IN)), 'mouth.json')))['A'][2]
    FURK = float(os.environ.get('FURK', '1.0')); DKK = float(os.environ.get('DKK', '1.6')); JKK = float(os.environ.get('JKK', '2.0')); TRK = [float(x) for x in os.environ.get('TRK', '1.25,1.22,1.2').split(',')]   # owner 2026-12-12: still too dark in the market: lighter fur, charcoal (not black) leather, gloves and under-coat
    def _ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
    for im in bpy.data.images:
        if im.name not in ('wolf_body_col', 'wolf_fur', 'wolf_jacket_col') and 'wolf_fur' not in im.filepath_raw: continue
        src = bpy.path.abspath(im.filepath_raw); raw = src.replace('_g.', '.').rsplit('.', 1); raw = raw[0] + '.' + raw[1]
        a = np.asarray(_I.open(raw).convert('RGBA')).astype(np.float32) / 255; c = a[..., :3]
        if 'fur' in os.path.basename(raw):
            c = c * float(os.environ.get('FURCK', '1.12'))
            # fuller tufts: the pin holes and thin gaps inside a tuft showed the black jacket behind the mane as speckles
            from PIL import ImageFilter as _F2
            _al = _I.fromarray((a[..., 3] * 255).astype(np.uint8)); _bl = np.asarray(_al.filter(_F2.GaussianBlur(float(os.environ.get('FURFILL', '2.5'))))).astype(np.float32) / 255
            a = a.copy(); a[..., 3] = np.maximum(a[..., 3], np.clip(_bl * 1.7 - .25, 0, 1))
            _m = a[..., 3] > .05; c[~_m] = c[_m].mean(0)   # colour under the new alpha
        elif 'jacket' in os.path.basename(raw): c = c * JKK
        else:
            # the face (painted from the sheet) is darker than the body fur: lifted to the body's grey (owner 2026-12-12); nose and mouth stay dark
            from PIL import ImageDraw as _D, ImageFilter as _F
            wo = bpy.data.objects['Wolf'].data; hv = np.zeros(len(wo.vertices)); wo.attributes['m_head'].data.foreach_get('value', hv); uvl = wo.uv_layers.active.data; Hh, Ww = c.shape[:2]
            mk = _I.new('L', (Ww, Hh), 0); dr = _D.Draw(mk)
            _hz = min(v.co.z for v in wo.vertices if hv[v.index] > .5); NKD = float(os.environ.get('NKD', '.14')); NKD2 = float(os.environ.get('NKD2', '.22')); NKX = float(os.environ.get('NKX', '.09'))   # and the throat strip down to the chains   # the neck under the jaw too
            for pl in wo.polygons:
                if all(hv[v] > .5 or (wo.vertices[v].co.z > _hz - NKD and abs(wo.vertices[v].co.x) < .2) or (wo.vertices[v].co.z > _hz - NKD2 and abs(wo.vertices[v].co.x) < NKX and wo.vertices[v].co.y < 0) for v in pl.vertices): dr.polygon([(uvl[l].uv[0] * Ww, (1 - uvl[l].uv[1]) * Hh) for l in pl.loop_indices], fill=255)
            hard = np.asarray(mk) > 128; mk = mk.filter(_F.MaxFilter(13)); hm = np.asarray(mk.filter(_F.GaussianBlur(2))).astype(np.float32) / 255   # grown over the island padding: no dark seam lines
            def _rast(rule, grow=13):
                k_ = _I.new('L', (Ww, Hh), 0); d_ = _D.Draw(k_)
                for ob in (bpy.data.objects['Wolf'], bpy.data.objects['Wolf_Under']):
                    me_ = ob.data; ok = rule(ob); ul_ = me_.uv_layers.active.data
                    for pl in me_.polygons:
                        if all(ok[v] for v in pl.vertices): d_.polygon([(ul_[l].uv[0] * Ww, (1 - ul_[l].uv[1]) * Hh) for l in pl.loop_indices], fill=255)
                return np.asarray(k_.filter(_F.MaxFilter(grow)).filter(_F.GaussianBlur(2))).astype(np.float32) / 255
            def _va(ob, n): a_ = np.zeros(len(ob.data.vertices)); ob.data.attributes[n].data.foreach_get('value', a_); return a_
            def _vy(ob): a_ = np.zeros(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('co', a_); return a_.reshape(-1, 3)[:, 1]
            def _vz(ob): a_ = np.zeros(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('co', a_); return a_.reshape(-1, 3)[:, 2]
            _dk = np.asarray(_I.fromarray(((c.max(-1) < .2) * 255).astype(np.uint8)).filter(_F.GaussianBlur(float(os.environ.get('GLVR', '10'))))).astype(np.float32) / 255
            gm = _rast(lambda ob: _va(ob, 'm_glove') > .5, 9) * _ss(.3, .45, _dk) * (0 if DRESS else 1)               # gloves: the labelled part that is leather (the label runs up the forearm fur)
            fm = _rast(lambda ob: ((_vz(ob) > 1.14) | (_va(ob, 'm_arm') > .5)) & (_va(ob, 'm_head') < .5)) * (1 - gm) if DRESS else 0 * hm   # fur above the belt: the old painted shirt, cracks and dark patches go
            _mz = MAZ - float(os.environ.get('THROATZ', '.05')); tm = _rast(lambda ob: (_va(ob, 'm_head') > .5) & ((_vz(ob) < _mz) | ((_vy(ob) > float(os.environ.get('THROATY', '-.13'))) & (_vz(ob) < MAZ + .02))), 3) if DRESS else 0 * hm   # under the jaw: fur, no dark patch
            mx0 = c.max(-1); sat0 = (mx0 - c.min(-1)) / (mx0 + 1e-4); grey = sat0 < .2
            bodyv = np.median(mx0[grey & ~hard & (mx0 > .22)]); FK = float(os.environ.get('FACEK', '.8'))
            keep = _ss(.045, .10, mx0) * (1 - _ss(.2, .35, sat0))      # nose, nostrils, lips, eyes stay
            tgt = mx0 + np.clip(bodyv - mx0, 0, 1) * FK * hm * keep; c = c * (tgt / np.maximum(mx0, 1e-3))[..., None]
            if DRESS:
                mx1 = c.max(-1); sat1 = (mx1 - c.min(-1)) / (mx1 + .08);   # (near-black texels have no real hue)
                k1 = np.maximum(fm, tm) * (1 - _ss(.2, .35, sat1)) * (1 - _ss(bodyv * .8, bodyv, mx1))
                def _vx(ob): a_ = np.zeros(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('co', a_); return a_.reshape(-1, 3)[:, 0]
                cm = _rast(lambda ob: (_vz(ob) > 1.45) & (_vz(ob) < MAZ - .05) & (np.abs(_vx(ob)) < .2) & (_va(ob, 'm_arm') < .5), 3)   # neck and upper chest: what the chains left in the bake (dark gold flecks) goes too
                k1 = np.maximum(k1, cm * (1 - _ss(bodyv * .8, bodyv, mx1)))
                c = c * (1 - k1)[..., None] + bodyv * k1[..., None]
                g1 = c.max(-1); gl = np.minimum(g1, float(os.environ.get('GLVMAX', '.10'))) / np.maximum(g1, 1e-3); c = c * (1 - gm + gm * gl)[..., None]   # gloves: the pale patches between the fingers painted leather
            print('face lift to body', round(float(bodyv), 3), 'dark head pixels', int((hard & grey & (mx0 < bodyv * .8)).sum()), 'of', int(hard.sum()))
            mx_ = c.max(-1); mn_ = c.min(-1); sat = (mx_ - mn_) / (mx_ + 1e-4)
            wf = (1 - _ss(.15, .30, sat)) * _ss(.13, .24, mx_)
            wt = _ss(.30, .45, sat) * (c[..., 1] < c[..., 0] * .72)
            # owner 2026-12-12 ("looks like he has gray hair ... smoother"): one even charcoal coat as on the sheet: strand contrast and light/dark patches
            # pulled in (low-pass + value compression round the coat's median), set to the sheet's charcoal instead of a pale grey
            TG = float(os.environ.get('TG', '.45')); SMK = float(os.environ.get('SMK', '.4')); VC = float(os.environ.get('VC', '.65'))
            _bl = np.asarray(_I.fromarray((c * 255).clip(0, 255).astype(np.uint8)).filter(_F.GaussianBlur(float(os.environ.get('SMR', '5'))))).astype(np.float32) / 255
            _md = float(np.median(mx_[wf > .5])); fur = TG * FURK + ((c * (1 - SMK) + _bl * SMK) - _md) * VC; print('coat median', round(_md, 3), '->', TG * FURK)
            wd = (1 - _ss(.13, .24, mx_)) * (1 - _ss(.15, .30, sat)) * _ss(.03, .07, mx_) * (1 - hm)   # tank top, gloves, under-coat: off black (not the nose and lips)
            c = c * (1 - wf - wt - wd)[..., None] + fur * wf[..., None] + c * np.array(TRK, np.float32) * wt[..., None] + c * DKK * wd[..., None]
        ext = raw.rsplit('.', 1)[1]; dst = raw.rsplit('.', 1)[0] + '_g.' + ext
        out_ = (np.dstack([c, a[..., 3:]]) * 255).clip(0, 255).astype(np.uint8)
        (_I.fromarray(out_) if ext == 'png' else _I.fromarray(out_[..., :3])).save(dst, quality=92)
        if im.packed_file: im.unpack(method='REMOVE')
        im.filepath = dst; im.filepath_raw = dst; im.reload(); print('graded', im.name, dst)
bpy.ops.import_scene.gltf(filepath=RIG)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; old = [o for o in bpy.data.objects if o.type == 'MESH' and o not in mine]
bones = [b.name for b in arm.data.bones]
def activate(o, others=()):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for x in others: x.select_set(True)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def co(o): a = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def source(names, tag):
    cs = []
    for n in names:
        o = next(x for x in old if x.name.split('.')[0] == n or x.name == n); c = o.copy(); c.data = o.data.copy(); sc.collection.objects.link(c)
        if c.data.shape_keys: c.shape_key_clear()
        for m in list(c.modifiers): c.modifiers.remove(m)
        c.parent = None; c.matrix_world = o.matrix_world.copy(); cs.append(c)
    activate(cs[0], cs[1:]); bpy.ops.object.join(); s = bpy.context.object; s.name = tag; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return s

import math
from mathutils import Matrix, Vector, Quaternion
MJ = json.load(open(os.path.join(os.path.dirname(os.path.abspath(IN)), 'mouth.json'))); MA = Vector(MJ['A']); TH = math.radians(MJ['tilt'])
mdir = Vector((0, math.cos(TH), -math.sin(TH))); mnor = Vector((0, math.sin(TH), math.cos(TH))); SBACK = (MJ['back'] - MA.y) / math.cos(TH); GAP = MJ.get('gap', .003)
# ---- bones: the jaw hinge moves to the new mouth corner; a new bone carries the handbag so it can hang under the hand
activate(arm); bpy.ops.object.mode_set(mode='EDIT'); eb = arm.data.edit_bones
jb = eb['Jaw']; roll = jb.roll; jb.head = MA + mdir * SBACK - mnor * .004; jb.tail = MA - mnor * .02; jb.roll = roll
_h, _A, _N, _T = hand_frame(-1); GRIP = Vector(_h + _A * FIST_GRIP[0] + _N * FIST_GRIP[1]) if DRESS else Vector((E('BAGX', -.447), E('BAGY', .012), E('BAGZ', .872)))
bb = eb.new('Bag'); bb.head = GRIP; bb.tail = GRIP - Vector((0, 0, .18)); bb.parent = eb['Hand.R']; bb.use_connect = False
bpy.ops.object.mode_set(mode='OBJECT'); bones = [b.name for b in arm.data.bones]
def mat(name, col, rough, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; return m
def join(objs, name):
    activate(objs[0], objs[1:]); bpy.ops.object.join(); o = bpy.context.object; o.name = name; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
# ---- mouth parts: teeth along the lip outline of the cut, and a tongue
wolf = bpy.data.objects['Wolf']; mi = [i for i, m in enumerate(wolf.data.materials) if m.name == 'wolf_mouth'][0]
mv = np.array([wolf.data.vertices[v].co[:] for p in wolf.data.polygons if p.material_index == mi for v in p.vertices]); rel = mv - np.array(MA)
dn = rel @ np.array(mnor); ms = rel @ np.array(mdir); S0 = ms.min()
def halfw(sv, sg=1):
    """Half width of the mouth at distance sv from the front, on one side: the narrower of the upper and lower jaw there."""
    out = []
    for wall in (dn > 0, dn < 0):
        t = wall & (np.abs(ms - sv) < .012) & (rel[:, 0] * sg > 0); out.append((rel[t, 0] * sg).max() if t.any() else 0.)
    return min(out)
ivory = mat('wolf_teeth', (.80, .76, .62), .35); pink = mat('wolf_tongue', (.55, .16, .17), .4)
def tooth(sv, xv, up, h, r):
    base = MA + mdir * sv + Vector((xv, 0, 0)) + mnor * (GAP / 2 if up else -GAP / 2); d = -mnor if up else mnor
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=r, radius2=r * .12, depth=h); c = bpy.context.object
    c.matrix_world = Matrix.Translation(base + d * (h / 2 - .001)) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); c.data.materials.append(ivory); bpy.ops.object.shade_smooth(); return c
up, lw = [], []
for sv in np.linspace(S0 + .014, S0 + .085, 7):
    big = abs(sv - (S0 + .026)) < .007
    for sg in (1, -1):
        w = halfw(sv, sg) - E('TINSET', .014)
        if w < .006: continue
        up.append(tooth(sv, sg * w, True, .012 if big else .0055, .0045 if big else .003)); lw.append(tooth(sv + .006, sg * (w - .003), False, .010 if big else .005, .004 if big else .0028))
for xv in (-.015, -.005, .005, .015):
    if abs(xv) < min(halfw(S0 + .016, 1), halfw(S0 + .016, -1)) - .012: up.append(tooth(S0 + .016, xv, True, .005, .0028)); lw.append(tooth(S0 + .019, xv, False, .0045, .0026))
bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=1); tg = bpy.context.object; tw = max(.012, min(halfw(S0 + .06, 1), halfw(S0 + .06, -1)) - .016)
tg.matrix_world = Matrix.Translation(MA + mdir * (S0 + .062) - mnor * (GAP / 2 - .001)) @ Matrix.Rotation(-TH, 4, 'X') @ Matrix.Diagonal((tw, .05, .006, 1)); tg.data.materials.append(pink); bpy.ops.object.shade_smooth()
TU = join(up, 'Wolf_TeethUp'); ML = join(lw + [tg], 'Wolf_MouthLow'); print('teeth', len(up), len(lw), 'S0', round(S0, 3), 'SBACK', round(SBACK, 3))
# ---- handbag (new design): tapered leather body, top band, flap with a gold clasp, two handles on rings; hangs from bone Bag
leath = mat('bag_leather', (.30, .115, .045), .5); trim = mat('bag_trim', (.13, .05, .02), .45); gold = mat('bag_gold', (.83, .62, .22), .3, 1.)
BH, BW, BT, HH = .20, .27, .095, .125; top = GRIP.z - HH; parts = []
bpy.ops.mesh.primitive_cube_add(size=1); bd = bpy.context.object; bd.matrix_world = Matrix.Translation((GRIP.x, GRIP.y, top - BH / 2)) @ Matrix.Diagonal((BT, BW, BH, 1)); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for v in bd.data.vertices:
    if v.co.z > top - .01: v.co.x = GRIP.x + (v.co.x - GRIP.x) * .55; v.co.y = GRIP.y + (v.co.y - GRIP.y) * .88
m_ = bd.modifiers.new('b', 'BEVEL'); m_.width = .022; m_.segments = 3; m_ = bd.modifiers.new('s', 'SUBSURF'); m_.levels = 1
activate(bd); [bpy.ops.object.modifier_apply(modifier=x.name) for x in list(bd.modifiers)]; bpy.ops.object.shade_smooth(); bd.data.materials.append(leath); parts.append(bd)
def box(c, sz, m, bev=.004):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.matrix_world = Matrix.Translation(c) @ Matrix.Diagonal((*sz, 1)); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    x = o.modifiers.new('b', 'BEVEL'); x.width = bev; x.segments = 2; bpy.ops.object.modifier_apply(modifier='b'); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50)); o.data.materials.append(m); parts.append(o); return o
box((GRIP.x, GRIP.y, top - .012), (BT * .62, BW * .90, .022), trim, .006)                      # top band
box((GRIP.x, GRIP.y, top - BH + .012), (BT * 1.02, BW * 1.01, .02), trim, .006)                # base band
box((GRIP.x - BT * .40, GRIP.y, top - .055), (.012, BW * .5, .10), trim, .005)                 # flap on the outer face
box((GRIP.x - BT * .40 - .008, GRIP.y, top - .10), (.008, .03, .022), gold, .003)              # clasp
def tube(pts, r, m, name):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
    for i, p_ in enumerate(pts): sp.points[i].co = (*p_, 1)
    cu.bevel_depth = r; cu.bevel_resolution = 2; cu.resolution_u = 6; o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); activate(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object
    bpy.ops.object.shade_smooth(); o.data.materials.append(m); parts.append(o)
for sx in (1, -1):
    x0 = GRIP.x + sx * BT * .22
    tube([(x0, GRIP.y - .075, top - .01), (x0, GRIP.y - .07, top + HH * .55), (x0 * .5 + GRIP.x * .5, GRIP.y - .03, GRIP.z + .006), (x0 * .5 + GRIP.x * .5, GRIP.y + .03, GRIP.z + .006), (x0, GRIP.y + .07, top + HH * .55), (x0, GRIP.y + .075, top - .01)], .0065, trim, 'handle')
    for sy in (1, -1):
        bpy.ops.mesh.primitive_torus_add(major_radius=.011, minor_radius=.003, major_segments=10, minor_segments=5, location=(x0, GRIP.y + sy * .075, top + .004), rotation=(0, math.radians(90), 0)); r_ = bpy.context.object; r_.data.materials.append(gold); bpy.ops.object.shade_smooth(); parts.append(r_)
BAG = join(parts, 'Wolf_Bag'); BAG.data.calc_loop_triangles(); print('bag tris', len(BAG.data.loop_triangles))
mine += [TU, ML, BAG]
print('old meshes', [o.name for o in old])
src_body = source(['body', 'Wolf_Arms', 'Wolf_Hands', 'Wolf_Top', 'Wolf_Jeans', 'Wolf_Shoes'], 'src_body'); src_jk = source(['Wolf_Jacket'], 'src_jacket')
def transfer(dst, src):
    activate(dst); dst.vertex_groups.clear(); m = dst.modifiers.new('dt', 'DATA_TRANSFER'); m.object = src; m.use_vert_data = True; m.data_types_verts = {'VGROUP_WEIGHTS'}
    m.vert_mapping = 'POLYINTERP_NEAREST'; m.layers_vgroup_select_src = 'ALL'; m.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.datalayout_transfer(modifier='dt'); bpy.ops.object.modifier_apply(modifier='dt')
def getw(o):
    W = np.zeros((len(o.data.vertices), len(bones))); ix = {g.index: bones.index(g.name) for g in o.vertex_groups if g.name in bones}
    for v in o.data.vertices:
        for g in v.groups:
            if g.group in ix: W[v.index, ix[g.group]] = g.weight
    return W
def setw(o, W):
    drop = [bones.index(b) for b in bones if b.startswith('Tail')]; W = W.copy(); W[:, drop] = 0
    th = np.sort(W, axis=1)[:, -4][:, None]; W[W < th] = 0; s = W.sum(1, keepdims=True); W = np.where(s > 1e-6, W / np.maximum(s, 1e-9), 0); W[s[:, 0] <= 1e-6, bones.index('Chest')] = 1
    o.vertex_groups.clear(); gs = [o.vertex_groups.new(name=b) for b in bones]
    for j in range(len(bones)):
        nz = np.where(W[:, j] > 1e-4)[0]
        for i in nz: gs[j].add([int(i)], float(W[i, j]), 'REPLACE')
    for m in list(o.modifiers): o.modifiers.remove(m)
    o.parent = arm; o.matrix_parent_inverse = arm.matrix_world.inverted(); am = o.modifiers.new('Armature', 'ARMATURE'); am.object = arm
def pieces(o):
    """Label of the connected piece each vertex belongs to."""
    n = len(o.data.vertices); ed = np.zeros(len(o.data.edges) * 2, int); o.data.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    return connected_components(coo_matrix((np.ones(len(ed)), (ed[:, 0], ed[:, 1])), shape=(n, n)), directed=False)[1]
O = {o.name: o for o in mine}; HEAD = bones.index('Head'); JAW = bones.index('Jaw')
def jawf(C):
    rel = C - np.array(MA); sv = rel @ np.array(mdir); dv = rel @ np.array(mnor)
    f = np.clip((SBACK - sv) / E('JAWRAMP', .04), 0, 1) * np.clip((dv + E('JAWDEEP', .075)) / .03, 0, 1) * (dv < 0) * (np.abs(rel[:, 0]) < .11) * (sv > -.03)
    return f
body = O['Wolf']; hb = np.zeros(len(body.data.vertices)); body.data.attributes['m_head'].data.foreach_get('value', hb); BP = co(body); btree = cKDTree(BP)
def attr(o, n): a = np.zeros(len(o.data.vertices)); o.data.attributes[n].data.foreach_get('value', a); return a
AP = np.concatenate([co(O['Wolf']), co(O['Wolf_Under'])]); AARM = np.concatenate([attr(O['Wolf'], 'm_arm'), attr(O['Wolf_Under'], 'm_arm')]) > .5
AGLV = np.concatenate([attr(O['Wolf'], 'm_glove'), attr(O['Wolf_Under'], 'm_glove')]) > .5; atree = cKDTree(AP)
LOWER = lambda s_: [bones.index(f'{b}.{s_}') for b in ('Forearm', 'Hand', 'Fingers1', 'Fingers2', 'Fingers3', 'Thumb1', 'Thumb2')]
UPPER = lambda s_: [bones.index(f'{b}.{s_}') for b in ('Shoulder', 'UpperArm')]
def regions(o, W):
    """Small fix after the transfer: arm points follow only their own arm's bones, gloves only forearm/hand/fingers, the rest never follows a hand."""
    C = co(o); ni = atree.query(C)[1]; a = AARM[ni]; g = AGLV[ni]; W = W.copy()
    for s_, sg in (('L', 1), ('R', -1)):
        side = a & (np.sign(C[:, 0]) == sg); ok = np.zeros(len(bones), bool); ok[LOWER(s_) + UPPER(s_) + [bones.index('Chest')]] = True
        W[np.ix_(side, ~ok)] = 0; gl = side & g; okg = np.zeros(len(bones), bool); okg[LOWER(s_)] = True; W[np.ix_(gl, ~okg)] = 0
        e = side & (W.sum(1) < 1e-6); W[e & g, bones.index(f'Hand.{s_}')] = 1; W[e & ~g, bones.index(f'UpperArm.{s_}')] = 1
    W[np.ix_(~a, LOWER('L') + LOWER('R'))] = 0; return W
def smoothw(o, W, mask, it):
    """Weights of the masked points averaged with their edge neighbours, it rounds (takes out single stray points)."""
    from scipy.sparse import coo_matrix
    n = len(o.data.vertices); ed = np.zeros(len(o.data.edges) * 2, int); o.data.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
    A = coo_matrix((np.ones(len(ed) * 2), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(n, n)).tocsr(); deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
    for _ in range(it): W = np.where(mask[:, None], .5 * W + .5 * (A @ W) / deg, W)
    return W
WB = {}
for name, o in O.items():
    if name.startswith('Wolf_Tank') or name in ('Wolf_Boots', 'Wolf_Gloves'): continue
    if name in ('Wolf_TeethUp', 'Wolf_MouthLow', 'Wolf_Bag'):
        W = np.zeros((len(o.data.vertices), len(bones))); W[:, {'Wolf_TeethUp': HEAD, 'Wolf_MouthLow': JAW, 'Wolf_Bag': bones.index('Bag')}[name]] = 1; setw(o, W); print('skinned', name); continue
    transfer(o, src_jk if name.startswith('Wolf_Jacket') else src_body); W = getw(o); W[:, HEAD] += W[:, JAW]; W[:, JAW] = 0; W = regions(o, W)
    if name in ('Wolf', 'Wolf_Under'):                         # small fix: torso sides below the armpit do not follow the arm; stray glove points evened out
        C = co(o); na = ~(attr(o, 'm_arm') > .5); t = na * (np.abs(C[:, 0]) < E('TORX', .27)) * np.clip((E('BPITZ', 1.30) - C[:, 2]) / .06, 0, 1); ub = UPPER('L') + UPPER('R')
        W[:, ub] *= (1 - t)[:, None]; e = W.sum(1) < 1e-6; W[e, bones.index('Spine')] = 1; W = smoothw(o, W, attr(o, 'm_glove') > .5, int(E('GLSM', 10)))
        for s_ in 'LR':                                         # the gloved thumb lies against the fist: it follows the hand more than its own bones
            tb = [bones.index(f'Thumb1.{s_}'), bones.index(f'Thumb2.{s_}')]; mv = W[:, tb].sum(1) * E('THK', 0.); W[:, tb] *= 1 - E('THK', 0.); W[:, bones.index(f'Hand.{s_}')] += mv
    if name in ('Wolf', 'Wolf_Fur', 'Wolf_FurUnder', 'Wolf_Chain'):
        h = hb if name == 'Wolf' else hb[btree.query(co(o))[1]]
        if name == 'Wolf_Chain': h = h * 0
        W = W * (1 - h[:, None]); W[:, HEAD] += h
        if name != 'Wolf_Chain': jf = jawf(co(o)) * W[:, HEAD]; W[:, HEAD] -= jf; W[:, JAW] += jf
    if name.startswith('Wolf_Jacket'):                       # small fix: sleeves end at the wrist, and the front panels and lapels stay with the torso
        for s_ in 'LR':
            lw = LOWER(s_); fa = bones.index(f'Forearm.{s_}'); tot = W[:, lw].sum(1); W[:, lw] = 0; W[:, fa] = tot
        C = co(o); t = (1 - np.clip((np.abs(C[:, 0]) - E('FRX0', .17)) / E('FRXW', .10), 0, 1)) * (C[:, 1] < E('FRY', .0)); ab = UPPER('L') + UPPER('R') + [bones.index('Forearm.L'), bones.index('Forearm.R')]
        W[:, ab] *= (1 - t)[:, None]; e = W.sum(1) < 1e-6; W[e, bones.index('Chest')] = 1; W /= W.sum(1, keepdims=True)
        t = (1 - np.clip((np.abs(C[:, 0]) - E('WEBX', .25)) / E('WEBW', .05), 0, 1)) * np.clip((E('PITZ', 1.40) - C[:, 2]) / .05, 0, 1)   # under the armpit the torso side stays on the torso
        W[:, ab] *= (1 - t)[:, None]; e = W.sum(1) < 1e-6; W[e & (C[:, 2] > 1.30), bones.index('Chest')] = 1; W[e & (C[:, 2] <= 1.30), bones.index('Spine')] = 1; W /= W.sum(1, keepdims=True)
        if name == 'Wolf_Jacket': W = smoothw(o, W, (np.abs(C[:, 0]) > .15) & (C[:, 2] < 1.48), int(E('JKSM', 6)))
    if name in ('Wolf_Fur', 'Wolf_FurUnder', 'Wolf_Chain', 'Wolf_Claws', 'Wolf_Buckle', 'Wolf_JacketMetal'):
        lab = pieces(o); k = lab.max() + 1; S = np.zeros((k, len(bones))); np.add.at(S, lab, W); cnt = np.bincount(lab, minlength=k)[:, None]; W = (S / cnt)[lab]
    if name == 'Wolf_Buckle': W[:] = 0; W[:, bones.index('Hips')] = 1
    if DRESS and name == 'Wolf':                              # the wrist stump inside the glove cuff follows the forearm only (the fist is its own stiff piece)
        C = co(o); tg_ = glove_t(C); ar = (attr(o, 'm_arm') > .5) | (attr(o, 'm_glove') > .5)
        for s_, sg in (('L', 1), ('R', -1)):
            m = ar & (np.sign(C[:, 0]) == sg); k_ = np.where(m, np.clip((tg_ + .03) / .04 + 1, 0, 1), 0); hb_ = [x for x in LOWER(s_) if x != bones.index(f'Forearm.{s_}')]
            mv = W[:, hb_].sum(1) * k_; W[:, hb_] *= (1 - k_)[:, None]; W[:, bones.index(f'Forearm.{s_}')] += mv
    if DRESS and name == 'Wolf':                              # the fur roll at the nape moves as one soft piece: its lower lip stays an even line over the shirt
        C = co(o); W = smoothw(o, W, (C[:, 2] > 1.40) & (C[:, 2] < 1.68) & (C[:, 1] > -.02) & (np.abs(C[:, 0]) < .26), int(E('ROLLSM', 10)))
    if name in ('Wolf', 'Wolf_Under'): WB[name] = (co(o), W.copy()); continue
    setw(o, W); print('skinned', name, len(o.data.vertices))
if True:
    # Wolf and Wolf_Under meet along a border (armpits, neck, wrists): both sides get the same weights there, or the border opens when the arms move
    def _border(o):
        bm_ = bmesh.new(); bm_.from_mesh(o.data); r = sorted({v.index for e in bm_.edges if e.is_boundary for v in e.verts}); bm_.free(); return np.array(r, int)
    bw, bu = _border(O['Wolf']), _border(O['Wolf_Under']); Pw, Ww = WB['Wolf']; Pu, Wu = WB['Wolf_Under']
    if DRESS:                                                 # the lower lip of the fur roll at the nape moves with the back under it (it tore into teeth over the shirt when the arms came up)
        zr_ = (Pw[:, 1] > -.02) & (np.abs(Pw[:, 0]) < .26) & (Pw[:, 2] > 1.40) & (Pw[:, 2] < 1.70); t_ = np.where(zr_, 1 - np.clip((Pw[:, 2] - E('ROLLW0', 1.57)) / E('ROLLWW', .09), 0, 1), 0)[:, None]
        Ww[:] = Ww * (1 - t_) + Wu[cKDTree(Pu).query(Pw)[1]] * t_; Ww[:] = smoothw(O['Wolf'], Ww, zr_, int(E('ROLLSM2', 8)))
    allP = np.concatenate([Pw[bw], Pu[bu]]); allW = np.concatenate([Ww[bw], Wu[bu]]); tr_ = cKDTree(allP); R_ = E('SEAMR', .02)
    def _eq(P, W, idx):
        for i in idx:
            nb = tr_.query_ball_point(P[i], R_)
            if len(nb) > 1: g_ = np.exp(-(np.linalg.norm(allP[nb] - P[i], axis=1) / (R_ * .5)) ** 2); W[i] = (allW[nb] * g_[:, None]).sum(0) / g_.sum()
    _eq(Pw, Ww, bw); _eq(Pu, Wu, bu)
    for n_ in ('Wolf', 'Wolf_Under'): setw(O[n_], WB[n_][1]); print('skinned', n_, len(O[n_].data.vertices))
if DRESS:
    BC = np.concatenate([WB['Wolf'][0], WB['Wolf_Under'][0]]); BW_ = np.concatenate([WB['Wolf'][1], WB['Wolf_Under'][1]]); bt_ = cKDTree(BC)
    for name in ('Wolf_Tank', 'Wolf_TankUnder', 'Wolf_Boots', 'Wolf_Gloves'):
        o = O[name]; C = co(o); dd, ii = bt_.query(C, k=4)
        if name.startswith('Wolf_Tank'): dd = dd[:, :1]; ii = ii[:, :1]   # the shirt moves exactly like the skin point it was cut from
        w_ = 1 / np.maximum(dd, 1e-4) ** 2; W = (BW_[ii] * w_[..., None]).sum(1) / w_.sum(1)[:, None]
        if name == 'Wolf_Boots':                                # the foot of the boot is stiff: it follows the Foot bone; the shaft blends up to the shin
            for s_, sg in (('L', 1), ('R', -1)):
                m = np.sign(C[:, 0]) == sg; t = (1 - np.clip((C[:, 2] - E('BOOTSTIFF0', .13)) / E('BOOTSTIFFW', .10), 0, 1)) * m; ft = bones.index(f'Foot.{s_}')
                W = W * (1 - t)[:, None]; W[:, ft] += t
        if name == 'Wolf_Gloves':                               # the fist is one stiff piece on the Hand bone; the cuff bends with the forearm under it
            tg_ = glove_t(C); t = np.clip((tg_ + E('CUFFBL0', .3)) / E('CUFFBLW', .04), 0, 1)
            for s_, sg in (('L', 1), ('R', -1)):
                m = (np.sign(C[:, 0]) == sg) * t; W = W * (1 - m)[:, None]; W[:, bones.index(f'Hand.{s_}')] += m
        setw(o, W); print('skinned', name, len(o.data.vertices))
    for n_ in ('Wolf', 'Wolf_Under'): drop_gone(O[n_])
for o in old + [src_body, src_jk]: bpy.data.objects.remove(o)
# ---- new clips, put together in Blender from poses of the existing clips (sampled on the armature) and keyframed:
#      Shove (two-hand push), Snatch_Bag (reach, grab, pull in), Hold_Bag (standing with the bag), Run_Bag (run with it).
#      The Bag bone is keyed so the bag hangs straight down under the hand with a little swing.
ad = arm.animation_data or arm.animation_data_create(); PB = arm.pose.bones
for p_ in PB: p_.rotation_mode = 'QUATERNION'
ACT = {a.name: a for a in bpy.data.actions}
def use(act):
    ad.action = act
    if hasattr(ad, 'action_slot') and act is not None and len(act.slots): ad.action_slot = act.slots[0]
def grab():
    return {p_.name: (np.array(p_.rotation_quaternion), np.array(p_.location)) for p_ in PB}
def sample(name, frac=None, frame=None):
    act = ACT[name]; use(act); f0, f1 = act.frame_range; f = frame if frame is not None else f0 + (f1 - f0) * frac
    sc.frame_set(int(f), subframe=f - int(f)); bpy.context.view_layer.update(); return grab()
def frames(name): f0, f1 = ACT[name].frame_range; return int(round(f0)), int(round(f1))
def mirror(P):
    out = {}
    for k, (q, l) in P.items():
        k2 = k[:-2] + ('.R' if k.endswith('.L') else '.L') if k[-2:] in ('.L', '.R') else k
        out[k2] = (q * np.array([1, 1, -1, -1]), l * np.array([-1, 1, 1]))
    return out
def nl(a, b, t):
    out = {}
    for k in a:
        qa, la = a[k]; qb, lb = b[k]; qb = qb if qa @ qb >= 0 else -qb; q = qa * (1 - t) + qb * t; out[k] = (q / np.linalg.norm(q), la * (1 - t) + lb * t)
    return out
def take(base, other, names): o = dict(base); o.update({k: other[k] for k in names if k in other}); return o
ARM = lambda s_: [f'{b}.{s_}' for b in ('Shoulder', 'UpperArm', 'Forearm', 'Hand')]
FIN = lambda s_: [f'{b}.{s_}' for b in ('Fingers1', 'Fingers2', 'Fingers3', 'Thumb1', 'Thumb2')]
CEN = ['Hips', 'Spine', 'Chest', 'Neck', 'Head']
def hand_y(side): return (arm.matrix_world @ PB[f'Hand.{side}'].head).y
# the Jab: which arm, and the frame where the fist is furthest forward (front is -y)
jf0, jf1 = frames('Jab'); best = (9, None, None)
for f in range(jf0, jf1 + 1):
    sample('Jab', frame=f)
    for sd in 'LR':
        if hand_y(sd) < best[0]: best = (hand_y(sd), sd, f)
LEAD, JF = best[1], best[2]; OFF = 'R' if LEAD == 'L' else 'L'; print('jab arm', LEAD, 'peak frame', JF)
J = sample('Jab', frame=JF); G = sample('Guard_Idle', frac=0.); I0 = sample('Idle_Stand', frac=0.); FIST = sample('Hands_Fist', frac=.5)
REST = {k: (np.array([1., 0, 0, 0]), np.zeros(3)) for k in G}
sym = nl(J, mirror(J), .5)
def setpose(P):
    for p_ in PB:
        if p_.name in P: p_.rotation_quaternion = Quaternion(P[p_.name][0]); p_.location = Vector(P[p_.name][1])
    bpy.context.view_layer.update()
def ik(P, targets):
    """Blender's IK solver puts each wrist on its target (armature space); the solved arm rotations are read back into the pose."""
    setpose(P); cons = []
    for s_, t in targets.items():
        em = bpy.data.objects.new('ikt', None); sc.collection.objects.link(em); em.location = arm.matrix_world @ Vector(t); pb = PB[f'Forearm.{s_}']
        c = pb.constraints.new('IK'); c.target = em; c.chain_count = 2; cons.append((pb, c, em))
    bpy.context.view_layer.update(); solved = {}
    for s_ in targets:
        for b in (f'UpperArm.{s_}', f'Forearm.{s_}'): solved[b] = PB[b].matrix.copy()
    for pb, c, em in cons: pb.constraints.remove(c); bpy.data.objects.remove(em)
    for s_ in targets:
        for b in (f'UpperArm.{s_}', f'Forearm.{s_}'): PB[b].matrix = solved[b]; bpy.context.view_layer.update()
    return grab()
use(None)
PUSH = ik(take(take(J, sym, CEN), REST, ARM('L') + ARM('R') + FIN('L') + FIN('R')), {'L': (E('PUSHX', .17), E('PUSHY', -.85), E('PUSHZ', 1.42)), 'R': (-E('PUSHX', .17), E('PUSHY', -.85), E('PUSHZ', 1.42))})   # both palms out in front, body square
JR = J if LEAD == 'R' else mirror(J)                                                             # the reach is with the right hand (the Bag bone is on it)
REACH = ik(take(JR, REST, ARM('R') + FIN('R')), {'R': (E('RCHX', -.20), E('RCHY', -.85), E('RCHZ', 1.12))}); GRABP = take(REACH, FIST, FIN('R'))
CARRY = take(take(I0, FIST, FIN('R')), nl(I0, G, .25), ARM('R'))                                 # bag in the right fist, arm a little bent
PULL = take(nl(G, I0, .35), CARRY, ARM('R') + FIN('R'))
ease = lambda t: t * t * (3 - 2 * t)
BREST = arm.data.bones['Bag'].matrix_local.to_3x3().to_4x4()
def write(name, poses, bag=None):
    """poses: list of (frame, pose). bag: None or function frame -> swing angle (rad) about the side axis."""
    act = bpy.data.actions.new(name); use(None); ad.action = act
    for f, P in poses:
        for p_ in PB:
            if p_.name == 'Bag' or p_.name not in P: continue
            q, l = P[p_.name]; p_.rotation_quaternion = Quaternion(q); p_.location = Vector(l)
        if bag is not None:
            bpy.context.view_layer.update(); pb = PB['Bag']; pb.rotation_quaternion = Quaternion(); bpy.context.view_layer.update()
            pb.matrix = Matrix.Translation(pb.head.copy()) @ Matrix.Rotation(bag(f), 4, 'X') @ BREST; bpy.context.view_layer.update()
        for p_ in PB:
            p_.keyframe_insert('rotation_quaternion', frame=f)
            if p_.name == 'Hips': p_.keyframe_insert('location', frame=f)
    tr = ad.nla_tracks.new(); tr.name = name; tr.strips.new(name, int(poses[0][0]), act); ACT[name] = act; print('clip', name, len(poses), 'frames')
def seq(keys):
    """keys: list of (frame, pose) -> every frame, eased between keys."""
    out = []
    for (fa, pa), (fb, pb_) in zip(keys, keys[1:]): out += [(f, nl(pa, pb_, ease((f - fa) / (fb - fa)))) for f in range(fa, fb)]
    return out + [keys[-1]]
write('Shove', seq([(0, G), (5, nl(G, PUSH, -.12)), (11, PUSH), (15, PUSH), (30, G)]))
write('Snatch_Bag', seq([(0, I0), (9, REACH), (12, GRABP), (15, GRABP), (24, PULL), (40, CARRY)]), bag=lambda f: 0. if f < 12 else math.radians(22) * math.exp(-(f - 12) / 9.) * math.cos((f - 12) * .55))
i0, i1 = frames('Idle_Stand')
write('Hold_Bag', [(f - i0, take(sample('Idle_Stand', frame=f), CARRY, ARM('R') + FIN('R'))) for f in range(i0, i1 + 1)], bag=lambda f: math.radians(2.5) * math.sin(f / max(1, i1 - i0) * 2 * math.pi))
r0, r1 = frames('Run'); RN = r1 - r0
def runpose(f):
    R = sample('Run', frame=f); return take(take(R, nl(R, CARRY, E('RUNARM', .55)), ARM('R')), FIST, FIN('R'))
write('Run_Bag', [(f - r0, runpose(f)) for f in range(r0, r1 + 1)], bag=lambda f: math.radians(14) * math.sin(f / RN * 4 * math.pi + .6))
# --- how he carries himself: a layer the game adds on top of its own poses (trunk, neck, head, shoulders only) -------------------------
def turned(P, rots):
    """rots: {bone: (lean forward, lean to his left, turn to his left)} in degrees, in armature space, parents first."""
    setpose(P)
    for b in CEN + ['Shoulder.L', 'Shoulder.R', 'UpperArm.L', 'UpperArm.R', 'Forearm.L', 'Forearm.R', 'UpLeg.L', 'UpLeg.R']:
        if b == 'Hips' and 'shift' in rots: pb = PB[b]; M0 = pb.matrix.copy(); M0.translation = M0.translation + Vector(rots['shift']); pb.matrix = M0; bpy.context.view_layer.update()
        if b not in rots: continue
        pb = PB[b]; M0 = pb.matrix.copy(); h = M0.to_translation(); pt, rl, yw = (math.radians(v) for v in rots[b])
        pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(yw, 4, 'Z') @ Matrix.Rotation(rl, 4, 'Y') @ Matrix.Rotation(pt, 4, 'X') @ Matrix.Translation(-h) @ M0; bpy.context.view_layer.update()
    return grab()
GN = int(E('GANGN', 120)); S_ = lambda f, k=1., ph=0.: math.sin(2 * math.pi * k * f / GN + ph)
def gstand(f):   # weight on one hip, chest out, chin up, head cocked, shoulders rolled forward; slow breath and a lazy sway
    return turned(REST, {'Spine': (-3 + .6 * S_(f, 2), 3.5 + 1.5 * S_(f), -3), 'Chest': (-4 + 1.4 * S_(f, 2, .6), -2.5 - 1. * S_(f), 7 + 2 * S_(f, 1, .8)),
                         'Neck': (7, 0, 0), 'Head': (2 + 1.5 * S_(f, 2, 1.), 8 + 2.5 * S_(f, 1, .5), -6 + 3 * S_(f, 1, 2.)),
                         'Shoulder.L': (7 + 1.5 * S_(f, 2), 0, 0), 'Shoulder.R': (7 + 1.5 * S_(f, 2), 0, 0)})
write('Gang_Stand', [(f, gstand(f)) for f in range(GN + 1)])
def gwalk(k):    # k = -1 .. 1: which leg is in front. The chest rolls and turns into each step, the head stays on its target, the shoulders pump
    return turned(REST, {'Spine': (-2, 4 * k, 5 * k), 'Chest': (-4, 5 * k, 10 * k), 'Neck': (6, 0, 0), 'Head': (2, 5 - 4 * k, -11 * k),
                         'Shoulder.L': (6 + 9 * k, 0, 0), 'Shoulder.R': (6 - 9 * k, 0, 0)})
# the full walk: the Walk clip's legs, with his own carriage on top. Wide, slow, rolling: toes out, hips swaying over the standing leg, chest turning into each step,
# elbows out and the arms swinging loose, chin level, head riding the roll
w0, w1 = frames('Walk'); WN = w1 - w0
def _footgap(f): sample('Walk', frame=f); return (arm.matrix_world @ PB['Foot.R'].head).y - (arm.matrix_world @ PB['Foot.L'].head).y     # > 0: left foot in front
_gap = np.array([_footgap(f) for f in range(w0, w1)]); _ph = np.arange(WN) * 2 * math.pi / WN
WPH = math.atan2(float((_gap * np.cos(_ph)).sum()), float((_gap * np.sin(_ph)).sum())); print('walk: left foot leads at phase', round(WPH, 2), 'gap', round(float(_gap.max()), 3))
def gcycle(f):
    ph = 2 * math.pi * (f - w0) / WN + WPH; k = math.sin(ph); c2 = math.cos(2 * ph); kl = math.sin(ph - .5)        # kl: the trunk follows the legs a little late
    return turned(sample('Walk', frame=f), {'shift': (E('GWSWAY', .028) * -kl, 0, -.012 + .008 * c2),
        'Spine': (-2, 5 * kl, 6 * kl), 'Chest': (-4 + 1.5 * c2, 5 * kl, 11 * kl), 'Neck': (5, 0, 0), 'Head': (2 + 2 * c2, 4 - 5 * kl, -12 * kl),
        'Shoulder.L': (6 + 10 * kl, 0, 0), 'Shoulder.R': (6 - 10 * kl, 0, 0),
        'UpperArm.L': (-14 * k, -E('GWELB', 13), 8), 'UpperArm.R': (14 * k, E('GWELB', 13), -8), 'Forearm.L': (-14 - 8 * k, 0, 0), 'Forearm.R': (-14 + 8 * k, 0, 0),
        'UpLeg.L': (0, -3, E('GWTOE', 11)), 'UpLeg.R': (0, 3, -E('GWTOE', 11))})
write('Gang_Walk_Cycle', [(f - w0, take(gcycle(f), FIST, FIN('L') + FIN('R'))) for f in range(w0, w1 + 1)])
write('Gang_Walk', [(f, gwalk(-1 + 2 * f / 20)) for f in range(21)])
use(None)
for p_ in PB: p_.rotation_quaternion = Quaternion(); p_.location = Vector()
sc.frame_set(0)

for o in list(bpy.data.objects):
    if o.type not in ('MESH', 'ARMATURE') or (o.type == 'MESH' and o.name not in O): bpy.data.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, 'actions', len(bpy.data.actions))
GLB = os.path.abspath(OUT)[:-6] + '.glb'
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_optimize_animation_size=True,
                          export_image_format='AUTO', export_morph=False, export_skins=True, export_yup=True, export_apply=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
# small fix in the GLB header: fur cards are cut-out, two-sided
d = open(GLB, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); rest = d[20 + n:]
for m in j['materials']:
    if m['name'] == 'wolf_fur': m['alphaMode'] = 'MASK'; m['alphaCutoff'] = E('CUT', .35); m['doubleSided'] = True
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(GLB, 'wb').write(d[:8] + struct.pack('<I', 12 + 8 + len(js) + len(rest)) + struct.pack('<I', len(js)) + b'JSON' + js + rest)
print('glb', GLB, round(os.path.getsize(GLB) / 1e6, 2), 'MB', 'clips', len(j.get('animations', [])), 'joints', len(j['skins'][0]['joints']), [(m['name']) for m in j['meshes']],
      [(m['name'], m.get('alphaMode'), m.get('doubleSided')) for m in j['materials']])
