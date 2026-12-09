#!/bin/bash
cd /home/user/dockcrew
r(){ w=$1; shift; env "$@" python3 src/atlas2.py work/$w/final.glb work/$w/atlas2 128 20 > work/$w/atlas2.log 2>&1; echo "atlas2 $w $(ls work/$w/atlas2 | wc -l)"; }
r bear FUR=1 "EYES=-0.0569,1.7957;0.0577,1.7973"
r bull FUR=1 "EYES=-0.0555,1.8316;0.0483,1.8351"
r boar CLEAN_TRUNK=0.9,1.6
r walrus X=1
r hippo CLEAN_TRUNK=0.9,1.6 ARM_R0=0.12 ARM_R1=0.165
r rhino X=1
r bulldog FUR=1
r wolf X=1
echo ATLAS2_DONE
