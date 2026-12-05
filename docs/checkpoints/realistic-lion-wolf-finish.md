# Realistic lion and wolf: mouth, patches, real clothes

Goal: bring the photo-built lion and wolf (`assets/models/lion`, `assets/models/wolf`) towards the alligator's level: real mouth, no sticker-like patches, the game characters' clothes as 3D garments.

## Wolf: done (version 5)

- Mouth rebuilt (lip-line cut, black lips, gums, palate, tongue, 37 teeth, `Jaw` bone).
- Fur regraded to game Fang colours (grey, pale muzzle / throat / chest); painted chain removed from the texture.
- Separate skinned garments: `Wolf_Top`, `Wolf_Jeans` (seams, pockets, ripped patches, belt), `Wolf_Shoes`, `Wolf_Chain` (real links), `Wolf_Jacket` (generated biker jacket), fur-textured `Wolf_Hands`; `Wolf_Arms` is shown without the jacket and hidden with it. Body under clothes deleted.
- 30 bones and all 36 clips kept; GLB 20.7 MB, FBX 51 MB.
- Checks: `assets/models/wolf/checks/*.jpg` (full size). Faults: `assets/models/wolf/README.md`, "Known weak spots".

## Lion: see the status line at the end of this file

## How to rebuild the wolf

Work folder outside the repo (`wolf/ai/work`, holds the owner's source pictures, never committed). `rig.py 60000` -> `grade2.py` -> `jacket.py` (needs the generated jacket mesh) -> `dress2.py` -> `anim.py ../out/wolf_rigged.glb`. Views: `view2.py <blend> <out> 700 <views>` with `SHOW=`, `CLIP=`, `FRAME=`.

## Lion status

Not started in this checkpoint.
