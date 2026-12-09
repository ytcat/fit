#!/bin/bash
# Stage A for town figures (specs/town.json): guide pictures of the game's own civilian walker -> SD img2img pictures ("B" recipe:
# realism and a calm closed-mouth face first in the prompt - SD 1.5 reads only 77 tokens - and the strange looks first in the negatives).
cd /home/user/dockcrew; S=/tmp/claude-0/s/334950749960/scratchpad; G=/home/user/dockcrew/town/guide2.html
for w in ${@:-$(python3 -c "import json;print(' '.join(json.load(open('specs/town.json'))))")}; do
  SEED=$(python3 -c "import json;print(json.load(open('specs/town.json'))['$w']['seed'])")
  A=$(python3 -c "import json;print(json.load(open('specs/town.json'))['$w']['animal'])")
  DESC=$(python3 -c "import json;print(json.load(open('specs/town.json'))['$w']['desc'].replace('anthropomorphic ',''))")
  mkdir -p work/$w
  for v in "front 0" "right 1.5708" "back 3.1416"; do set -- $v
    [ -f work/$w/g_$1.png ] || node $S/gshot.cjs $G work/$w/g_$1.png "who=$w&yaw=$2" > /dev/null 2>&1 || echo "guide fail $w $1"
  done
  Q="photorealistic 3d character render, realistic anthropomorphic $A, natural realistic proportions"
  T="full body, standing, plain white background, soft studio lighting, detailed fur, detailed fabric"
  export NEG_EXTRA="tongue, open mouth, teeth, caricature, exaggerated, distorted face, oversized head, long whiskers, mutated, cartoon, human, human head, "
  [ -f ref/${w}B_front_s0.65_$((SEED+2)).png ] || python3 -u src/i2i.py work/$w/g_front.png ref/${w}B_front .65 $SEED 3 "$Q, realistic $A head with closed mouth and calm natural expression, $DESC, $T" > work/$w/i2iB_front.log 2>&1
  [ -f ref/${w}B_right_s0.65_$SEED.png ] || python3 -u src/i2i.py work/$w/g_right.png ref/${w}B_right .65 $SEED 1 "side view, $Q, realistic $A head in profile with closed mouth, $DESC, $T" > work/$w/i2iB_right.log 2>&1
  [ -f ref/${w}B_back_s0.55_$SEED.png ] || NEG_EXTRA="face, eyes, snout, nose, front view, caricature, distorted, cartoon, human, human head, " python3 -u src/i2i.py work/$w/g_back.png ref/${w}B_back .55 $SEED 1 "rear view seen from behind, $Q, back of the $A head, $DESC, $T" > work/$w/i2iB_back.log 2>&1
  echo "stageA done $w $(ls ref/${w}B_* | wc -l) $(date -u +%H:%M)"
done
echo ALL_A_DONE
