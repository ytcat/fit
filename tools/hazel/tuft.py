"""Fur tuft picture for the fur cards: particle hair on a small strip, rendered by Cycles side-on with a transparent film; strand
shade in the colour (root dark, tips light), coverage in the alpha. tuft.py -- out.png"""
import bpy, os, sys, math
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:]; OUT = os.path.abspath(A[0])
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
bpy.ops.mesh.primitive_plane_add(size=1); em = bpy.context.object; em.scale = (.30, .02, 1); bpy.ops.object.transform_apply(scale=True)
ps = em.modifiers.new('fur', 'PARTICLE_SYSTEM').particle_system; s = ps.settings
s.type = 'HAIR'; s.count = int(E('TN', 1100)); s.hair_length = .95; s.hair_step = 6; s.normal_factor = 1.0
s.factor_random = .14; s.length_random = .7; s.brownian_factor = .05; s.use_advanced_hair = True
s.child_type = 'NONE'; s.root_radius = 1.0; s.tip_radius = 0.0; s.radius_scale = .0042; s.shape = .35; s.render_step = 5
mt = bpy.data.materials.new('hair'); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); em_ = nt.nodes.new('ShaderNodeEmission'); hi = nt.nodes.new('ShaderNodeHairInfo')
ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (.35, .35, .35, 1); ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
rnd = nt.nodes.new('ShaderNodeMath'); rnd.operation = 'MULTIPLY_ADD'; rnd.inputs[1].default_value = .35; rnd.inputs[2].default_value = .65
nt.links.new(hi.outputs['Random'], rnd.inputs[0])
mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1
nt.links.new(hi.outputs['Intercept'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], mul.inputs[6]); nt.links.new(rnd.outputs[0], mul.inputs[7])
nt.links.new(mul.outputs[2], em_.inputs['Color']); nt.links.new(em_.outputs[0], out.inputs['Surface'])
em.data.materials.append(mt); em.show_instancer_for_render = False
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 1.0; cam.sensor_fit = 'VERTICAL'
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.location = (0, -5, .5); co.rotation_euler = (math.radians(90), 0, 0)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 32; sc.render.film_transparent = True
sc.render.resolution_x = 256; sc.render.resolution_y = 512; sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.render.filepath = OUT; bpy.ops.render.render(write_still=True)
# ragged tips and a soft root, so no card shows a straight edge
from PIL import Image
from scipy.ndimage import gaussian_filter1d
im = np.array(Image.open(OUT)).astype(float) / 255; H, W = im.shape[:2]
rng = np.random.default_rng(3); n = gaussian_filter1d(rng.random(W), 2.0); n = (n - n.min()) / (n.max() - n.min())
top = (.45 + .55 * n) * (1 - .35 * np.abs(np.linspace(-1, 1, W)) ** 2)
yy = (1 - (np.arange(H) + .5) / H)[:, None]
im[:, :, 3] *= np.clip((top[None, :] - yy) / (.30 * top[None, :]), 0, 1) * np.clip(yy / .06, 0, 1)
Image.fromarray((im * 255).astype(np.uint8)).save(OUT); print('tuft', OUT)
