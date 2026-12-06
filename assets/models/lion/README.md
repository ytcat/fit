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

## Game builds, one-piece dressed lion (version 8, 2026-12-06)

Three separate game files, one per outfit. Each is the whole dressed lion generated as **one mesh** by image-to-3D (like the jacket wolf and the alligator), so clothes have their own folds and nothing is layered over a body that can poke through.

| File | Outfit | Use |
|---|---|---|
| `lion_wraps_game.glb` | white hand wraps, bare chest, black track pants with white side stripes, black boots | Docks fight, street fights |
| `lion_street_game.glb` | grey hoodie (hood, drawstrings, kangaroo pocket), blue jeans, white sneakers | city, story scenes |
| `lion_ring_game.glb` | red gloves, navy satin shorts with white waistband, black boots | ring fights |

### Nodes
- `Armature`: the same 35 bones as `lion_rigged.glb` (Hips, Spine, Chest, Neck, Head, Jaw, Shoulder/UpperArm/Forearm/Hand .L/.R, Fingers1-3 and Thumb1-2 .L/.R, UpLeg/LowLeg/Foot .L/.R, Tail1-5). three.js strips the dots (`Hand.L` -> `HandL`).
- `Lion_Body`: the generated dressed body (clothes, arms, legs, feet), material `lion_body`.
- `Lion`: head with mane, eyes, the rebuilt mouth (tongue, teeth, material `mouth`) and the 9 face morphs, plus the tail; material `lion_head`.
- Hands: `Lion_Hands` + `Lion_Bands` (wraps), `Lion_Hands` + `Lion_Fist` (street, fur shell that closes the fist), `Lion_Gloves` (ring). Finger bones curl them into fists in the fight clips.
- All parts are always visible: no outfit switching inside one file.

### Size, height, clips, face
| File | Size | Triangles |
|---|---|---|
| `lion_wraps_game.glb` | 5.3 MB | 40.3k |
| `lion_street_game.glb` | 5.9 MB | 37.4k |
| `lion_ring_game.glb` | 5.6 MB | 36.2k |

- Height **2.24 m** at scale 1 (the `Armature` node carries scale 1.105), the same as the game's own lion coach; load at scale 1, feet at y = 0, facing +Z after glTF import. Walk/Run speeds from above scale with it: Walk 0.86 m/s, Run 3.23 m/s.
- Same 36 clips as `lion_rigged.glb`, each with its own face track; same 9 morphs on `Lion` (Blink, Smile, Frown, MouthWide, MouthO, BrowUp, BrowInnerUp, BrowDown, EyeWide) plus the `Jaw` bone, so `expressions.json` works unchanged (morph names on `Lion`, `jaw_deg` added to `Jaw` rotation.x).
- Textures: body 2K colour + 1K normal/ORM, head 2K colour + 1K normal/ORM, JPEG. Fur is the golden tan of the game lion.

```js
const gltf = await new THREE.GLTFLoader().loadAsync('assets/models/lion/lion_wraps_game.glb');
const lion = gltf.scene;                  // no rescale needed
const mixer = new THREE.AnimationMixer(lion);
const clip = THREE.AnimationClip.findByName(gltf.animations, 'Guard_Idle');
mixer.clipAction(clip).play();
let head; lion.traverse(o => { if (o.isMesh && o.name === 'Lion') head = o; });
head.morphTargetInfluences[head.morphTargetDictionary.Smile] = 0.8;
```

Checks: `checks/game_{wraps,street,ring}_*.jpg`, phone 393x852 in the Docks fight scene with game lighting (guard, jab, cross, hook, walk, talk, close-ups of neck, armpits, wrists, waist, ankles, tail, four face expressions). Scripts: `pipeline/one_piece/` (SD img2img on the clothing only, Hunyuan3D-2mv front+back, projection, assembly on the v7 rig, game build, `lion_qa.cjs`).

