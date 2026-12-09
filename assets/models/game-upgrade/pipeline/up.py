"""up.py in.glb out.blend  : game rig -> upgraded look (fur, hair mane, shading)."""
import bpy, bmesh, sys, os, math, numpy as np
from mathutils import Vector, kdtree
from mathutils.bvhtree import BVHTree
src, dst = sys.argv[1], sys.argv[2]
WHO = os.environ.get('WHO', 'lion')
rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
sc.frame_set(0)
for a in bpy.data.objects:
    if a.animation_data: a.animation_data.action = None
for pb in arm.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)
bpy.context.view_layer.update()

skinned = [o for o in meshes if any(m.type == 'ARMATURE' for m in o.modifiers)]
def has_vc(o): return len(o.data.color_attributes) > 0
def has_uv(o): return len(o.data.uv_layers) > 0
body = max([o for o in skinned if has_vc(o) and has_uv(o)], key=lambda o: len(o.data.polygons)); body.name = 'Body'
def wpts(o, step=1):
    n = len(o.data.vertices); a = np.empty(n * 3, 'f'); o.data.vertices.foreach_get('co', a); a = a.reshape(-1, 3)[::step]
    M = np.array(o.matrix_world); return a @ M[:3, :3].T + M[:3, 3]
bodyP = wpts(body)
# --- classify
coat = [o for o in skinned if o is not body and has_vc(o) and has_uv(o) and len(o.data.polygons) * 3 == len(o.data.vertices)]            # stubble cards of the game -> replaced by real fur
for o in coat: o.hide_render = True; o.hide_viewport = True; o.name = 'OldCoat'
headkids = [o for o in meshes if o.parent is arm and o.parent_bone == 'head']
import re
def is_cards(o):
    if o in skinned or not has_vc(o): return False
    if re.search(r'fur|ruff|brow', o.name, re.I): return True
    return o.name.startswith('Mesh_') and len(o.data.polygons) > 5000 and len(o.data.polygons) * 3 == len(o.data.vertices)
mane = [o for o in meshes if is_cards(o)]
for o in meshes:
    if 'on the ground' in o.name: o.hide_render = True; o.hide_viewport = True
print('body', len(bodyP), 'coat', len(coat), 'mane', [len(o.data.polygons) for o in mane], 'skinned', len(skinned))
AH = [o for o in meshes if 'authored head' in o.name]
if AH:
    def under_head(o):
        p = o
        while p:
            if p.parent is arm and p.parent_bone == 'head': return True
            p = p.parent
        return False
    ahset = set(AH); 
    for a in AH: ahset.update(a.children_recursive); q = a.parent
    for a in AH:
        q = a.parent
        while q and q is not arm: ahset.add(q); q = q.parent
    for o in meshes:
        if under_head(o) and o not in ahset: o.hide_render = True; o.hide_viewport = True
    mane = [o for o in mane if not o.hide_render]
    print('authored head: hidden procedural head parts; cards left', [o.name for o in mane])
# --- weld body, smooth normals
def weld(o, d=1e-5):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=d); bm.to_mesh(o.data); bm.free(); o.data.update()
for o in skinned:
    if o not in coat: weld(o)
for o in meshes:
    for p in o.data.polygons: p.use_smooth = True
bodyP = wpts(body)
# --- fur density: 0 near any other visible mesh (clothes, eyes, nose, gloves, boots), 1 elsewhere
others = [o for o in meshes if o is not body and o not in coat and o not in mane and not o.hide_render]
def near(objs, thr, fade):
    if not objs: return np.ones(len(bodyP))
    d, _ = cKDTree(np.concatenate([wpts(o) for o in objs])).query(bodyP, k=1); return np.clip((d - thr) / fade, 0, 1)
