"""Stage 8 (Blender): fur colours as a colour attribute (tan, paler inside the legs, cream throat, tail with a white underside),
fur and hoof materials, body parts hidden under the clothes removed (Hazel_Body keeps the lower legs, hands and neck), the
untouched stage-1 MakeHuman body added as hidden Hazel_Base with its MakeHuman vertex groups, names checked, triangle counts."""
import bpy, bmesh, os, sys, math, json, numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import body_data
import rig4
A = sys.argv[sys.argv.index('--') + 1:]
IN, BODY, OUT = A[0], A[1], A[2]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
body, P, J, jp, W, dom = body_data(os.path.dirname(os.path.abspath(IN)))
L = dict(np.load(os.path.splitext(os.path.abspath(IN))[0] + '_lvl.npz')); ZN, HEM = float(L['zn']), float(L['hem'])
sc = bpy.context.scene
def activate(o):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def srgb(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
TAN, PALE, CREAM, WHITE = srgb('#c0804a'), srgb('#e2c49e'), srgb('#f1e4cc'), srgb('#fbf8f2')
ss = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
def paint(o, cols):
    me = o.data
    at = me.color_attributes.get('fur') or me.color_attributes.new('fur', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', np.c_[cols, np.ones(len(cols))].ravel())
# ---------------- body: remove what the clothes hide
bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
mhi = np.zeros(len(bm.verts), np.int32); body.data.attributes['mhi'].data.foreach_get('value', mhi)
WR = [Vector(jp('wrist.' + k, 'head')) for k in 'LR']
def keep(f):
    c = f.calc_center_median()
    if c.z < HEM + E('LEGUP', .06): return True                      # lower legs
    if c.z > ZN - E('NECKDOWN', .025) and abs(c.x) < .1: return True    # neck under the collar and up
    if min((c - WR[0]).length, (c - WR[1]).length) < E('WRISTKEEP', .09): return True   # forearm inside the cuff
    return all(mhi[v.index] < 0 for v in f.verts) and c.z > .6        # modelled hands
bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f)], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(body.data); bm.free()
body.name = 'Hazel_Body'; body.data.name = 'Hazel_Body'
BP = np.array([v.co[:] for v in body.data.vertices])
# legs: paler on the inner side and the back of the shin; neck: cream front
col = np.tile(TAN, (len(BP), 1))
for s in (1, -1):
    m = (np.sign(BP[:, 0]) == s) & (BP[:, 2] < .7); cx = jp('lowerleg01.' + ('L' if s > 0 else 'R'), 'head')[0]
    inner = ss(.004, .016, (cx - BP[:, 0]) * s); back = ss(.006, .022, BP[:, 1] - (jp('foot.L', 'head')[1] + .01))
    k = np.clip(inner * .8, 0, 1) * m; col = col * (1 - k[:, None]) + PALE * k[:, None]
