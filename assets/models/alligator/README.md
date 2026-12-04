# Alligator boxer (3D character)

Built from two owner photos (front, side) with a local image-to-3D model (Hunyuan3D-2mv) plus photo-projected textures.
Not wired into the game yet: these are source assets only.

| File | Contents |
|---|---|
| `alligator_rigged.glb` | Game version: 61k triangles, 26-bone skeleton, 2K textures (base colour, normal, ORM), 10 clips |
| `alligator_rigged.fbx` | Same, FBX. Exported but not test-imported into an engine |
| `alligator_static.glb` | High-detail static version, 300k triangles, no skeleton |
| `poses.jpg` | Check renders: guard, jab, cross, hook / block, mouth closed, mouth open, blink |
| `pipeline/` | Scripts that produced the files (paths point at the build container; adjust before reuse) |

Orientation in glTF: Y up, character faces +Z, 2.0 units tall, feet at Y = 0.

Clips: `Idle_Stand`, `Guard_Idle`, `Jab`, `Cross`, `Hook`, `Block`, `Hit`, `Talk`, `Roar`, `Blink`.
`Blink` animates the morph target `Blink` (weight 0 to 1); all others animate bones.

Bones: `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `Jaw`, `Shoulder.L/R`, `UpperArm.L/R`, `Forearm.L/R`, `Hand.L/R`,
`UpLeg.L/R`, `LowLeg.L/R`, `Foot.L/R`, `Tail1`..`Tail6`. Materials: `alligator` (textured), `mouth` (flat red interior).

Known limits:
- No finger bones: hands stay open, no fist.
- Pale texture patches on hips and flanks where the arms hid the body in the photos.
- Back and straight-on face are inferred, not photographed.
- Teeth are texture only; mouth interior is a flat surface.
- No walk or footwork clips; feet are not IK-locked. Clips are hand-keyed poses.