from scipy.spatial import cKDTree
hd = [o for o in others if o.parent_bone == 'head']; rest = [o for o in others if o.parent_bone != 'head']
if AH: hd = []
w = np.minimum(near(hd, .005, .012), near(rest, .022, .03))
# cloth cover test: ray along normal hits another mesh within 6 cm -> covered
dg = bpy.context.evaluated_depsgraph_get()
nrm = np.empty(len(bodyP) * 3, 'f'); body.data.vertices.foreach_get('normal', nrm); nrm = nrm.reshape(-1, 3)
cover = np.zeros(len(bodyP), bool)
allP, allT, off = [], [], 0
for o in rest:
    P = wpts(o); o.data.calc_loop_triangles(); tri = np.empty(len(o.data.loop_triangles) * 3, 'i'); o.data.loop_triangles.foreach_get('vertices', tri)
    allP.append(P); allT.append(tri.reshape(-1, 3) + off); off += len(P)
if allP:
    allP = np.concatenate(allP); bvh = BVHTree.FromPolygons([Vector(p) for p in allP], np.concatenate(allT).tolist())
    lo, hi = allP.min(0) - .15, allP.max(0) + .15
    for i in np.where(((bodyP > lo) & (bodyP < hi)).all(1))[0]:
        if bvh.ray_cast(Vector(bodyP[i]) + Vector(nrm[i]) * .001, Vector(nrm[i]), .16)[0] is not None: cover[i] = True
w[cover] = 0
def vcol(o):
    me = o.data; n = len(me.vertices); col = np.ones((n, 4), 'f'); ca = me.color_attributes[0]
    if ca.domain == 'POINT': ca.data.foreach_get('color', col.ravel())
    else:
        lc = np.empty(len(me.loops) * 4, 'f'); ca.data.foreach_get('color', lc); lv = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', lv); col[lv] = lc.reshape(-1, 4)
    return col
c_ = vcol(body)[:, :3]; lum = c_ @ np.array([.2126, .7152, .0722]); mx = c_.max(1); sat = (mx - c_.min(1)) / (mx + 1e-6)
hz0 = (arm.matrix_world @ arm.data.bones['head'].head_local).z
if WHO == 'fang':
    m_ = np.clip((lum - float(os.environ.get('LUM', .10))) / .04, 0, 1)
    if not AH: m_[bodyP[:, 2] > hz0 - .03] = 1
    else: m_[bodyP[:, 2] > hz0 - .06] = 0
    pass; w *= m_; w[bodyP[:, 2] < 1.02] = 0
else:
    w *= np.clip(((c_[:, 0] - c_[:, 2]) - .06) / .05, 0, 1) * (c_[:, 0] >= c_[:, 1])
vg = body.vertex_groups.new(name='fur'); 
for i in np.where(w > 0)[0]: vg.add([int(i)], float(w[i]), 'REPLACE')
# length group: shorter on the face/head front and hands
head_b = arm.data.bones['head']; hz = (arm.matrix_world @ head_b.head_local).z
ln = np.ones(len(bodyP)); face = (bodyP[:, 2] > hz - .02)
ln[face] = .55
vl = body.vertex_groups.new(name='furlen')
for i in range(len(bodyP)): vl.add([i], float(ln[i] * max(w[i], .05)), 'REPLACE')
print('fur verts', int((w > 0).sum()), 'covered', int(cover.sum()))
# --- materials
GAM = 1.0
def gamma_fix(o, g=2.0):
    for sl in o.material_slots:
        m = sl.material
        if not m or not m.use_nodes or m.get('gfix'): continue
        nt = m.node_tree
        for n in list(nt.nodes):
            if n.type in ('VERTEX_COLOR', 'ATTRIBUTE'):
                for lk in list(n.outputs['Color'].links):
                    gn = nt.nodes.new('ShaderNodeGamma'); gn.inputs['Gamma'].default_value = g; to = lk.to_socket; nt.links.remove(lk); nt.links.new(n.outputs['Color'], gn.inputs['Color']); nt.links.new(gn.outputs['Color'], to)
        m['gfix'] = 1
for o in meshes:
    if not has_vc(o) or o in mane or o in coat: continue
    pass
