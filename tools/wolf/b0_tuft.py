"""Wolf stage B0 (Blender): a fur tuft picture with transparency: particle hair on a small strip, rendered by Cycles from the
side with a transparent film. Writes out/tuft.png (RGBA; roots at the bottom, tips at the top)."""
import bpy, os, sys, math
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
bpy.ops.mesh.primitive_plane_add(size=1); em = bpy.context.object; em.scale = (E('TW', .30), .02, 1); em.rotation_euler = (0, 0, 0)
bpy.ops.object.transform_apply(scale=True)
ps = em.modifiers.new('fur', 'PARTICLE_SYSTEM').particle_system; s = ps.settings
s.type = 'HAIR'; s.count = int(E('TN', 900)); s.hair_length = E('TL', .95); s.hair_step = 6; s.normal_factor = 1.0
s.factor_random = E("TFAN", .12); s.length_random = E("TLR", .75); s.brownian_factor = E('TBROWN', .06); s.use_advanced_hair = True
s.tangent_factor = .0; s.object_align_factor = (0, 0, 0)
s.child_type = 'NONE'; s.root_radius = E('TROOT', 1.0); s.tip_radius = 0.0; s.radius_scale = E('TRAD', .0045); s.shape = .35
s.display_step = 4; s.render_step = 5
s.kink = 'NO'; s.roughness_1 = .0
s.clump_factor = .0
mt = bpy.data.materials.new('hair'); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); em_ = nt.nodes.new('ShaderNodeEmission')
hi = nt.nodes.new('ShaderNodeHairInfo'); ramp = nt.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = (.28, .28, .30, 1); ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
rnd = nt.nodes.new('ShaderNodeMath'); rnd.operation = 'MULTIPLY_ADD'; rnd.inputs[1].default_value = .45; rnd.inputs[2].default_value = .55
nt.links.new(hi.outputs['Random'], rnd.inputs[0])
mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1
nt.links.new(hi.outputs['Intercept'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], mul.inputs[6]); nt.links.new(rnd.outputs[0], mul.inputs[7])
nt.links.new(mul.outputs[2], em_.inputs['Color']); nt.links.new(em_.outputs[0], out.inputs['Surface'])
em.data.materials.append(mt); em.show_instancer_for_render = False
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 1.0
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.location = (0, -5, .5); co.rotation_euler = (math.radians(90), 0, 0)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.render.film_transparent = True
sc.render.resolution_x = 256; sc.render.resolution_y = 512; cam.sensor_fit = 'VERTICAL'
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'
sc.render.filepath = os.path.abspath(OUT); bpy.ops.render.render(write_still=True); print('tuft', OUT)
# small finishing step on the picture: ragged tips and a soft root, so a card shows no straight edge
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d
im = np.array(Image.open(os.path.abspath(OUT))).astype(float) / 255; H, W = im.shape[:2]
rng = np.random.default_rng(3); n = gaussian_filter1d(rng.random(W), 2.0); n = (n - n.min()) / (n.max() - n.min())
top = (.45 + .55 * n) * (1 - .35 * np.abs(np.linspace(-1, 1, W)) ** 2)      # strand length per column
yy = (1 - (np.arange(H) + .5) / H)[:, None]                                 # 0 at the root .. 1 at the top
im[:, :, 3] *= np.clip((top[None, :] - yy) / (.30 * top[None, :]), 0, 1) * np.clip(yy / .06, 0, 1)
Image.fromarray((im * 255).astype(np.uint8)).save(os.path.abspath(OUT))
