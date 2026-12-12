#!/bin/bash
# Referee v5: every stage is a Blender script; make.sh <name>  -> out/<name>.glb
set -e; cd "$(dirname "$0")"
python3 s1_body.py -- out/body.blend | grep -E "^saved|rror"
python3 s2_lower.py -- out/body.blend out/lower.blend | grep -E "^saved|rror"
python3 s3_upper.py -- out/lower.blend out/upper.blend | grep -E "^saved|rror"
CUTB=${CUTB:-1.66} HZ=${HZ:-.05} HY=${HY:-.07} HPITCH=${HPITCH:--8} HS=${HS:-.70} python3 s4_head.py -- out/upper.blend out/head.blend | grep -E "^saved|rror|neck"
python3 s5_final.py -- out/head.blend out/body.blend out/$1.glb | grep -E "^verts|exported|rror"
