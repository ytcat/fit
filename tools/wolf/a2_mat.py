"""Wolf stage A2 (Blender): one node material for the sculpt. Fur, tank cloth, brown leather, black leather and gold are shader
node networks mixed by the stage-A1 masks; the sculpt's own picture is kept only on the face. Saves out/a2.blend."""
import bpy, os, sys
A = sys.argv[sys.argv.index('--') + 1:]
IN, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
E3 = lambda k, d: tuple(float(a) for a in os.environ.get(k, ','.join(map(str, d))).split(','))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(IN))
ob = bpy.data.objects['wolf']; me = ob.data
onrm = []
mt = bpy.data.materials.new('wolf'); mt.use_nodes = True; nt = mt.node_tree; N = nt.nodes.new; Lk = nt.links.new
bsdf = nt.nodes['Principled BSDF']
def val(x): return x
def math(op, a, b=None, c=None):
    m = N('ShaderNodeMath'); m.operation = op
    for i, q in enumerate((a, b, c)):
        if q is None: continue
        if isinstance(q, (int, float)): m.inputs[i].default_value = q
        else: Lk(q, m.inputs[i])
    return m.outputs[0]
def mix(f, a, b, kind='RGBA', blend='MIX'):
    m = N('ShaderNodeMix'); m.data_type = kind; m.blend_type = blend
    ia, ib = ('A', 'B')
    sa = [s for s in m.inputs if s.name == 'A' and s.enabled][0] if False else None
    idx = {'RGBA': (6, 7), 'FLOAT': (2, 3)}[kind]
    for sock, q in ((m.inputs[0], f), (m.inputs[idx[0]], a), (m.inputs[idx[1]], b)):
        if isinstance(q, (int, float)): sock.default_value = q
        elif isinstance(q, tuple): sock.default_value = (*q, 1) if len(q) == 3 else q
        else: Lk(q, sock)
    return m.outputs[{'RGBA': 2, 'FLOAT': 0}[kind]]
def attr(n):
    a = N('ShaderNodeAttribute'); a.attribute_name = n; a.attribute_type = 'GEOMETRY'; return a.outputs['Fac']
def step(x, lo=.42, hi=.58):
    m = N('ShaderNodeMapRange'); m.interpolation_type = 'SMOOTHSTEP'; m.inputs['From Min'].default_value = lo; m.inputs['From Max'].default_value = hi; Lk(x, m.inputs['Value']); return m.outputs['Result']
tc = N('ShaderNodeTexCoord'); OBJ = tc.outputs['Object']
def noise(scale, detail=4, vec=None, rough=.6, sc3=None):
    n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
    v = vec or OBJ
    if sc3:
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = sc3; Lk(v, mp.inputs['Vector']); v = mp.outputs['Vector']
    Lk(v, n.inputs['Vector']); return n
def voro(scale, feature='F1', vec=None):
    n = N('ShaderNodeTexVoronoi'); n.feature = feature; n.inputs['Scale'].default_value = scale; Lk(vec or OBJ, n.inputs['Vector']); return n
