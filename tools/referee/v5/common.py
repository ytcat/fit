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
