"""Check video frames from the game file: g5_video.py -- hazel_game.glb outdir CLIP [speed m/s] [seconds]
The GLB itself (baked textures) is imported; the clip plays at its recorded 30 fps on a 24 fps film, a cycle repeats over
the travel (speed > 0, striped floor every 0.5 m), the camera keeps a 3/4 front view on the hips. Env RX, RY, SAMPLES, LENS, AZ."""
import bpy, sys, os, math
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; src, out, clip = A[0], A[1], A[2]; speed = float(A[3]) if len(A) > 3 else 0.; secs = float(A[4]) if len(A) > 4 else 0.
E = lambda k, d: os.environ.get(k, d); os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); sc = bpy.context.scene; sc.render.fps = 24
arm = [o for o in sc.objects if o.type == 'ARMATURE'][0]; ad = arm.animation_data or arm.animation_data_create()
for t in list(ad.nla_tracks): t.mute = True
ac = [a for a in bpy.data.actions if a.name == clip or a.name.startswith(clip + '_')][0]; ad.action = ac
if hasattr(ad, 'action_slot') and len(ac.slots): ad.action_slot = ac.slots[0]
f0, f1 = (float(x) for x in ac.frame_range); per = f1 - f0 if speed > 0 else None   # a cycle's last key is its first again
n = int(round((secs or (f1 - f0) / 30) * 24)) + (0 if secs else 1)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0)); fl = bpy.context.object; fl.scale = (8, 60, 1)
m = bpy.data.materials.new('floor'); m.use_nodes = True; nt = m.node_tree; tc = nt.nodes.new('ShaderNodeNewGeometry'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); mt = nt.nodes.new('ShaderNodeMath'); mt.operation = 'PINGPONG'; mt.inputs[1].default_value = .5
gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .25; mx = nt.nodes.new('ShaderNodeMixRGB'); mx.inputs[1].default_value = (.30, .30, .32, 1); mx.inputs[2].default_value = (.52, .50, .46, 1)
nt.links.new(tc.outputs['Position'], sp.inputs[0]); nt.links.new(sp.outputs['Y'], mt.inputs[0]); nt.links.new(mt.outputs[0], gt.inputs[0]); nt.links.new(gt.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); fl.data.materials.append(m)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(E('SAMPLES', 16)); sc.cycles.use_denoising = True; sc.cycles.transparent_max_bounces = 16
sc.render.resolution_x = int(E('RX', 640)); sc.render.resolution_y = int(E('RY', 800)); sc.render.image_settings.file_format = 'PNG'
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .68, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = .9
for name, rot, en in (('key', (50, 0, 30), 3.2), ('fill', (60, 0, -120), 1.0), ('rim', (70, 0, 180), 1.5)):
    l = bpy.data.lights.new(name, 'SUN'); l.energy = en; l.angle = .2; lo = bpy.data.objects.new(name, l); sc.collection.objects.link(lo); lo.rotation_euler = [math.radians(a) for a in rot]
cd = bpy.data.cameras.new('c'); cd.lens = float(E('LENS', 70)); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
az = math.radians(float(E('AZ', 35))); D = 4.4
for k in range(n):
    f = f0 + k * 30 / 24
    if per: f = f0 + (f - f0) % per
    sc.frame_set(int(f), subframe=f % 1); y = -speed * k / 24; arm.location = (0, y, 0); bpy.context.view_layer.update()
    hp = arm.matrix_world @ arm.pose.bones['Hips'].head if not per else Vector((0, y, 0))
    cam.location = (hp.x + D * math.sin(az), hp.y - D * math.cos(az), 1.25); d = Vector((hp.x, hp.y, .82)) - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(out, f'f{k:03d}.png'); bpy.ops.render.render(write_still=True)
print('frames', n, 'clip', ac.name, 'keys', f0, f1)
