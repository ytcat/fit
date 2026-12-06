"""five-finger leather gloves for the jacket wolf (v11), built like lion/ai/hands.py but with four separate fingers.
make_gloves(arm, W, holes, SC, rgb) -> gloves object. Bones per side: Fingers1-3 (middle finger, the name the shared clips
already drive), Index1-3, Ring1-3, Pinky1-3, Thumb1-2. Writes W/hand_axes.json. The leather normal map (pebble grain,
joint creases, three seams with stitching on the back of the hand, knuckle wrinkles) is computed in hand space and baked."""
import bpy, bmesh, json, math, numpy as np
from mathutils import Vector
from scipy import ndimage
from PIL import Image
import sys
sys.path.insert(0, '/home/user/lion/ai')
from hands import mc_mesh, capsule, rbox, smin, A1, A2, A3, A4, TH0, THD, TL1, TL2

NAMES = ['Index', 'Fingers', 'Ring', 'Pinky']                 # 'Fingers' = middle finger (kept for the shared clips)
FB = [0.0450, 0.0152, -0.0152, -0.0445]                       # across the palm, index first
FL = [0.95, 1.05, 1.0, 0.80]
FR = 0.0124
ss = lambda x, e0, e1: (lambda t: t * t * (3 - 2 * t))(np.clip((x - e0) / (e1 - e0), 0, 1))


def joints(k):
    l = FL[k]; return [A1, A1 + (A2 - A1) * l, A1 + (A3 - A1) * l, A1 + (A4 - A1) * l]


def finger_caps(P):
    out = []
    for k, b in enumerate(FB):
        j = joints(k); tip = j[3]
        out.append(capsule(P, np.array((A1 - 0.014, b, -0.001)), np.array((tip, b * 1.03, -0.001)), FR * 1.05, FR * 0.86))
    return out


def sdf(P, p0, r0):
    palm = rbox(P, np.array((0.071, 0.0, 0.0)), (0.054, 0.063, 0.025), 0.020)
    wrist = capsule(P, np.array(p0), np.array((0.03, 0, 0)), r0, 0.040)
    base = smin(palm, wrist, 0.02)
    kn = np.full(P.shape[:-1], 9.0)
    for k, b in enumerate(FB):                                 # knuckles: small rises on the back of the hand
        kn = np.minimum(kn, np.linalg.norm(P - np.array((A1 - 0.004, b, -0.013)), axis=-1) - 0.0105)
    base = smin(base, kn, 0.006)
    fc = finger_caps(P); fing = np.minimum.reduce(fc)
    j = TH0 + THD * TL1; tt = j + THD * TL2
    th = smin(capsule(P, TH0 - THD * 0.012, j, 0.0185, 0.0165), capsule(P, j, tt, 0.0165, 0.0130), 0.004)
    d = smin(base, fing, 0.005)
    return smin(d, th, 0.010)


