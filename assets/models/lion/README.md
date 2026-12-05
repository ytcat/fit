# Lion avatar (main character)

Lion boxer, 2.0 m tall, 35 bones, about 64k triangles for the body plus outfit parts. Version 2 (2026-12-05): friendlier face, larger amber eyes, orange fur, softer muscles, hands with fingers, three outfits, face expressions, feet locked to the floor.

| File | What |
|---|---|
| `lion_rigged.glb` | Game file: skinned model, all outfit parts, 36 clips, 9 face morphs |
| `lion_rigged.fbx` | Same, for Blender / Unity |
| `lion_static.glb` | Unrigged textured sculpt (version 1 colours) |
| `expressions.json` | Face presets and where to use them |
| `checks/` | `v3_*.jpg` full-size game-scene frames and `v3_*.mp4` Docks-scene videos (older files are version 1) |
| `pipeline/` | Scripts that built it |

## Outfits (show / hide nodes by name; `Lion` is always visible)

| Scene | Visible nodes besides `Lion` |
|---|---|
| Ring fight | `Lion_Shorts`, `Lion_Gloves` |
| Street fight (bands, training pants only) | `Lion_Hands`, `Lion_Bands`, `Lion_Pants` |
| Casual city | `Lion_Hands`, `Lion_Hoodie`, `Lion_Jeans`, `Lion_Sneakers` |
| Bare hands, no bands | `Lion_Hands` instead of gloves, without `Lion_Bands` |

Optional: `Lion_Top` (red tank). Never show `Lion_Gloves` together with `Lion_Hands`/`Lion_Bands`. Never show two of `Lion_Shorts`, `Lion_Pants`, `Lion_Jeans`.

## Clips (36, 30 fps)

- Fight: Guard_Idle, Jab, Cross, Hook, Rear_Hook, Uppercut, Rear_Uppercut, Slip_Left, Slip_Right, Roll, Step, Block, Hit_Head, Hit_Body, Combo_One_Two, Combo_One_Two_Hook (fists closed)
- City: Idle_Stand, Walk, Run
- Talking and reactions: Talk, Roar, Laugh, Nod_Yes, Shake_No, Victory, Surprised, Sad, Angry, Tired, Dizzy
- After a fight: Knockout, Faint, Lying_Idle, Get_Up
- Hands: Hands_Fist (open -> fist -> open). Finger bones `Fingers1/2/3.L/.R`, `Thumb1/2.L/.R`
- Blink (morph only, layer on anything)

Every clip carries its own face track (morphs + jaw), so the face matches the body without extra code.

## Feet and movement speed

- Standing, talking and reaction clips: both feet are locked to the floor (measured drift 0 to 1.5 mm; Surprised up to 9 mm on the lion because he rises on straight legs).
- Walk and Run are in-place loops with a real planted phase. Move the character at exactly **Walk 0.78 m/s** and **Run 2.92 m/s** (at 2.0 m height; scale with the model) and the planted foot does not slide.
- Fight clips keep the original boxing footwork (small steps), not locked.

## Face

Morphs on the body mesh: Blink, Smile, Frown, MouthWide, MouthO, BrowUp, BrowInnerUp, BrowDown, EyeWide. Bone `Jaw` opens the mouth.
`expressions.json` holds 19 ready presets with the game situation each is for (neutral, smile, laugh, 3 talking shapes, shock, hit to head, hit to body, angry, shout, focus, punch effort, sad, worried, tired, dizzy, knocked out, blink).

## Version 5 (2026-12-05): ring shorts, mouth, hands

- `Lion_Shorts`: no longer textured from the photo (white smear at the hip, fur patches at the hem). Own texture: navy satin with folds, pale gathered waistband with stitch rows and a gold label, gold side stripes. Cut at one height, lifted 4 mm off the legs, rolled gold hem and a rolled pale top edge as real geometry. The strip of photographed waistband left on the body is repainted as belly fur.
- Mouth: lip rim is near black and runs into dark pink gums; lower gum wall is shallower; the inside of the lower lip and jowl is lined with dark lip skin (it was the pale fur skin seen from behind: a tan slab in the open mouth).
- `Lion_Hands`: fur texture instead of one flat colour; pads and claws are separate flat materials.
- 35 bones and all 36 clips unchanged. GLB 15.5 MB.
- New frames: `checks/v51_*.jpg` (full size, 700x910). Older `checks/` files predate these changes.
- Rebuild: `pipeline/grade2_lion.py` -> `rig.py 60000` -> `dress.py lion` (reads the wolf's `pipeline/dress2.py` for the edge-roll and hand-fur helpers) -> `anim.py`.
## Version 5.1 (second pass, same day)

- Gloves: own texture, clean red leather with a white ribbed cuff (photo smear gone).
- Shorts waistband: hard edge with a stitched seam, no label blob.
- Boots recoloured navy from the photo's shading; the pale fur band above them is repainted as leg fur.
- Hoodie: kangaroo pocket panel and two drawstrings as geometry. Jeans: stitched side seam. Track pants: white side stripe as a laid-on ribbon.
- Canines matched in height, lighter tongue.

## Known weak spots (version 5.1, seen in the `v51_*` frames)

- Mouth wide open is not fixed: lining still faceted with colour bands, tongue not readable, jaw drops like a block, pale lining flap under the far side of the chin (`checks/v51_mouth_roar_34.jpg`).
- Street look from behind in the walk: a patch of jeans shows through the back of the hoodie, elbow fur shows through a sleeve, the tail passes through the hoodie hem and jeans (`checks/v51_street_walk_back34.jpg`). No tail hole.
- Hoodie, jeans and pants are still smooth with no folds; the pocket is a flat panel; the jeans seam and the pants stripe have a break near the hip.
- Boots: navy is blotchy on the toe and side, laces are not white.
- Glove cuff edge is jagged and short; shorts side stripe reads yellow, not gold.
- Hand wraps are a plain white shape with painted lines.
- Cross, Hook and Talk frames were rendered but not viewed; Run, Knockout, Get_Up not rendered.
- Hands: four fingers bend together. Eyelids are flat caps.
