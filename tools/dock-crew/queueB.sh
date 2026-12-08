#!/bin/bash
# Runs stage B for each worker as soon as its stage A pictures are done (first seed of each view).
cd "${DOCKCREW:-.}"
for w in bull boar walrus hippo rhino bulldog wolf; do
  until grep -q ALL_A_DONE work/stageA.log; do sleep 20; done
  S=$(python3 -c "import json;print(json.load(open('specs/workers.json'))['$w']['seed'])")
  [ -f work/$w/final.glb ] || src/stageB.sh $w ref/${w}A_front_s0.65_$S.png ref/${w}A_right_s0.65_$S.png ref/${w}A_back_s0.55_$S.png >> work/queueB.log 2>&1
  echo "B $w $(date -u +%H:%M)" >> work/queueB.log
done
echo ALL_B_DONE >> work/queueB.log
