# Dock crew redesign (GOTR-0170)

**Commit:** `23d4d05c` on `claude/kind-wright-xjli0v`, based on `main` `3671136d` (DEV 2.22.34). Cherry-pick this commit only; the branch also holds unreleased lion/wolf assets that are not part of it.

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
