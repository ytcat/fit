"""Hazel stage G1 (Blender): game meshes and baked textures.
Each visible part: Decimate to its share of the triangle budget -> xatlas atlas shared by a group of parts (skin, cloth, props) ->
Cycles bake of colour, roughness, metal and normal from the full model. The lids with their lashes stay as modelled (they rotate
shut), fur cards keep their geometry with a tuft picture and their colour attribute. Saves out/g1_game.blend and out/game_tex/."""
import bpy, bmesh, os, sys, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
TEX = os.path.join(os.path.dirname(os.path.abspath(OUT)), 'game_tex'); os.makedirs(TEX, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(E('BSAMP', 4)); sc.cycles.use_denoising = False
# triangles per part (about 72k with the fur cards' 15k and the lids) and the atlas each part goes to, with a texel weight
PARTS = {'Hazel_Head': (E('HEADTRIS', 15000), 'skin', 1.9), 'Hazel_Body': (7000, 'skin', 1.), 'Hazel_Tail': (1200, 'skin', 1.),
         'Hazel_Hooves': (1600, 'skin', .7), 'Hazel_Eyes': (1800, 'skin', 2.2),
         'Hazel_Cardigan': (E('CARDTRIS', 18000), 'cloth', 1.15), 'Hazel_Dress': (9000, 'cloth', 1.), 'Hazel_Apron': (9000, 'cloth', 1.25),
         'Hazel_Towel': (1200, 'cloth', 1.), 'Hazel_Key': (1200, 'cloth', .5), 'Hazel_Bag': (4000, 'props', 1.), 'Hazel_Fruit': (1400, 'props', 1.3)}
RES = {'skin': int(E('SKINRES', 2048)), 'cloth': int(E('CLOTHRES', 2048)), 'props': int(E('PROPRES', 1024))}
def activate(o, others=()):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for x in others: x.select_set(True)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def apply_all(o):
    activate(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def co(o): a = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def tris(o): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)
def pieces(me):
    n = len(me.vertices); ed = np.zeros(len(me.edges) * 2, int); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
    return connected_components(coo_matrix((np.ones(len(ed)), (ed[:, 0], ed[:, 1])), shape=(n, n)), directed=False)[1]
def split_off(o, keep):
    """keep: vertex mask. Returns a new object holding only those vertices' faces; they are removed from o."""
    c = o.copy(); c.data = o.data.copy(); sc.collection.objects.link(c)
    for ob, m in ((c, ~keep), (o, keep)):
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.where(m)[0]], context='VERTS'); bm.to_mesh(ob.data); bm.free()
    return c
# ---- low copies: the full parts are kept (renamed *_hi) as the bake sources
low = {}
for name, (target, grp, dens) in PARTS.items():
    hi = bpy.data.objects[name]; org = list(hi.location); hi.name = name + '_hi'      # the full part keeps its transform: its shaders read object space
    lo = hi.copy(); lo.data = hi.data.copy(); lo.name = name; lo.data.name = name; sc.collection.objects.link(lo); lo['origin'] = org; apply_all(lo)
    lids = None
    if name == 'Hazel_Head':                                     # lids and lashes: whole pieces in the lid groups, kept as modelled
        lab = pieces(lo.data); w = np.zeros(len(lo.data.vertices), bool)
        for g in lo.vertex_groups:
            for v in lo.data.vertices:
                if any(x.group == g.index and x.weight > 0 for x in v.groups): w[v.index] = True
        lids = split_off(lo, np.isin(lab, np.unique(lab[w])))
    for a_ in list(lo.data.attributes):
        if a_.name in ('mhi', 'suv', 'armf', 'eyedir', 'fur') or a_.name == 'cableuv': lo.data.attributes.remove(a_)
    for c_ in list(lo.data.color_attributes): lo.data.color_attributes.remove(c_)
    d = lo.modifiers.new('dec', 'DECIMATE'); d.ratio = min(1., (target - (tris(lids) if lids else 0)) / tris(lo)); apply_all(lo)
    if lids:
        for c_ in list(lids.data.color_attributes): lids.data.color_attributes.remove(c_)
        activate(lo, [lids]); bpy.ops.object.join()
    while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
    bm = bmesh.new(); bm.from_mesh(lo.data); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(lo.data); bm.free(); lo.data.update()
    activate(lo); bpy.ops.object.shade_smooth()
    low[name] = (lo, hi, grp, dens); print(name, 'tris', tris(hi), '->', tris(lo))
