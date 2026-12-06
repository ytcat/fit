#!/bin/bash
# Hunyuan3D-2mv per look, one at a time; waits for >= 11 GB free before each
cd /home/user/lion/ai/lj
export HF_HUB_OFFLINE=1
for L in "$@"; do
  until [ -f $L/front.png ] && [ -f $L/back.png ]; do sleep 30; done
  until [ $(free -g | awk '/Mem:/{print $7}') -ge 11 ]; do echo "$L waiting for memory"; sleep 60; done
  echo "$(date -u +%H:%M) gen $L start"
  python3 gen_shape.py hunyuan3d-dit-v2-mv 50 512 $L/raw512.glb front=$L/front.png back=$L/back.png > $L/gen.log 2>&1
  echo "$(date -u +%H:%M) gen $L exit $? $(ls -la $L/raw512.glb 2>&1)"
done
