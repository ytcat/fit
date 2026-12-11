#!/bin/bash
cd /home/user/dockcrew
export NEG_EXTRA="body, legs, landscape, grass, sky, gold horns, yellow horns, cropped, cut off, cartoon, toy, mask, open mouth, human, drawing, "
python3 -u src/i2i.py work/referee/h2_right.png ref/refereeH3_right .62 871 4 "studio photograph of an isolated white rhinoceros head only, complete head in side profile facing right, long head with square lip, large grey front horn on the nose and a smaller grey second horn, small eye, wrinkled grey skin, ears up, cut out on a plain pure white background" > work/referee/iH3_right.log 2>&1
Q="photorealistic 3d character render, realistic anthropomorphic rhinoceros boxing referee"
D="realistic white rhinoceros head, wrinkled grey skin, crisp white referee shirt with collar and pockets, black bow tie, dark navy trousers, black shoes, black gloves"
export NEG_EXTRA="cartoon, toy, plush, mask, costume head, caricature, open mouth, teeth, mutated, human, human head, "
python3 -u src/i2i.py work/referee/e_front.png ref/refereeE_front .3,.38 881 2 "$Q, closed mouth, calm stern expression, $D, full body, standing, plain white background, soft studio lighting" > work/referee/iE_front.log 2>&1
echo REF_C_DONE
