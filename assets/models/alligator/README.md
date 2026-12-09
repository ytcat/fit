# Alligator boxer (3D character)

Built from two owner photos (front, side) with a local image-to-3D model (Hunyuan3D-2mv) plus photo-projected textures.
Not wired into the game yet: these are source assets only.

| File | Contents |
|---|---|
| `alligator_rigged.glb` | Game version: 69k triangles, 26-bone skeleton, 2K textures (base colour, normal, ORM) + small mouth texture, 20 clips |
| `alligator_rigged.fbx` | Same, FBX. Exported but not test-imported into an engine |
| `alligator_static.glb` | High-detail static version, 300k triangles, no skeleton |
| `poses.jpg` | Check renders of the boxing poses (made before the mouth rebuild) |
| `mouth.jpg` | Check renders of the rebuilt mouth: closed, talk, roar (3 angles), closed front, guard, blink |
| `pipeline/` | Scripts that produced the files (paths point at the build container; adjust before reuse) |

Orientation in glTF: Y up, character faces +Z, 2.0 units tall, feet at Y = 0.

Boxing clips (30 fps, each starts and ends in guard): `Guard_Idle`, `Jab`, `Cross`, `Hook`, `Rear_Hook`, `Uppercut`, `Rear_Uppercut`,
`Slip_Left`, `Slip_Right`, `Roll`, `Step`, `Block`, `Hit_Head`, `Hit_Body`, `Combo_One_Two`, `Combo_One_Two_Hook`.
Other clips: `Idle_Stand`, `Talk`, `Roar`, `Blink`. (The old hand-keyed `Hit` clip is replaced by `Hit_Head` / `Hit_Body`.)

The boxing clips are not hand-keyed: `pipeline/sample_lion_motion.cjs` samples the game's own lion solver
(`LionCoach.update` in `boxing-coach.js`) per joint, and `pipeline/anim2.py` retargets it to this skeleton. Joint rotations
come from the lion; ankles and wrists are then IK-placed on the lion's own (scaled) positions, so feet stay planted and
step/pivot exactly as the lion's do. Same stance side as the lion (the lead hand is the hand at -X).
`Blink` animates the morph target `Blink` (weight 0 to 1); all others animate bones.

Bones: `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `Jaw`, `Shoulder.L/R`, `UpperArm.L/R`, `Forearm.L/R`, `Hand.L/R`,
`UpLeg.L/R`, `LowLeg.L/R`, `Foot.L/R`, `Tail1`..`Tail6`. Materials: `alligator` (textured), `mouth` (gums, palate, throat, tongue, teeth; double-sided).

Mouth: cut along the real lip line; hollow interior with tongue and 71 modelled teeth on both jaws.
`Talk` and `Roar` drop the `Jaw` bone and lift `Head` together, as an alligator does. To drive speech from code, rotate `Jaw` about its local hinge and lift `Head` by about 30% of that angle.

Known limits:
- No finger bones: hands stay open, no fist.
- Pale texture patches on hips and flanks where the arms hid the body in the photos.
- Back and straight-on face are inferred, not photographed.
- Teeth are simple cones; the old painted teeth are still on the skin texture next to them.
- Texture under the lower jaw is stretched (never visible in the photos).
- No walk clip (only the boxing `Step`).
- Hands are permanent wrapped fists: modelled fist meshes (curled fingers, knuckles, thumb) rigid on the `Hand` bones. Back of hand, knuckles and first finger joints are white hand bands (material `wraps`, band texture + normal map), the curled finger ends are scaly skin (material `hands`); textures in `pipeline/tex/`, see `fists.jpg`. No finger bones, so they cannot open. The wrist is locked straight in the boxing clips.
- For a crisp look in the game: light him with a directional key light (he is PBR, the crowd is flat-shaded), set texture anisotropy to the renderer maximum, give him a ground shadow, and do not render below pixel ratio 1.5. The colour map is pre-sharpened.
