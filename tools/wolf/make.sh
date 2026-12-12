#!/bin/bash
# Wolf (Fang): sculpt -> labelled -> shaped -> materials -> fur tufts -> props -> jacket -> game mesh + bakes -> rig, clips, GLB.
# Needs: bpy 5.x (pip), xatlas (pip), numpy, scipy, Pillow. Settings are env variables; defaults are the shipped build.
set -e; cd "$(dirname "$0")"; mkdir -p out
SRC=${SRC:-../../assets/models/wolf/wolf_static.glb}; RIG=${RIG:-../../assets/models/wolf/wolf_rigged.glb}
F='^saved|^glb|rror|Trace'
python3 a1_label.py -- $SRC out/a1.blend 2>&1 | grep -E "$F" -A3
HEADUP=${HEADUP:--20} python3 a15_shape.py -- out/a1.blend out/a15.blend 2>&1 | grep -E "$F" -A3   # needs out/face_ref.png (a crop of the owner's sheet, not in the repo)
FACEVAL=${FACEVAL:-1.3} FURD=${FURD:-.03,.03,.035} FURL=${FURL:-.13,.128,.14} GOLD0=${GOLD0:-.05} GOLD1=${GOLD1:-.09} python3 a2_mat.py -- out/a15.blend out/a2.blend 2>&1 | grep -E "$F" -A3
[ -f out/tuft.png ] || python3 b0_tuft.py 2>&1 | grep -E "$F" -A3
DHEAD=${DHEAD:-900} DCHEEK=${DCHEEK:-1900} DRUFF=${DRUFF:-1100} DSHOULDER=${DSHOULDER:-900} DFORE=${DFORE:-450} DSHIN=${DSHIN:-1000} DBODY=${DBODY:-300} LMUL=${LMUL:-.55} FURD=.04,.04,.046 FURL=.16,.158,.17 python3 b1_fur.py -- out/a2.blend out/b1.blend 2>&1 | grep -E "$F" -A3
python3 b2_props.py -- out/b1.blend out/b2.blend 2>&1 | grep -E "$F" -A3
python3 c1_jacket.py -- out/b2.blend out/c1.blend 2>&1 | grep -E "$F" -A3
python3 d1_game.py -- out/c1.blend out/d1.blend 2>&1 | grep -E "$F" -A3          # REUSE=1 skips the bakes
python3 d2_rig.py -- out/d1.blend out/wolf_game.blend $RIG 2>&1 | grep -E "$F" -A3   # writes out/wolf_game.glb
