#!/bin/bash
# Builds Hazel from the MakeHuman base: body, limbs, dress, cardigan, apron, head, props, fur tuft picture, final file.
# Settings are environment variables read by each stage (see the top of each script); OUT sets the output folder.
set -euo pipefail
cd "$(dirname "$0")"
OUT=${OUT:-out}
PY=${PY:-python3}
mkdir -p "$OUT"
run() { echo "== $1"; $PY "$@"; }
run s1_body.py -- "$OUT/body.blend"
run s2_limbs.py -- "$OUT/body.blend" "$OUT/limbs.blend"
run s3_dress.py -- "$OUT/limbs.blend" "$OUT/dress.blend"
run s4_cardigan.py -- "$OUT/dress.blend" "$OUT/cardigan.blend"
run s5_apron.py -- "$OUT/cardigan.blend" "$OUT/apron.blend"
run s6_head.py -- "$OUT/apron.blend" "$OUT/head.blend"
run s7_props.py -- "$OUT/head.blend" "$OUT/props.blend"
run tuft.py -- "$OUT/tex/tuft.png"
run s8_final.py -- "$OUT/props.blend" "$OUT/body.blend" "$OUT/hazel_static.blend"
if [ -n "${CONCEPT:-}" ]; then run concept.py -- "$OUT/hazel_static.blend" "$CONCEPT"; fi
echo "done: $OUT/hazel_static.blend"
