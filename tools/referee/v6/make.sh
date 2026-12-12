#!/bin/bash
# Referee v6: make.sh <name> -> out/<name>.glb   (needs out/rhead.npz from hproj.py, see README)
set -e; cd "$(dirname "$0")"; mkdir -p out
python3 s1_body.py -- out/body.blend | grep -E "^saved|rror"
python3 s2_lower.py -- out/body.blend out/lower.blend | grep -E "^saved|rror"
python3 s3_upper.py -- out/lower.blend out/upper.blend | grep -E "^saved|rror"
python3 s4_bust.py -- out/upper.blend out/rhead.npz out/head.blend | grep -E "^saved|rror|^head|^neck|collar:"
python3 s5_final.py -- out/head.blend out/body.blend out/$1.glb | grep -E "^verts|exported|rror"
