#!/bin/bash
# Stage B for one worker: picked pictures -> cut -> Hunyuan3D mesh -> Blender bake -> texture rules -> GLB -> modelled hard hat.
# stageB.sh <worker> <front.png> <right.png> <back.png>
cd "${DOCKCREW:-.}"; w=$1; export WD=$PWD/work/$w/
export SPEC=$(python3 -c "import json;print(json.dumps(json.load(open('specs/workers.json'))['$w']))")
python3 src/prep_imgs.py $2 $3 $4 2>&1 | grep -E "^front|^right|^back|Error"
[ -f work/$w/shape.glb ] || VIEWS=front,right HF_HUB_DISABLE_XET=1 HF_HUB_OFFLINE=1 python3 -u src/gen_shape.py hunyuan3d-dit-v2-mv 20 380 work/$w/shape.glb > work/$w/hy.log 2>&1
grep -E "^done|Traceback" work/$w/hy.log | tail -1
python3 src/prep2.py work/$w/shape.glb 60000 2048 2>&1 | grep -E "tris|Error|Traceback"
RULES=src/rules_generic.py python3 src/project.py 2>&1 | grep -E "vest|hand|confident|Error|Traceback"
python3 src/finish2.py work/$w/${w}_a.glb 0.003 2>&1 | grep -E "exported|Error|Traceback"
HC=$(python3 -c "import json;d=json.load(open('specs/workers.json'))['$w'];print(d['hatc'] if d['hat']=='hard' else '')")
if [ -n "$HC" ]; then python3 src/helmet.py work/$w/${w}_a.glb work/$w/final.glb $HC 2>&1 | grep -E "hat verts|exported|Error|Traceback"; else cp work/$w/${w}_a.glb work/$w/final.glb; fi
echo "stageB done $w"
