# Wolf (Fang) build scripts

Blender (bpy as a Python module) scripts that build `assets/models/wolf/wolf_game.glb`. Run `./make.sh`.

| Step | Script | Does |
|---|---|---|
| a1 | `a1_label.py` | labels the sculpt (`wolf_static.glb`): fur, top, trousers, gloves, belt |
| a15 | `a15_shape.py` | head lift, ears, face projected from a crop of the owner's sheet (`out/face_ref.png`, not in the repo) |
| a2 | `a2_mat.py` | node materials (fur, leather, top, gloves) |
| b0, b1 | `b0_tuft.py`, `b1_fur.py` | fur tuft picture and fur cards |
| b2 | `b2_props.py` | two gold chains, belt buckle, claws |
| c1 | `c1_jacket.py` | biker jacket: voxel-remeshed shell, cut openings, collar, lapels, hem belt, cuffs, zips, snaps, epaulettes |
| d1 | `d1_game.py` | game mesh: Decimate, xatlas UV atlas, Cycles bakes (colour, roughness, normal), mouth cut, split into parts |
| d2 | `d2_rig.py` | skin to the 36-clip rig of `wolf_rigged.glb`, jaw + teeth + tongue, handbag on a `Bag` bone, new clips (Shove, Snatch_Bag, Hold_Bag, Run_Bag), colour grade, GLB export |

`preview.py -- in.blend out.png [zmin zmax] [views]` renders check pictures (env SAMPLES, SIZE, HIDE, ATTR).
Use xatlas for the atlas: Blender's Smart UV Project overlapped islands and printed trouser colour onto the gloves.
Check the result in the game's own three.js with `node qa/wolf-glb/shots.cjs <outdir>` (two looks, 18 poses, 5 views).
`d15_dress.py` (run from `d2_rig.py`, `DRESS=0` turns it off) models the tank top, boots and gloved fists and removes the fur cards. `d2_rig.py` also writes the clips `Gang_Stand` and `Gang_Walk`.
Check the fight with `node qa/wolf-glb/fight.cjs <outdir> p,h,d` and the films with `HANDS=1 node qa/wolf-glb/film.cjs <outdir>`.
`d2_rig.py` also writes `Gang_Walk_Cycle` (the walk the game plays for Fang). Film checks: `GAIT=1` forces the cycle frame by frame, `LIVE=1` plays the film in real time and prints speed and cycle weight. `HIDE=Wolf,Wolf_Under node qa/wolf-glb/fight.cjs ...` hides meshes to see the clothes alone.
Walk as video: `T0=0.5 T1=3.3 node qa/wolf-glb/walk-video.cjs <outdir>` then `ffmpeg -framerate 15 -i s%03d.jpg walk.mp4`.
Legs and eyes are made in `d2_rig.py`: `MHLEGS=1` takes the leg weights from the MakeHuman base (`MH_DIR`, default the referee build folder; readers `rig4.py`, `mhbody.py` are in `tools/referee/v5`), `ikwalk` writes the planted-foot walk, `EYES=1` cuts the sockets and adds `Wolf_Eyes` (`EYRX/EYRZ/EYLX/EYLZ` are the eye centres seen from the front). Face check in the game: `FACE=1 node qa/wolf-glb/film.cjs <outdir> dream_market_robbery 5,13`.
Walk and run are recorded human motion (100STYLE, Ian Mason, CC BY 4.0): `mocap/extract.py <skeleton.glb> out.npz`, `mocap/loop.py out.npz name_loop.npz`, then `d2_rig.py` (`MCGAIN`, `MCRGAIN` step length, `MCWID` foot spacing). Judge motion as video, never from stills: `python3 walkvid.py -- out/wolf_game.blend <outdir> Gang_Walk_Cycle 1.027` (prints foot slip), and in the game `T0=1.9 T1=4.2 node qa/wolf-glb/walk-video.cjs <outdir>`.
