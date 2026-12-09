#!/bin/bash
# Stage A for every worker in specs/workers.json: guide renders (front/right/back, game palette) -> SD img2img pictures.
# Strength .65 with an "<animal>-headed" lead and human negatives: at .75 SD turns the head into a man's face.
cd "${DOCKCREW:-.}"; S=${GSHOT_DIR:-.}; G=${FIT:-../..}/qa/dock-crew/guide.html
for w in ${@:-$(python3 -c "import json;print(' '.join(json.load(open('specs/workers.json'))))")}; do
  eval $(python3 -c "import json;d=json.load(open('specs/workers.json'))['$w'];print(f\"OUT={d['outfit']} HAT={d['hat']} SEED={d['seed']} PAL='{d['pal']}'\")")
  DESC=$(python3 -c "import json;print(json.load(open('specs/workers.json'))['$w']['desc'])")
  mkdir -p work/$w
  for v in "front 0" "right 1.5708" "back 3.1416"; do set -- $v
    [ -f work/$w/g_$1.png ] || node $S/gshot.cjs $G work/$w/g_$1.png "tier=2&n=1&seed=3&species=$w&outfit=$OUT&pose=idle&hat=$HAT&build=broad&yaw=$2&pal=$PAL" > /dev/null 2>&1 || echo "guide fail $w $1"
  done
  T="anthropomorphic animal dock worker, photorealistic 3d character render, full body, plain white background, soft studio lighting, detailed fur, detailed fabric"
  export NEG_EXTRA="human, man, person, human head, human eyes, beard, hair on head, "
  [ -f ref/${w}A_front_s0.65_$SEED.png ] || python3 -u src/i2i.py work/$w/g_front.png ref/${w}A_front .65 $SEED 2 "a $w-headed animal creature, realistic $w head, $DESC, $T" > work/$w/i2i_front.log 2>&1
  python3 -u src/i2i.py work/$w/g_right.png ref/${w}A_right .65 $SEED 1 "side view, a $w-headed animal creature, realistic $w head in profile, $DESC, $T" > work/$w/i2i_right.log 2>&1
  NEG_EXTRA="face, eyes, snout, nose, human hair, human head, front view, human, man, " python3 -u src/i2i.py work/$w/g_back.png ref/${w}A_back .55 $SEED 1 "rear view seen from behind, back of the $w head, $DESC, $T" > work/$w/i2i_back.log 2>&1
  echo "stageA done $w $(ls ref/${w}A_* | wc -l)"
done
echo ALL_A_DONE