def make_gloves(arm, W, holes, SC, rgb, prefix='Wolf'):
    sc = bpy.context.scene; ad = arm.data; frames = {}; axes = {}
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for S, sg in (('L', 1), ('R', -1)):
        hb = ad.edit_bones['Hand.' + S]; H = hb.head.copy(); u = (hb.tail - hb.head).normalized()
        v = Vector((0, -1, 0)); v = (v - u * v.dot(u)).normalized()
        n = Vector((-sg, 0, 0)); n = (n - u * n.dot(u) - v * n.dot(v)).normalized()
        M = np.array([u[:], v[:], n[:]]).T; frames[S] = (np.array(H[:]), M)
        Wp = lambda p: Vector(np.array(H[:]) + M @ (np.array(p) * SC))
        for k, nm in enumerate(NAMES):
            jj = joints(k); prev = hb; b0 = FB[k]
            for i in range(3):
                bn = '%s%d.%s' % (nm, i + 1, S)
                b = ad.edit_bones[bn] if bn in ad.edit_bones else ad.edit_bones.new(bn)
                b.head = Wp((jj[i], b0 * (1 + 0.03 * i / 3), -0.001)); b.tail = Wp((jj[i + 1], b0 * (1 + 0.03 * (i + 1) / 3), -0.001)); b.parent = prev; prev = b
                axes[bn] = list(u.cross(n))
        j = TH0 + THD * TL1; tdir = Vector(M @ THD)
        b = ad.edit_bones['Thumb1.' + S] if 'Thumb1.' + S in ad.edit_bones else ad.edit_bones.new('Thumb1.' + S)
        b.head = Wp(TH0); b.tail = Wp(j); b.parent = hb; axes['Thumb1.' + S] = list(v.cross(n))
        b2 = ad.edit_bones['Thumb2.' + S] if 'Thumb2.' + S in ad.edit_bones else ad.edit_bones.new('Thumb2.' + S)
        b2.head = Wp(j); b2.tail = Wp(j + THD * TL2); b2.parent = b; axes['Thumb2.' + S] = list(tdir.cross(n).normalized())
    bpy.ops.object.mode_set(mode='OBJECT')
    json.dump(axes, open(W + 'hand_axes.json', 'w'))

    allv = []; allf = []; allw = []; allh = []
    for S, sg in (('L', 1), ('R', -1)):
        H, M = frames[S]; p0, r0 = holes[S]; p0 = np.array(p0) / SC * 1.22; r0 = r0 / SC + 0.009 / SC
        lo = [min(-0.1, p0[0] - r0 - 0.008), min(-0.075, p0[1] - r0 - 0.008), min(-0.045, p0[2] - r0 - 0.008)]
        hi = [max(0.245, p0[0] + r0 + 0.008), max(0.125, p0[1] + r0 + 0.008), max(0.05, p0[2] + r0 + 0.008)]
        v, f = mc_mesh(lambda G: sdf(G, p0, r0), lo, hi, h=0.0014)
        a, b_, c = v[:, 0], v[:, 1], v[:, 2]
        fc = np.stack(finger_caps(v), 1); kf = fc.argmin(1); dfmin = fc.min(1)
        j = TH0 + THD * TL1; tt = j + THD * TL2
        th = np.minimum(capsule(v, TH0 - THD * 0.012, j, 0.0185, 0.0165), capsule(v, j, tt, 0.0165, 0.013))
        palm = rbox(v, np.array((0.071, 0.0, 0.0)), (0.054, 0.063, 0.025), 0.020)
        isth = (th < np.minimum(palm, dfmin) + 0.004) & (th < 0.012) & (b_ > 0.03)
        tproj = (v - TH0) @ THD
        wt1 = ss(th - palm, 0.012, -0.004) * ss(tproj, -0.014, 0.008); wt2 = ss(tproj, TL1 - 0.007, TL1 + 0.007)
        for i in range(len(v)):
            fa = float(ss(-a[i], 0.0, 0.035))
            if isth[i]:
                t1 = float(wt1[i]); t2 = float(wt2[i]) * t1
                w = {'Hand.' + S: (1 - t1), 'Thumb1.' + S: t1 - t2, 'Thumb2.' + S: t2}
            else:
                k = int(kf[i]); jj = joints(k); nm = NAMES[k]
                x1 = float(ss(a[i], jj[0] - 0.010, jj[0] + 0.007)); x2 = float(ss(a[i], jj[1] - 0.006, jj[1] + 0.006)); x3 = float(ss(a[i], jj[2] - 0.005, jj[2] + 0.005))
                w = {'Forearm.' + S: fa, 'Hand.' + S: (1 - x1) * (1 - fa), nm + '1.' + S: x1 * (1 - x2), nm + '2.' + S: x2 * (1 - x3), nm + '3.' + S: x3}
            allw.append(w)
        if np.linalg.det(M) < 0:
            f = f[:, ::-1]
        allf.append(f + sum(len(x) for x in allv)); allv.append(H + (v * SC) @ M.T); allh.append(v)
    V = np.concatenate(allv); F = np.concatenate(allf); HS = np.concatenate(allh)
    me = bpy.data.meshes.new(prefix + '_Gloves'); me.from_pydata(V.tolist(), [], F.tolist()); me.update()
    ob = bpy.data.objects.new(prefix + '_Gloves', me); sc.collection.objects.link(ob)
    for bn in sorted({k for w in allw for k in w}):
        ob.vertex_groups.new(name=bn)
    for i, w in enumerate(allw):
        for k, x in w.items():
            if x > 1e-3: ob.vertex_groups[k].add([i], float(x), 'REPLACE')
    ca = me.color_attributes.new('hs', 'FLOAT_COLOR', 'POINT')
    buf = np.ones((len(HS), 4), np.float32); buf[:, :3] = (HS - np.array((-0.12, -0.09, -0.06))) / 0.40; ca.data.foreach_set('color', buf.ravel())
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = 16000 / max(1, len(me.polygons)); bpy.ops.object.modifier_apply(modifier='d')
    print('glove mesh', len(me.polygons), 'tris')
    # unique UV + hand-space position bake -> leather height in numpy -> tangent normal bake
    me.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.006, area_weight=0.0, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    RT = 2048
    bk = bpy.data.materials.new('gl_bake'); bk.use_nodes = True; nt = bk.node_tree; nt.nodes.clear()
    em = nt.nodes.new('ShaderNodeEmission'); on = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0], on.inputs['Surface'])
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'hs'; nt.links.new(at.outputs['Color'], em.inputs['Color'])
    img = bpy.data.images.new('gl_hs', RT, RT, alpha=True, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = img; nt.nodes.active = ti
    me.materials.clear(); me.materials.append(bk)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; sc.render.bake.use_selected_to_active = False; sc.render.bake.margin = 8; sc.render.bake.use_clear = True
    bpy.ops.object.bake(type='EMIT')
    px = np.empty(RT * RT * 4, np.float32); img.pixels.foreach_get(px); hs = px.reshape(RT, RT, 4)[..., :3] * 0.40 + np.array((-0.12, -0.09, -0.06))
    a, b_, c = hs[..., 0], hs[..., 1], hs[..., 2]
    rng = np.random.default_rng(4)
    peb = ndimage.gaussian_filter(rng.standard_normal((RT, RT)), 1.0); peb /= peb.std()
    h = 0.10 * peb
    back = ss(-c, 0.004, 0.012)                                   # back of the hand (c < 0)
    # joint creases across every finger (both sides), knuckle wrinkles on the back
    for k in range(4):
        jj = joints(k); nearf = np.exp(-((b_ - FB[k]) / 0.012) ** 2)
        for jx in jj[1:3]:
            cr = np.exp(-((a - jx) / 0.0016) ** 2) + 0.6 * np.exp(-((a - jx - 0.0035) / 0.0013) ** 2) + 0.5 * np.exp(-((a - jx + 0.0035) / 0.0013) ** 2)
            h -= 0.55 * cr * nearf
        kw = np.exp(-((a - (A1 - 0.004)) / 0.009) ** 2) * nearf * back
        h -= 0.25 * kw * (0.5 + 0.5 * np.sin(a * 2600 + 3 * b_ * 400))
    # three seams with stitching on the back of the hand, between the fingers, running toward the wrist
    for bs in (0.0301, 0.0, -0.0299):
        on_ = back * ss(a, 0.035, 0.050) * (1 - ss(a, A1 - 0.006, A1 + 0.004))
        dist = np.abs(b_ - bs)
        h -= 0.9 * np.exp(-(dist / 0.0007) ** 2) * on_
        st = (np.sin(a * 2 * np.pi / 0.0032) > 0.2) * np.exp(-((dist - 0.0022) / 0.0005) ** 2) * on_
        h += 0.35 * st
    # wrist welt / cuff seam
    h -= 0.6 * np.exp(-((a - 0.015) / 0.0012) ** 2)
    hh = bpy.data.images.new('gl_h', RT, RT, alpha=False, float_buffer=True); hh.colorspace_settings.name = 'Non-Color'
    hb_ = np.ones((RT, RT, 4), np.float32); hb_[..., :3] = (0.5 + 0.5 * h)[..., None]; hh.pixels.foreach_set(hb_.ravel())
    nt.nodes.clear()
    bs_ = nt.nodes.new('ShaderNodeBsdfPrincipled'); on = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs_.outputs[0], on.inputs['Surface'])
    th_ = nt.nodes.new('ShaderNodeTexImage'); th_.image = hh; th_.interpolation = 'Cubic'
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = 0.0012
    nt.links.new(th_.outputs['Color'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], bs_.inputs['Normal'])
    nimg = bpy.data.images.new('glove_nrm11', RT, RT, alpha=False); nimg.colorspace_settings.name = 'Non-Color'
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nimg; nt.nodes.active = tn
    bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
    nimg.filepath_raw = W + 'glove_nrm11.png'; nimg.file_format = 'PNG'; nimg.save()
    mat = bpy.data.materials.new('wolf_gloves'); mat.use_nodes = True; n2 = mat.node_tree; b2 = n2.nodes['Principled BSDF']
    b2.inputs['Base Color'].default_value = (*rgb, 1); b2.inputs['Roughness'].default_value = 0.58
    try:
        b2.inputs['Specular IOR Level'].default_value = 0.35
    except Exception:
        pass
    t2 = n2.nodes.new('ShaderNodeTexImage'); t2.image = bpy.data.images.load(W + 'glove_nrm11.png'); t2.image.colorspace_settings.name = 'Non-Color'
    nm = n2.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0; n2.links.new(t2.outputs['Color'], nm.inputs['Color']); n2.links.new(nm.outputs['Normal'], b2.inputs['Normal'])
    mat.use_backface_culling = False
    me.materials.clear(); me.materials.append(mat); bpy.data.materials.remove(bk)
    me.color_attributes.remove(me.color_attributes['hs'])
    ob.parent = arm; ob.modifiers.new('Armature', 'ARMATURE').object = arm
    return ob