geo = N('ShaderNodeNewGeometry'); point = geo.outputs['Pointiness']
ridge = step(point, E('RIDGE0', .47), E('RIDGE1', .56))                      # 1 on ridges, 0 in creases
# ---- fur: strands = noise stretched along the body (down the trunk and limbs), clumps = coarse noise
FUR_D = E3('FURD', (.018, .018, .021)); FUR_L = E3('FURL', (.075, .074, .082))
warp = noise(6, 3); wv = N('ShaderNodeVectorMath'); wv.operation = 'SCALE'; wv.inputs['Scale'].default_value = .05; Lk(warp.outputs['Color'], wv.inputs[0])
wa = N('ShaderNodeVectorMath'); wa.operation = 'ADD'; Lk(OBJ, wa.inputs[0]); Lk(wv.outputs[0], wa.inputs[1])
strand = noise(1, 3, wa.outputs[0], .7, (E('FURX', 260), E('FURX', 260), E('FURZ', 14)))
clump = noise(E('CLUMP', 22), 3, wa.outputs[0])
sf = math('ADD', math('MULTIPLY', strand.outputs['Fac'], .7), math('MULTIPLY', clump.outputs['Fac'], .3))
sfc = step(sf, E('FUR0', .36), E('FUR1', .66))
fur_col = mix(sfc, FUR_D, FUR_L)
fur_col = mix(math('MULTIPLY', ridge, E('FURTIP', .35)), fur_col, tuple(c * 1.5 for c in FUR_L))   # lighter tips on the tufts
fur_h = sf
fur_col = mix(math('MULTIPLY', attr('m_head'), E('HEADLIFT', .55)), fur_col, tuple(c * E('HEADTONE', 1.25) for c in FUR_L))   # head fur toned to the face picture
# ---- the sculpt's picture on the face only (front of the head), toned to the fur
fimg = N('ShaderNodeTexImage'); fimg.image = bpy.data.images.load(os.path.abspath('out/face_ref.png')); fimg.extension = 'EXTEND'
fuv = N('ShaderNodeUVMap'); fuv.uv_map = 'proj'; Lk(fuv.outputs['UV'], fimg.inputs['Vector'])
hsv = N('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = E('FACESAT', .9); hsv.inputs['Value'].default_value = E('FACEVAL', 1.0); Lk(fimg.outputs['Color'], hsv.inputs['Color'])
facem = step(attr('m_face'), E('FM0', .25), E('FM1', .75))
fur_col = mix(math('MULTIPLY', facem, E('FACEMIX', 1.0)), fur_col, hsv.outputs['Color'])
fur_h = mix(facem, fur_h, math('MULTIPLY', fur_h, E('FACEBUMP', .35)), 'FLOAT')
# ---- tank: black cotton, fine vertical rib
rib = N('ShaderNodeTexWave'); rib.bands_direction = 'X'; rib.inputs['Scale'].default_value = E('RIB', 190); rib.inputs['Distortion'].default_value = .6; Lk(OBJ, rib.inputs['Vector'])
tank_col = mix(noise(40, 2).outputs['Fac'], (.010, .010, .011), (.020, .020, .022))
# ---- leather (brown trousers; black belt and gloves): grain = Voronoi cells, wear lighter on ridges, darker in creases
grain = voro(E('GRAIN', 420), 'DISTANCE_TO_EDGE'); gh = step(grain.outputs['Distance'], 0, .12)
blot = noise(9, 4).outputs['Fac']
LB = E3('LEATHER', (.105, .034, .024)); LD = E3('LEATHERD', (.035, .011, .008)); LH = E3('LEATHERH', (.20, .075, .05))
le = mix(blot, LD, LB); le = mix(math('MULTIPLY', ridge, E('WEAR', .55)), le, LH); le = mix(math('MULTIPLY', math('SUBTRACT', 1, gh), .25), le, LD)
bl = mix(blot, (.006, .006, .007), (.016, .016, .018)); bl = mix(math('MULTIPLY', ridge, .35), bl, (.05, .05, .055))
# ---- gold where the sculpt's picture shows the chain
goldm = math('MULTIPLY', attr('m_chain'), 0.0)                              # the chain is a real mesh (stage B2)
# ---- mix by the masks
mt_ = step(attr('m_tank')); ml = step(attr('m_trs')); mb = step(attr('m_belt')); mg = step(attr('m_glove'))
col = mix(mt_, fur_col, tank_col); col = mix(ml, col, le); col = mix(mb, col, bl); col = mix(mg, col, bl); col = mix(goldm, col, E3('GOLD', (.83, .52, .14)))
Lk(col, bsdf.inputs['Base Color'])
rl = mix(ridge, E('LR0', .55), E('LR1', .34), 'FLOAT')                        # leather: shinier on worn ridges
rough = mix(mt_, E('FURR', .82), .9, 'FLOAT'); rough = mix(ml, rough, rl, 'FLOAT'); rough = mix(mb, rough, .42, 'FLOAT'); rough = mix(mg, rough, .45, 'FLOAT'); rough = mix(goldm, rough, .3, 'FLOAT')
Lk(rough, bsdf.inputs['Roughness']); Lk(goldm, bsdf.inputs['Metallic'])
leath = math('MAXIMUM', math('MAXIMUM', ml, mb), mg)
hgt = mix(mt_, math('MULTIPLY', fur_h, E('FURB', 1.0)), math('MULTIPLY', rib.outputs['Fac'], .15), 'FLOAT'); hgt = mix(leath, hgt, math('MULTIPLY', gh, E('GRAINB', .25)), 'FLOAT')
bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = E('BUMP', .6); bp.inputs['Distance'].default_value = .003; Lk(hgt, bp.inputs['Height'])
if onrm:
    ni = N('ShaderNodeTexImage'); ni.image = onrm[0]; nm = N('ShaderNodeNormalMap'); Lk(ni.outputs['Color'], nm.inputs['Color']); nm.inputs['Strength'].default_value = E('ONRM', .0)
    if E('ONRM', .0) > 0: Lk(nm.outputs['Normal'], bp.inputs['Normal'])
Lk(bp.outputs['Normal'], bsdf.inputs['Normal'])
me.materials.clear(); me.materials.append(mt)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT)
