#!/bin/bash
# The town crowd's two atlases for the arena (dock-crew.js TownCrowd; same layout as the Docks crew), from each person's crowd poses.
cd /home/user/dockcrew
ATLAS=atlasT python3 src/pack2.py /home/user/fit/assets/town-crew/crowd-a.webp suit officecat mom teen skater cleaner builder hyena
ATLAS=atlasT python3 src/pack2.py /home/user/fit/assets/town-crew/crowd-b.webp shopkeep seller dad lanky boxer grandpa badger ewe
