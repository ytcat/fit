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
- Next: check the stage B renders. Then `APOSE=1 APOSE_SHZ=.77 ARMSTRETCH=1.15 export_rig.py`, `qa/referee-glb/shots.cjs` for the joins, and `fight.cjs` in a real fight.
  Then ship the GLB and set `MODEL.ready`, plus the manifest, tests, docs and PR #145 part 3.
