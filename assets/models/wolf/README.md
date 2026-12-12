# Wolf avatar

Built from one front reference picture. 2.0 m tall, 35 bones (30 + 5 tail). Version 6 (2026-12-06): grey fur with pale muzzle, throat and chest (game Fang colours), rebuilt mouth, a tail, and Fang's jacket and jeans as generated 3D garments (see Version 6 below; it supersedes the older notes where they differ). 16.3 MB GLB.

| File | What |
|---|---|
| `wolf_rigged.glb` | Game file: skinned model, all outfit parts, 36 clips, 9 face morphs |
| `wolf_rigged.fbx` | Same, for Blender / Unity |
| `wolf_static.glb` | Old unrigged sculpt (version 1 colours, not updated) |
| `expressions.json` | Face presets and where to use them |
| `checks/` | Version 6 frames only (each tile 700x910): both looks at rest and in Guard, Jab, Cross, Hook, Walk, Talk from front, side, back, 3/4; mouth; jeans |
| `pipeline/` | Build scripts; `dress2.py` reuses `../lion/pipeline/dress.py`, `garment.py`, `hands.py`. Order: `grade2.py` -> `rig.py` -> `garments/fit.py wjacket.json`, `wjeans.json` (once) -> `dress2.py` -> `../lion/pipeline/anim.py` |

## Outfits (show / hide nodes by name)

`Wolf` (head, neck, chest fur), `Wolf_Top`, `Wolf_Jeans`, `Wolf_Shoes`, `Wolf_Hands`, `Wolf_Tail` are always visible; `Wolf_Chain` in the fight look. The body under the top, jeans and shoes is deleted, so nothing can poke through.

| Look | Add |
|---|---|
| Fight (no jacket) | `Wolf_Arms` |
| Casual city | `Wolf_Jacket` (hide `Wolf_Arms`: it is the arms, shoulders and wrists the jacket covers; hide `Wolf_Chain` too) |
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

## Version 5.1 (second pass, same day)

- Jacket: the bent left panel is gone (the flat half is mirrored), hem cut clean above the belt ends, sleeves no longer show torn hand edges. Nothing sticks through it at rest, in guard or in the Jab.
- Jeans: the striped patches are replaced by soft worn, faded areas (no rips with fur behind).
- Chest, throat and the back of head and neck: geometry relaxed, relief map flattened, fur repainted there.
- Chain: shorter, skinned to chest / neck / spine only; it stays on the chest in guard.
- Palms dark grey instead of black; canines matched in height; lighter tongue.
- `checks/` now holds only frames of this state.

## Version 6 (third pass, 2026-12-06): generated garments, new mouth, tail

- **Jacket and jeans are no longer hand-built.** Each was made as: an orthographic picture of the old hand-built garment (pose guide) -> a realistic reference picture (local Stable Diffusion 1.5 image-to-image; Canva's image tool was out of quota and the Figma one could not be used) -> a mesh from that picture with local Hunyuan3D-2mv -> warped onto the body (low frequency only, so the generated folds stay), pushed clear of the body, parts inside the body removed -> the front and back reference pictures projected as the texture -> skinned. Scripts, settings and the reference pictures are in `pipeline/garments/`.
- `Wolf_Jacket` (45k triangles): closed biker jacket with fold-down collar and lapels, modelled zip, two zip pockets, cuff zips, hem band with tabs, shoulder flaps.
- `Wolf_Jeans` (30k triangles): waistband, belt loops, pockets, fly, turn-ups; the rips are torn patches with pale threads in the texture and small dents in the mesh, not open holes.
- `Wolf_Tail` (new, always visible): bushy grey tail on five new bones `Tail1`..`Tail5` under `Hips` (same names as the lion's; the clips drive them). The skeleton now has 35 bones; all 36 clips are kept.
- Mouth rebuilt: one continuous vault from lip to midline (9 rings per jaw instead of 3, no colour steps), a full rounded tongue, the lining and tongue take the skin's jaw weights so nothing hangs out at the mouth corner, no teeth in the stretching corner (32 teeth). Lips meet when closed.
- **Casual look now hides `Wolf_Chain`** (it would pass through the closed jacket): show `Wolf_Jacket`, hide `Wolf_Arms` and `Wolf_Chain`.
- `checks/` holds only version 6 frames: `v6_<look>_<pose>_F_S_B_Q.jpg` are four full-size 700x910 frames side by side (front, side, back, 3/4) at rest and in Guard, Jab, Cross, Hook, Walk, Talk, for both looks, plus mouth and jeans close-ups.

## Known weak spots (version 6)

- Jacket: the collar lies wide on the shoulders because the neck is as wide as the collar; small ragged bits on the inner lapel edge next to the fur; the zip is modelled but not silver; sleeves end above the wrist; the leather is plain dark with little grain; shallow dents on sleeves and back.
- Jeans: few folds (the generated mesh is smooth); pale wash streaks and round pale dots on the thighs look printed; the back and sides are plainer than the front; behind the calf the cloth makes one hard fold over the heel and the turn-up is lost there; a small tear next to the tail root. The mesh reports as not valid at export (it loads and renders).
- The tail passes through the jeans (no hole is cut) and is a smooth furred shape, not strands.
- Fight look: ragged fur tabs remain where the arms meet the top at the armpit and shoulder blade; wrist still thick; hands simple.
- Mouth: the palate texture is plain; teeth are simple cones; in Talk the opening is small.
- Shoes are simple rounded shapes; top neckline notch at the back.
- Run, Knockout, Get_Up and the other clips were not rendered in this pass.
- Eyelids are flat round caps when blinking.

## Version 7 (2026-12-06, fourth pass): matte jeans, tail opening, jacket sleeves, fur under the top

Frames: `checks/v7_<look>_<pose>_<view>.jpg` (fight and casual x 7 poses x F/S/B/Q, full size).

- Jeans (`garments/fit.py` option `cap`, `wjeans.json`): the picture's broad highlights and white specks are divided out; the cloth keeps one denim colour with only local shading; roughness 0.95. A tail opening is cut in `dress2.py`.
- Jacket (`wjacket.json`, `dress2.py`): sleeves drawn 5.5 cm further down to the base of the thumb, roughness 0.36 -> 0.55, grain over the whole surface (`grain_all`), free edges relaxed.
- Fight look: body fur that stood out through the tank top at armpit and shoulder blade is laid under it.

### Known weak spots (version 7)

- Jeans are now plain: one flat blue, stitching and pockets faint, outlines of the old worn patches still show on the thighs as raised edges (`v7_casual_rest_F.jpg`, `v7_casual_cross_F.jpg`).
- Tail opening is a plain cut hole; a ragged dark tear shows beside the tail root in Cross (`v7_fight_cross_B.jpg`).
- Jacket: leather grain is only in the colour (no relief), a few small nicks remain on the collar and lapel edge, sleeve folds stretch at the shoulder in Jab/Cross (`v7_casual_jab_S.jpg`).
- Jeans hems are wide turned-up cuffs that stand off the shoes.
