"""bpy: add animation clips to work/rig.blend, export GLB (+FBX), optional check renders.
usage: anim.py out.glb [render_dir]"""
import bpy, sys, os, math
from mathutils import Euler, Quaternion, Vector
W = '/home/user/alligator/ai/work/'
OUT = os.path.abspath(sys.argv[1]); RDIR = sys.argv[2] if len(sys.argv) > 2 else None
bpy.ops.wm.open_mainfile(filepath=W + 'rig.blend')
sc = bpy.context.scene; sc.render.fps = 30
arm = bpy.data.objects['Armature']; o = bpy.data.objects['Alligator']
for pb in arm.pose.bones:
    pb.rotation_mode = 'QUATERNION'
R = math.radians


def q(name, x=0, y=0, z=0):
    """rotation given in armature axes (X = character's left, -Y = forward, Z = up), relative to the parent's pose"""
    B = arm.data.bones[name].matrix_local.to_quaternion()
    Rw = Euler((R(x), R(y), R(z)), 'XYZ').to_quaternion()
    return B.inverted() @ Rw @ B


def mirror(pose):
    out = {}
    for n, v in pose.items():
        if n == '_hips':
            out[n] = (-v[0], v[1], v[2]); continue
        m = n[:-1] + ('R' if n.endswith('L') else 'L') if n[-2:] in ('.L', '.R') else n
        out[m] = (v[0], -v[1], -v[2])
    return out


GUARD = {
    '_hips': (0, 0, -0.05),
    'Hips': (2, 0, -8), 'Spine': (3, 0, -6), 'Chest': (3, 0, -6), 'Neck': (0, 0, 8), 'Head': (4, 0, 10),
    'UpLeg.L': (-22, 0, 0), 'LowLeg.L': (30, 0, 0), 'Foot.L': (-8, 0, 0),
    'UpLeg.R': (8, 0, -14), 'LowLeg.R': (22, 0, 0), 'Foot.R': (-30, 0, 0),
    'UpperArm.L': (-40, -14, -8), 'Forearm.L': (-80, 0, 0), 'Hand.L': (-8, 0, 0),
    'UpperArm.R': (-28, 14, 10), 'Forearm.R': (-98, 0, 0), 'Hand.R': (-8, 0, 0),
    'Tail1': (0, 0, 4), 'Tail2': (0, 0, 4), 'Tail3': (0, 0, 3),
}


def P(base, **over):
    d = dict(base)
    for k, v in over.items():
        d[k.replace('_L', '.L').replace('_R', '.R') if k != '_hips' else k] = v
    return d


def apply(pose, frame, key=True):
    for pb in arm.pose.bones:
        v = pose.get(pb.name, (0, 0, 0))
        pb.rotation_quaternion = q(pb.name, *v)
        if key:
            pb.keyframe_insert('rotation_quaternion', frame=frame)
    hp = arm.pose.bones['Hips']; B = arm.data.bones['Hips'].matrix_local.to_3x3()
    hp.location = B.inverted() @ Vector(pose.get('_hips', (0, 0, 0)))
    if key:
        hp.keyframe_insert('location', frame=frame)


def clip(name, keys):
    arm.animation_data_create()
    act = bpy.data.actions.new(name); arm.animation_data.action = act
    prevq = {}
    for f, pose in keys:
        apply(pose, f)
        for pb in arm.pose.bones:       # keep quaternions on the same hemisphere between keys
            if pb.name in prevq and prevq[pb.name].dot(pb.rotation_quaternion) < 0:
                pb.rotation_quaternion.negate(); pb.keyframe_insert('rotation_quaternion', frame=f)
            prevq[pb.name] = pb.rotation_quaternion.copy()
    arm.animation_data.action = None
    tr = arm.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, int(keys[0][0]), act); st.name = name; tr.mute = True
    return act


