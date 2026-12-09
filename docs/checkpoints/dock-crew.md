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
