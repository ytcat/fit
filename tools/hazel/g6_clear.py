"""Clearance check of the game model in motion: g6_clear.py -- hazel_game.blend [clip ...]
Per frame: legs through the skirt (a leg vertex LEGTOL or more outside the skirt, seen from the body axis at its height), bag, pear and hands
inside the dress, apron or towel (nearest cloth point, behind its normal), elbows and hands through the cardigan body.
Prints the worst frames and totals per clip; env FRAMES 'a:b:step' (default all), DEEP (inside depth, m, default .004)."""
import bpy, sys, os, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.open_mainfile(filepath=A[0]); E = lambda k, d: os.environ.get(k, d)
sc = bpy.context.scene; arm = [o for o in sc.objects if o.type == 'ARMATURE'][0]; ad = arm.animation_data
for t in ad.nla_tracks: t.mute = True
DEEP = float(E('DEEP', .004))
def wmask(o, names, th=.5):
    ix = {g.index for g in o.vertex_groups if g.name in names}; m = np.zeros(len(o.data.vertices), bool)
    for v in o.data.vertices: m[v.index] = sum(x.weight for x in v.groups if x.group in ix) > th
    return m
body = bpy.data.objects['Hazel_Body']
LEG = wmask(body, {f'{b}.{s}' for b in ('UpLeg', 'LowLeg') for s in 'LR'})
HAND = wmask(body, {f'{b}.{s}' for b in ('Hand', 'Fingers1', 'Fingers2', 'Fingers3', 'Thumb1', 'Thumb2') for s in 'LR'})
ARMS = wmask(body, {f'{b}.{s}' for b in ('UpperArm', 'Forearm') for s in 'LR'}, .3)
def ev(o):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); M = o.matrix_world
    P = np.array([M @ v.co for v in me.vertices]); F = [tuple(p.vertices) for p in me.polygons]; e.to_mesh_clear(); return P, F
def tree(names):
    P, F = [], []; n = 0
    for nm in names:
        p, f = ev(bpy.data.objects[nm]); P.append(p); F += [tuple(i + n for i in x) for x in f]; n += len(p)
    P = np.concatenate(P); return BVHTree.FromPolygons([Vector(x) for x in P], F), P
def inside(T, P, reach=.05):
    c = 0; dmax = 0.
    for p in P:
        q, nrm, _, d = T.find_nearest(Vector(p), reach)
        if q is not None and (Vector(p) - q).dot(nrm) < -DEEP: c += 1; dmax = max(dmax, d)
    return c, dmax
def crossed(T, P, axis):
    c = 0
    for p in P:
        a = Vector((axis[0], axis[1], p[2])); dv = Vector(p) - a; L = dv.length
        if L > 1e-4 and T.ray_cast(a, dv / L, L - float(E('LEGTOL', .01)))[0] is not None:
            c += 1
            if E('DUMP', '0') == '1': print('     out', np.round(p, 3))
    return c
clips = A[1:] or ['Walk_Cycle', 'Move_Lady_Tug', 'Move_Lady_Startle', 'Move_Lady_Offer', 'Move_Lady_Reach_After']
for cn in clips:
    ac = bpy.data.actions[cn]; ad.action = ac
    if hasattr(ad, 'action_slot') and len(ac.slots): ad.action_slot = ac.slots[0]
    f0, f1 = (int(round(x)) for x in ac.frame_range); a_, b_, s_ = (E('FRAMES', f'{f0}:{f1}:1') + '::').split(':')[:3]
    rows = []
    for f in range(int(a_ or f0), int(b_ or f1) + 1, int(s_ or 1)):
        sc.frame_set(f); bpy.context.view_layer.update()
        hp = arm.matrix_world @ arm.pose.bones['Hips'].head; BP, _ = ev(body)
        Ts, _ = tree(['Hazel_Dress', 'Hazel_Apron']); Tc, _ = tree(['Hazel_Dress', 'Hazel_Apron', 'Hazel_Towel']); Tk, _ = tree(['Hazel_Cardigan'])
        leg = crossed(Ts, BP[LEG], hp); bag = inside(Tc, ev(bpy.data.objects['Hazel_Bag'])[0][::3]); pear = inside(Tc, ev(bpy.data.objects['Hazel_Fruit'])[0][::2])
        hnd = inside(Tc, BP[HAND]); slv = crossed(Tk, BP[ARMS][::2], hp) if E('SLEEVE', '0') == '1' else 0
        rows.append((f, leg, bag[0], round(bag[1] * 1000), pear[0], round(pear[1] * 1000), hnd[0], round(hnd[1] * 1000), slv))
    R = np.array(rows); tot = R[:, [1, 2, 4, 6]].sum(0)
    print(f'{cn}: frames {len(R)}  leg-out {tot[0]} (worst {int(R[:, 1].max())} @ {int(R[R[:, 1].argmax(), 0])})  bag-in {tot[1]} (deepest {int(R[:, 3].max())} mm)'
          f'  pear-in {tot[2]} ({int(R[:, 5].max())} mm)  hand-in {tot[3]} ({int(R[:, 7].max())} mm)')
    if E('ROWS', '0') == '1':
        for r in rows: print('  ', r)