# ---- one xatlas atlas per group; a part's texel share follows its weight
import xatlas
for grp in RES:
    names = [n for n in low if low[n][2] == grp]; at_ = xatlas.Atlas(); FF = []
    for n in names:
        lo, _, _, dens = low[n]; V = (co(lo) * dens).astype(np.float32); F = np.zeros(len(lo.data.polygons) * 3, np.uint32); lo.data.polygons.foreach_get('vertices', F); F = F.reshape(-1, 3)
        at_.add_mesh(V, F); FF.append(F)
    po = xatlas.PackOptions(); po.padding = int(E('PAD', 6)); po.resolution = RES[grp]; po.bruteForce = False; at_.generate(pack_options=po)
    for k, n in enumerate(names):
        vmap, ind, uvs = at_[k]; assert (vmap[ind] == FF[k]).all(), 'xatlas changed the triangle order'
        ul = low[n][0].data.uv_layers.new(name='UVMap'); ul.data.foreach_set('uv', uvs[ind].reshape(-1, 2).astype(np.float64).ravel())
    print(grp, 'atlas', at_.width, at_.height, 'charts', at_.chart_count, 'utilization', round(float(at_.utilization), 3))
# ---- bakes into the shared pictures: colour, roughness, metal (as emission), normal
def material(grp):
    m = bpy.data.materials.new('hazel_' + grp); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; imgs = {}
    r = RES[grp]
    for kind, rr, fill in (('col', r, (.5, .5, .5, 1)), ('rgh', r // 2, (.8, .8, .8, 1)), ('mtl', r // 2, (0, 0, 0, 1)), ('nrm', r, (.5, .5, 1, 1))):
        im = bpy.data.images.new(f'hazel_{grp}_{kind}', rr, rr, alpha=False); im.colorspace_settings.name = 'sRGB' if kind == 'col' else 'Non-Color'
        im.generated_color = fill; n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; n.name = kind; imgs[kind] = (im, n)
    return m, imgs
MAT = {g: material(g) for g in RES}
bk = sc.render.bake; bk.use_selected_to_active = True; bk.margin = int(E('MARGIN', 4)); bk.use_clear = False
def no_metal(hi):
    """Metal parts bake their colour as if they were not metal (a metal has no diffuse colour); returns the old values."""
    old = []
    for m in hi.data.materials:
        b = m.node_tree.nodes.get('Principled BSDF') if m and m.node_tree else None
        if b: old.append((b, b.inputs['Metallic'].default_value)); b.inputs['Metallic'].default_value = 0.
    return old
def emit_metal(hi):
    """Swap the part's materials for emission ones carrying their metal value; returns the originals."""
    keep = list(hi.data.materials)
    for i, m in enumerate(keep):
        b = m.node_tree.nodes.get('Principled BSDF') if m and m.node_tree else None; v = b.inputs['Metallic'].default_value if b else 0.
        e = bpy.data.materials.new('mtl_' + (m.name if m else 'none')); e.use_nodes = True; nt = e.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
        em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (v, v, v, 1); nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
        hi.data.materials[i] = e
    return keep
for name, (lo, hi, grp, dens) in low.items():
    m, imgs = MAT[grp]; lo.data.materials.clear(); lo.data.materials.append(m); nt = m.node_tree
    cage = E('CAGE', .006) if name not in ('Hazel_Eyes', 'Hazel_Key') else .003; bk.cage_extrusion = cage; bk.max_ray_distance = cage * 2.5
    for kind, btype in (('col', 'DIFFUSE'), ('rgh', 'ROUGHNESS'), ('mtl', 'EMIT'), ('nrm', 'NORMAL')):
        if kind == 'mtl' and not any(mm and mm.node_tree and mm.node_tree.nodes.get('Principled BSDF') and mm.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value > 0 for mm in hi.data.materials): continue
        im, n = imgs[kind]; nt.nodes.active = n; activate(lo, [hi])
        if btype == 'DIFFUSE': bk.use_pass_direct = False; bk.use_pass_indirect = False; bk.use_pass_color = True
        keep = emit_metal(hi) if kind == 'mtl' else None; old = no_metal(hi) if kind == 'col' else []
        bpy.ops.object.bake(type=btype)
        for b_, v_ in old: b_.inputs['Metallic'].default_value = v_
        if keep:
            for i, mm in enumerate(keep): hi.data.materials[i] = mm
    print('baked', name)
# ---- pictures saved (roughness and metal go to the green and blue channels of an ORM picture, glTF layout); materials wired
for grp, (m, imgs) in MAT.items():
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; r = imgs['rgh'][0].size[0]
    px = np.array(imgs['rgh'][0].pixels[:]).reshape(r, r, 4); mt = np.array(imgs['mtl'][0].pixels[:]).reshape(r, r, 4)
    px[..., 0] = 1; px[..., 2] = mt[..., 0]; orm = bpy.data.images.new(f'hazel_{grp}_orm', r, r, alpha=False); orm.colorspace_settings.name = 'Non-Color'; orm.pixels = px.ravel()
    for im, ext in ((imgs['col'][0], 'jpg'), (orm, 'jpg'), (imgs['nrm'][0], 'png')):
        im.filepath_raw = os.path.join(TEX, im.name + '.' + ext); im.file_format = 'JPEG' if ext == 'jpg' else 'PNG'; im.save()
    nt.nodes.remove(imgs['rgh'][1]); nt.nodes.remove(imgs['mtl'][1]); on = nt.nodes.new('ShaderNodeTexImage'); on.image = orm
    nt.links.new(imgs['col'][1].outputs['Color'], b.inputs['Base Color'])
    sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(on.outputs['Color'], sp.inputs[0])
    nt.links.new(sp.outputs[1], b.inputs['Roughness']); nt.links.new(sp.outputs[2], b.inputs['Metallic'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(imgs['nrm'][1].outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
# eyes: the skin picture with a wet, glossy surface of their own
em = bpy.data.materials.new('hazel_eye'); em.use_nodes = True; eb = em.node_tree.nodes['Principled BSDF']; et = em.node_tree.nodes.new('ShaderNodeTexImage')
et.image = MAT['skin'][1]['col'][0]; em.node_tree.links.new(et.outputs['Color'], eb.inputs['Base Color']); eb.inputs['Roughness'].default_value = E('EYEROUGH', .12)
ey = low['Hazel_Eyes'][0]; ey.data.materials.clear(); ey.data.materials.append(em)
# ---- fur cards: the tuft picture with the grey the card material took from it, times the card's colour attribute
from PIL import Image
fo = bpy.data.objects['Hazel_Fur']; fm_old = fo.data.materials[0]; tn = next(n for n in fm_old.node_tree.nodes if n.type == 'TEX_IMAGE')
mr = next(n for n in fm_old.node_tree.nodes if n.type == 'MAP_RANGE'); t0, t1 = mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value
tp = np.asarray(Image.open(bpy.path.abspath(tn.image.filepath))).astype(np.float32) / 255; g = np.clip(t0 + (t1 - t0) * tp[..., 0], 0, 1)
gs = np.where(g <= .0031308, g * 12.92, 1.055 * g ** (1 / 2.4) - .055)
Image.fromarray((np.dstack([gs, gs, gs, tp[..., 3]]) * 255).clip(0, 255).astype(np.uint8)).save(os.path.join(TEX, 'hazel_fur.png'))
fm = bpy.data.materials.new('hazel_fur'); fm.use_nodes = True; nt = fm.node_tree; b = nt.nodes['Principled BSDF']
im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.join(TEX, 'hazel_fur.png')); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'fur'
mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
nt.links.new(im.outputs['Color'], mx.inputs[6]); nt.links.new(vc.outputs['Color'], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
nt.links.new(im.outputs['Alpha'], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .9; fm.use_backface_culling = False
fo.data.materials.clear(); fo.data.materials.append(fm); fo.data.color_attributes.active_color = fo.data.color_attributes['fur']
for o in list(bpy.data.objects):
    if o.name.endswith('_hi'): bpy.data.objects.remove(o)
for im_ in bpy.data.images:
    if im_.filepath_raw and not im_.packed_file and os.path.exists(bpy.path.abspath(im_.filepath_raw)): im_.pack()
tot = sum(tris(o) for o in bpy.data.objects if o.type == 'MESH' and o.name != 'Hazel_Base')
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, 'tris', tot, [(o.name, tris(o)) for o in bpy.data.objects if o.type == 'MESH'])
