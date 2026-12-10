#!/bin/bash
# After a container restart: start stage A and the stage B queue again if they are not running (both skip finished work).
cd /home/user/dockcrew; L="cop kid suit officecat mom girl teen skater cleaner builder hyena shopkeep seller granny dad lanky boxer grandpa badger ewe"
pgrep -f "town/stageA.sh $L" >/dev/null || grep -q ALL_A_DONE work/townA.log || setsid nohup bash town/stageA.sh $L >> work/townA.log 2>&1 < /dev/null &
pgrep -f "town/queueB.sh" >/dev/null || setsid nohup bash town/queueB.sh > /dev/null 2>&1 < /dev/null &
sleep 1; pgrep -af "stageA|queueB|i2i|gen_shape|blender" | cut -c1-90
