# Town crew pipeline (town-crew.js pictures)

Same local, CPU-only pipeline as `tools/dock-crew` (no APIs), for the town's background people.

1. `town.json`: each person's animal, seed, build (`fat`, `skinny`, `muscle`, `stout`, `old`; children `kid`), the game look and the description.
   `cast.js` is generated from it for the guide page.
2. `guide2.html` + `gshot.cjs`: a guide picture of the game's own civilian walker (street-life.js) in an A-pose, front/right/back,
   with the build applied to its bones.
3. `stageA.sh`: SD 1.5 img2img on the guides (3 front candidates, 1 side, 1 back). SD reads only 77 tokens: realism and a calm,
   closed-mouth face go first in the prompt, the strange looks (tongue, caricature, oversized head, long whiskers) first in the negatives.
4. Review every person's pictures; write the chosen front to `ref/<who>.pick`. `queueB.sh` waits for that pick (the quality gate).
5. `queueB.sh` -> `stageB.sh` (Hunyuan3D-2mv shape, projection with `rules_town.py`, finish, helmet for hats) -> `tools/dock-crew/atlas2.py`
   (idle + walk0..7, and the crowd poses raise/clapA/clapB/pumpMid/cheer) -> `pack_town.py` -> `assets/town-crew/<who>.webp`.
6. When every person's picture is in, set `COMPLETE = true` in town-crew.js and `TOWN_READY = true` in dock-crew.js (crowd atlases: `pack_crowd.sh`), and rebuild the offline manifest. Done 2026-12-11.

Never run SD and Hunyuan at the same time (memory). Paths inside the scripts point at the working folder `/home/user/dockcrew`.
