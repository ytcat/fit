#!/bin/bash
# jacket wolf v10: (project.py + texfix9.py done before) -> v7 head transplant -> neck seam -> head atlas + fur -> rig (normal bake high->low) -> gloves/chain/tail -> clips/export
set -e
cd /home/user/wolf/ai/jk
python3 head_tx.py 2>&1 | grep -E "head7|conformed|removed|saved|Error|Traceback" || true
python3 neck10.py 2>&1 | grep -E "band|smoothed|saved|Error|Traceback" || true
python3 headtex10.py 2>&1 | grep -E "picture fur|nose tip|baked|written|repainted|damped|saved|Error|Traceback" || true
EYE="(0.0551, -0.1834, 1.8042)" KY="[-0.3367, -0.2978, -0.2719, -0.2395, -0.2071, -0.1801]" KZ="[1.6973, 1.6973, 1.693, 1.6886, 1.6865, 1.6865]" python3 rig_jk.py ${TRIS:-70000} 2>&1 | grep -E "chain lumps|decimated|baked|joined|saved rig|bone heat|weight fixes|teeth|lip chain|Error|Traceback" || true
python3 dress_jk.py 2>&1 | grep -E "cuff|gloves|Wolf_Chain|fur cards|saved|Error|Traceback" || true
CLR=${CLR:-0.10} SNR=${SNR:-0.30} SN_SIDE=${SN_SIDE:-0.20} HAND_UP=${HAND_UP:--0.05} WRIST_FLEX=${WRIST_FLEX:-12} python3 anim_jk.py out/wolf_jacket_rigged.glb 2>&1 | grep -E "retargeted|exported|Error|Traceback" || true
