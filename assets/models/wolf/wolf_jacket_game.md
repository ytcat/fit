# wolf_jacket_game.glb - integration note

Game build of the realistic wolf in his leather jacket (v11 art, game palette). 5.14 MB, 35,910 triangles.
Built by `pipeline/jacket_body/game_build.py` from `anim.blend` (the same source as `wolf_jacket_rigged.glb`, which is unchanged). `game_tone.py` (with `game_raster.py`) then repaints for the game camera: charcoal fur (sRGB median 0.33) with lighter grey muzzle sides, cheeks, throat and chest (0.62, slightly warm), black leather lifted to about 0.15 sRGB with grain, jacket roughness about 0.50, trousers about 0.66, gloves base 0.028 and roughness 0.52. The head/neck colour is de-mottled (large blotches damped, fine strokes kept), the muzzle is lighter than the forehead, the chest light fades out under the lapels, and the ruff fur cards are left out (collar texels under the chin are painted as fur instead). Only the game GLB has this palette.

## Contents
- Scene root: `Armature` (one skin, 53 joints). Meshes, all skinned to it:
  `Wolf` (glTF mesh `body`, 26,064 tris, materials `wolf` body/jacket/trousers, `wolf_head`, `mouth`),
  `Wolf_Gloves` (5,280), `Wolf_Chain` (3,306, gold metal), `Wolf_Tail` (1,260).
- Joints: Hips Spine Chest Neck Head Jaw; Shoulder/UpperArm/Forearm/Hand .L/.R; per hand Fingers1-3 (middle), Index1-3, Ring1-3, Pinky1-3, Thumb1-2; Tail1-5; UpLeg/LowLeg/Foot .L/.R.
  three.js strips the dots in node names (`Foot.L` -> `FootL`).
- Face morphs on `Wolf`: Blink, Smile, Frown, MouthWide, MouthO, BrowUp, BrowInnerUp, BrowDown, EyeWide. Jaw is a bone (`Jaw`).
- Clips (36): Guard_Idle, Jab, Cross, Hook, Rear_Hook, Uppercut, Rear_Uppercut, Slip_Left, Slip_Right, Roll, Step, Block, Hit_Head, Hit_Body, Combo_One_Two, Combo_One_Two_Hook, Idle_Stand, Walk, Run, Talk, Roar, Laugh, Nod_Yes, Shake_No, Victory, Surprised, Sad, Angry, Tired, Dizzy, Knockout, Faint, Lying_Idle, Get_Up, Hands_Fist, Blink.
  Every clip except Blink also drives the face morph weights; Blink is morph-only and can be layered on top.
- Textures (JPEG in the GLB): body and head colour 2048, normal/ORM 1024, gloves normal 1024, fur cards 512.

## Scale and orientation
Metres, Y up, faces +Z, feet at y = 0 (rest bounding box about 2.04 m tall, lowest toe 1.8 cm below 0).
In the Docks fight it was placed at scale 0.98 (2.0 m) in the opponent slot, about Rourke's height.

## Loading (three.js r128, as in the game)
```js
const doc = await new THREE.GLTFLoader().loadAsync('assets/models/wolf/wolf_jacket_game.glb');
const wolf = doc.scene; wolf.scale.setScalar(0.98);
wolf.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); // skinned punches leave the rest bounds
const mixer = new THREE.AnimationMixer(wolf);
const clip = name => doc.animations.find(c => c.name === name);
mixer.clipAction(clip('Guard_Idle')).play();
// per frame: mixer.update(dt)
```
No game code was changed. The QA capture (`pipeline/jacket_body/game_qa_capture.cjs`, paths point at a local checkout of main) boots the game with `qa/free-walk-city/serve.cjs`, starts `docks_fight`, hides the stock opponent, adds the wolf and renders with the game renderer and camera (sRGB output, ACES tone mapping 1.05, physically correct lights, no environment map). Frames: `checks/game_*.jpg`.
