# Wolf avatar

Built from one front reference picture. 2.0 m tall, 30 bones, about 63k triangles plus outfit parts. Version 2 (2026-12-05): dark grey fur, clear amber eyes, softer scowl, hands with fingers, three outfits, face expressions, feet locked to the floor.

| File | What |
|---|---|
| `wolf_rigged.glb` | Game file: skinned model, all outfit parts, 36 clips, 9 face morphs |
| `wolf_rigged.fbx` | Same, for Blender / Unity |
| `wolf_static.glb` | Unrigged textured sculpt (version 1 colours) |
| `expressions.json` | Face presets and where to use them |
| `checks/` | `v3_*.jpg` full-size game-scene frames and `v3_*.mp4` Docks-scene videos (older files are version 1) |
| `pipeline/` | Build scripts; shared ones live in `../lion/pipeline/` |

## Outfits (show / hide nodes by name; `Wolf` is always visible: black tank, leather pants, chain)

| Scene | Visible nodes besides `Wolf` |
|---|---|
| Ring fight | `Wolf_Gloves`, `Wolf_Trunks`, `Wolf_LegFur` |
| Street fight (bands) | `Wolf_Hands`, `Wolf_Bands` |
| Casual city | `Wolf_Hands`, `Wolf_Jacket` |
| Bare hands, no bands | `Wolf_Hands` only |

Never show `Wolf_Gloves` together with `Wolf_Hands`/`Wolf_Bands`.

## Clips (36, 30 fps)

- Fight: Guard_Idle, Jab, Cross, Hook, Rear_Hook, Uppercut, Rear_Uppercut, Slip_Left, Slip_Right, Roll, Step, Block, Hit_Head, Hit_Body, Combo_One_Two, Combo_One_Two_Hook (fists closed)
- City: Idle_Stand, Walk, Run
- Talking and reactions: Talk, Roar, Laugh, Nod_Yes, Shake_No, Victory, Surprised, Sad, Angry, Tired, Dizzy
- After a fight: Knockout, Faint, Lying_Idle, Get_Up
- Hands: Hands_Fist (open -> fist -> open). Finger bones `Fingers1/2/3.L/.R`, `Thumb1/2.L/.R`
- Blink (morph only, layer on anything)

Every clip carries its own face track (morphs + jaw), so the face matches the body without extra code.

## Feet and movement speed

- Standing, talking and reaction clips: both feet are locked to the floor (measured drift 0 mm; Surprised up to 5 mm).
- Walk and Run are in-place loops with a real planted phase. Move the character at exactly **Walk 0.78 m/s** and **Run 2.92 m/s** (at 2.0 m height; scale with the model) and the planted foot does not slide.
- Fight clips keep the original boxing footwork (small steps), not locked.

## Face

Morphs on the body mesh: Blink, Smile, Frown, MouthWide, MouthO, BrowUp, BrowInnerUp, BrowDown, EyeWide. Bone `Jaw` opens the mouth.
`expressions.json` holds 19 ready presets with the game situation each is for (neutral, smile, laugh, 3 talking shapes, shock, hit to head, hit to body, angry, shout, focus, punch effort, sad, worried, tired, dizzy, knocked out, blink).

## Known weak spots

- Back and sides are guessed from the front picture: flat colour, no tail.
- The tank top and leather pants are painted on the body, so the street outfit is not bare-chested and the ring trunks sit over the painted pants.
- The chain lost most of its gold in the colour pass (reads silver-grey).
- Eyelids are flat round caps, visible as discs in close-up when blinking.
- Jacket (version 3, cut garment from the lion's `pipeline/garment.py`): plain surface, no zip, pockets or stitching; a little puffy at the shoulders.
- Hands: palms and claws are flat colours.
- Talking: a pale slab shows in the open mouth.
- Version 4: base face no longer raises the inner brows; Walk more upright (0.78 m/s). `checks/v4_casual.mp4` is current; `checks/v3_street|bare` predate it.
- Fingers bend together on shared bones.