def vc_name(o): return o.data.color_attributes[0].name
def fur_mat(name, attr, rough=.5, tint=1.0, sat=1.18, hue=.5, gam=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); h = nt.nodes.new('ShaderNodeBsdfPrincipled')
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = attr; a.attribute_type = 'GEOMETRY'
    hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Hue'].default_value = hue; hs.inputs['Saturation'].default_value = sat; hs.inputs['Value'].default_value = tint
    info = nt.nodes.new('ShaderNodeHairInfo'); ramp = nt.nodes.new('ShaderNodeMixRGB'); ramp.blend_type = 'MULTIPLY'; ramp.inputs[0].default_value = 1
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (.5, .5, .5, 1); cr.color_ramp.elements[1].color = (1.15, 1.15, 1.15, 1)
    rnd = nt.nodes.new('ShaderNodeMath'); rnd.operation = 'MULTIPLY_ADD'; rnd.inputs[1].default_value = .26; rnd.inputs[2].default_value = .87
    mix2 = nt.nodes.new('ShaderNodeMixRGB'); mix2.blend_type = 'MULTIPLY'; mix2.inputs[0].default_value = 1
    gn = nt.nodes.new('ShaderNodeGamma'); gn.inputs['Gamma'].default_value = gam; nt.links.new(a.outputs['Color'], gn.inputs['Color']); nt.links.new(gn.outputs['Color'], hs.inputs['Color']); nt.links.new(info.outputs['Intercept'], cr.inputs[0]); nt.links.new(hs.outputs[0], ramp.inputs[1]); nt.links.new(cr.outputs[0], ramp.inputs[2])
    nt.links.new(info.outputs['Random'], rnd.inputs[0]); nt.links.new(ramp.outputs[0], mix2.inputs[1]); nt.links.new(rnd.outputs[0], mix2.inputs[2])
    nt.links.new(mix2.outputs[0], h.inputs['Base Color']); h.inputs['Roughness'].default_value = rough
    try: h.inputs['Sheen Weight'].default_value = .25; h.inputs['Specular IOR Level'].default_value = .25
    except Exception as e: print('fm', e)
    nt.links.new(h.outputs[0], out.inputs['Surface']); return m
# skin under the fur: vertex colour, soft
sm = body.material_slots[0].material; nt = sm.node_tree; bs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
bs.inputs['Roughness'].default_value = .78
if WHO == 'fang':
    vn = [n for n in nt.nodes if n.type in ('VERTEX_COLOR', 'ATTRIBUTE')]
    if vn:
        bw = nt.nodes.new('ShaderNodeRGBToBW'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .012; mr.inputs['From Max'].default_value = .05; mr.inputs['To Min'].default_value = .34; mr.inputs['To Max'].default_value = .85
        nt.links.new(vn[0].outputs['Color'], bw.inputs[0]); nt.links.new(bw.outputs[0], mr.inputs['Value']); nt.links.new(mr.outputs[0], bs.inputs['Roughness'])
try: bs.inputs['Sheen Weight'].default_value = 0.0
except Exception as e: print('sheen', e)
body.data.materials.append(fur_mat('Fur', vc_name(body), gam=GAM, sat=1.18 if WHO != 'fang' else 1.0))
# --- short fur (particles follow the skinned body)
s = bpy.data.particles.new('FurSet')
def S(**kw):
    for k, v in kw.items():
        try: setattr(s, k, v)
        except Exception as e: print('skip', k, e)
S(type='HAIR', count=int(os.environ.get('FUR', 60000)), hair_step=3, emit_from='FACE', use_emit_random=True, use_even_distribution=True,
  child_type='INTERPOLATED', child_percent=4, rendered_child_count=int(os.environ.get('CHILD', 40)), child_length=1.0, clump_factor=.22, clump_shape=.2,
  roughness_1=.012, roughness_1_size=.4, roughness_2=.05, roughness_endpoint=.02, child_radius=.0055, normal_factor=1.0, tangent_factor=0.0, object_align_factor=(0, 0, -.0022), factor_random=.0006,
  material=len(body.material_slots), root_radius=.9, tip_radius=.12, radius_scale=.002, use_hair_bspline=True, render_step=3, display_step=2)
s.hair_length = float(os.environ.get('FURLEN', .008)); print('hair_length', s.hair_length, s.normal_factor)
ps_mod = body.modifiers.new('Fur', 'PARTICLE_SYSTEM'); ps = ps_mod.particle_system; ps.settings = s
ps.vertex_group_density = 'fur'; ps.vertex_group_length = 'furlen'
# move armature modifier before particles so fur follows the pose
mods = [m.name for m in body.modifiers]; 
with bpy.context.temp_override(object=body, active_object=body):
    bpy.context.view_layer.objects.active = body
    for m in list(body.modifiers):
        if m.type == 'ARMATURE': bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0)
