# Dock crew redesign (GOTR-0170)

**Commits:** `23d4d05c`, then `2fbd9b58` (second pass) on `claude/kind-wright-xjli0v`, based on `main` `3671136d` (DEV 2.22.34). Cherry-pick these two commits only, in order; the branch also holds unreleased lion/wolf assets that are not part of it.

## Files
- `dock-workers.js` (new): worker plans + geometry, 3 detail levels, cap 1500 triangles per worker.
- `arena-sets.js`: Docks style sets `workers:true`; `planPerson`/`flushPeople`/`buildPerson` route those plans to `dock-workers.js`; Kit reads an optional per-vertex `shade` attribute; Docks ring crowd thin .1 → .18 to stay in budget.
- `index.html`, `offline-manifest.json`: `dock-workers.js` loaded before `arena-sets.js` (regenerated output of `scripts/build_offline_manifest.py` matches).
- `tests/dock-workers.test.cjs`, `qa/dock-crew/*`.

## Budget
Docks set 56,902 triangles (limit 57,500), worst worker 1,485, detail tiers 85/1/16.

## Checks
Tests pass: dock-workers, arena-crowd, arena-sets, docks-films, ringless-venues, offline-version-match, container-offline, gym-ring-rematch, ringless-camera.
Joins checked front, back, side in `qa/dock-crew/lineup.html` and in the real films (4.6 s, 6.6 s, 8.0 s, 11.7 s, 12.6 s).

## Integrator
Bump the version and cache-bust query (`?v=20261207DOCKCREW`) as usual; no other release action needed.

## Second pass (`2fbd9b58`)
Boots lofted (heel, instep, steel toe; sole is the lower edge); far boots are a 10-triangle flat-soled wedge (`BOOT_FAR`). Trouser legs: seat, thigh, knee, calf, hem break, inner-leg shade. Hard hat: brim lip, no crown ridge. Pointed/tube ears fold out under hard hats and caps (`hatLow`). Closed hands: rounded-block loft. Budget: worst 1487, set 56,684, hat rate 74% (unchanged). Evidence: `qa/dock-crew/after-close.webp`, `after-lineup.webp`, `after-far-boots.webp`.

## Third pass: realistic Blender crew (2026-12-08/09, owner: "create them in blender ... cook until all figures look as much realistic as possible")
**Commits (in order):** `23d4d05c`, `2fbd9b58`, `62ef58a4`, `8b698913`, `e7a9cc7d`, `32ecbff5`, `ceffdf68`, plus this docs commit. Cherry-pick these only (not the lion/wolf avatar assets on the branch).
- `dock-crew.js` (new): the Docks crowd is now eight sculpted, textured Blender workers (bear, bull, boar, walrus, hippo, rhino, bulldog, wolf). Each is one upright card (2 triangles) that turns to face the camera and shows the view drawn from the camera's side (8 directions). Atlas `assets/dock-crew/crew.webp` (1536x3072, 305 KB, 8 rows x 8 directions).
- `arena-sets.js`: crowd styles with `workers:true` become crew cards in the sector groups (culled with them; the ring rows sway). `dock-workers.js` stays the fallback (`window.DockCrew === false` or the file not loaded).
- `index.html`, `offline-manifest.json`, `scripts/build_offline_manifest.py`: `dock-crew.js` and the atlas, `?v=20261208CREW`. No version bump (integrator does it).
- Tests: new `tests/dock-crew.test.cjs`; `dock-workers` runs the fallback; `arena-crowd`, `arena-sets`, `ringless-venues` know crew cards.
- Pipeline: `tools/dock-crew/` (README): SD1.5 img2img pictures from the guide figure, Hunyuan3D-2mv shape, Blender bake and texture, modelled hard hats, then the cook passes (head repaint, palette recolour, horns kept, rhino hatless, wolf hat refit, walrus rebuilt from a better picture). No pictures or models in the repo.

**Budget:** Docks set people 102 cards = 204 triangles (was ~57k for the crowd).
**Checks (2026-12-09):** dock-crew, dock-workers, arena-crowd, arena-sets, docks-films, ringless-venues, offline-version-match, container-offline, gym-ring-rematch, ringless-camera all pass. `node qa/dock-crew/film.cjs <dir>`: atlas loaded, 102 cards, all 8 workers, no page errors; frames at 4.6, 6.6, 8.0, 11.7, 12.6 s viewed. Each worker checked in Blender stills front, side, back and face close-up, and in all 8 atlas directions.
**Known limits:** the crew are pictures, so they do not move their limbs (the ring rows sway with the sectors); at very close range a card shows its 45-degree steps; some textures keep soft AI smears (boar jacket, hippo shirt).

