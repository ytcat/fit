#!/bin/bash
# Game model from the finished static file: game meshes and bakes, rig and clips, file check; check sheets and videos with CHECK=1.
# Needs $OUT/hazel_static.blend (make.sh) and the movement library (MOTION, default /home/user/fit/tools/motion).
set -euo pipefail
cd "$(dirname "$0")"
OUT=${OUT:-out}
PY=${PY:-python3}
run() { echo "== $1"; $PY "$@"; }
run g1_game.py -- "$OUT/hazel_static.blend" "$OUT/g1_game.blend"
run g2_rig.py -- "$OUT/g1_game.blend" "$OUT/hazel_game.blend" "$OUT/hazel_static.blend"
$PY g3_check.py "$OUT/hazel_game.glb"
if [ -n "${CHECK:-}" ]; then
  mkdir -p "$OUT/check"
  for a in Walk_Cycle Move_Lady_Tug Move_Lady_Startle Move_Lady_Offer Move_Lady_Reach_After; do
    ACTION=$a VIEWS=front,side,back,q34,below run g4_render.py -- "$OUT/hazel_game.blend" "$OUT/check/$a.png"
  done
  run g6_clear.py -- "$OUT/hazel_game.blend"
  run g5_video.py -- "$OUT/hazel_game.glb" "$OUT/check/walk" Walk_Cycle 0.474 4
  run g5_video.py -- "$OUT/hazel_game.glb" "$OUT/check/tug" Move_Lady_Tug
  for v in walk tug; do ffmpeg -y -loglevel error -framerate 24 -i "$OUT/check/$v/f%03d.png" -c:v libx264 -pix_fmt yuv420p -crf 20 "$OUT/check/hazel-rig-$v.mp4"; done
fi
echo "done: $OUT/hazel_game.glb"
