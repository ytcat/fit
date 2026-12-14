"""Fur cards: small quads carrying the tuft picture, rooted in a furred surface and lying along the fur's flow, coloured from the
surface's own 'fur' colour attribute. cards(obj, rule) samples the triangles by area times the density the rule gives them."""
import bpy, os, math, numpy as np


def surface(o):
    me = o.data; me.calc_loop_triangles(); nv = len(me.vertices)
    P = np.zeros(nv * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
    N = np.zeros(nv * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
    nt = len(me.loop_triangles); T = np.zeros(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3)
    ar = np.zeros(nt); me.loop_triangles.foreach_get('area', ar)
    mi = np.zeros(nt, np.int32); me.loop_triangles.foreach_get('material_index', mi)
    C = np.ones((nv, 4)); at = me.color_attributes.get('fur')
    if at is not None and at.domain == 'POINT': at.data.foreach_get('color', C.ravel())
    return P, N, T, ar, mi, C[:, :3]


def cards(o, rule, seed=1):
    """rule(c, n, mi) -> (density per m2, length, lift in degrees, flow vector) for triangle centres c, normals n, material
    indices mi; returns the card verts, faces, uvs and colours."""
    P, N, T, ar, mi, C = surface(o)
    c = P[T].mean(1); n = N[T].mean(1); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    dens, ln, lift, flow = rule(c, n, mi)
    rng = np.random.default_rng(seed)
    k = rng.poisson(dens * ar); idx = np.repeat(np.arange(len(T)), k)
    if not len(idx): return None
    r1, r2 = rng.random(len(idx)), rng.random(len(idx)); s1 = np.sqrt(r1); bc = np.stack([1 - s1, s1 * (1 - r2), s1 * r2], 1)
    p = (P[T[idx]] * bc[:, :, None]).sum(1); nn = (N[T[idx]] * bc[:, :, None]).sum(1); nn /= np.linalg.norm(nn, axis=1)[:, None]
    col = (C[T[idx]] * bc[:, :, None]).sum(1) * rng.uniform(.9, 1.1, (len(idx), 1))
    f = flow[idx] + rng.normal(0, .25, (len(idx), 3))
    t = f - (f * nn).sum(1)[:, None] * nn; t /= np.maximum(np.linalg.norm(t, axis=1), 1e-6)[:, None]
    la = np.radians(lift[idx] + rng.normal(0, 8, len(idx))); d = t * np.cos(la)[:, None] + nn * np.sin(la)[:, None]
    w = np.cross(d, nn); w /= np.maximum(np.linalg.norm(w, axis=1), 1e-6)[:, None]
    L = ln[idx] * rng.uniform(.7, 1.3, len(idx)); Wd = L * .6
    root = p - nn * .0015
    V = np.stack([root - w * Wd[:, None] / 2, root + w * Wd[:, None] / 2, root + d * L[:, None] + w * Wd[:, None] * .6,
                  root + d * L[:, None] - w * Wd[:, None] * .6], 1).reshape(-1, 3)
    U = np.tile(np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float), (len(idx), 1, 1)); fl = rng.random(len(idx)) < .5; U[fl, :, 0] = 1 - U[fl, :, 0]
    return V, U.reshape(-1, 2), np.repeat(col, 4, 0), np.repeat(nn, 4, 0)


def build(parts, tuft, name='Hazel_Fur'):
    V = np.concatenate([p[0] for p in parts]); U = np.concatenate([p[1] for p in parts]); C = np.concatenate([p[2] for p in parts])
    NN = np.concatenate([p[3] for p in parts]); nc = len(V) // 4
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], (np.arange(nc)[:, None] * 4 + np.arange(4)).tolist()); me.update()
    uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', U.ravel())
    at = me.color_attributes.new('fur', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[C, np.ones(len(C))].ravel())
    me.polygons.foreach_set('use_smooth', np.ones(nc, bool)); me.normals_split_custom_set_from_vertices(NN.tolist())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.visible_shadow = False
    m = bpy.data.materials.new('fur_cards'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.abspath(tuft))
    at_ = nt.nodes.new('ShaderNodeAttribute'); at_.attribute_name = 'fur'; at_.attribute_type = 'GEOMETRY'
    sh = nt.nodes.new('ShaderNodeMapRange'); sh.inputs['To Min'].default_value = .85; sh.inputs['To Max'].default_value = 1.15
    sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(im.outputs['Color'], sep.inputs[0]); nt.links.new(sep.outputs[0], sh.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
    nt.links.new(at_.outputs['Color'], mx.inputs['A']); nt.links.new(sh.outputs['Result'], mx.inputs['B']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    nt.links.new(im.outputs['Alpha'], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .9
    # the shading normal leans toward the viewer, so cards on the silhouette catch the light like the hair they stand for
    g = nt.nodes.new('ShaderNodeNewGeometry'); vi = nt.nodes.new('ShaderNodeVectorMath'); vi.operation = 'SCALE'; vi.inputs['Scale'].default_value = .7
    nt.links.new(g.outputs['Incoming'], vi.inputs[0]); va = nt.nodes.new('ShaderNodeVectorMath'); va.operation = 'ADD'
    nt.links.new(g.outputs['Normal'], va.inputs[0]); nt.links.new(vi.outputs[0], va.inputs[1])
    vn = nt.nodes.new('ShaderNodeVectorMath'); vn.operation = 'NORMALIZE'; nt.links.new(va.outputs[0], vn.inputs[0]); nt.links.new(vn.outputs[0], b.inputs['Normal'])
    me.materials.append(m); return o
