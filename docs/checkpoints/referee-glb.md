# Rhino referee redesign (GOTR-0172) — checkpoint

**Status:** IN PROGRESS (WIP, switched off). Owner 2026-12-11: "redesign completely the judge in the fight game. The rhino looks
terrible ... create blender image and then cook him until you will get the best result".

## Done
- `fight-referee.js`: `RhinoReferee.useModel()` drives a rigged GLB (bones of `tools/dock-crew/rig.py`) with the existing arm IK
  (same reported shoulder/elbow/wrist points), head gaze and `step(phase, amount)` legs; procedural referee stays the fallback.
  Off until `RhinoReferee.MODEL.ready = true` and `assets/characters/referee/rhino-referee.glb` exist (no request is made before).
- `sunday-punch.js` `refStep` uses `ref.step` when present.
- `tools/referee/`: guide composition (town body + realistic rhino head), SD passes, `export_rig.py` (decimate, rig, skinned GLB).
- `qa/referee-glb/guide.cjs` (A-pose guide of the old referee), `shots.cjs` (5 poses x 5 views of the model in the game page).
- Fallback tests pass: fight-result-raise, referee-raise-motion, fight-arena, referee-reconnect, sunday-punch, career-drills.

## Next
Pick front (refereeE) and side (refereeH3 head on the side body) pictures -> Hunyuan stage B -> `export_rig.py` -> shots.cjs
review from all views and poses (joins!) -> iterate -> ship GLB, set ready, tests + QA, docs, PR #145 part 3.

## v3 (2026-12-11)
- Owner rejected v2 (skinny, not a rhino body, strange movement). v3 design is finished first, then the model is built.
- Design: one-piece heavy mannequin (`tools/referee/ref3_guide.py`), photo rhino head transplants, collar, side and back fixes. Steps are in `tools/referee/referee_v3.md`.
  The final front/side/back sheet was sent to the owner (not committed; the repo is public).
- Stage B build 1 failed: the side picture faced left, but Hunyuan's "right" view must face right (v2's did). The picture was mirrored and the build re-run.
- Build 2 (side mirrored, caches cleared): the arms fused to the torso, so raising an arm pulled out flat sheets. The design pictures were redone with the arms spread 16 degrees (`ref3_arms.py`) and stage B was re-run.
- Raise still tore the flank: the APOSE plane weighting took the torso side for steep arm angles. `rig.py` now has `APOSE_TRUNK` (arm weight only outside the trunk half-width) and `APOSE_ELMID` (elbow at the middle of the arm). Proven with a Blender pose test, then in the game.
- Sleeve white projected onto the hips: `rules_ref3.py` repaints the leg pixels with the trouser colour.
- The game rest hand was inside the belly and the bind A-pose stuck into the fighters: rest = shoulder + (s*.17, -arm*.94, .06) in `fight-referee.js`.
- Shipped: `assets/characters/referee/rhino-referee.glb` (2.6 MB, 26k tris, 2048 texture), `MODEL.ready:true`, `?v=20261211REF3`, offline manifest +1 (version not bumped).
  Rig: `APOSE=1 APOSE_SH=.15 APOSE_SHZ=.75 APOSE_R0=.14 APOSE_R1=.22 APOSE_TRUNK=.24 APOSE_ELMID=.5 export_rig.py -- final.glb out.glb 26000 2048`.
- Checks: `qa/referee-glb/shots.cjs` (5 poses x 5 views, join close-ups viewed: neck/collar, shoulders, armpits raised front/back, elbows, wrists, waist, knees, ankles); `qa/referee-glb/fight.cjs` seed 7 (bone error 0.0000, no page errors, raise reaches the winner); node tests fight-result-raise, referee-raise-motion, referee-reconnect, fight-arena, fight-lifecycle, sunday-punch, quick-fight, gym-ring-rematch, container-offline, offline-version-match, ring-camera, career-drills, town-crew all pass.
- Known limits: a ragged dark band where the bow tie meets the collar, seen in close-ups from below; lumpy grey patches on the shoulders and upper back; the raised arm is a smooth sleeve tube with little elbow shape.
- Polish (owner: "Yes", 2026-12-11): `rules_ref3.py` now paints one clean white shirt (grey back photo and shoulder patches removed, fine folds kept as a local ratio), a collar band round the neck with a darker rim, a drawn bow tie, and caps shirt white projected onto the head's sides. Asset re-exported with the same rig flags, `?v=20261211REF4`.
  Checks: shots.cjs before/after viewed (front, 3/4, side, back, low, raise, count, reach); fight.cjs seed 7 (bone error 0.0000, no errors); the 12 referee/fight/offline node tests pass.
