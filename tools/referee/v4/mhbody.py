"""MakeHuman CC0 base mesh -> heavy man body (numpy). load() returns verts (m, z-up), faces (body group only), uv, groups."""
import numpy as np, os
D = os.path.dirname(os.path.abspath(__file__))
def load_obj():
    V, VT, F, FT, G = [], [], [], [], []; g = None
    for l in open(f'{D}/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f '):
            p = [x.split('/') for x in l.split()[1:]]; F.append([int(a[0]) - 1 for a in p]); FT.append([int(a[1]) - 1 for a in p] if len(p[0]) > 1 and p[0][1] else None); G.append(g)
    return np.array(V), np.array(VT), F, FT, G
def target(name):
    d = {}
    for l in open(f'{D}/{name}.target'):
        if l[0] in '#\n': continue
        a = l.split(); d[int(a[0])] = [float(x) for x in a[1:4]]
    return d
def body(muscle=.6, weight=.85):
    V, VT, F, FT, G = load_obj(); V = V.copy()
    # MakeHuman macro blending (male, young): muscle/weight 0.5 = average, 1 = max
    wm = np.clip((muscle - .5) / .5, 0, 1.6); ww = np.clip((weight - .5) / .5, 0, 1.6)   # >1 extrapolates past MakeHuman's max
    for i, d in target('caucasian-male-young').items(): V[i] += np.array(d)      # gender + age shape
    for m, fm in (('averagemuscle', 1 - wm), ('maxmuscle', wm)):
        for w, fw in (('averageweight', 1 - ww), ('maxweight', ww)):
            f = fm * fw
            if f <= 0: continue
            for i, d in target(f'universal-male-young-{m}-{w}').items(): V[i] += f * np.array(d)
    return V, VT, F, FT, G