### Known faults (version 8)
- Chin (all three): the v7 lower jaw is a separate shell in front of the mane. Its sides and underside now fade into the mane colour and its rim is pulled onto the face, but in straight-on face close-ups its outline still shows as a soft oval (geometry, not texture).
- Street: the fists are the v7 hand inside a closed fur-textured shell (`Lion_Fist`, the wrap shell re-coloured), so they read as solid fists; open hands look like fur mitts. Sleeves are wide. Sneakers are soft grey blobs, no laces. Street mesh decoded at octree 384 (512 runs out of memory).
- Wraps: a few vertical crease lines remain on the back of the hips; a thin pale line of the old waistband at the back; forearm wraps end with a small step at the elbow side.
- All: generated body UVs are fragmented (seams can show as small colour steps on the shoulders); export warns `Lion_Body is not valid` (degenerate faces) but loads and renders fine in three.js r128.

## Outfits (show / hide nodes by name; `Lion` is always visible)

| Scene | Visible nodes besides `Lion` |
|---|---|
| Ring fight | `Lion_Arms`, `Lion_Shorts`, `Lion_Gloves` |
| Street fight (bands, training pants only) | `Lion_Arms`, `Lion_Hands`, `Lion_Bands`, `Lion_Pants` |
| Casual city | `Lion_Hands`, `Lion_Hoodie`, `Lion_Jeans`, `Lion_Sneakers` (hide `Lion_Arms`) |
| Bare hands, no bands | `Lion_Arms`, `Lion_Hands` instead of gloves, without `Lion_Bands` |

**New in version 6: `Lion_Arms`** holds the arms from the shoulder to the wrist. Show it in every look except the hoodie look (the sleeves replace it, so nothing can come through them). Optional: `Lion_Top` (red tank). Never show `Lion_Gloves` together with `Lion_Hands`/`Lion_Bands`. Never show two of `Lion_Shorts`, `Lion_Pants`, `Lion_Jeans`.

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

## Version 6 (2026-12-06, third pass): generated clothes, rebuilt mouth

Clothes are no longer hand-built. Each one is a generated mesh: pose guide rendered from the old garment -> reference picture (local Stable Diffusion 1.5 image-to-image; Canva image generation was out of quota and Figma image generation was not usable in the session) -> Hunyuan3D-2mv mesh -> `fit.py` (warp onto the old garment, push clear of the body, project the picture) -> skinned in `dress.py`. Configs and reference pictures: `pipeline/garments/` (the scripts are in `../wolf/pipeline/garments/`).

- `Lion_Hoodie`: generated. Real hood, two drawstrings, kangaroo pocket, ribbed cuffs and hem, folds.
- `Lion_Jeans`: generated. Fly, pockets, folds at hips and knees. Cut off just above the hoodie hem.
- `Lion_Pants`: generated joggers with elastic waist and ankle cuffs, drawn down onto the boot tops; white side stripe painted on the texture.
- `Lion_Sneakers`: one generated high-top (white leather, red heel collar and outsole line), mirrored for the other foot.
- `Lion_Arms` (new node): body arms plus the forearm part of the hands. Fixes fur coming through the hoodie elbows and the gap between arm and bands or glove cuff.
- Mouth: rebuilt like the wolf's version 6 (one smooth vault, tongue with volume, lining and teeth follow the jaw weights of the lip next to them).
- Boots (painted on the body): one even navy with laces, straight top line (were blotchy grey and blue). Tail shaft: dark blotches removed. Palm: dark fur colour instead of a grey block.
- 35 bones and 36 clips unchanged.
- Frames: `checks/v6_<look>_<pose>_<view>.jpg` are single full-size frames (700x910); looks `street`, `wraps`, `ring`; poses rest, guard, jab, cross, hook, walk, talk; views F, S, B, Q. `checks/v6_mouth_*.jpg` for the mouth.
- Rebuild: `grade2_lion.py` -> `rig.py 60000` -> garments (`fit.py lhoodie.json`, `ljeans.json`, `lpants.json`, `lsneaker.json`) -> `dress.py lion` -> `anim.py`.

