#!/bin/bash
# Referee head pass: photo-real rhino head front / profile from head-only guides (work/referee/h_*.png)
cd /home/user/dockcrew; SEED=${1:-841}
export NEG_EXTRA="cartoon, toy, plush, mask, costume, big cute eyes, caricature, bull horns, open mouth, teeth, human, drawing, 3d render, "
python3 -u src/i2i.py work/referee/h_front.png ref/refereeH_front .72,.8 $SEED 2 "wildlife photograph of a white rhinoceros head, front view facing the camera, large front horn on the nose and a smaller second horn, small eyes on the sides, wide square lip, thick wrinkled grey skin, ears up, plain white background, sharp detail" > work/referee/iH_front.log 2>&1
python3 -u src/i2i.py work/referee/h_right.png ref/refereeH_right .72 $SEED 2 "wildlife photograph of a white rhinoceros head in side profile, long head, large front horn on the nose and a smaller second horn, small eye, thick wrinkled grey skin, ears up, plain white background, sharp detail" > work/referee/iH_right.log 2>&1
echo REF_H_DONE