# --- authored head: fur coloured by its own texture
for a in (AH if os.environ.get('HEADFUR') else []):
    me = a.data; img = None
    for sl in a.material_slots:
        for n in sl.material.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image: img = n.image
    if img is None or not me.uv_layers: print('authored head: no texture'); continue
    W_, H_ = img.size; px = np.array(img.pixels[:], 'f').reshape(H_, W_, -1)[:, :, :3]
    uv = np.empty(len(me.loops) * 2, 'f'); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); lv = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', lv)
    xi = np.clip((uv[:, 0] % 1) * W_, 0, W_ - 1).astype(int); yi = np.clip((uv[:, 1] % 1) * H_, 0, H_ - 1).astype(int); lc = px[yi, xi]
    lc = lc ** 2.2
    vcl = np.zeros((len(me.vertices), 3), 'f'); vcl[lv] = lc
    ca = me.color_attributes.new('furcol', 'BYTE_COLOR', 'CORNER'); ca.data.foreach_set('color', np.concatenate([lc, np.ones((len(lc), 1), 'f')], 1).astype('f').ravel())
    lumh = vcl @ np.array([.2126, .7152, .0722]); mxh = vcl.max(1); sath = (mxh - vcl.min(1)) / (mxh + 1e-6)
    wh = np.clip((.42 - sath) / .1, 0, 1) * np.clip((lumh - .012) / .02, 0, 1)
    g1 = a.vertex_groups.new(name='fur')
    for i in np.where(wh > 0)[0]: g1.add([int(i)], float(wh[i]), 'REPLACE')
    a.data.materials.append(fur_mat('HeadFur', 'furcol', sat=1.0))
    s2 = bpy.data.particles.new('HeadFurSet')
    for k, v in dict(type='HAIR', count=30000, hair_step=3, emit_from='FACE', use_emit_random=True, use_even_distribution=True, child_type='INTERPOLATED', child_percent=4, rendered_child_count=36, child_length=1.0,
                     clump_factor=.3, clump_shape=.2, roughness_1=.01, roughness_1_size=.4, roughness_2=.04, roughness_endpoint=.02, child_radius=.005, normal_factor=1.0, object_align_factor=(0, 0, -.002), factor_random=.0006,
                     material=len(a.material_slots), root_radius=.9, tip_radius=.12, radius_scale=.002, use_hair_bspline=True, render_step=3, display_step=2).items():
        try: setattr(s2, k, v)
        except Exception as e: print('skip', k, e)
    s2.hair_length = .006
    pm = a.modifiers.new('Fur', 'PARTICLE_SYSTEM'); pm.particle_system.settings = s2; pm.particle_system.vertex_group_density = 'fur'
    print('authored head fur verts', int((wh > 0).sum()), 'of', len(wh))
