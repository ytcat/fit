# Wolf avatar

Built from one front reference picture. 2.0 m tall, 30 bones. Version 5 (2026-12-05): grey fur with pale muzzle, throat and chest (game Fang colours), rebuilt mouth, and Fang's clothes as separate 3D garments. About 144k triangles with every part loaded, 20.7 MB GLB.

| File | What |
|---|---|
| `wolf_rigged.glb` | Game file: skinned model, all outfit parts, 36 clips, 9 face morphs |
| `wolf_rigged.fbx` | Same, for Blender / Unity |
| `wolf_static.glb` | Old unrigged sculpt (version 1 colours, not updated) |
| `expressions.json` | Face presets and where to use them |
| `checks/` | Version 5 full-size frames only (700x910): rest, mouth, chain, cuffs, ankles, guard / jab / walk in both looks |
| `pipeline/` | Build scripts; `dress2.py` reuses `../lion/pipeline/dress.py`, `garment.py`, `hands.py`. Order: `rig.py` -> `grade2.py` -> `jacket.py` (once) -> `dress2.py` -> `../lion/pipeline/anim.py` |

## Outfits (show / hide nodes by name)

`Wolf` (head, neck, chest fur), `Wolf_Top`, `Wolf_Jeans`, `Wolf_Shoes`, `Wolf_Chain`, `Wolf_Hands` are always visible. The body under the top, jeans and shoes is deleted, so nothing can poke through.

| Look | Add |
|---|---|
| Fight (no jacket) | `Wolf_Arms` |
| Casual city | `Wolf_Jacket` (hide `Wolf_Arms`: it is the arms, shoulders and wrists the jacket covers) |
| Optional | `Wolf_Gloves` (then hide `Wolf_Hands`), `Wolf_Bands` |

Never show `Wolf_Arms` together with `Wolf_Jacket`. `Wolf_Trunks` and `Wolf_LegFur` no longer exist.

- `Wolf_Top`: dark tank cut from the sculpt along a smooth line, 4.5 mm thick, rolled binding on neck and armholes.
- `Wolf_Jeans`: cut the same way, straight lower leg, own denim texture: side and inner seams with topstitching, fly, front pocket arcs, back pockets, hem stitch, four ripped patches, leather belt with buckle.
- `Wolf_Chain`: 102 separate gold links, each rigid, weighted to chest / neck / shoulders. The painted chain is removed from the fur texture and its ridge flattened.
- `Wolf_Jacket`: a generated biker-jacket mesh (lapel, belt, zip side) fitted over the body, rolled edges.
- `Wolf_Shoes`: black leather shoes with a sole and welt.
- `Wolf_Hands`: fur texture (was flat grey), black pads, claws.

## Mouth

Cut along the lip line, hollow inside: black lip rim, pink gums, ridged palate, dark throat, tongue, 37 modelled teeth, driven by bone `Jaw`. See `checks/mouth_*.jpg`.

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

## Known weak spots (seen in the version 5 frames)

- Not at the alligator's level. The base sculpt comes from one front picture: the back of the head, neck and shoulders is lumpy and melted-looking (`checks/fight_chain_back.jpg`), and there is no tail.
- Fur is a painted texture with a relief map, not strands. Chest and throat show broken, flaky relief (`checks/chain_collar_front.jpg`).
- Mouth wide open: the opening is boxy from the front, the tongue is a flat banded slab, the two upper canines differ in size, and a small dark flap shows at the mouth corner in 3/4 view. The nose is black only at the tip when seen from the side.
- Hands: one mesh per hand with a bulky wrist, palm fully black, fingers bend together on shared bones.
- Jacket: no collar at the neck, dimples on the back of the shoulders, the belt end sticks out at the hem, surface is plain black leather with little stitching. Sleeve cuffs are loose tubes.
- Chain: rigid links, no physics. In guard it passes through the forearms; with the jacket it bridges over the shoulders instead of lying under the collar.
- Jeans hem is slightly wavy; shoes are simple rounded shapes without laces.
- Top: the back neckline has a notch.
- Belt buckle is a plain grey plate.
- Jab check frame (frame 8) is close to the guard pose; full extension, Cross, Hook, Run, Knockout and Get_Up were not rendered in this round.
- Eyelids are flat round caps when blinking (unchanged).
