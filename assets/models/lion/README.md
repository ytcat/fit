# Lion avatar (main character)

Realistic lion boxer, 2.0 m tall, 25 bones, about 64k triangles for the body plus outfit parts.

| File | What |
|---|---|
| `lion_rigged.glb` | Game file: skinned model, all outfit parts, 34 clips + `Blink` morph |
| `lion_rigged.fbx` | Same, for Blender / Unity |
| `lion_static.glb` | Unrigged textured sculpt |
| `checks/` | Join close-ups at rest and in motion, two Docks-scene videos |
| `pipeline/` | Scripts that built it (shape, texture, rig, outfit, clips, export) |

## Outfits (show / hide nodes by name)

| Scene | Visible nodes |
|---|---|
| Ring fight (training clothes + gloves) | `Lion`, `Lion_Gloves`, `Lion_Top`, `Lion_Pants` |
| Street fight (hand bands, pants only, bare torso) | `Lion`, `Lion_Wraps`, `Lion_Pants` |

`Lion` is the body with shorts and boots. Never show `Lion_Gloves` and `Lion_Wraps` together.

## Clips

- Fight: Guard_Idle, Jab, Cross, Hook, Rear_Hook, Uppercut, Rear_Uppercut, Slip_Left, Slip_Right, Roll, Step, Block, Hit_Head, Hit_Body, Combo_One_Two, Combo_One_Two_Hook
- City: Idle_Stand, Walk, Run (in-place loops)
- Talking and reactions: Talk, Roar, Laugh, Nod_Yes, Shake_No, Victory, Surprised, Sad, Angry, Tired, Dizzy
- After a fight: Knockout, Faint, Lying_Idle, Get_Up
- Face: bone `Jaw` opens the mouth (teeth and tongue inside), morph `Blink` closes the eyes

## Known weak spots

- Hand bands are a white mitt shape, not real wrapped fingers.
- The training top is plain grey with a rough neckline.
- Shorts hem is ragged with a few tan specks.
- Walk and Run are in-place cycles; feet may slide a little when the game moves him.
