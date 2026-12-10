#!/bin/bash
# Redo single views after review: town/redo.sh <who> <right|back> [seed offset, default 5]. The new picture replaces the reviewed one
# (the old one goes to ref/old/) under the name the stage B queue reads.
cd /home/user/dockcrew; w=$1; v=$2; o=${3:-5}
SEED=$(python3 -c "import json;print(json.load(open('specs/town.json'))['$w']['seed'])")
A=$(python3 -c "import json;print(json.load(open('specs/town.json'))['$w']['animal'])")
DESC=$(python3 -c "import json;print(json.load(open('specs/town.json'))['$w']['desc'].replace('anthropomorphic ',''))")
Q="photorealistic 3d character render, realistic anthropomorphic $A, natural realistic proportions"
T="full body, standing, plain white background, soft studio lighting, detailed fur, detailed fabric"
mkdir -p ref/old tmp_redo
if [ $v = right ]; then
  NEG_EXTRA="human, human head, human face, human hand, bare skin, bald, tongue, open mouth, caricature, distorted, cartoon, " python3 -u src/i2i.py work/$w/g_right.png tmp_redo/${w}_right .65 $((SEED+o)) 1 "side view, $Q, realistic $A head in profile, furry animal paws, fur on hands, $DESC, $T" > work/$w/redo_right.log 2>&1
  N=ref/${w}B_right_s0.65_$SEED.png; S=tmp_redo/${w}_right_s0.65_$((SEED+o)).png
else
  NEG_EXTRA="face, eyes, snout, front view, human, bald, bare skin, caricature, distorted, cartoon, " python3 -u src/i2i.py work/$w/g_back.png tmp_redo/${w}_back .55 $((SEED+o)) 1 "rear view seen from behind, $Q, back of the furry $A head with fur, furry animal paws, $DESC, $T" > work/$w/redo_back.log 2>&1
  N=ref/${w}B_back_s0.55_$SEED.png; S=tmp_redo/${w}_back_s0.55_$((SEED+o)).png
fi
[ -f $S ] && { [ -f $N ] && mv $N ref/old/$(basename $N .png)_r$(date +%s).png; mv $S $N; echo "redo done $w $v $(date -u +%H:%M)"; } || echo "redo fail $w $v"
