import bpy
bpy.ops.wm.open_mainfile(filepath='/home/user/wolf/ai/jk/anim.blend')
arm = bpy.data.objects['Armature']; sc = bpy.context.scene
for nm in ('Guard_Idle', 'Jab', 'Cross', 'Hook', 'Walk', 'Talk'):
    act = bpy.data.actions[nm]; arm.animation_data.action = act
    try: arm.animation_data.action_slot = act.slots[0]
    except Exception: pass
    f0, f1 = map(int, act.frame_range); best = None
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        hl = (arm.matrix_world @ arm.pose.bones['Hand.L'].head); hr = (arm.matrix_world @ arm.pose.bones['Hand.R'].head)
        v = min(hl.y, hr.y)
        if nm == 'Hook': v = -max(abs(hl.x - 0) if hl.z > 1.3 else 0, abs(hr.x) if hr.z > 1.3 else 0) * 0 + min(hl.y, hr.y)
        if best is None or v < best[0]: best = (v, f)
    print(nm, f0, f1, 'peak', best)
