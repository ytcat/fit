"""Shared: open a stage .blend and get body verts, MakeHuman joints and game-bone weights in Blender space."""
import bpy, numpy as np, os
import rig4
D = os.path.dirname(os.path.abspath(__file__))
def tob(Q): return np.stack([Q[..., 0], -Q[..., 2], Q[..., 1]], -1) * .1
def body_data(blend_dir):
    ob = bpy.data.objects['body']; me = ob.data
    P = np.array([v.co[:] for v in me.vertices]); mhi = np.zeros(len(P), np.int32); me.attributes['mhi'].data.foreach_get('value', mhi)
    Vmh = np.load(os.path.join(blend_dir, 'body_mh.npy')); off = (P - tob(Vmh[mhi])).mean(0)
    J = {k: tob(v) + off for k, v in rig4.joints(Vmh).items()}
    jp = lambda b, e: J[rig4.SK['bones'][b][e]]
    Wf = rig4.weights(len(Vmh))
    sw = lambda n: n[:-1] + ('R' if n[-1] == 'L' else 'L') if n[-1] in 'LR' and n not in ('hips', 'head') else n
    W = {sw(k): v[mhi] for k, v in Wf.items()}
    names = list(W); dom = np.array(names)[np.stack([W[n] for n in names], 1).argmax(1)]
    return ob, P, J, jp, W, dom


def hide_nodes(nt, base, dark, E):
    """Rhino hide from shader nodes (object coordinates): warped Voronoi cracks + wave wrinkles. Returns (colour socket, height socket)."""
    N = nt.nodes.new; Lk = nt.links.new
    tc = N('ShaderNodeTexCoord'); nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 7; nz.inputs['Detail'].default_value = 5
    Lk(tc.outputs['Object'], nz.inputs['Vector'])
    sc_ = N('ShaderNodeVectorMath'); sc_.operation = 'SCALE'; sc_.inputs['Scale'].default_value = E('HIDEWARP', .035); Lk(nz.outputs['Color'], sc_.inputs[0])
    ad = N('ShaderNodeVectorMath'); ad.operation = 'ADD'; Lk(tc.outputs['Object'], ad.inputs[0]); Lk(sc_.outputs[0], ad.inputs[1])
    def crack(scale, w0):
        v = N('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = scale; Lk(ad.outputs[0], v.inputs['Vector'])
        m = N('ShaderNodeMapRange'); m.interpolation_type = 'SMOOTHSTEP'; m.inputs['From Min'].default_value = 0; m.inputs['From Max'].default_value = w0
        m.inputs['To Min'].default_value = 1; m.inputs['To Max'].default_value = 0; Lk(v.outputs['Distance'], m.inputs['Value']); return m.outputs['Result']
    c1 = crack(E('HIDE1', 38), E('HIDEW1', .045)); c2 = crack(E('HIDE2', 75), E('HIDEW2', .09))
    wv = N('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = E('HIDEWV', 16); wv.inputs['Distortion'].default_value = 7; wv.inputs['Detail'].default_value = 3
    wv.bands_direction = 'Z'; Lk(ad.outputs[0], wv.inputs['Vector'])
    def mth(op, a_, b_):
        m = N('ShaderNodeMath'); m.operation = op
        for i, x_ in enumerate((a_, b_)):
            if isinstance(x_, (int, float)): m.inputs[i].default_value = x_
            else: Lk(x_, m.inputs[i])
        return m.outputs[0]
    dent = mth('ADD', mth('ADD', mth('MULTIPLY', c1, E('HIDEA1', .42)), mth('MULTIPLY', c2, E('HIDEA2', .22))), mth('MULTIPLY', wv.outputs['Fac'], E('HIDEA3', .12)))
    hgt = mth('SUBTRACT', 1.0, dent)
    big = N('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 3; big.inputs['Detail'].default_value = 2; Lk(tc.outputs['Object'], big.inputs['Vector'])
    ramp = N('ShaderNodeMix'); ramp.data_type = 'RGBA'; ramp.inputs['A'].default_value = (*dark, 1); ramp.inputs['B'].default_value = (*base, 1); Lk(hgt, ramp.inputs['Factor'])
    tone = N('ShaderNodeMix'); tone.data_type = 'RGBA'; tone.blend_type = 'MULTIPLY'; tone.inputs['Factor'].default_value = 1; Lk(ramp.outputs['Result'], tone.inputs['A'])
    tv = N('ShaderNodeMapRange'); tv.inputs['To Min'].default_value = .80; tv.inputs['To Max'].default_value = 1.12; Lk(big.outputs['Fac'], tv.inputs['Value'])
    Lk(tv.outputs['Result'], tone.inputs['B'])
    return tone.outputs['Result'], hgt