REST = {}
G = GUARD
breath = P(G, _hips=(0, 0, -0.062), Chest=(5, 0, -6), UpperArm_L=(-38, -14, -8), UpperArm_R=(-26, 14, 10), Tail1=(0, 0, -5), Tail2=(0, 0, -6), Tail3=(0, 0, -6), Tail4=(0, 0, -5))
sway = P(G, Tail1=(0, 0, 8), Tail2=(0, 0, 8), Tail3=(0, 0, 7), Tail4=(0, 0, 6))
clip('Idle_Stand', [(1, REST), (30, {'Chest': (1.5, 0, 0), 'Head': (-1, 0, 0), 'Tail2': (0, 0, 5), 'Tail3': (0, 0, 6), 'Tail4': (0, 0, 6)}), (60, REST),
                    (90, {'Chest': (1.5, 0, 0), 'Head': (-1, 0, 0), 'Tail2': (0, 0, -5), 'Tail3': (0, 0, -6), 'Tail4': (0, 0, -6)}), (120, REST)])
clip('Guard_Idle', [(1, sway), (16, breath), (31, sway), (46, breath), (61, sway)])
jab = P(G, Hips=(3, 0, -14), Spine=(4, 0, -12), Chest=(5, 0, -14), Neck=(0, 0, 14), Head=(4, 0, 22), Shoulder_L=(0, 0, -12), UpperArm_L=(-84, -4, 0), Forearm_L=(-6, 0, 0), Hand_L=(0, 0, 0))
clip('Jab', [(1, G), (5, jab), (7, jab), (13, G)])
cross = P(G, _hips=(0.02, -0.04, -0.06), Hips=(4, 0, 12), Spine=(5, 0, 12), Chest=(6, 0, 14), Neck=(0, 0, -12), Head=(4, 0, -18), Shoulder_R=(0, 0, 12),
          UpperArm_R=(-84, 4, 0), Forearm_R=(-6, 0, 0), Hand_R=(0, 0, 0), UpperArm_L=(-34, -14, -10), Forearm_L=(-96, 0, 0), UpLeg_R=(0, 0, -6), LowLeg_R=(32, 0, 0), Foot_R=(-34, 0, 0))
windc = P(G, Hips=(2, 0, -14), Chest=(3, 0, -12))
clip('Cross', [(1, G), (4, windc), (9, cross), (12, cross), (20, G)])
hook_w = P(G, Hips=(2, 0, 6), Spine=(3, 0, 6), Chest=(3, 0, 8), UpperArm_L=(-30, -55, 10), Forearm_L=(-85, 0, 0))
hook = P(G, Hips=(2, 0, -24), Spine=(3, 0, -18), Chest=(4, 0, -20), Head=(4, 0, 34), Neck=(0, 0, 18), UpperArm_L=(-60, -62, -30), Forearm_L=(-85, 0, 0))
clip('Hook', [(1, G), (6, hook_w), (11, hook), (14, hook), (22, G)])
block = P(G, _hips=(0, 0, -0.07), Spine=(5, 0, -4), Chest=(7, 0, -4), Head=(10, 0, 6), UpperArm_L=(-62, -6, -14), Forearm_L=(-108, 0, 0), UpperArm_R=(-58, 6, 14), Forearm_R=(-112, 0, 0))
clip('Block', [(1, G), (5, block), (25, block), (31, G)])
hit = P(G, _hips=(0, 0.05, -0.04), Spine=(-6, 0, -4), Chest=(-10, 0, 6), Neck=(-10, 0, 0), Head=(-18, 0, -18), UpperArm_L=(-30, -20, -6), UpperArm_R=(-20, 18, 8))
clip('Hit', [(1, G), (4, hit), (8, hit), (18, G)])
# talk: jaw + small head motion, on the standing pose
tk = []
for f, a, h in ((1, 0, 0), (4, 16, 2), (7, 4, 0), (10, 20, -2), (14, 6, 1), (17, 24, 3), (21, 3, 0), (24, 14, -2), (28, 18, 1), (32, 2, 0), (36, 10, 2), (40, 0, 0)):
    tk.append((f, {'Jaw': (a * 0.9, 0, 0), 'Head': (-a * 0.28 + h, 0, h * 1.5), 'Neck': (-a * 0.08, 0, 0)}))
