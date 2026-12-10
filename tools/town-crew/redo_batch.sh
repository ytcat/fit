#!/bin/bash
cd /home/user/dockcrew
until grep -q ALL_A_DONE work/townA.log; do sleep 20; done
for x in "hyena right" "shopkeep right" "granny right" "grandpa right" "badger right" "lanky back"; do set -- $x
  grep -q "redo done $1 $2" work/redo.log 2>/dev/null || bash town/redo.sh $1 $2 >> work/redo.log 2>&1
done
bash town/stageA.sh boxer >> work/redo.log 2>&1
echo REDO_BATCH_DONE >> work/redo.log