- Animation clips for the owner: `qa/referee-glb/anim.cjs <out> [glb]` renders a 14 s frame-by-frame close-up (walk, count, reach, raise); `fight.cjs <out> <seed> 1` records the real fight to webm. Clips were sent to the owner and are not committed.
- Known limits now: faint light streaks at the sides of the neck from the front; the raised arm has little elbow shape; on the CI-less cloud box the game renders slowly, so the recorded fight is sped up.
- Shape (owner: "He looks very square", 2026-12-11): the Hunyuan trunk was a deep box as narrow as the head (half-width .23, depth .52). `tools/referee/ref3_reshape.py` deforms the textured mesh (UVs kept): trunk widened up to 45% at the belly (arms shifted out as one piece), depth -15%, cross-section corners rounded, shoulders sloped 9 cm, rounded upper back. Rig `APOSE_TRUNK=.27` (.24 and .36 tested; .36 tore the shoulders, the widened flanks need .27). Command: `KX=.45 KY=.15 KS=.09 python3 src/ref3_reshape.py -- final.glb reshape2.glb`, then the rig line above with `APOSE_TRUNK=.27`. Cache tag `?v=20261211REF5`.
  Checks: before/after views, join close-ups (collar from below, armpits with the arm raised front and back, count, reach, stride); fight.cjs seed 7 bone error 0.0000, no errors; 12 node tests pass.
  Limit: a faint lighter strip on the back of the upper arms (back-photo texture).
- Finish pass (owner: "cook until you finish completely"), `?v=20261211REF6`:
  - Arms: `ref3_reshape.py` tapers each sleeve from the upper arm to the wrist around a smoothed centre line (elbow and forearm read; no bin steps); hips excluded by distance from the arm axis.
  - Sleeves white down to the wrist on the arm axis (the old box cut left grey up the cuff); hands beyond the wrist.
  - Head: regional brightness capped to the skin's own, bluish cast removed, painted occlusion on the thick neck behind the jaw (the pale strips beside the face are gone).
  - Bow tie painted on the bow-tie bump the mesh has (z 1.40-1.445), not as a dark slot on the collar.
  - Trousers and shoes: one even colour with folds kept; roughness 0.88 trousers, 0.42 polished shoes (no shiny blotches).
  - Game: the collar bone (`clavL/R`) lifts up to 0.32 rad as the arm goes overhead and the IK starts from the lifted shoulder, so the armpit no longer leaves a fin under the raised arm. Measured in the real fight: lift 0.285, shoulder 1.54 -> 1.63, bone error 0.0000.
  - `fight.cjs` prints the lift; `rig.py` gained optional `APOSE_TW`/`APOSE_ZA` (tested, not used).
  - Checks: shots 5 poses x 5 views + joint close-ups viewed; fight.cjs seed 7 PASS, no errors; 12 node tests PASS.
- v4 rebuild (owner: "terrible body", reference picture, "So use artist tool"), `?v=20261211REF7`:
  - Body: MakeHuman CC0 heavy male (muscle .8, weight 1.5), belly and waist widened, clothes as smooth offsets; trouser legs rebuilt as straight tubes; shoes as rounded solids. `tools/referee/v4/body4.py`.
  - Head: the v3 rhino head cut at its neck opening, scaled .66 and pitched 10°, joined to the body neck with Blender `bridge_edge_loops` (6 cuts) and a thick neck bulge; stale custom normals cleared (they caused white specks), shade smooth by angle 50°.
  - Collar: neck faces duplicated, then Smooth, Displace, Solidify and Subdivision modifiers; painted black knit.
  - Uniform painted per texel: light blue-grey pinstripe shirt (stripes follow the arm on sleeves), black sleeve trims, badge on the left chest, placket line, grey forearms, navy gloves, black belt with buckle, black trousers and shoes.
  - Rig: game bones from MakeHuman joints and weights, clav bones kept for the shoulder lift; neck blends spine to head.
  - Build: `tools/referee/v4/make.sh out.glb` (needs MakeHuman base assets and the v3 head GLB; see its README).
  - Checks: shots rest/raise/reach/step x 5 views; `qa/referee-glb/joins.cjs` seam close-ups of neck, armpit, elbow, wrist, waist, knee, ankle from front, 3/4, side, back, below at rest/raise/reach/step; fight.cjs seed 7 PASS (bone error 0.0000, no errors); anim.cjs clean; 12 node tests PASS.
  - Known limits: faint vertical streaks in the head texture under the ears; a thin UV seam line at the back of the shirt and trousers.
