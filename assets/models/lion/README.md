# Lion avatar (main character)

Lion boxer, 2.0 m tall, 35 bones, about 64k triangles for the body plus outfit parts. Version 2 (2026-12-05): friendlier face, larger amber eyes, orange fur, softer muscles, hands with fingers, three outfits, face expressions, feet locked to the floor.

| File | What |
|---|---|
| `lion_rigged.glb` | Game file: skinned model, all outfit parts, 36 clips, 9 face morphs |
| `lion_rigged.fbx` | Same, for Blender / Unity |
| `lion_static.glb` | Unrigged textured sculpt (version 1 colours) |
| `expressions.json` | Face presets and where to use them |
| `checks/` | `v2_*.jpg` picture sheets and `v2_*.mp4` Docks-scene videos (older files are version 1) |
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
- Walk and Run are in-place loops with a real planted phase. Move the character at exactly **Walk 0.94 m/s** and **Run 2.92 m/s** (at 2.0 m height; scale with the model) and the planted foot does not slide.
- Fight clips keep the original boxing footwork (small steps), not locked.

## Face

Morphs on the body mesh: Blink, Smile, Frown, MouthWide, MouthO, BrowUp, BrowInnerUp, BrowDown, EyeWide. Bone `Jaw` opens the mouth.
`expressions.json` holds 19 ready presets with the game situation each is for (neutral, smile, laugh, 3 talking shapes, shock, hit to head, hit to body, angry, shout, focus, punch effort, sad, worried, tired, dizzy, knocked out, blink). Sheet: `checks/v2_faces.jpg`.

## Known weak spots

- Hoodie: a visible step where the lower body panel meets the chest, and at the sleeve cuffs; no drawstrings or pocket.
- Tail passes through the back of jeans and joggers (no tail hole modelled).
- Fingers are simple (four fingers bend together on shared bones); no separate finger spread.
- Speech is generic open/close/round shapes, not matched to real words.
- Mouth corner shows a little lining when the jaw is wide open (Roar).
- Eyelids are flat caps; fine at game distance, plain in extreme close-up.
- Shorts hem is slightly ragged.
