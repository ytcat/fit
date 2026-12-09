"""Cycles fur for stills/impostors: hair strands on the furry parts of a worker mesh, coloured from its own texture.
Called from render.py when FUR=1. Fur = brown, not hi-vis, not white, above the collar (head) or on bare hands."""
import bpy, numpy as np, os


def add_fur(o, height):
    me = o.data; mat = me.materials[0]; nt = mat.node_tree
    img = next(n.image for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name != 'Non-Color')
    W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)[..., :3]
    uv = me.uv_layers.active.data; vc = np.zeros((len(me.vertices), 3)); cnt = np.zeros(len(me.vertices))
    for li, l in enumerate(me.loops):
        u, v = uv[li].uv; vc[l.vertex_index] += px[min(H - 1, int(v * H)), min(W - 1, int(u * W))]; cnt[l.vertex_index] += 1
    vc /= np.maximum(cnt, 1)[:, None]
    z = np.array([(o.matrix_world @ v.co).z for v in me.vertices]); z = (z - z.min()) / height
    r, g, b = vc[:, 0], vc[:, 1], vc[:, 2]; mx = vc.max(1); mn = vc.min(1); sat = (mx - mn) / np.maximum(mx, 1e-4)
    brown = (r >= g) & (g >= b * 0.9) & (sat > 0.25) & (mx < 0.75)
    head = (z > float(os.environ.get('FUR_Z0', 0.81))) & (z < float(os.environ.get('FUR_Z1', 0.93)))
    white = (sat < 0.18) & (mx > 0.45)
    lum = vc @ np.array((0.2126, 0.7152, 0.0722)); hd = head & ~white; ml = np.median(lum[hd])
    w = (hd & ~((r > 0.5) & (g > 0.45) & (b < 0.3)) & (lum > 0.3 * ml)).astype(float)   # the head but the hard hat, any hi-vis, and the near-black eyes and nose
    if os.environ.get('EYES'):   # bare lids round the eyes
        P = np.array([(o.matrix_world @ v.co)[:] for v in me.vertices])
        for e in os.environ['EYES'].split(';'):
            x, ez = map(float, e.split(',')); w[(np.abs(P[:, 0] - x) < 0.022) & (np.abs(P[:, 2] - ez) < 0.018) & (P[:, 1] < 0)] = 0
    vg = o.vertex_groups.new(name='fur')
    for i in np.nonzero(w)[0]:
        vg.add([int(i)], 1.0, 'REPLACE')
    print('fur verts', int(w.sum()))
    ps = o.modifiers.new('fur', 'PARTICLE_SYSTEM').particle_system; s = ps.settings
    s.type = 'HAIR'; s.count = int(os.environ.get('FUR_N', 60000)); s.hair_length = height * float(os.environ.get('FUR_L', 0.0045)); s.hair_step = 4
    ps.vertex_group_density = 'fur'; ps.vertex_group_length = 'fur'
    s.child_type = 'INTERPOLATED'; s.child_percent = 3; s.rendered_child_count = 4; s.roughness_1 = 0.004; s.roughness_endpoint = 0.004; s.clump_factor = 0.15
    s.root_radius = 1.0; s.tip_radius = 0.0; s.radius_scale = 0.0012 * height
    hm = bpy.data.materials.new('fur'); hm.use_nodes = True; hn = hm.node_tree; hn.nodes.clear()
    fc = np.median(vc[w > 0], 0); print('fur colour', fc.round(3))
    lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    out = hn.nodes.new('ShaderNodeOutputMaterial'); bs = hn.nodes.new('ShaderNodeBsdfPrincipled'); tc = hn.nodes.new('ShaderNodeTexCoord'); tx = hn.nodes.new('ShaderNodeTexImage'); tx.image = img
    hi = hn.nodes.new('ShaderNodeHairInfo'); mul = hn.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
    rmp = hn.nodes.new('ShaderNodeMapRange'); rmp.inputs['To Min'].default_value = 0.7; rmp.inputs['To Max'].default_value = 1.25
    hn.links.new(tc.outputs['UV'], tx.inputs[0]); hn.links.new(tx.outputs[0], mul.inputs['A']); hn.links.new(hi.outputs['Random'], rmp.inputs['Value']); hn.links.new(rmp.outputs[0], mul.inputs['B'])
    hn.links.new(mul.outputs['Result'], bs.inputs['Base Color']); hn.links.new(bs.outputs[0], out.inputs[0])
    bs.inputs['Roughness'].default_value = 0.55
    me.materials.append(hm); s.material = len(me.materials)


def add_eyes(o, pts, r=0.019):
    """glossy eyeballs set into the face at (x, z) positions measured on the front picture (front = -Y)"""
    from mathutils import Vector
    m = bpy.data.materials.new('eye'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.012, 0.008, 0.006, 1); b.inputs['Roughness'].default_value = 0.06; b.inputs['Coat Weight'].default_value = 1.0
    inv = o.matrix_world.inverted()
    for x, z in pts:
        ok, loc, nrm, _ = o.ray_cast(inv @ Vector((x, -2.0, z)), Vector((0, 1, 0)))
        if not ok: print('eye miss', x, z); continue
        p = o.matrix_world @ loc
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=24, ring_count=12, location=(p.x, p.y + r * 0.25, p.z)); e = bpy.context.object
        bpy.ops.object.shade_smooth(); e.data.materials.append(m); print('eye at', tuple(round(v, 3) for v in e.location))
