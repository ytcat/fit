# Dock crew pipeline (GOTR-0170)

Builds the realistic Docks workers shown by `dock-crew.js` (atlas `assets/dock-crew/crew.webp`). CPU only; local models only.
Work folder: set `DOCKCREW` (default `.`); pictures go to `ref/`, models to `work/<worker>/`. Worker designs and seeds: `workers.json`.

1. `stageA.sh [workers]`: the guide figure (`qa/dock-crew/guide.html`, front/right/back, game palette) is turned into pictures by
   Stable Diffusion 1.5 img2img (`i2i.py`: front and side at strength .65, back at .55, with "animal head" prompts and human negatives).
2. `stageB.sh <worker> <front> <right> <back>`: background cut (`prep_imgs.py`), Hunyuan3D-2mv shape from front + side
   (`gen_shape.py`, about 40 min; never run beside Stable Diffusion, memory), Blender remesh and bake (`prep2.py`), texture
   projection from the three pictures (`project.py` + `rules_generic.py`), clean-up (`finish2.py`), modelled hard hat (`helmet.py`;
   `HORNS=1` keeps horns that stand out past the hat). `queueB.sh` runs it for every worker in turn.
3. Cook (look, fix, look again): `render.py` stills; `headcol.py` repaints a head in the skin colour; `recol.py` maps clothing
   colours onto the game palette (no map: lists the texture's main colours); `spots.py` finds eye spots.
4. `atlas.py <glb> <dir>` (env `FUR=1`, `EYES=x,z;x,z`) renders the 8 directions; `pack.py <out.webp> <8 workers>` packs the atlas.
5. Moving crowd (current atlas): `atlas2.py <glb> <dir> [128] [20]` rigs the worker (`rig.py`) and renders 6 poses (idle, raise,
   clapA, clapB, pumpMid, cheer) x 5 directions (the far side's 3 are mirrored in the game); `atlas2_all.sh` runs every worker;
   `pack2.py <out.webp> <8 workers>` packs them into the 16 x 16 grid `dock-crew.js` reads. Before rendering, `rig.py` repaints
   off-colour arm patches (`clean_texture`) and the never-photographed torso sides under the arms (`clean_flank`); a dark matte
   core fills the armholes the raised arms open. Env `CLEAN_TRUNK=z0,z1` also repaints smears on the clothes between two heights;
   `ONLY=pose,..` / `ONLYK=k,..` render a subset, `NOFLANK=1` skips the flank repaint (for comparing).

Blender scripts run under the `bpy` Python module (`python3 script.py ...`).
