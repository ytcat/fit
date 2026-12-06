# Realistic lion and wolf: mouth, patches, real clothes

Goal: bring the photo-built lion and wolf (`assets/models/lion`, `assets/models/wolf`) towards the alligator's level: real mouth, no sticker-like patches, the game characters' clothes as 3D garments.

## Wolf: done (version 5)

- Mouth rebuilt (lip-line cut, black lips, gums, palate, tongue, 37 teeth, `Jaw` bone).
- Fur regraded to game Fang colours (grey, pale muzzle / throat / chest); painted chain removed from the texture.
- Separate skinned garments: `Wolf_Top`, `Wolf_Jeans` (seams, pockets, ripped patches, belt), `Wolf_Shoes`, `Wolf_Chain` (real links), `Wolf_Jacket` (generated biker jacket), fur-textured `Wolf_Hands`; `Wolf_Arms` is shown without the jacket and hidden with it. Body under clothes deleted.
- 30 bones and all 36 clips kept; GLB 20.7 MB, FBX 51 MB.
- Checks: `assets/models/wolf/checks/*.jpg` (full size). Faults: `assets/models/wolf/README.md`, "Known weak spots".

## Lion: partly done (version 5)

- Done: ring shorts retextured and rebuilt (navy, pale waistband, gold stripes, rolled hems; smear and fur patches gone), mouth lining fixed (no tan slab, dark lips), fur-textured hands. 35 bones, 36 clips kept; GLB 15.5 MB.
- Not done: street outfit (hoodie drawstrings and pocket, jeans seams, sneakers), track-pants stripe, navy boots with white laces, shin fur band, forearm patch above the wraps, tail join. Two attempts (boot recolour, face-based pants stripe) looked worse and were removed.
- Checks: `assets/models/lion/checks/v5_*.jpg`. Faults: `assets/models/lion/README.md`.

## How to rebuild the wolf

Work folder outside the repo (`wolf/ai/work`, holds the owner's source pictures, never committed). `rig.py 60000` -> `grade2.py` -> `jacket.py` (needs the generated jacket mesh) -> `dress2.py` -> `anim.py ../out/wolf_rigged.glb`. Views: `view2.py <blend> <out> 700 <views>` with `SHOW=`, `CLIP=`, `FRAME=`.

## Next steps

1. Lion street and wraps garments: build them the wolf's way (own textures with seams and folds in the garment's UVs, rolled edges, real drawstrings and pocket geometry).
2. Lion boots: a separate boot mesh or a careful texture pass (the quick recolour failed).
3. Both: a tongue that reads as a tongue, smooth-shaded mouth lining, softer jaw-corner weights.
4. Wolf: better base head/back (a second generation from side and back pictures), tail, jacket collar.

## Second pass (versions 5.1)

Done and still open: see "Version 5.1" and "Known weak spots" in both READMEs. Tried and removed: wolf collar (twice: it became a shelf across the shoulders), full mouth-lining subdivision (tore the tongue), lion lower-lip liner filtered by normal (brought the tan slab back).

## Third pass (version 6)

Method for clothes changed to generated garments (work folder `/home/user/garm`, copied to `assets/models/wolf/pipeline/garments/`):
`proxy.py` (orthographic picture of the old garment = pose guide) -> `gen_i2i.py` (local Stable Diffusion 1.5 image-to-image, needs `HF_HUB_DISABLE_XET=1`) -> `cut.py` (background off) -> `gen_g.py hunyuan3d-dit-v2-mv 20 380 out.glb picture.png` (about 17 minutes, 11 GB RAM, run nothing else heavy) -> `fit.py <garment>.json` (warp onto the old garment, push clear of the body, project the pictures) -> `dress2.py` picks up `work/jacket_gen.blend` / `work/jeans_gen.blend`.

- Wolf: done and committed (jacket, jeans, mouth, tail). Faults: wolf README "Known weak spots (version 6)".
- Lion: done and committed (generated hoodie, jeans, track pants, sneaker; mouth; new node `Lion_Arms`; boots, tail, palm). Faults: lion README "Known weak spots (version 6)". Work folder `/home/user/lion/ai` (`rig.py`, `dress.py`), garment configs `/home/user/garm/l*.json`.
- Lessons: a flat-lay reference picture gives a flat mesh (keep image-to-image strength near 0.68 so the pose guide's volume survives); `gen_g.py` reuses `<out>.glb.lat.pt`, delete it before regenerating; garments fused at sleeve and body need wide weight blending (`skin_n`, smooth 30).
- Mouth fix that mattered: lining, tongue and teeth must take the jaw weights of the skin next to them (in `rig.py`: `NV` with a lip vertex or a jaw share), otherwise the inside of the cheek shows and the tongue root hangs out at the mouth corner.

- Fourth pass, lion (version 7): committed. Open: hoodie sleeve/body web under the arm (a cut gave spikes; regenerate the hoodie with arms away from the body), waistband edge. Wolf fourth pass: see next line when done.
- Fourth pass, wolf (version 7): committed. Open: jeans plain with patch outlines, ragged tear beside the tail root in Cross, jacket grain only in colour.
