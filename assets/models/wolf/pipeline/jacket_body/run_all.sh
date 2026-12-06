#!/bin/bash
# jacket wolf: texture -> rig -> tail -> clips/export
set -e
cd /home/user/wolf/ai/jk
python3 finish2.py static.glb 0.003 2>&1 | grep -E "exported|Error|Traceback" || true
EYE="(0.050, -0.172, 1.795)" KY="[-0.30, -0.272, -0.25, -0.225, -0.20, -0.175]" KZ="[1.706, 1.704, 1.701, 1.699, 1.698, 1.698]" python3 rig_jk.py ${TRIS:-80000} 2>&1 | grep -E "saved rig|bone heat|weight fixes|teeth|Error|Traceback" || true
python3 dress_jk.py 2>&1 | grep -E "saved|Error|Traceback" || true
SNR=${SNR:-0.22} python3 anim_jk.py out/wolf_jacket_rigged.glb 2>&1 | grep -E "retargeted|exported|Error|Traceback" || true
