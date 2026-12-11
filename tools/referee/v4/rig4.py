"""MakeHuman skeleton/weights -> game bones. Works on MH vertex indices (full mesh incl. helpers)."""
import json, numpy as np, os
D = os.path.dirname(os.path.abspath(__file__))
SK = json.load(open(f'{D}/default.mhskel')); WT = json.load(open(f'{D}/default_weights.mhw'))['weights']
def joints(V):
    return {k: V[v].mean(0) for k, v in SK['joints'].items()}
def jpos(J, bone, end):  # end 'head' | 'tail'
    return J[SK['bones'][bone][end]]
def game_bone(mh):
    b = mh.split('.')[0]; s = mh.split('.')[1] if '.' in mh else ''
    k = {'L': 'L', 'R': 'R'}.get(s, '')
    if b in ('clavicle', 'shoulder01'): return 'clav' + k
    if b.startswith('upperarm'): return 'upper' + k
    if b.startswith('lowerarm'): return 'fore' + k
    if b in ('wrist',) or b.startswith('metacarpal') or b.startswith('finger'): return 'hand' + k
    if b.startswith('upperleg'): return 'thigh' + k
    if b.startswith('lowerleg'): return 'shin' + k
    if b == 'foot' or b.startswith('toe'): return 'foot' + k
    if b in ('root', 'pelvis', 'spine05', 'spine04'): return 'hips'
    if b.startswith('spine') or b in ('breast', 'special04', 'special05'): return 'spine'
    if b == 'neck01': return 'spine'
    return 'head'
def weights(nv):
    W = {}
    for mh, lst in WT.items():
        g = game_bone(mh)
        a = W.setdefault(g, np.zeros(nv))
        for i, w in lst: a[i] += w
    tot = sum(W.values()); tot[tot == 0] = 1
    return {k: v / tot for k, v in W.items()}
