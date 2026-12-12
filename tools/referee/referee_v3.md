# Referee v3 design pipeline (GOTR-0172)

Local only, CPU. Run from the dockcrew pipeline checkout.

1. Mannequin: `python3 ref3_guide.py -- <out> 640 a9abaf`. One metaball body (no separate upper and lower pieces), belly, button placket, fingers. Renders front, right and back.
2. Body pictures: SD img2img at strength 0.55–0.6 on each render.
3. Front head: `ref3_head.py` pastes a photo rhino head (FADE .03, DROP 24, width 182), then `ref3_collar.py` adds a curved collar and black shoes. Buttons and finger lines are painted in. Blend passes at 0.38, then 0.22.
4. Side: `ref3_side_fix.py` erases the generated head and repaints the grey forearm as a sleeve. Then `ref3_head.py` with MIRROR=1 GREY=1 ROT=-16 NOERASE=1. Blend at 0.38.
5. Back: wrinkle pass on the head crop at 0.55, a drawn collar, and a blend at 0.28. Skin tone matched to the front on side and back.
6. Stage B: `prep_imgs.py` (rembg on grey), then Hunyuan3D-2mv with `NOPREP=1 town/stageB.sh referee3b`.

The generated pictures are not committed, because the repo is public.

## Build and rig (final)

7. Arms: the stage B mesh fused the arms to the torso. `ref3_arms.py` rotates each arm 16 degrees outward in all three pictures (pad: scale 0.8, offset 51,131), then stage B again (delete `shape.glb*` caches first).
8. Texture: `RULES=src/rules_ref3.py python3 src/project.py`, then `finish2.py ... 0.003`. The rule repaints leg pixels with the trouser colour.
9. Rig: `APOSE=1 APOSE_SH=.15 APOSE_SHZ=.75 APOSE_R0=.14 APOSE_R1=.22 APOSE_TRUNK=.24 APOSE_ELMID=.5 python3 src/export_rig.py -- final.glb rhino-referee.glb 26000 2048` (`rig.py` here is the version with APOSE_TRUNK/ELMID).
10. Check: `node qa/referee-glb/shots.cjs <out>` and `node qa/referee-glb/fight.cjs <out> 7`.
