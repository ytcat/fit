#!/bin/bash
# Referee stage A: SD img2img on the composed guides (town body + rhino head, work/referee/c_*.png). $1 = seed, $2 = strength
cd /home/user/dockcrew; SEED=${1:-821}; ST=${2:-.6}
A="rhinoceros"; Q="photorealistic 3d character render, realistic anthropomorphic rhinoceros boxing referee, natural realistic proportions"
D="realistic grey rhino head with a large horn on the nose and a small second horn, small eyes, thick wrinkled grey skin, broad strong shoulders, crisp white referee shirt with collar, black bow tie, dark navy trousers, black belt, black shoes, black gloves"
T="full body, standing, plain white background, soft studio lighting, detailed skin, detailed fabric"
export NEG_EXTRA="cartoon, toy, plush, big cute eyes, caricature, oversized head, bull horns, horns on top of head, open mouth, teeth, mutated, human, human head, "
python3 -u src/i2i.py work/referee/c_front.png ref/refereeC_front .5,.62 $SEED 2 "$Q, closed mouth, calm stern expression, $D, $T" > work/referee/iC_front.log 2>&1
python3 -u src/i2i.py work/referee/c_right.png ref/refereeC_right $ST $SEED 1 "side view, $Q, rhino head in profile with the horn on the nose, closed mouth, $D, $T" > work/referee/iC_right.log 2>&1
NEG_EXTRA="face, eyes, horn, front view, cartoon, toy, caricature, human, human head, " python3 -u src/i2i.py work/referee/c_back.png ref/refereeC_back .5 $SEED 1 "rear view seen from behind, $Q, back of the grey rhino head with small ears, $D, $T" > work/referee/iC_back.log 2>&1
echo REF_A_DONE
