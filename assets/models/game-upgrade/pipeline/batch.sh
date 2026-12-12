#!/bin/bash
cd /tmp/claude-0/s/334950749960/scratchpad/g; mkdir -p final vid
s(){ CLIP=$2 FRAME=$3 VIEWS=$4 SPP=40 RES=720 timeout 3000 python3 shot.py $1.blend final/$1_$2 2>&1 | grep -i "error\|Trace" -A3 | head -5; }
v(){ mkdir -p vid/$1_$2; CLIP=$2 SEQ=$3 VIEWS=$4 SPP=14 RES=480 timeout 6000 python3 shot.py $1.blend vid/$1_$2/f 2>&1 | grep -i "error\|Trace" -A3 | head -5; ffmpeg -y -loglevel error -framerate $5 -i vid/$1_$2/f_%04d.jpg -vf "scale=480:600" -pix_fmt yuv420p -c:v libx264 -crf 20 vid/$1_$2.mp4; echo VID $1_$2; }
s lion_kit Guard_Idle 0 q,head
s fang Guard_Idle 0 q,head
s lion_street Talk 40 head,q
s fang Talk 40 head,q
s lion_wraps Cross 12 q
s fang_fight Hook 12 q
s lion_kit Jab 11 q,side
s lion_street Walk 6 side
s lion_kit Uppercut 12 q
s fang_fight Guard_Idle 0 q,torso
s lion_wraps Guard_Idle 0 torso,back
s fang Jab 11 q
s lion_street Idle_Stand 0 front,back
s lion_kit Hook 12 front
echo STILLS_DONE
v lion_kit Combo_One_Two_Hook 0:72:2 q 12
v fang_fight Combo_One_Two 0:48:2 q 12
v lion_street Talk 0:84:2 head 12
v lion_street Walk 0:24:1 side 24
v fang Talk 0:84:2 q 12
echo ALL_DONE