clip('Talk', tk)
ROAR = {'Jaw': (30, 0, 0), 'Head': (-20, 0, 0), 'Neck': (-9, 0, 0), 'Chest': (-5, 0, 0)}
clip('Roar', [(1, REST), (4, {'Jaw': (3, 0, 0), 'Head': (4, 0, 0)}), (11, ROAR), (30, {'Jaw': (27, 0, 0), 'Head': (-18, 0, 4), 'Neck': (-9, 0, 0), 'Chest': (-5, 0, 0)}), (42, REST)])
TALKP = {'Jaw': (17, 0, 0), 'Head': (-5, 0, 0)}
apply(REST, 1, key=False)
# blink morph clip
key = o.data.shape_keys; key.animation_data_create()
act = bpy.data.actions.new('Blink'); key.animation_data.action = act
kb = key.key_blocks['Blink']
for f, v in ((1, 0), (3, 1), (5, 1), (9, 0)):
    kb.value = v; kb.keyframe_insert('value', frame=f)
key.animation_data.action = None
tr = key.animation_data.nla_tracks.new(); tr.name = 'Blink'; tr.strips.new('Blink', 1, act); tr.mute = True
kb.value = 0
bpy.ops.wm.save_as_mainfile(filepath=W + 'anim.blend')
if RDIR:
    os.makedirs(RDIR, exist_ok=True)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 12; sc.render.resolution_x = sc.render.resolution_y = 520
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.8, 0.8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (R(55), 0, R(-35)); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 105

    def shot(name, loc, tgt, pose=None, blink=0.0):
        apply(pose or REST, 1, key=False); kb.value = blink
        cam.location = loc; d = Vector(tgt) - Vector(loc); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(RDIR, name + '.png'); bpy.ops.render.render(write_still=True)
    F = ((2.6, -4.6, 1.5), (0, 0, 1.0)); S = ((-5.2, -0.6, 1.3), (0, -0.1, 1.0))
    if not os.environ.get('MOUTHONLY'):
        shot('guard', *F, G); shot('guard_side', *S, G); shot('jab', *S, jab); shot('jab_f', *F, jab); shot('cross', *F, cross); shot('cross_s', *S, cross); shot('hook', *F, hook); shot('block', *F, block)
    if os.environ.get('POSEONLY'):
        sys.exit()
    HS = ((-1.6, -1.0, 1.9), (0, -0.45, 1.84))
    shot('mouth_closed', *HS); shot('mouth_talk', *HS, TALKP); shot('mouth_roar', (-1.7, -1.1, 1.95), (0, -0.45, 1.88), ROAR); shot('mouth_front', (0.55, -2.3, 1.72), (0, -0.5, 1.86), ROAR); shot('mouth_34', (-1.0, -2.0, 2.0), (0, -0.5, 1.87), ROAR); shot('closed_below', (-1.0, -1.7, 1.55), (0, -0.5, 1.8)); shot('closed_front', (0.5, -2.3, 1.85), (0, -0.5, 1.82))
    if os.environ.get('MOUTHONLY'):
        sys.exit()
    shot('blink', (-0.9, -1.2, 2.15), (-0.09, -0.41, 1.93), None, 1.0); shot('eye_open', (-0.9, -1.2, 2.15), (-0.09, -0.41, 1.93))
    apply(REST, 1, key=False); kb.value = 0
for ob in list(bpy.data.objects):
    if ob.type in ('LIGHT', 'CAMERA'):
        bpy.data.objects.remove(ob)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='JPEG', export_image_quality=93, export_yup=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_morph=True, export_skins=True, export_frame_range=False, export_force_sampling=True)
print('exported glb', os.path.getsize(OUT) / 1e6, 'MB')
try:
    bpy.ops.export_scene.fbx(filepath=OUT[:-4] + '.fbx', add_leaf_bones=False, bake_anim=True, bake_anim_use_nla_strips=True, bake_anim_use_all_actions=False, path_mode='COPY', embed_textures=True)
    print('exported fbx', os.path.getsize(OUT[:-4] + '.fbx') / 1e6, 'MB')
except Exception as ex:
    print('fbx export failed', ex)
