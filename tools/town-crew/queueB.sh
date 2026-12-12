#!/bin/bash
# Stage B (3D shape + texture) then the atlas for each town figure, as soon as its stage A pictures exist. Skips finished work.
cd /home/user/dockcrew
for w in ${@:-cop kid suit officecat mom girl teen skater cleaner builder hyena shopkeep seller granny dad lanky boxer grandpa badger ewe}; do
  S=$(python3 -c "import json;print(json.load(open('specs/town.json'))['$w']['seed'])")
  until grep -q ALL_A_DONE work/townA.log && [ -f work/A_final ] && [ -f ref/${w}.pick ]; do sleep 30; done
  F=$(ls ref/${w}B_front_s0.65_*.png | head -1); [ -f ref/${w}.pick ] && F=$(cat ref/${w}.pick)
  [ -f work/$w/final.glb ] || town/stageB.sh $w $F ref/${w}B_right_s0.65_$S.png ref/${w}B_back_s0.55_$S.png >> work/townB.log 2>&1
  [ -f work/$w/atlasT/walk7_4.png ] || SKIP_DONE=1 POSES=idle,walk0,walk1,walk2,walk3,walk4,walk5,walk6,walk7 python3 src/atlas2.py work/$w/final.glb work/$w/atlasT 128 20 > work/$w/atlasT.log 2>&1
  [ -f work/$w/atlasT/cheer_4.png ] || SKIP_DONE=1 POSES=raise,clapA,clapB,pumpMid,cheer python3 src/atlas2.py work/$w/final.glb work/$w/atlasT 128 20 > work/$w/atlasC.log 2>&1
  python3 town/pack_town.py $w /home/user/fit/assets/town-crew/$w.webp >> work/townB.log 2>&1
  echo "B $w $(date -u +%H:%M)" >> work/townB.log
done
echo ALL_B_DONE >> work/townB.log