### Known weak spots (version 6)

- Hoodie in punches (Jab, Cross, Hook): a web of cloth stretches between the raised sleeve and the side of the body, with a ragged edge in Cross (`v6_street_cross_Q.jpg`, `_S.jpg`). The generated mesh has sleeve and body fused where they touched.
- Cross: a patch of body fur comes through the hoodie at the side of the waist (`v6_street_cross_S.jpg`, `_B.jpg`).
- Hoodie at rest: a small tear at the back of the right shoulder, pale specks on the sleeves, a dark slit in the left cuff, a slightly darker rectangle on the back of the hood (`v6_street_rest_B.jpg`).
- Tail comes out through the hoodie hem and through the back of the pants and shorts; there is no tail opening in the clothes.
- Jeans: plain mid-blue with folds and a fly; little denim detail (no visible stitching or rivets), and the hem does not cover the red sneaker collar.
- Sneakers: lace detail is faint; they are stretched over the boots painted on the body, so they are bulky.
- Track pants: small tabs stick out at the ankle cuffs; a few pinholes at the knees.
- Mouth: smooth vault, tongue with volume, sealed when closed. Still below the alligator: in Roar the inner walls of the lower jaw are flat ridged panels and the lower-jaw rim is angular (`v6_mouth_roar_34.jpg`); a pale flap shows in the mane beside the throat in Roar (`v6_mouth_roar_front.jpg`).
- `Lion_Arms`: forearm fur is flatter and more faceted than the body next to it.
- Ring kit unchanged from 5.1 apart from the arms and boots: ragged lower edge on the white waistband and gold hem.

## Version 7 (2026-12-06, fourth pass): tail openings, pants fit, sneakers, mouth flap

Frames: `checks/v7_<look>_<pose>_<view>.jpg` (3 looks x 7 poses x F/S/B/Q, full size) and `checks/v7_mouth_*.jpg`.

Changed in `pipeline/dress.py` (and `garments/lhoodie.json`, `lsneaker.json`, sneaker reference pictures):

- Tail opening: faces of hoodie hem, jeans and shorts next to the tail are removed; track pants needed none after the fit.
- Track pants drawn onto the hips between knee and waist (crotch higher).
- Hoodie: back of the picture evened out (`even_back`), wider weight blend; the torso under the hoodie moved to `Lion_Arms` (the fur patch at the waist in Cross is gone).
- Sneakers: all white with a red outsole line, lower and tighter on the foot.
- Mouth: the pale lip-liner flap beside the throat in Roar is removed.

### Known weak spots (version 7)

- NOT fixed: the hoodie sleeve is still fused to the body under the arm; in Jab/Cross/Hook a web of cloth stretches there (`v7_street_cross_F.jpg`, `v7_street_hook_S.jpg`). Cutting the fused faces gave long spikes, so it was reverted. Needs a hoodie generated with the arms away from the body.
- NOT fixed: ragged lower edge of the white waistband and of the gold hem on the shorts (`v7_ring_rest_F.jpg`).
- Hoodie back: small dark marks and a few pinholes near the right shoulder remain (`v7_street_cross_B.jpg`, `v7_street_hook_S.jpg`); the hem is uneven at the tail notch.
- Tail openings are plain cut holes with a dark rim (`v7_ring_rest_B.jpg`); a dark gap shows beside the tail at the jeans top (`v7_street_cross_B.jpg`).
- Track pants: still loose between the legs, a glossy flat patch right of the tail (`v7_wraps_rest_B.jpg`), tabs at the ankle cuffs.
- Roar: ribbed pink panels remain at the corners of the lower jaw (`v7_mouth_roar_mouth34.jpg`).
- Sneakers: plain, little lace detail.