# --- mane: every game card becomes a lock of hair strands along the card's own axis
def hair_from_cards(o, name, per_area=70000, minn=8, maxn=90, rad=.0019, spread=.75):
    weld(o, 1e-4); me = o.data; n = len(me.vertices); P = wpts(o)
    col = np.ones((n, 4), 'f')
    ca = me.color_attributes[0]
    if ca.domain == 'POINT': ca.data.foreach_get('color', col.ravel())
    else:
        lc = np.empty(len(me.loops) * 4, 'f'); ca.data.foreach_get('color', lc); lv = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', lv); col[lv] = lc.reshape(-1, 4)
    # islands
    par = np.arange(n)
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    ed = np.empty(len(me.edges) * 2, 'i'); me.edges.foreach_get('vertices', ed)
    for a, b in ed.reshape(-1, 2):
        ra, rb = find(a), find(b)
        if ra != rb: par[ra] = rb
    roots = np.array([find(i) for i in range(n)]); ids = np.unique(roots)
    skin_tr = cKDTree(bodyP)
    strands, scol = [], []
    for r in ids:
        idx = np.where(roots == r)[0]
        if len(idx) < 3: continue
        Q = P[idx]; d, _ = skin_tr.query(Q); base = Q[d <= d.min() + .012].mean(0)
        far = Q[np.argmax(((Q - base) ** 2).sum(1))]; ax = far - base; L = np.linalg.norm(ax)
        if L < .01: continue
        ax /= L; t = (Q - base) @ ax; K = 7; cen = []; wid = []
        for k in range(K):
            lo, hi = L * k / K, L * (k + 1) / K; sel = (t >= lo - 1e-6) & (t <= hi + 1e-6)
            if sel.sum() == 0: cen.append(cen[-1] if cen else base); wid.append(wid[-1] * .6 if wid else .01); continue
            c = Q[sel].mean(0); cen.append(c); wid.append(np.sqrt(((Q[sel] - c) ** 2).sum(1).mean()))
        cen = np.array([base] + cen[1:] + [far]); wid = np.array([wid[0]] + wid[1:] + [0.002])
        # frame
        u = np.cross(ax, [0, 0, 1.0]); u = u / (np.linalg.norm(u) + 1e-9); v = np.cross(ax, u)
        cnt = int(np.clip(per_area * L * wid[:3].mean(), minn, maxn)); c0 = col[idx].mean(0)[:3]
        for j in range(cnt):
            a = rng.uniform(0, 2 * np.pi); rr = np.sqrt(rng.uniform()) * spread; ph = rng.uniform(0, 6.28); cur = rng.uniform(.0, .006); ll = rng.uniform(.82, 1.08)
            pts = []
            for k in range(len(cen)):
                s_ = k / (len(cen) - 1); off = (u * np.cos(a) + v * np.sin(a)) * rr * wid[k] * 1.9 + (u * np.cos(ph + s_ * 3) + v * np.sin(ph + s_ * 3)) * cur * s_
                pts.append(base + (cen[k] - base) * ll + off)
            strands.append(np.array(pts)); scol.append(c0 * rng.uniform(.82, 1.15))
    npts = len(strands[0]); cv = bpy.data.hair_curves.new(name); cv.add_curves([npts] * len(strands))
    Minv = np.array(arm.matrix_world.inverted()); allp = np.concatenate(strands); 
    cv.attributes['position'].data.foreach_set('vector', allp.astype('f').ravel())
    ra = cv.attributes.new('radius', 'FLOAT', 'POINT'); prof = np.linspace(1, .15, npts) * rad; ra.data.foreach_set('value', np.tile(prof, len(strands)).astype('f'))
    c = cv.attributes.new('hcol', 'FLOAT_COLOR', 'CURVE'); c.data.foreach_set('color', np.concatenate([np.array(scol), np.ones((len(scol), 1))], 1).astype('f').ravel())
    ob = bpy.data.objects.new(name, cv); sc.collection.objects.link(ob)
    ob.parent = o.parent; ob.parent_type = o.parent_type; ob.parent_bone = o.parent_bone
    bpy.context.view_layer.update(); from mathutils import Matrix; ob.matrix_world = Matrix.Identity(4); bpy.context.view_layer.update()
    ob.data.materials.append(fur_mat(name + 'Mat', 'hcol', rough=.42, tint=1.0, gam=GAM, sat=1.18 if WHO != 'fang' else 1.0))
    o.hide_render = True; o.hide_viewport = True
    print(name, 'cards', len(ids), 'strands', len(strands)); return ob
for i, o in enumerate(mane): hair_from_cards(o, 'Hair_' + re.sub(r'[^A-Za-z]', '', o.name)[:14] + str(i))
bpy.ops.wm.save_as_mainfile(filepath=dst)
print('saved', dst)
