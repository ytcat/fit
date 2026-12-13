"""Recorded motion -> neutral form.  python3 extract.py <skeleton.glb> <out.npz>
Reads a motion-capture skeleton clip (100STYLE or CMU layout) in Blender and writes joint positions of a standard human, 30 frames a second,
z up, metres, facing -y at rest. Nothing in the output depends on the character that will play it."""
import bpy, numpy as np, sys
src, out = sys.argv[-2], sys.argv[-1]
MAPS = {  # canonical joint -> source bone (head of the bone)
 'style100': dict(hips='Hips', waist='Chest', spine='Chest2', neck='Neck', head='Head', top='Head_end', hipL='LeftHip', kneeL='LeftKnee', ankleL='LeftAnkle', toeL='LeftToe', hipR='RightHip', kneeR='RightKnee', ankleR='RightAnkle', toeR='RightToe',
                  shL='LeftShoulder', elbowL='LeftElbow', wristL='LeftWrist', handL='LeftWrist_end', shR='RightShoulder', elbowR='RightElbow', wristR='RightWrist', handR='RightWrist_end'),
 'cmu': dict(hips='root', waist='upperback', spine='upperback', neck='lowerneck', head='head', top='head_end', hipL='lfemur', kneeL='ltibia', ankleL='lfoot', toeL='ltoes', hipR='rfemur', kneeR='rtibia', ankleR='rfoot', toeR='rtoes',
             shL='lhumerus', elbowL='lradius', wristL='lwrist', handL='lfingers', shR='rhumerus', elbowR='rradius', wristR='rwrist', handR='rfingers')}
HANDS = {'style100': ('LeftWrist', 'RightWrist'), 'cmu': ('lwrist', 'rwrist')}   # the bone that carries the turn of the hand (forearm twist and wrist bend); CMU's small 'hand' bone past it is too noisy to use
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
a = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; sc = bpy.context.scene; act = bpy.data.actions[0]; f0, f1 = act.frame_range
kind = 'cmu' if 'lfemur' in a.data.bones else 'style100'; M = MAPS[kind]; J = list(M); FPS = 30; n = int((f1 - f0) / sc.render.fps * FPS) + 1
P = np.zeros((n, len(J), 3)); H = np.zeros((n, 3, 3)); W = np.zeros((n, 2, 3, 3)); WB = HANDS[kind]; wrest = [np.array((a.matrix_world @ a.data.bones[b].matrix_local).to_3x3()) for b in WB]; hb = a.data.bones[M['head']]; hrest = np.array((a.matrix_world @ hb.matrix_local).to_3x3())
for i in range(n):
    f = min(f1, f0 + i * sc.render.fps / FPS); sc.frame_set(int(f), subframe=f - int(f))
    for j, k in enumerate(J): P[i, j] = (a.matrix_world @ a.pose.bones[M[k]].matrix).translation
    H[i] = np.array((a.matrix_world @ a.pose.bones[M['head']].matrix).to_3x3()) @ hrest.T          # the head's turn from its rest pose
    for w_, b in enumerate(WB): W[i, w_] = np.array((a.matrix_world @ a.pose.bones[b].matrix).to_3x3()) @ wrest[w_].T   # each hand's turn from the rest pose (arms out, palms down)
rest = np.array([a.matrix_world @ a.data.bones[M[k]].head_local for k in J])
ground = float(np.percentile(np.minimum(P[:, J.index('toeL'), 2], P[:, J.index('toeR'), 2]), 2)); P[:, :, 2] -= ground; rest[:, 2] -= rest[:, 2].min()
np.savez_compressed(out, P=P, H=H, W=W, joints=J, rest=rest, fps=FPS, kind=kind, source=src.split('/')[-1]); print('saved', out, kind, P.shape, 'seconds', round(n / FPS, 2), 'ground', round(ground, 3))
