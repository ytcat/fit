#!/bin/bash
# Referee v2: wide A-pose guide (town/guide2.html ?arm=.5) so the arms come out of Hunyuan separate from the body.
cd /home/user/dockcrew; export WD=work/referee2/; S=/tmp/claude-0/s/334950749960/scratchpad; R=ref/ref2
# guides: src/compose2.py (front/right/back heads) + src/ref2_hands.py, done once by hand
Q="photorealistic 3d character render, realistic anthropomorphic rhinoceros boxing referee, natural realistic proportions"
D="realistic white rhinoceros head with wrinkled grey skin, broad strong shoulders, crisp white referee shirt with collar, black bow tie, dark navy trousers, black belt, black shoes, thin black gloves, arms held out from the body"
T="full body, standing, plain white background, soft studio lighting, detailed fabric"
export NEG_EXTRA="cartoon, toy, plush, mask, caricature, oversized head, open mouth, teeth, mutated, human, human head, boxing gloves, "
mkdir -p $R
python3 -u src/i2i.py $WD/c_front.png $R/C_front .6 901 2 "$Q, closed mouth, calm stern expression, $D, $T" > $WD/iC_front.log 2>&1
python3 -u src/i2i.py $WD/c_right.png $R/C_right .58 901 1 "side view, $Q, rhino head in profile with the horn on the nose, closed mouth, $D, $T" > $WD/iC_right.log 2>&1
NEG_EXTRA="face, eyes, horn, front view, cartoon, toy, caricature, human, human head, " python3 -u src/i2i.py $WD/c_back.png $R/C_back .5 901 1 "rear view seen from behind, $Q, back of the grey rhino head with small ears, $D, $T" > $WD/iC_back.log 2>&1
echo V2_A_DONE
