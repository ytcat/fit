"""Wolf stage D1 (Blender): game meshes and baked textures.
Body: Decimate (face and hands kept denser) -> Smart UV -> Cycles bake of colour, roughness and normal from the full sculpt.
Jacket leather: Decimate -> Smart UV -> bake. Body is split into Wolf (always shown) and Wolf_Under (hidden by the jacket).
Fur cards get a plain texture material. Saves out/d1.blend and the textures in out/tex/."""
import bpy, bmesh, os, sys, numpy as np
from scipy.spatial import cKDTree
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
TEX = os.path.join(os.path.dirname(os.path.abspath(OUT)), 'tex'); os.makedirs(TEX, exist_ok=True)
BAKED = os.path.abspath(OUT)[:-6] + '_baked.blend'; REUSE = os.environ.get('REUSE') == '1' and os.path.exists(BAKED)
bpy.ops.wm.open_mainfile(filepath=BAKED if REUSE else os.path.abspath(IN))
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(E('BSAMP', 6)); sc.cycles.use_denoising = False
def activate(o, others=()):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for x in others: x.select_set(True)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def co(o): a = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def tris(o): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)
def lowcopy(hi, name, target, keep=None):
    lo = hi.copy(); lo.data = hi.data.copy(); lo.name = name; sc.collection.objects.link(lo)
    d = lo.modifiers.new('dec', 'DECIMATE'); d.ratio = min(1., target / tris(hi))
    if keep is not None and E('KEEPF', 0) > 0:
        vg = lo.vertex_groups.new(name='keep')
        for i in np.where(keep > .02)[0]: vg.add([int(i)], float(keep[i]), 'REPLACE')
        d.vertex_group = 'keep'; d.invert_vertex_group = True; d.vertex_group_factor = E('KEEPF', 0)
    apply_all(lo); lo.vertex_groups.clear()
    for a_ in list(lo.data.attributes):
        if a_.name.startswith('m_') or a_.name in ('cls',):
            try: lo.data.attributes.remove(a_)
            except Exception: pass
    while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
    # UV atlas with xatlas (no overlapping islands; Blender's Smart UV Project overlapped the glove with the thigh)
    import xatlas
    bm = bmesh.new(); bm.from_mesh(lo.data); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(lo.data); bm.free(); lo.data.update()
    V = co(lo).astype(np.float32); F = np.zeros(len(lo.data.polygons) * 3, np.uint32); lo.data.polygons.foreach_get('vertices', F); F = F.reshape(-1, 3)
    at_ = xatlas.Atlas(); at_.add_mesh(V, F); po = xatlas.PackOptions(); po.padding = 6; po.resolution = int(E('ATLAS', 2048)); po.bruteForce = False
    at_.generate(pack_options=po); vmap, ind, uvs = at_[0]
    assert (vmap[ind] == F).all(), 'xatlas changed the triangle order'
    ul = lo.data.uv_layers.new(name='UVMap'); ul.data.foreach_set('uv', uvs[ind].reshape(-1, 2).astype(np.float64).ravel())   # loops follow the polygon order
    activate(lo); bpy.ops.object.shade_smooth(); print(name, 'atlas', at_.width, at_.height, 'charts', at_.chart_count)
    print(name, 'tris', tris(lo)); return lo
