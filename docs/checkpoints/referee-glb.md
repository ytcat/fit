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
