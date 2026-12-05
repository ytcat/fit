"""procedural furry hands with finger bones + hand bands, shared by all avatars.
make_hands(arm, body, prefix, W, fur, pad, band_rgb, holes) -> (hands_obj, bands_obj); adds bones Fingers1-3 / Thumb1-2 per side
and writes W/hand_axes.json (armature-space curl axis per finger bone)."""
import bpy, bmesh, json, numpy as np
from mathutils import Vector
from skimage import measure
from PIL import Image

A1, A2, A3, A4 = 0.122, 0.158, 0.184, 0.204          # knuckle / joint lines along the hand
FB = [0.0465, 0.0155, -0.0155, -0.0465]                # finger positions across the palm (index first)
FL = [0.96, 1.06, 1.0, 0.84]                         # finger length factors
FR = 0.0158
TH0 = np.array((0.050, 0.046, 0.004)); THD = np.array((0.62, 0.76, 0.18)); THD /= np.linalg.norm(THD); TL1, TL2 = 0.044, 0.036


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def capsule(P, a, b, ra, rb=None):
    rb = ra if rb is None else rb
    ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(P - (a + t[..., None] * ab), axis=-1) - (ra + (rb - ra) * t)


def rbox(P, c, h, r):
    q = np.abs(P - c) - (np.array(h) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r


def parts(P, p0, r0):
    """signed distances of the hand parts in hand space (a along hand, b toward thumb, c toward palm)"""
    palm = rbox(P, np.array((0.072, 0.0, 0.0)), (0.056, 0.064, 0.027), 0.022)
    wrist = capsule(P, np.array(p0), np.array((0.03, 0, 0)), r0, 0.041)
    base = smin(palm, wrist, 0.02)
    fing = np.full(P.shape[:-1], 9.0); claw = np.full(P.shape[:-1], 9.0)
    for b, l in zip(FB, FL):
        tip = A1 + (A4 - A1) * l
        f = capsule(P, np.array((A1 - 0.012, b, -0.002)), np.array((tip, b * 1.04, -0.002)), FR * 1.06, FR * 0.9)
        fing = np.minimum(fing, f)
        claw = np.minimum(claw, capsule(P, np.array((tip + 0.004, b * 1.04, -0.005)), np.array((tip + 0.013, b * 1.04, -0.002)), 0.0062, 0.0032))
    j = TH0 + THD * TL1; tt = j + THD * TL2
    th1 = capsule(P, TH0 - THD * 0.012, j, 0.0195, 0.0175); th2 = capsule(P, j, tt, 0.0175, 0.0150)
    claw = np.minimum(claw, capsule(P, tt + THD * 0.006 - np.array((0, 0, 0.004)), tt + THD * 0.014, 0.0062, 0.0032))
    return base, fing, th1, th2, claw


def hand_sdf(P, p0, r0):
    base, fing, th1, th2, claw = parts(P, p0, r0)
    d = smin(base, fing, 0.007); d = smin(d, smin(th1, th2, 0.004), 0.012)
    return np.minimum(d, claw)


def band_sdf(P):
    palm = rbox(P, np.array((0.068, 0.0, 0.0)), (0.060, 0.068, 0.031), 0.024)
    wrist = capsule(P, np.array((-0.05, 0, 0)), np.array((0.03, 0, 0)), 0.046, 0.044)
    return smin(palm, wrist, 0.02)


def mc_mesh(fn, lo, hi, h=0.002):
    ax = [np.arange(lo[i], hi[i] + h, h) for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    v, f, _, _ = measure.marching_cubes(fn(G), 0.0, spacing=(h, h, h))
    return v + np.array(lo), f


def make_hands(arm, body, prefix, W, fur, pad, band_rgb=(0.86, 0.85, 0.80), holes=None, claw_rgb=(0.17, 0.12, 0.09), SC=1.22):
    sc = bpy.context.scene; ad = arm.data
    frames = {}; axes = {}
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for S, sg in (('L', 1), ('R', -1)):
        hb = ad.edit_bones['Hand.' + S]; H = hb.head.copy(); u = (hb.tail - hb.head).normalized()
        v = Vector((0, -1, 0)); v = (v - u * v.dot(u)).normalized()
        n = Vector((-sg, 0, 0)); n = (n - u * n.dot(u) - v * n.dot(v)).normalized()
        M = np.array([u[:], v[:], n[:]]).T                       # hand space -> armature space
        frames[S] = (np.array(H[:]), M)
        Wp = lambda p: Vector(np.array(H[:]) + M @ (np.array(p) * SC))
        prev = hb
        for nm, a0, a1 in (('Fingers1', A1, A2), ('Fingers2', A2, A3), ('Fingers3', A3, A4)):
            b = ad.edit_bones.new(nm + '.' + S); b.head = Wp((a0, 0, -0.002)); b.tail = Wp((a1, 0, -0.002)); b.parent = prev; prev = b
            axes[nm + '.' + S] = list(u.cross(n))
        j = TH0 + THD * TL1; tdir = Vector(M @ THD)
        b = ad.edit_bones.new('Thumb1.' + S); b.head = Wp(TH0); b.tail = Wp(j); b.parent = hb
        axes['Thumb1.' + S] = list(v.cross(n))
        b2 = ad.edit_bones.new('Thumb2.' + S); b2.head = Wp(j); b2.tail = Wp(j + THD * TL2); b2.parent = b
        axes['Thumb2.' + S] = list(tdir.cross(n).normalized())
    bpy.ops.object.mode_set(mode='OBJECT')
    json.dump(axes, open(W + 'hand_axes.json', 'w'))
    # atlas: fur | pad | claw | band
    T = 64; im = np.zeros((T, T, 3), np.float32); rng = np.random.default_rng(5)
    for k, c in enumerate((fur, pad, claw_rgb, fur)):
        im[:, k * T // 4:(k + 1) * T // 4] = np.array(c)[None, None] * np.linspace(0.78, 1.12, T)[:, None, None]
    im += rng.normal(0, 0.012, (T, T, 1))
    Image.fromarray((np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)[::-1]).save(W + 'hands.png')
    mat = bpy.data.materials.new(prefix.lower() + '_hands'); mat.use_nodes = True; bs = mat.node_tree.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = 0.8
    tx = mat.node_tree.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(W + 'hands.png'); mat.node_tree.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
    bmat = bpy.data.materials.new(prefix.lower() + '_bands'); bmat.use_nodes = True; nt = bmat.node_tree; wb = nt.nodes['Principled BSDF']; wb.inputs['Roughness'].default_value = .9
    Tb = 128; yy = np.arange(Tb)[:, None] * np.ones((1, Tb)); xx = np.arange(Tb)[None] * np.ones((Tb, 1))
    stripe = 0.5 + 0.5 * np.cos(2 * np.pi * ((yy + 0.35 * xx) / Tb * 4))
    edge = np.clip((stripe - 0.06) / 0.10, 0, 1)
    bim = np.array(band_rgb)[None, None] * (0.62 + 0.38 * edge[..., None]) * (0.96 + 0.08 * rng.random((Tb, Tb, 1)))
    Image.fromarray((np.clip(bim, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(W + 'bands.png')
    ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(W + 'bands.png'); nt.links.new(ti.outputs['Color'], wb.inputs['Base Color'])

    def build(name, sdf, lo, hi, material, kind):
        allv = []; allf = []; alluv = []; allw = []
        for S, sg in (('L', 1), ('R', -1)):
            H, M = frames[S]
            p0, r0 = holes[S]; p0 = tuple(np.array(p0) / SC); r0 = r0 / SC
            p0 = tuple(np.array(p0) * 1.22); r0 = r0 + 0.009 / SC                              # reach a little further up inside the forearm
            fn = (lambda G: sdf(G, p0, r0)) if kind == 'hand' else sdf
            lo2 = list(lo); hi2 = list(hi)
            if kind == 'hand':
                lo2 = [min(lo[i], p0[i] - r0 - 0.008) for i in range(3)]; hi2 = [max(hi[i], p0[i] + r0 + 0.008) for i in range(3)]
            v, f = mc_mesh(fn, lo2, hi2)
            a, b, c = v[:, 0], v[:, 1], v[:, 2]
            wts = [dict() for _ in range(len(v))]
            if kind == 'hand':
                base, fing, th1, th2, claw = parts(v, p0, r0)
                isth = (np.minimum(th1, th2) < np.minimum(base, fing) + 0.004) & (np.minimum(th1, th2) < 0.012) & (b > 0.03)
                ss = lambda x, e0, e1: (lambda t: t * t * (3 - 2 * t))(np.clip((x - e0) / (e1 - e0), 0, 1))
                w1 = ss(a, A1 - 0.010, A1 + 0.008); w2 = ss(a, A2 - 0.008, A2 + 0.008); w3 = ss(a, A3 - 0.007, A3 + 0.007)
                tproj = (v - TH0) @ THD
                wt1 = ss(np.minimum(th1, th2) - base, 0.012, -0.004) * ss(tproj, -0.014, 0.008); wt2 = ss(tproj, TL1 - 0.007, TL1 + 0.007)
                for i in range(len(v)):
                    if isth[i]:
                        t1 = float(wt1[i]); t2 = float(wt2[i]) * t1
                        wts[i] = {'Hand.' + S: 1 - t1, 'Thumb1.' + S: t1 - t2, 'Thumb2.' + S: t2}
                    else:
                        x1, x2, x3 = float(w1[i]), float(w2[i]), float(w3[i])
                        fa = float(ss(-a[i], 0.0, 0.035))
                        wts[i] = {'Forearm.' + S: fa, 'Hand.' + S: (1 - x1) * (1 - fa), 'Fingers1.' + S: x1 * (1 - x2), 'Fingers2.' + S: x2 * (1 - x3), 'Fingers3.' + S: x3}
                isclaw = claw < np.minimum(np.minimum(base, fing), np.minimum(th1, th2)) + 0.0008
                ispad = (c > 0.009) & ~isclaw & (a > 0.02)
                band = np.where(isclaw, 2, np.where(ispad, 1, 0))
                uv = np.stack([(band + 0.5) / 4.0, np.clip(0.55 - c * 9 + 0.1 * np.sin(a * 190), 0.04, 0.96)], 1)
            else:
                for i in range(len(v)):
                    fa = float(np.clip(-a[i] / 0.035, 0, 1))
                    wts[i] = {'Hand.' + S: 1.0 - fa, 'Forearm.' + S: fa}
                ang = np.arctan2(c, b) / (2 * np.pi)
                uv = np.stack([ang * 2.0, a * 9.0], 1)
            wv = H + (v * SC) @ M.T
            if sg < 0:
                pass
            # winding: M's handedness flips between sides
            if np.linalg.det(M) < 0:
                f = f[:, ::-1]
            allf.append(f + sum(len(x) for x in allv)); allv.append(wv); alluv.append(uv); allw += wts
        V = np.concatenate(allv); F = np.concatenate(allf); UV = np.concatenate(alluv)
        me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F.tolist()); me.update()
        ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
        ul = me.uv_layers.new(name='UVMap')
        for l in me.loops:
            ul.data[l.index].uv = UV[l.vertex_index]
        for bn in sorted({k for w in allw for k in w}):
            ob.vertex_groups.new(name=bn)
        for i, w in enumerate(allw):
            for k, x in w.items():
                if x > 1e-3:
                    ob.vertex_groups[k].add([i], float(x), 'REPLACE')
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
        me.materials.append(material)
        for p in me.polygons:
            p.use_smooth = True
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = (7000 if kind == 'hand' else 2400) / max(1, len(me.polygons)); bpy.ops.object.modifier_apply(modifier='d')
        ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
        print(name, len(ob.data.polygons), 'tris')
        return ob

    def sleeve_sdf_for(S):
        p0, r0 = holes[S]; p0 = np.array(p0) / SC; r0 = r0 / SC
        return lambda P: np.maximum(capsule(P, p0, np.array((0.0, 0, 0)), r0 + 0.034 / SC, 0.041 + 0.022 / SC), P[..., 0] - 0.004)
    make_hands.sleeve = lambda name, material: build_sleeve(name, material)

    def build_sleeve(name, material):
        vs = []; fs = []; ws = []
        for S, sg in (('L', 1), ('R', -1)):
            H, M = frames[S]; p0, r0 = holes[S]; p0 = np.array(p0) / SC; r0 = r0 / SC
            lo = [min(p0[i], 0) - r0 - 0.03 for i in range(3)]; hi = [max(p0[i], 0) + r0 + 0.03 for i in range(3)]
            v, f = mc_mesh(sleeve_sdf_for(S), lo, hi, h=0.004)
            if np.linalg.det(M) < 0:
                f = f[:, ::-1]
            fs.append(f + sum(len(x) for x in vs)); vs.append(H + (v * SC) @ M.T)
            ws += [{'Forearm.' + S: float(np.clip(-a / 0.03, 0, 1)), 'Hand.' + S: 1 - float(np.clip(-a / 0.03, 0, 1))} for a in v[:, 0]]
        V = np.concatenate(vs); F = np.concatenate(fs)
        m2 = bpy.data.meshes.new(name); m2.from_pydata(V.tolist(), [], F.tolist()); m2.update()
        ob = bpy.data.objects.new(name, m2); sc.collection.objects.link(ob)
        ul = m2.uv_layers.new(name='UVMap')
        for l in m2.loops:
            p = m2.vertices[l.vertex_index].co; ul.data[l.index].uv = ((p.x + p.y) * 0.5, p.z * 0.5)
        for bn in sorted({k for w in ws for k in w}):
            ob.vertex_groups.new(name=bn)
        for i, w in enumerate(ws):
            for k, x in w.items():
                if x > 1e-3:
                    ob.vertex_groups[k].add([i], x, 'REPLACE')
        bm = bmesh.new(); bm.from_mesh(m2); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(m2); bm.free()
        m2.materials.append(material)
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = 1600 / max(1, len(m2.polygons)); bpy.ops.object.modifier_apply(modifier='d')
        ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
        return ob

    hands = build(prefix + '_Hands', hand_sdf, [-0.1, -0.075, -0.045], [0.245, 0.125, 0.05], mat, 'hand')
    bands = build(prefix + '_Bands', band_sdf, [-0.095, -0.075, -0.05], [0.14, 0.075, 0.05], bmat, 'band')
    return hands, bands


def tube_pants(arm, body, name, material, z_top, z_bot, margin=0.014, tris=9000, RCAP=(0.19,), blend=0.07, extra=(0.012, 0.016), legs=True, guard=0.007):
    """trousers as smooth tubes fitted round the legs and hips (covers shorts underneath), skinned from the body"""
    from scipy.spatial import cKDTree
    me = body.data; co = np.array([v.co[:] for v in me.vertices]); gn = {g.index: g.name for g in body.vertex_groups}
    wl = np.array([sum(g.weight for g in v.groups if gn[g.group].split('.')[0] in ('UpLeg', 'LowLeg', 'Foot', 'Hips')) for v in me.vertices])
    wa = np.array([sum(g.weight for g in v.groups if gn[g.group].split('.')[0] in ('UpperArm', 'Forearm', 'Hand', 'Shoulder') or gn[g.group].startswith('Tail')) for v in me.vertices])
    use = (wl > 0.5) & (co[:, 2] < z_top + 0.03)
    segs = []
    for S, sg in (('L', 1), ('R', -1)):
        pts = [np.array(arm.data.bones[b + '.' + S].head_local[:]) for b in ('UpLeg', 'LowLeg', 'Foot')]
        pts[0] = pts[0] + np.array((0, 0, 0.06))
        side = use & (co[:, 0] * sg > 0.0)
        for a, b in zip(pts, pts[1:]):
            N = 5
            for k in range(N):
                p = a + (b - a) * k / N; q = a + (b - a) * (k + 1) / N; ab = q - p
                t = ((co - p) @ ab) / (ab @ ab); m = side & (t > -0.3) & (t < 1.3)
                d = np.linalg.norm(co[m] - (p + np.clip(t[m], 0, 1)[:, None] * ab), axis=1)
                outer = (co[m, 0] - p[0]) * sg > -0.02
                r = float(np.percentile(d[outer], 98)) if outer.sum() > 25 else None
                segs.append([p, q, r])
    for i in range(len(segs)):
        if segs[i][2] is None:
            ok = [j for j in range(i - i % 10, i - i % 10 + 10) if segs[j][2] is not None]; j = min(ok, key=lambda j: abs(j - i)); segs[i][2] = segs[j][2] * (1.0 + 0.04 * abs(j - i))
    print(name, 'leg radii', [round(x[2], 3) for x in segs[:10]])
    for i, sgm in enumerate(segs):
        sgm[2] = min(sgm[2], RCAP[min(i % 10, len(RCAP) - 1)]) + margin
    allb = co[:, 2] > 0
    zs = np.arange(z_top - 0.27, z_top + 0.05, 0.03); EA = []; EB = []; EC = []
    rows = []
    for z in zs:
        m = (wa < 0.2) & (np.abs(co[:, 2] - min(z, z_top - 0.02)) < 0.03) & (np.abs(co[:, 0]) < 0.30)
        if m.sum() < 12:
            rows.append(None); continue
        cyz = float(co[m, 1].min() + co[m, 1].max()) / 2
        rows.append((cyz, float(np.percentile(np.abs(co[m, 0]), 99)) + margin, float(np.abs(co[m, 1] - cyz).max()) + margin))
    ok = [k for k, r in enumerate(rows) if r is not None]
    rows = [rows[min(ok, key=lambda q: abs(q - k))] for k in range(len(rows))]
    EC = [r[0] for r in rows]; EA = [r[1] for r in rows]; EB = [r[2] for r in rows]
    print(name, 'waist', [round(x, 3) for x in EA], [round(x, 3) for x in EB])
    EA = np.array(EA); EB = np.array(EB); EC = np.array(EC); cx = 0.0

    def sdf(P):
        d = np.full(P.shape[:-1], 9.0)
        for i in range(len(segs)):
            p, q, r = segs[i]; r2 = segs[i + 1][2] if (i + 1) % 5 else r
            d = HNsmin(d, capsule(P, p, q, r, r2 if (i % 5) != 4 else r), 0.03) if legs else d
        az = np.interp(P[..., 2], zs, EA); bz = np.interp(P[..., 2], zs, EB); cz_ = np.interp(P[..., 2], zs, EC)
        az = az + extra[0]; bz = bz + extra[1]; e = ((np.abs((P[..., 0] - cx) / az) ** 3 + np.abs((P[..., 1] - cz_) / bz) ** 3) ** (1 / 3) - 1) * np.minimum(az, bz)
        pel = np.maximum(e + np.maximum(0, min(z_top - 0.07, 1.045) - P[..., 2]) * (0.55 if legs else 0.0), P[..., 2] - (z_top + 0.02))
        d = HNsmin(d, pel, blend) if legs else pel
        return np.maximum(d, np.maximum(P[..., 2] - z_top, z_bot - P[..., 2]))

    xm = max(abs(sg_[0][0]) + sg_[2] for sg_ in segs) + 0.03
    v, f = mc_mesh(sdf, [-max(xm, EA.max() + 0.1), EC.min() - EB.max() - 0.14, z_bot - 0.01], [max(xm, EA.max() + 0.1), EC.max() + EB.max() + 0.14, z_top + 0.01], h=0.007)
    m2 = bpy.data.meshes.new(name); m2.from_pydata(v.tolist(), [], f.tolist()); m2.update()
    ob = bpy.data.objects.new(name, m2); bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(m2); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.delete(bm, geom=[fc for fc in bm.faces if abs(fc.normal.z) > 0.9 and (fc.calc_center_median().z > z_top - 0.006 or fc.calc_center_median().z < z_bot + 0.006)], context='FACES')
    bm.to_mesh(m2); bm.free()
    ul = m2.uv_layers.new(name='UVMap')
    for l in m2.loops:
        p = m2.vertices[l.vertex_index].co; ul.data[l.index].uv = ((p.x + p.y) * 0.5, p.z * 0.5)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = tris / max(1, len(m2.polygons)); bpy.ops.object.modifier_apply(modifier='d')
    # no skin through the cloth: wherever the body comes closer than `guard` to the surface, lift the cloth there
    m2.update(); P = np.array([x.co[:] for x in m2.vertices]); Nn = np.array([x.normal[:] for x in m2.vertices])
    inr = np.nonzero((wl + wa < 2) & (co[:, 2] > z_bot + 0.01) & (co[:, 2] < z_top - 0.005) & (wa < 0.2))[0]
    if guard and len(inr):
        tp = cKDTree(P); E_ = np.array([e.vertices[:] for e in m2.edges]); tot = 0
        for _ in range(3):
            _, jn = tp.query(co[inr]); need = ((co[inr] - P[jn]) * Nn[jn]).sum(1) + guard
            push = np.zeros(len(P)); np.maximum.at(push, jn, np.clip(need, 0, 0.05))
            for _s in range(3):
                acc = push.copy(); np.maximum.at(acc, E_[:, 0], push[E_[:, 1]] * 0.8); np.maximum.at(acc, E_[:, 1], push[E_[:, 0]] * 0.8); push = acc
            P = P + Nn * push[:, None]; tot = max(tot, float(push.max())); tp = cKDTree(P)
        for i_, x in enumerate(m2.vertices):
            x.co = P[i_]
        m2.update(); print(name, 'cloth lifted over skin by up to %.3f m' % tot)
    P = np.array([x.co[:] for x in m2.vertices]); src = np.nonzero(use)[0]; tr = cKDTree(co[src]); _, ii = tr.query(P, k=4)
    names = sorted({gn[g.group] for i in src for g in me.vertices[i].groups if gn[g.group].split('.')[0] in ('UpLeg', 'LowLeg', 'Foot', 'Hips', 'Spine')})
    Wt = np.zeros((len(P), len(names))); ni = {n: k for k, n in enumerate(names)}
    for k in range(len(P)):
        for j in ii[k]:
            for g in me.vertices[src[j]].groups:
                if gn[g.group] in ni:
                    Wt[k, ni[gn[g.group]]] += g.weight
    E = np.array([e.vertices[:] for e in m2.edges])
    for _ in range(4):
        acc = Wt.copy(); cnt = np.ones(len(P)); np.add.at(acc, E[:, 0], Wt[E[:, 1]]); np.add.at(acc, E[:, 1], Wt[E[:, 0]]); np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1); Wt = acc / cnt[:, None]
    for sgn, sfx in ((1, '.R'), (-1, '.L')):            # a leg never follows the other leg
        for n, k in ni.items():
            if n.endswith(sfx):
                Wt[P[:, 0] * sgn > 0.03, k] = 0
    Wt /= np.maximum(Wt.sum(1, keepdims=True), 1e-6)
    for n in names:
        ob.vertex_groups.new(name=n)
    for k in range(len(P)):
        for n, j in ni.items():
            if Wt[k, j] > 0.01:
                ob.vertex_groups[n].add([k], float(Wt[k, j]), 'REPLACE')
    m2.materials.append(material)
    for p in m2.polygons:
        p.use_smooth = True
    ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
    print(name, len(m2.polygons), 'tris (tube pants)')
    return ob


HNsmin = smin
