"""bpy: bake normal from photo-derived height + AO, final PBR material, export GLB."""
import bpy, sys, numpy as np, os, time
from PIL import Image, ImageFilter
W = '/home/user/wolf/ai/jk/'
OUT = sys.argv[1]; BUMP = float(sys.argv[2]) if len(sys.argv) > 2 else 0.003
bpy.ops.wm.open_mainfile(filepath=W + 'stage.blend')
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
o = bpy.data.objects['body']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
h = np.load(W + 'h.npy'); r = np.load(W + 'r.npy'); R = h.shape[0]
himg = bpy.data.images.new('h', R, R, alpha=False, float_buffer=True); himg.colorspace_settings.name = 'Non-Color'
buf = np.ones((R, R, 4), np.float32); buf[..., :3] = h[..., None]; himg.pixels.foreach_set(buf.ravel())
mat = o.data.materials[0]; nt = mat.node_tree; nt.nodes.clear()
bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], outn.inputs['Surface'])
ht = nt.nodes.new('ShaderNodeTexImage'); ht.image = himg; ht.interpolation = 'Cubic'
bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Distance'].default_value = BUMP
nt.links.new(ht.outputs['Color'], bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], bs.inputs['Normal'])
nimg = bpy.data.images.new('nrm', R, R, alpha=False); nimg.colorspace_settings.name = 'Non-Color'
tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nimg; nt.nodes.active = tn
sc.cycles.samples = 1; sc.render.bake.margin = 6; sc.render.bake.use_clear = True
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
nimg.filepath_raw = W + 'nrm.png'; nimg.file_format = 'PNG'; nimg.save()
ao = np.load(W + 'maps.npz')['ao']
ao = np.asarray(Image.fromarray((np.clip(ao, 0, 1) * 255).astype(np.uint8)).resize((R, R), Image.BICUBIC).filter(ImageFilter.GaussianBlur(R / 1024)), np.float32) / 255
mt = np.load(W + 'm.npy') if os.path.exists(W + 'm.npy') else np.zeros_like(r)
orm = np.stack([0.35 + 0.65 * ao, r, mt], -1)
Image.fromarray((np.clip(orm, 0, 1) * 255 + 0.5).astype(np.uint8)[::-1]).save(W + 'orm.png')
nt.nodes.clear()
bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], outn.inputs['Surface'])
ci = bpy.data.images.load(W + 'col.png'); oi = bpy.data.images.load(W + 'orm.png'); oi.colorspace_settings.name = 'Non-Color'
ni = bpy.data.images.load(W + 'nrm.png'); ni.colorspace_settings.name = 'Non-Color'
tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = ci; to = nt.nodes.new('ShaderNodeTexImage'); to.image = oi; tnn = nt.nodes.new('ShaderNodeTexImage'); tnn.image = ni
sep = nt.nodes.new('ShaderNodeSeparateColor'); nm = nt.nodes.new('ShaderNodeNormalMap')
nt.links.new(tc.outputs['Color'], bs.inputs['Base Color']); nt.links.new(to.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bs.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], bs.inputs['Metallic'])
nt.links.new(tnn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat'); g.nodes.new('NodeGroupInput')
grp = nt.nodes.new('ShaderNodeGroup'); grp.node_tree = g; nt.links.new(sep.outputs['Red'], grp.inputs['Occlusion'])
mat.name = 'wolf'; o.name = 'Wolf'
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_apply=True)
print('exported', os.path.getsize(OUT) / 1e6, 'MB')
