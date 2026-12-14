# Hazel build scripts

Blender (bpy as a Python module, `python3 script.py -- args`) scripts that build Mrs. Hazel, the doe market lady, and her game file `assets/models/hazel/hazel_game.glb`. Run `./make.sh` (static model), then `./make_game.sh` (game model). `OUT` sets the output folder (default `out`).

Inputs next to the scripts, not in the repo: `base.obj`, `default.mhskel`, `default_weights.mhw` (MakeHuman CC0 base mesh, skeleton and weights) and `src/head_shape.glb` (untextured head sculpt).

## Static model (`make.sh`)

| Step | Script | Does |
|---|---|---|
| s1 | `s1_body.py` | MakeHuman base shaped as a mature soft woman, arms to the A-pose; `body.blend`, `body_mh.npy` |
| s2 | `s2_limbs.py` | deer legs, pasterns and cloven hooves on the human layout; modelled hands (palm, thumb, two fingers) |
| s3 | `s3_dress.py` | floral dress: bodice from the torso, flared skirt, small rounded collar |
| s4 | `s4_cardigan.py` | open cable-knit cardigan, sleeve labels per face (`part`) |
| s5 | `s5_apron.py` | olive bib apron, neck strap, waistband and tie |
| s6 | `s6_head.py` | doe head from the sculpt, joined to the neck; eyes, lids |
| s7 | `s7_props.py` | props: handbag (origin at the grip, right hand), pear and the rest |
| — | `tuft.py` | fur tuft picture for the fur cards |
| s8 | `s8_final.py` | fur colours, fur and hoof materials, hidden body parts removed, hidden `Hazel_Base` (MakeHuman groups); `hazel_static.blend` |
| — | `concept.py` | concept turnaround sheet (`CONCEPT=path ./make.sh`) |

Shared: `common.py`, `rig4.py`, `mhbody.py` (MakeHuman readers), `handpose.py` (closing a modelled hand), `fur.py` (fur cards), `tex.py` (pattern pictures). `preview.py -- in out.png [zmin zmax] [views]` renders check pictures.

## Game model (`make_game.sh`)

| Step | Script | Does |
|---|---|---|
| g1 | `g1_game.py` | game meshes (Decimate to a per-part budget, lids kept apart), xatlas atlases (skin, cloth, props), Cycles bakes of colour, roughness, metal and normal; `g1_game.blend`, `game_tex/` |
| g2 | `g2_rig.py` | Fang's skeleton contract (38 bones, `.L` at +x, front -y) on her joints at 1.60 m, weights, arms lowered to Fang's rest angle (upper arm 70.4 degrees), clips from the movement library with `tools/motion/characters/hazel.json`, hand, lid, jaw and ear clips, GLB export as Fang's |
| g3 | `g3_check.py hazel_game.glb` | file check without a viewer: bones and parents, clips, `Hazel_` names, size, triangles, non-finite values |

Checks (`CHECK=1 ./make_game.sh`):
- `g4_render.py -- in.(blend or glb) out.png` sheets of a clip, every 3rd frame (env `ACTION`, `FRAMES`, `VIEWS` front, q34, side, q34b, back, below, left).
- `g6_clear.py -- hazel_game.blend [clips]` counts per frame legs out through the skirt, bag, pear and hands inside the dress, apron or towel.
- `g5_video.py -- hazel_game.glb outdir CLIP [speed] [seconds]` video frames from the GLB itself, 3/4 front, 24 fps; the walk travels at its recorded speed.

Settings of `g2_rig.py` are environment variables with their defaults in the script: `HEIGHT` 1.60, `ARMDOWN` 70.4, `FURKEEP` .62 (share of fur cards kept), `SKIRTKF`/`SKIRTKB` .95/.5 (share of the thigh the skirt follows at the hem, front/back), `SKIRTP` .8, `SKIRTX` .06, `CLOTHSMOOTH` .012, `BAGLEN` 1.4, `BAGDAMP` .9, `BAGMAX` 35, `BAGM` .07 (bag swing), `BLINK` 88, `JAWOPEN` 9, `EARFLICK` 30, `NRMZ` .3, `NRMQ` 85.
