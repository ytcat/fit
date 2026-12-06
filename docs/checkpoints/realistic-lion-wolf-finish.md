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

## Fifth pass, wolf in his jacket as one body (version 8)

The owner rejected the fitted-on garments, so the jacket outfit was generated as a single dressed body, the way the alligator was made. Work folder `/home/user/wolf/ai/jk` (holds the owner's pictures `front.png`, `hi_front.png`; never commit them). Scripts copied to `assets/models/wolf/pipeline/jacket_body/`.

- Shape: `gen_shape.py hunyuan3d-dit-v2-mv 50 512 raw_front512.glb front=front.png` (front view only, no side view was made) -> `decode.py` (VAE only, FlashVDM, octree 512; 640 runs out of memory at about 14 GB) -> `prep2.py` (300k faces, UVs, position/normal/AO bakes).
- Texture: `project.py` (front picture, `WB=0` so the lapels are not mirrored onto the back) -> `texfix.py` (material labels jacket/pants/fur/glove/gold, synthetic leather or fur where the picture is unseen or grazing, roughness and metal per label) -> `finish2.py`.
- Rig and clips: `run_all.sh` = `rig_jk.py` (wolf skeleton from `joints.json`, v7 mouth cut, lining, tongue, teeth, face morphs) -> `dress_jk.py` (tail) -> `anim_jk.py` (lion retarget, wrist flex 50 degrees, hands 6 cm forward, `SNR=0.22` so gloves clear the face).
- Output: `wolf_jacket_rigged.glb` / `.fbx`, `wolf_jacket_static.glb`. Checks `assets/models/wolf/checks/v8_jacket_*.jpg`.
- Faults seen in the checks: hands are rigid open gloves with no finger bones (25 bones, fist clips do nothing); in Guard and Cross the gloves cover or touch the muzzle; tail root sits against the pants under the jacket hem, with no opening; back of jacket and pants are plain and inferred; hard fur/jacket line and collar ridge at the back of the neck; lumpy gold chain; dark smudges and a pale fur patch on the neck from the picture; ragged spots on the inner lapel edge; small dark dent on the lower back of the jacket; pale spots on the side of the head; soft face with a short muzzle; thin line of teeth in the closed mouth from the side; paw tops partly brown; Blender reports the mesh as not valid at export.

## Sixth pass, surface fix on the jacket wolf (version 9)

Same work folder and rules as version 8. Rebuild order: `project.py` (now bicubic sampling of `hi_front.png`, about 30 min) -> `texfix9.py` (delete `col_proj.png` first) -> `run_all.sh` (`head_tx.py` -> `rig_jk.py` -> `dress_jk.py` -> `anim_jk.py`).

- Texture: picture detail sharpened (unsharp mask), fur histogram-matched to the picture's near-black fur, pants warmer and more saturated, paw tops repainted as fur. Height relief (pebble grain, wrinkles, seams with welts and stitch dashes on the jacket back yoke, centre back, side and sleeve seams, cuffs and hem band; pants inseams, outseams, back yoke, back pockets) is baked with the 270k mesh into `nrm9.png` on the 70k mesh.
- Head: `head_tx.py` transplants the version 7 wolf head (scale 1.08 about the neck), conforms its lower band under the jacket body, deletes the jacket body inside it, tapers and relaxes the seam, fills holes, and regrades its texture. Closed mouth checked from front and side: no white tooth line.
- Chain: `dress_jk.py` builds two gold curb-link chains raycast onto the tank, sunk under the lapels at the sides; projected gold painted out of the texture.
- Gloves: procedural hands from the lion pipeline (`hands.py`), black leather with a pebble normal; finger bones `Fingers1-3`, `Thumb1-2` per side, 35 bones; fist clips close them.
- Clips: `anim_jk.py` now checks the whole forearm and fist (not only the wrist) against the snout capsule and moves the hand target until it is 10 cm clear (`CLR=0.10`, `SNR=0.30`, `SN_SIDE=0.20`, `HAND_UP=-0.05`, `WRIST_FLEX=12`).
- Tail: comes out from under the jacket hem at the back, over the pants seat.
- Faults seen in the `v9_jacket_*` checks: head fur texture is blocky and smeared, with pale grey muzzle and cheeks lighter than the picture; dark, patchy throat with jagged shards under the jaw; grey-tan blotch at the bottom of the V under the chain; the lower chain strand is mostly sunk and shows only as short gold dashes; jacket back of the neck is a smooth roll; small dark marks and pale scuffs on the left lapel; white highlight lines along the shoulder seams; gloves look smooth and rubbery, the fingers are straight paddles at rest and the thumb tips have tiny white specks; in Guard the near fist sits beside the cheek, very close to the muzzle, and from the low armpit camera in Cross the glove is in front of the nose (not through it from the front or side); tail is a smooth flat-shaded fin, not fur, and rests on the pants seat with no opening; jacket and pants are glossier than the picture in the grey world.

## Seventh pass, head, neck and gloves (version 10)

Rebuild order is now `run_all.sh` = `head_tx.py` -> `neck10.py` -> `headtex10.py` -> `rig_jk.py` (reads `stage10.blend`, `col10.png`, `h10.npy`, `r10.npy`) -> `dress_jk.py` -> `anim_jk.py`.

- Neck: `neck10.py` smooths the head's lower band and the body's throat, then uses one crossing line just under the old cut plane: below it the head goes 5 mm under the body, above it the body fur goes 4 mm under the head (the jacket collar is left alone). The jagged shards under the jaw are gone.
- Head texture: `headtex10.py` gives the head its own UV atlas (smart project, 4096). The colour is the picture's fur level, with the v7 markings kept at 30% contrast. The muzzle is 12% darker, the nose leather is near-black and glossy, lips and lid rims keep the v7 darks, and the eyes are the v7 eyes. Strokes come from one 3D noise field that runs out from the nose (slow along a strand, fast across it). They are baked into the head normal map together with the v7 normal at 35%.
- Body fur: the throat, the neck and the chest V on the body use the same 3D stroke field at the same level, so head and body meet with the same strands. The tan picture patches by the neck are painted over.
- Fur cards: `dress_jk.py` adds `Wolf_FurCards`, about 300 alpha-clipped cards with tapering tufts. They sit on the head just above the crossing line and hang 2.6-5.6 cm over it, at the front and sides. They are skinned to the nearest body weights.
- Gloves: one flat black, the claws included, so the white specks are gone. They get their own UV and a baked normal map: pebble grain plus creases across the fingers, knuckles and wrist (roughness 0.46). Relaxed clips (Idle_Stand, Walk, Talk and the other keyed clips) now half-curl the fingers: the open angles are raised to Fingers1 30, Fingers2 38, Fingers3 26, Thumb1 14 and Thumb2 22 degrees. Fists are unchanged.
- Chain: links not under a lapel are kept clear of the body, and the lower strand is lifted 11.5 mm. The V lump under it is relaxed over a wider area. Both strands now read as full chains.
- Shoulders: the stretched epaulette highlights are damped in the texture and the shoulder tops are less glossy, so there is no white rim line.
- Faults seen in the `v10_jacket_*` checks:
  - The ruff of fur cards reads as a fringe with a fairly even lower edge.
  - Some small dark crumples remain where the cheeks meet the jacket collar at the sides.
  - Body fur on the chest is blotchier than the head strokes, because the body atlas has a lower resolution.
  - Half-curled gloves look like two prongs from the side (the four fingers are one block, with a hard bend at each joint).
  - The bind pose still has straight paddle gloves; only clips curl them.
  - The jacket and pants are still glossier than the picture.
  - The left lapel still has small dark marks and pale scuffs.

## Eighth pass, ruff, gloves and chain (version 11)

- Ruff: about 640 fur cards. They are short at the front and longer at the sides and under the chin (length x0.5-1.6 random), each rotated up to +-30 degrees about the surface. Their tufts are clumped: 3-5 strands meet at one tip, and the roots fade in so no line shows on the head. Where a card reaches the jacket it goes 4 mm under it (tucked under the collar). The collar/cheek junction on the body gets 70 extra smoothing passes.
- Gloves: `glove5.py` builds five-finger gloves: four separate finger capsules plus the thumb, knuckle rises, and a 16k-triangle mesh. A baked normal map adds pebble grain, joint creases, three stitched seams on the back and a wrist welt. The colour is 0.010 black, roughness 0.58, specular 0.35.
  - New bones per side: `Index1-3`, `Ring1-3`, `Pinky1-3`. `Fingers1-3` is now the middle finger, so the shared clips still drive it. That makes 53 bones.
  - The relaxed curl runs from index to little finger: index -4, ring +6 and pinky +12 degrees against the middle finger.
- Chain: each link copies the full skin of the 8 nearest chest/tank vertices (Chest, Neck, Head and Shoulder weights), so it moves with the chest surface. It stays on the chest in Cross and Guard.
- Faults seen in the `v11_jacket_*` checks:
  - From the front, the relaxed glove still shows the thumb and the index finger as two prongs, because the other fingers are hidden behind the index. One attempt was made, then stopped.
  - The ruff still has a fairly level lower edge at the very front of the throat.
  - A few dark folds remain at the collar beside the left cheek.
  - Gloves read slightly grey under the grey studio world.
