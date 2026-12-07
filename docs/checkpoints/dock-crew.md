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
