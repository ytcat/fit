#!/bin/bash
cd /home/user/dockcrew
Q="photorealistic 3d character render, realistic anthropomorphic rhinoceros boxing referee, natural realistic proportions"
D="realistic white rhinoceros head with wrinkled grey skin, thick neck, broad strong shoulders, crisp white referee shirt with collar, black bow tie, dark navy trousers, black belt, black shoes, black gloves"
T="full body, standing, plain white background, soft studio lighting, detailed skin, detailed fabric"
export NEG_EXTRA="cartoon, toy, plush, mask, costume head, caricature, oversized head, open mouth, teeth, mutated, human, human head, "
python3 -u src/i2i.py work/referee/d_front.png ref/refereeD_front .35,.45 861 2 "$Q, closed mouth, calm stern expression, $D, $T" > work/referee/iD_front.log 2>&1
export NEG_EXTRA="body, legs, landscape, grass, sky, background, cartoon, toy, mask, open mouth, human, drawing, "
python3 -u src/i2i.py work/referee/h_right.png ref/refereeH2_right .6 851 4 "studio photograph of an isolated white rhinoceros head only, side profile facing right, long head, large front horn on the nose and a smaller second horn, small eye, wrinkled grey skin, ears up, cut out on a plain pure white background" > work/referee/iH2_right.log 2>&1
echo REF_B_DONE
