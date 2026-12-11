#!/bin/bash
# The shipped referee (GOTR-0172 v4): python build with the chosen look. make.sh <out.glb>
cd "$(dirname "$0")"
HSMIT=0 MUSCLE=.8 WEIGHT=1.5 SSM=16 HS=.66 HZ=.13 TOFF=.012 NECKFAT=.25 python3 build.py -- "$1"