BN = np.zeros(len(BP) * 3); body.data.vertices.foreach_get('normal', BN); BN = BN.reshape(-1, 3)
wob = lambda p: .5 * np.sin(p[:, 2] * 95 + p[:, 0] * 40) + .3 * np.sin(p[:, 2] * 210 + 1.3) + .2 * np.sin(p[:, 0] * 160 + p[:, 2] * 60)
k = ss(-.6, -.82, BN[:, 1] + .08 * wob(BP)) * (BP[:, 2] > ZN - .05); col = col * (1 - k[:, None]) + CREAM * k[:, None]      # cream down the throat only
paint(body, col)
tl = bpy.data.objects['Hazel_Tail']; TP = np.array([v.co[:] for v in tl.data.vertices])
TN = np.zeros(len(TP) * 3); tl.data.vertices.foreach_get('normal', TN); TN = TN.reshape(-1, 3)
u_ = (TP[:, 1] - TP[:, 1].min()) / np.ptp(TP[:, 1])
k = np.maximum(ss(.15, -.3, TN[:, 2]), ss(.8, .97, u_) * ss(.55, .1, TN[:, 2]))     # white underneath and under the tip, tan on top
paint(tl, TAN * (1 - k[:, None]) + WHITE * k[:, None])
# ---------------- materials: fur (colour attribute, a darker fleck noise, fine bump), hoof
def fur_material(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes):
        if n.type not in ('BSDF_PRINCIPLED', 'OUTPUT_MATERIAL'): nt.nodes.remove(n)
    b = nt.nodes['Principled BSDF']; at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'fur'; at.attribute_type = 'GEOMETRY'
    tc_ = nt.nodes.new('ShaderNodeTexCoord')
    def noise(scale3, detail, rough=.6):
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale3; nt.links.new(tc_.outputs['Object'], mp.inputs['Vector'])
        nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Detail'].default_value = detail; nz.inputs['Roughness'].default_value = rough; nz.inputs['Scale'].default_value = 1
        nt.links.new(mp.outputs['Vector'], nz.inputs['Vector']); return nz
    # strands: noise stretched down the body; clumps: a coarse noise; together they shade the colour and the bump
    st = noise((E('FURX', 420),) * 2 + (E('FURZ', 40),), 4); cl = noise((60, 60, 60), 3)
    mm = nt.nodes.new('ShaderNodeMath'); mm.operation = 'MULTIPLY_ADD'; mm.inputs[1].default_value = .85
    m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; m2.inputs[1].default_value = .12; nt.links.new(cl.outputs['Fac'], m2.inputs[0])
    nt.links.new(st.outputs['Fac'], mm.inputs[0]); nt.links.new(m2.outputs[0], mm.inputs[2])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .72
    mr.inputs['To Min'].default_value = .88; mr.inputs['To Max'].default_value = 1.08; nt.links.new(mm.outputs[0], mr.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
    nt.links.new(at.outputs['Color'], mx.inputs['A']); nt.links.new(mr.outputs['Result'], mx.inputs['B']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = E('FURBUMP', .4); bp.inputs['Distance'].default_value = .0015
    nt.links.new(mm.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .92; b.inputs['Specular IOR Level'].default_value = .2
    b.inputs['Sheen Weight'].default_value = .35; b.inputs['Sheen Roughness'].default_value = .5
    return m
fur = fur_material('fur')
hoof = bpy.data.materials.get('hoof'); hoof.use_nodes = True; hb = hoof.node_tree.nodes['Principled BSDF']
hb.inputs['Base Color'].default_value = (.040, .038, .038, 1); hb.inputs['Roughness'].default_value = .62; hb.inputs['Coat Weight'].default_value = 0
for o in (body, tl, bpy.data.objects['Hazel_Head']):
    if fur.name not in o.data.materials: o.data.materials.append(fur)
# ---------------- Hazel_Base: the stage-1 body, untouched, with the MakeHuman vertex groups (weights per MakeHuman bone)
with bpy.data.libraries.load(os.path.abspath(BODY)) as (df, dt): dt.objects = ['body']
base = dt.objects[0]; base.name = 'Hazel_Base'; base.data.name = 'Hazel_Base'; sc.collection.objects.link(base)
bmhi = np.zeros(len(base.data.vertices), np.int32); base.data.attributes['mhi'].data.foreach_get('value', bmhi); inv = {int(m): i for i, m in enumerate(bmhi)}
for bone, lst in rig4.WT.items():
    g = base.vertex_groups.new(name=bone)
    for i, w in lst:
        j = inv.get(int(i))
        if j is not None and w > 1e-4: g.add([j], float(w), 'REPLACE')
base.hide_set(True); base.hide_render = True; base.hide_viewport = True
# ---------------- fur cards: short fur everywhere furred, rougher tufts on the crown, cheeks, throat, hocks, fetlocks and tail
import fur
from scipy.spatial import cKDTree
hd = bpy.data.objects['Hazel_Head']; HCOL = np.zeros(len(hd.data.vertices) * 4); hd.data.color_attributes['fur'].data.foreach_get('color', HCOL)
HCOL = HCOL.reshape(-1, 4)[:, :3]; HV = np.array([v.co[:] for v in hd.data.vertices]); SPOTP = HV[(HCOL.min(1) > .8) & (HV[:, 2] > float(L['chz']) - .07)]
EYC = L['eyes']; NOSEP = L['nosep']; CHZ_, CR_, ER_ = float(L['chz']), float(L['cr']), float(L['er'])
def away(c, k=.35):
    d = c - NOSEP; d[:, 2] -= .03; d /= np.linalg.norm(d, axis=1)[:, None]; return d + [0, 0, -k]
def head_rule(c, n, mi):
    x_, y_, z_ = c.T; ne = len(c); dens = np.full(ne, E('DHEAD', 9000.)); ln = np.full(ne, .008); lift = np.full(ne, 10.); flow = away(c)
    sk = L['skull']; ell = np.sqrt((x_ / sk[0]) ** 2 + ((y_ - sk[3]) / sk[1]) ** 2 + ((z_ - sk[4]) / sk[2]) ** 2)
    ear = (ell > 1.12) & (z_ > EYC[0][2] + .0) & (y_ > -.14)
    crown = (z_ > CR_ - .05) & ~ear; cheek = (np.abs(x_) > .055) & (z_ < EYC[0][2] - .01) & (z_ > CHZ_) & (y_ > EYC[0][1] - .03)
    neck = z_ < CHZ_ + .01; throat = neck & (n[:, 1] < -.4)
    dens[crown] = 16000; ln[crown] = .016; lift[crown] = 24
    dens[cheek] = 14000; ln[cheek] = .011; lift[cheek] = 16; flow[cheek] = np.c_[np.sign(x_[cheek]) * .6, np.full(cheek.sum(), .5), np.full(cheek.sum(), -.6)]
    back = (y_ > EYC[0][1] + .07) & ~ear & ~neck; flow[back] = [0, .35, -1]; lift[back] = 8      # combed down the back of the head
    dens[neck] = 16000; ln[neck] = .013; lift[neck] = 16; flow[neck] = [0, .15, -1]
    if len(SPOTP): dens[cKDTree(SPOTP).query(c)[0] < .008] = 0                     # the white spots stay clear of tufts
    dens[throat] = 13000; ln[throat] = .014; lift[throat] = 20
    root = ear & (ell < 1.3) & (n[:, 1] < -.3); dens[ear] = 0; dens[root] = 20000; ln[root] = .02; lift[root] = 40; flow[root] = [0, 0, 1]
    near_eye = np.min([np.linalg.norm(c - e, axis=1) for e in EYC], 0) < ER_ * 1.35
    dens[near_eye | (mi == 1) | ((y_ < NOSEP[1] + .04) & (z_ < NOSEP[2] + .015))] = 0
    return dens, ln, lift, flow
ZC_ = float(L['zc'])
HORN = np.array([p.center[:] for p in body.data.polygons if p.material_index == 1 and p.center.z > .5])
def body_rule(c, n, mi):
    x_, y_, z_ = c.T; ne = len(c); dens = np.zeros(ne); ln = np.full(ne, .011); lift = np.full(ne, 12.); flow = np.tile([0, 0, -1.], (ne, 1))
    leg = z_ < HEM + .02; dens[leg] = E('DLEG', 9000)
    hock = leg & (z_ > ZC_ - .01) & (z_ < ZC_ + .08) & (n[:, 1] > .35); dens[hock] = 14000; ln[hock] = .015; lift[hock] = 22
    fet = leg & (z_ < ZC_ - .055) & (n[:, 1] > .2); dens[fet] = 20000; ln[fet] = .017; lift[fet] = 30; flow[fet] = [0, .6, -1]
    for s_, k_ in ((1, 'handL'), (-1, 'handR')):
        w_, Aa = L[k_][0], L[k_][1]; h = (np.sign(x_) == s_) & (np.linalg.norm(c - w_, axis=1) < .16) & (z_ > .55) & (mi == 0) & ((c - w_) @ Aa > -.01)
        dens[h] = 12000; ln[h] = .006; lift[h] = 10; flow[h] = Aa
        rim = h & (cKDTree(HORN).query(c)[0] < .009) if len(HORN) else h & False; dens[rim] = 40000; ln[rim] = .007; lift[rim] = 25   # a fur fringe at the horn
    return dens, ln, lift, flow
def tail_rule(c, n, mi):
    ne = len(c); fl = np.tile([0, 1, .35], (ne, 1)).astype(float)
    return np.full(ne, E('DTAIL', 22000.)), np.full(ne, .018), np.full(ne, 18.), fl
parts = [p for p in (fur.cards(hd, head_rule, 1), fur.cards(body, body_rule, 2), fur.cards(tl, tail_rule, 3)) if p is not None]
fo = fur.build(parts, os.path.join(os.path.dirname(os.path.abspath(OUT)), 'tex', 'tuft.png')); print('fur cards', sum(len(p[0]) // 4 for p in parts))
# ---------------- checks
need = ['Hazel_Body', 'Hazel_Head', 'Hazel_Eyes', 'Hazel_Dress', 'Hazel_Cardigan', 'Hazel_Apron', 'Hazel_Towel', 'Hazel_Hooves', 'Hazel_Tail', 'Hazel_Bag', 'Hazel_Fruit', 'Hazel_Key', 'Hazel_Fur', 'Hazel_Base']
print('missing', [n for n in need if n not in bpy.data.objects])
tot = 0; counts = {}
for o in sc.objects:
    if o.type == 'MESH':
        o.data.calc_loop_triangles(); n = len(o.data.loop_triangles); counts[o.name] = n
        if o.name != 'Hazel_Base': tot += n
print('tris', json.dumps(counts), 'total visible', tot)
json.dump(counts, open(os.path.splitext(OUT)[0] + '_tris.json', 'w'), indent=1)
for o in list(sc.objects):
    if o.type == 'MESH' and o.name not in need: print('extra object', o.name)
np.savez(os.path.splitext(OUT)[0] + '_lvl.npz', **L)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT)