- v5 rebuild (owner: flat back, women's legs, heels, no shoes, no neck; "core is always blender"), `?v=20261211REF8`:
  - Body: MakeHuman CC0 mesh with MakeHuman targets as Blender shape keys (heavy young male, round back, thick tall neck, narrow male hips), mix applied.
  - Trousers: convex hull per leg, Remesh, Corrective Smooth, Bisect at waist and hem, Shrinkwrap, Solidify. Straight male legs.
  - Shoes: men's dress shoes from a subdivided cage (creased sole) and a bevelled sole slab; flat heel.
  - Shirt: torso surface cut by Bisect at the sleeves and neck, Displace, Shrinkwrap, Solidify with a black inner shell; black sleeve trims; badge on the left chest; pinstripes from shader nodes (a whole number of stripes around each part) baked by Cycles.
  - Head: v3 rhino head cut, nape rounded with Cast, joined to the body neck by `bridge_edge_loops` (same vertex count both sides); black knit collar lofted around the neck.
  - Rig: MakeHuman weights moved to the clothes with Data Transfer + Smooth Vertex Weights; same game bones; Decimate to 40k verts, 7 MB.
  - Build: `tools/referee/v5/make.sh <name>` (README lists the inputs).
  - Checks: shots; `joins.cjs` neck, armpit, elbow, wrist, waist, knee, ankle close-ups at rest/raise/reach/step; fight.cjs seed 7 PASS (bone error 0.0000, no errors); anim.cjs clean; 12 node tests PASS.
  - Known limit: stripes fan slightly at the shoulder cap.
- v5 fixes (owner: taller, too skinny, neck too long "he is rhino not a giraffe", elbow folds forward, head too far forward), `?v=20261211REF9`:
  - Body targets: belly 1.0, torso depth .9, waist circumference .6, torso width .55; neck height target decreased .8 (was increased .8).
  - Shirt neckline 3 cm lower (`NECKUP -.015`) so the black collar sits at the base of a short thick neck.
  - Head: its neck opening is at the back of the skull, so it hung 10 cm forward; now moved back and pitched up (HY .07, HPITCH -8, HS .70, HZ .05). Head centre y -0.024 vs torso -0.040.
  - Game: `RhinoReferee.MODEL.height` 2.05 -> 2.2; arm IK pole `V(s*.62,-.07,-.42)` (elbow out and back; it was forward).
  - Checks: joins rest/raise/reach/step clean and viewed; fight.cjs seed 7 PASS (bone error 0.0000, no errors); anim.cjs clean; 12 node tests (see log).
- v6 (owner: "head is completely separated from the body, no neck at all", "face is too static", "more muscular but still have a belly", then "as close as possible to the reference"), `?v=20261212REF10`:
  - Head: new mesh shaped by Hunyuan3D-2 (local, single view) from the head in the owner's reference picture; the picture's colours projected onto it (`hproj.py`: camera found by outline match, mirrored across the symmetry plane, unseen back filled), colour and normal maps baked in Blender.
  - Neck: lofted from the skull's rear edge into the shirt, skull edge laid on it with Shrinkwrap; rhino hide (baked shader nodes) on neck and arms, tone taken from the picture.
  - Clothes: loose polo, wide black cuffs, fold-down black polo collar, shield badge, light pinstripes on blue.
  - Body: thicker forearms and upper arms, chest and legs more muscular, belly kept.
  - Face: bones `eyeL/R` (blink) and `earL/R` (flick, prick up when alert) driven in `poseModel`; small head nod and tilt. Close-ups: `qa/referee-glb/face.cjs`.
  - Build: `tools/referee/v6/` (README).
  - Checks: shots, joins rest/raise/reach/step, face.cjs, anim.cjs clean; fight.cjs seed 7 PASS (bone error 0.0000, no errors); 12 node tests PASS.
  - Known limits: GLB is 8.5 MB.
- v6.1 (owner: "fix all of them, cook until it matches the reference" - the three open gaps of v6), `?v=20261212REF11`:
  - Back of head: the unseen side now carries the same rhino hide as the neck and arms (shared shader nodes, faded in by a smoothed weight); neck leaves the skull along the skull's own surface direction (Hermite loft), so the back reads as one surface; stray fragments of the generated shape removed.
  - Horn and ears: the horn's unseen flank takes the picture's horn colour by height (interpolated, smoothed); ambient occlusion baked into the head colour for the ear hollows and folds.
  - Legs and feet: black trousers with a higher hem, matte black lace-up sneakers (thick sole, laces).
  - Badge: red crest under the gold star. Hide tone on neck and arms lifted to the head's tone. Collar outline now comes from its own guide tube, so it does not depend on the neck curve.
  - Checks on the shipped build: shots, joins rest/raise/reach/step, face.cjs, anim.cjs clean; fight.cjs seed 7 PASS (bone error 0.0000, no errors); 12 node tests PASS.
- v6.2 (owner asked why work stopped with differences left), `?v=20261212REF12`:
  - Skull edge takes the neck's normals (custom normals, fading weight), so shading runs across the join; neck hide lifted 18% because the nape sits under the skull's overhang and read as a darker patch in the game; neck roughness matched to the head; ears smoothed (Smooth modifier on the ears only).
  - Head mesh validated after the stray-fragment removal: this also removed the exporter's "mesh not valid" warning and a Blender crash when writing custom normals.
  - Checks: shots, joins rest/raise/reach/step, face.cjs, anim.cjs clean. Fight seed 7 PASS (bone error 0.0000, no errors); 12 node tests PASS.
  - Known limits: a hairline edge where the skull lies on the neck is visible in close Cycles renders, not at game size; ears from behind are still simpler than a real rhino's.
- Next: the next DEV release (ChatGPT/Codex bumps the version).
