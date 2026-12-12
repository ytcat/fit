#!/bin/bash
# usage: run2.sh <shape.glb> <round> <tris> <res> [render res] [spp]
cd /home/user/alligator
python3 ai/prep2.py $1 $3 $4 2>&1 | grep -E "tris|baked|Error|Traceback"
python3 ai/project.py 2>&1 | grep -E "fit IoU|confident|Error|Traceback"
python3 ai/finish2.py out/alligator_ai.glb 0.003 2>&1 | grep -E "exported|Error|Traceback"
python3 src/render.py out/alligator_ai.glb cook/stills/$2 ${5:-768} ${6:-40} x 2>&1 | grep -iE "error|Traceback"
mkdir -p cook/compare/$2
node /tmp/claude-0/s/334950749960/scratchpad/dl_cook/repo/scripts/side-by-side.mjs --out cook/compare/$2/all.jpg --aspect 1:1 --height 768 cook/refs/R01.jpg cook/stills/$2/S01.png cook/refs/R02.jpg cook/stills/$2/S02.png