def bake_set(hi, lo, tag, res, cage=.005):
    m = bpy.data.materials.new(tag); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; lo.data.materials.clear(); lo.data.materials.append(m)
    imgs = {}
    for kind, r in (('col', res), ('rgh', res // 2), ('nrm', res)):
        im = bpy.data.images.new(f'{tag}_{kind}', r, r, alpha=False); im.colorspace_settings.name = 'sRGB' if kind == 'col' else 'Non-Color'
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; n.name = kind; imgs[kind] = (im, n)
    bk = sc.render.bake; bk.use_selected_to_active = True; bk.cage_extrusion = cage; bk.max_ray_distance = cage * 2.5; bk.margin = 8; bk.use_clear = True
    for kind, btype in (('col', 'DIFFUSE'), ('rgh', 'ROUGHNESS'), ('nrm', 'NORMAL')):
        im, n = imgs[kind]; nt.nodes.active = n; activate(lo, [hi])
        if btype == 'DIFFUSE': bk.use_pass_direct = False; bk.use_pass_indirect = False; bk.use_pass_color = True
        bpy.ops.object.bake(type=btype); print('baked', tag, kind)
    # roughness goes to the green channel of an ORM picture (glTF layout); metal (blue) is 0
    im, n = imgs['rgh']; r = im.size[0]; px = np.array(im.pixels[:]).reshape(r, r, 4); px[..., 0] = 1; px[..., 2] = 0; im.pixels = px.ravel(); im.name = f'{tag}_orm'
    for kind, (im, n) in imgs.items():
        im.filepath_raw = os.path.join(TEX, im.name + ('.png' if kind == 'nrm' else '.jpg')); im.file_format = 'PNG' if kind == 'nrm' else 'JPEG'; im.save()
    nt.links.new(imgs['col'][1].outputs['Color'], b.inputs['Base Color'])
    sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(imgs['rgh'][1].outputs['Color'], sp.inputs[0])
    nt.links.new(sp.outputs[1], b.inputs['Roughness']); nt.links.new(sp.outputs[2], b.inputs['Metallic'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(imgs['nrm'][1].outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m
hi = bpy.data.objects['wolf']; me = hi.data; nv = len(me.vertices)
def get(n): a = np.zeros(nv); me.attributes[n].data.foreach_get('value', a); return a
P = co(hi); head = get('m_head'); face = get('m_face'); glove = get('m_glove'); under = get('m_under') > .5
# small fix of the surface labels where a hand hangs in front of a thigh: arms carry no clothing labels, legs carry no glove label
def put(n, a): me.attributes[n].data.foreach_set('value', a)
_arm = get('m_arm') > .5
for n_ in ('m_trs', 'm_belt', 'm_tank', 'm_chain', 'm_chreg'):
    a_ = get(n_); a_[_arm] = 0; put(n_, a_)
g_ = get('m_glove'); g_[~_arm] = 0; put('m_glove', g_)
t_ = get('m_trs'); leg = ~_arm & (P[:, 2] > E('LEG0', .45)) & (P[:, 2] < E('LEG1', 1.06)); t_[leg] = 1; put('m_trs', t_); me.update()
glove = get('m_glove')
keep = np.clip(face * 1.0 + head * .45 + glove * .5 + (P[:, 2] < .12) * .5, 0, 1)
# ---- body
if not REUSE:
    lo = lowcopy(hi, 'Wolf', E('BODYTRIS', 30000), keep)
    Q0 = co(lo); am = get('m_arm') > .5; la = am[cKDTree(P).query(Q0)[1]]; SH = E('ARMSHIFT', .30)
    def shift(o, C, m, k): D = C.copy(); D[m, 0] += np.sign(C[m, 0]) * k; o.data.vertices.foreach_set('co', D.ravel()); o.data.update()
    shift(hi, P, am, SH); shift(lo, Q0, la, SH); bake_set(hi, lo, 'wolf_body', int(E('BRES', 2048))); shift(hi, P, am, 0); shift(lo, Q0, la, 0)
lo = bpy.data.objects['Wolf']
# ---- jacket: leather baked, metal parts kept as they are
if not REUSE:
    jk = bpy.data.objects['jacket']; activate(jk); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    parts = [o for o in bpy.context.selected_objects]; leather = [o for o in parts if o.data.materials[0].name.startswith('jacket_leather')][0]; metal = [o for o in parts if o is not leather]
    leather.name = 'jacket_hi'; jl = lowcopy(leather, 'Wolf_Jacket', E('JKTRIS', 18000))
    bake_set(leather, jl, 'wolf_jacket', int(E('JRES', 1024)), cage=.006)
    for o in metal:
        o.name = 'Wolf_JacketMetal'; d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = E('METALDEC', .6); apply_all(o); print('jacket metal', tris(o))
    for im_ in bpy.data.images:
        if im_.filepath_raw: im_.pack()
    bpy.ops.wm.save_as_mainfile(filepath=BAKED)
# ---- mouth: a thin slab cut out of the muzzle along the lip line (Boolean); the walls of the cut are the inside of the mouth
import math
from mathutils import Matrix, Vector
MA = Vector((0, E('MY', -.27), E('MZ', 1.822))); TH = math.radians(E('MTILT', 20)); MBACK = E('MBACK', -.145)
L = (MBACK - (MA.y - .09)) / math.cos(TH); mdir = Vector((0, math.cos(TH), -math.sin(TH)))
bpy.ops.mesh.primitive_cube_add(size=1); cb = bpy.context.object; cb.name = 'mouthcut'
cb.matrix_world = Matrix.Translation(MA - Vector((0, .09, -.09 * math.tan(TH))) + mdir * (L / 2)) @ Matrix.Rotation(-TH, 4, 'X') @ Matrix.Diagonal((.30, L, E('MGAP', .002), 1))
mm = bpy.data.materials.new('wolf_mouth'); mm.use_nodes = True; mb = mm.node_tree.nodes['Principled BSDF']; mb.inputs['Base Color'].default_value = (.05, .010, .012, 1); mb.inputs['Roughness'].default_value = .45
cb.data.materials.append(mm); activate(cb); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
n0 = len(lo.data.polygons); bo = lo.modifiers.new('mouth', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = cb; bo.solver = os.environ.get('BSOLVER', 'EXACT'); bo.material_mode = 'TRANSFER'
activate(lo); bpy.ops.object.modifier_apply(modifier='mouth'); bpy.data.objects.remove(cb)
print('mouth cut: faces', n0, '->', len(lo.data.polygons), 'materials', [m.name for m in lo.data.materials], 'mouth faces', sum(1 for p in lo.data.polygons if lo.data.materials[p.material_index].name == 'wolf_mouth'))
json_m = dict(A=list(MA), tilt=E('MTILT', 20), back=MBACK, gap=E('MGAP', .002))
import json; json.dump(json_m, open(os.path.join(os.path.dirname(os.path.abspath(OUT)), 'mouth.json'), 'w'))
# hidden-by-jacket split, with the smooth normals kept across the cut
Q = co(lo); _, nn = cKDTree(P).query(Q); lu = under[nn]; lh = head[nn]
at = lo.data.attributes.new('m_head', 'FLOAT', 'POINT'); at.data.foreach_set('value', lh)
for nm_ in ('m_arm', 'm_glove'):
    at = lo.data.attributes.new(nm_, 'FLOAT', 'POINT'); at.data.foreach_set('value', get(nm_)[nn])
# mean fur colour of the baked arms, so the fur cards match the body under them
_im = bpy.data.images['wolf_body_col']; _r = _im.size[0]; _px = np.array(_im.pixels[:]).reshape(_r, _r, 4); _sel = set(np.where((get('m_arm')[nn] > .5) & (get('m_glove')[nn] < .5))[0])
_uv = lo.data.uv_layers[0].data; _c = [_px[int(_uv[l.index].uv[1] * _r) % _r, int(_uv[l.index].uv[0] * _r) % _r, :3] for l in lo.data.loops if l.vertex_index in _sel]
FURC = np.mean(_c, 0); print('arm fur colour', FURC.round(3))
activate(lo); bpy.ops.mesh.customdata_custom_splitnormals_add()
bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(lo.data); bm.faces.ensure_lookup_table(); bm.verts.index_update()
for f in bm.faces: f.select_set(False)
bm.select_flush(False)
for f in bm.faces:
    if all(lu[v.index] for v in f.verts): f.select_set(True)
print('under verts', int(lu.sum()), 'of', len(lu), 'head verts', int((lh > .5).sum()))
bmesh.update_edit_mesh(lo.data); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
un = [o for o in bpy.context.selected_objects if o is not lo][0]; un.name = 'Wolf_Under'; print('Wolf', tris(lo), 'Wolf_Under', tris(un))
# ---- chain: fewer segments is not possible after the fact, so a light Decimate
ch = bpy.data.objects['chain']; ch.name = 'Wolf_Chain'; d = ch.modifiers.new('dec', 'DECIMATE'); d.decimate_type = 'UNSUBDIV'; d.iterations = 0; apply_all(ch); print('chain', tris(ch))
bpy.data.objects['buckle'].name = 'Wolf_Buckle'; bpy.data.objects['claws'].name = 'Wolf_Claws'
# ---- fur cards: tuft picture times a per-card grey (vertex colour), alpha from the picture
from PIL import Image
tp = np.array(Image.open(os.path.join(os.path.dirname(os.path.abspath(OUT)), 'tuft.png'))).astype(float) / 255
E3 = lambda k, d: np.array([float(x) for x in os.environ.get(k, d).split(',')])
gl_ = np.where(tp[..., :3] <= .04045, tp[..., :3] / 12.92, ((tp[..., :3] + .055) / 1.055) ** 2.4).mean(-1, keepdims=True)
lin = FURC * E('FURDK', .40) + (FURC * E('FURLK', .72) - FURC * E('FURDK', .40)) * np.clip(gl_ * 1.25, 0, 1.25)
srgb = np.where(lin <= .0031308, lin * 12.92, 1.055 * np.clip(lin, 0, 1) ** (1 / 2.4) - .055)
Image.fromarray((np.dstack([srgb, tp[..., 3:]]) * 255).clip(0, 255).astype(np.uint8)).save(os.path.join(TEX, 'wolf_fur.png'))
tuft = bpy.data.images.load(os.path.join(TEX, 'wolf_fur.png'))
fm = bpy.data.materials.new('wolf_fur'); fm.use_nodes = True; nt = fm.node_tree; b = nt.nodes['Principled BSDF']
im = nt.nodes.new('ShaderNodeTexImage'); im.image = tuft; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
nt.links.new(im.outputs['Color'], mx.inputs[6]); nt.links.new(vc.outputs['Color'], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
nt.links.new(im.outputs['Alpha'], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .85; fm.use_backface_culling = False
for old, new in (('fur', 'Wolf_Fur'), ('fur_under', 'Wolf_FurUnder')):
    o = bpy.data.objects[old]; o.name = new; m = o.data
    bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.delete(bm, geom=[f for f in bm.faces if min(v.co.z for v in f.verts) < E('FURZ', 1.46)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(m); bm.free(); n = len(m.vertices); print(new, 'cards', len(m.polygons)); t = np.zeros(n); m.attributes['tint'].data.foreach_get('value', t)
    ca = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); g = np.clip(.86 + (t - 1.) * .35, 0, 1)
    ca.data.foreach_set('color', np.c_[g, g, g, np.ones(n)].ravel()); m.color_attributes.active_color = ca; m.color_attributes.render_color_index = 0
    m.materials.clear(); m.materials.append(fm)
for n in ('wolf', 'jacket_hi'): bpy.data.objects.remove(bpy.data.objects[n])
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, [(o.name, tris(o)) for o in bpy.data.objects if o.type == 'MESH'])