## Fourth pass: the crew moves (2026-12-09, owner: "are they moving naturally and cheering and clapping naturally?")
Before this pass they were not: only whole rows bobbed. Commit `57a1745f`.
- Every worker is rigged in Blender (`tools/dock-crew/rig.py`: joints measured on the mesh, distance weights that keep the trunk still, the hand cut at the hand-leg gap, an inset torso core and leg cores behind the fused armpits and hips) and rendered in four poses: idle, clap (hands apart), clap (hands together), fist pump; 8 directions each (`atlas2.py`, `pack2.py`). Atlas 2048x4096 (128x256 cells), 774 KB.
- `dock-crew.js`: the shader picks each card's pose from `time` and `cheer`. Everyone has their own rhythm (seeded by where they stand): an everyday crowd is about 69% standing, 25% clapping, 6% pumping fists at any moment; at cheer 1.6 about 95% are clapping or pumping. Mirrored workers now show the correct side (they used to show the other side's view flipped).
- Driven by `arena-sets.js` `tick` in fights (cheer from Super Punch endings) and by `adventure/story/docks-sets.js` in the films (`crowdCheer`: walk-in .45, win 1.3, loss .12, set in `dream-scenes.js`).
- Checks: all 22 dock/dream/arena/ringless/offline tests plus story-scenes pass; `node qa/dock-crew/motion.cjs <dir>`: in dream_docks (t 4.6) and dream_docks_after (t 11.7) 7 of 7 frames 0.15 s apart change, crew clock runs, no page errors. Each worker's poses checked front, side, 3/4 at 128 px and close-up (bull at 320 px).
- Known limits: 4 poses, so the motion steps rather than flows; up close the inner arms show some patchy texture where the AI mesh had arms fused to the body.

## Fifth pass: smooth motion and cleaner posed workers (2026-12-09, owner: "Fix / cook all the limits you mentioned")
Commit `84c161de`. Fixes the four limits listed above.
- Motion flows: 6 poses (idle, raise, clapA, clapB, pumpMid, cheer). Arms rise through `raise` for 0.18 s before clapping or pumping and on the way down; fists go up through `pumpMid` to `cheer` and back. Test: under 2% of pose changes skip an in-between.
- Directions blend: 5 rendered directions (front, 45, 90, 135, back), the other 3 drawn mirrored; the shader samples the two nearest views and dithers them together (screen-space noise), so a close card no longer jumps every 45 degrees.
- Inner arms and sides: the torso sides under the arms (never in the source pictures) are repainted in the trunk's cloth colour; the armhole core is a dark matte cloth colour (it rendered 0.8 grey before: Cycles ignored its vertex-colour attribute); hippo arm radius widened (`ARM_R0/ARM_R1`) so its raised upper arms stay attached.
- Smears: boar jacket and hippo shirt repainted (`CLEAN_TRUNK`).
- Atlas 2048x4096, 240 of 256 cells, 704 KB (`?v=20261209FLOW`). Layout: cell i = (worker*6 + pose)*5 + direction, column i % 16, row floor(i/16).
- Checks: 24 dock/dream/arena/ringless/offline/container/story tests pass; `node qa/dock-crew/motion.cjs <dir>`: 7 of 7 frames change in both films, no page or shader errors; a close orbit round one card shows the blend; every worker's 30 cells viewed.
- Remaining limits: the hippo's raised arms are thinner than at rest and its hip shows small gaps; clapping still has 2 frames (fast, 3-4 per second).

## DEV integration candidate (2026-12-09)
Replayed the nine Docks implementation commits of #145 on released 2.22.34. The three
documentation-only source commits are represented by this handoff and a scoped backlog
entry; their unrelated context changes are not copied. No lion/wolf fighter or UI changes.
The atlas is shared only while there are active Docks sets, has a single GPU level, and the
procedural team covers pending/failed loads. Version and offline pack move together.
Checks: `node tests/dock-crew.test.cjs`; `node qa/dock-crew/lifecycle.cjs`;
`node qa/dock-crew/motion.cjs OUT`; also run full Lion validation on the exact candidate.
Do not report the candidate as live before verifying Pages and gameplay.
