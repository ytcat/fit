# Market Row phone review
Status: staged, not released. Base: live 2.03 `43c4180caa305fc21467782583eb16a9a6245382`. This is the city Market Row, not the Fair.

## What changed
- Two rows of walk-up vendor bays face a continuous pedestrian spine. Aligned breaks make the south crossing useful; merchandise, awning cloth and unloading objects stay to the sides. Hazel and Otto retain their story locations. The old oversized booths, central umbrellas and unsupported lights are suppressed on this street only.
- Existing authored baker, olive, spice, fish and textile GLBs now populate the row (26 bays with those products, plus Hazel). On low-tier graphics their original colors are retained in two render batches per model. If their downloads fail, the same layouts and colliders carry low-profile hand-shaped merchant buildings with color-coded produce.
- Market-wide limestone paving uses actual stone slabs, terracotta crosscourses, darker lengthwise stone borders and a distinct side apron. Eight suspended light runs have 16 real grounded posts with top clevises, visible cabling, and separate clamps/drops for the pendants.
- Counter collision top is about 0.86 m. The `after-day-scale.webp` frame puts the real lion beside the bakery counter. Stall roofs top at about 2.40 m and stand side-on rather than shading the shared lane. The matched south view shows eye-level visibility after removing the opaque center umbrellas.

## Reproduce
First install project QA dependencies as normal. Optional `GOTR_CHROMIUM_EXECUTABLE` overrides Playwright's installed Chromium. The browser test uses an existing developer scene hook to enter Market Row, checks actual low-tier scene geometry and movement, and can take matching low phone-lens screenshots. To measure only the rebuilt candidate, omit the `before-day` case if exact baseline history is not available locally:
```sh
node qa/free-walk-city/market-row-rebuild.cjs /tmp/market-proof before-day,after-day,after-night,fallback-day
node --test tests/market-stall-detail.test.cjs tests/market-stall-late-walk.test.cjs tests/walk-town-look.test.cjs tests/market-pedestrian-traffic.test.cjs tests/walk-crossings.test.cjs tests/walk-night-lights.test.cjs tests/offline-version-match.test.cjs
```
Comparison: [2.03 entry](../../qa/free-walk-city/evidence/market-row-rebuild/before-day-entry.webp), [new entry](../../qa/free-walk-city/evidence/market-row-rebuild/after-day-entry.webp), [2.03 spine](../../qa/free-walk-city/evidence/market-row-rebuild/before-day-spine.webp), [new spine](../../qa/free-walk-city/evidence/market-row-rebuild/after-day-spine.webp), [south approach](../../qa/free-walk-city/evidence/market-row-rebuild/after-day-south.webp), [lion scale](../../qa/free-walk-city/evidence/market-row-rebuild/after-day-scale.webp), [night spine](../../qa/free-walk-city/evidence/market-row-rebuild/after-night-spine.webp), [night post connection](../../qa/free-walk-city/evidence/market-row-rebuild/after-night-post.webp) and [Hebrew GLB-failure fallback](../../qa/free-walk-city/evidence/market-row-rebuild/fallback-day-south.webp). Raw counts are in the evidence folder.

| Actual browser scene test | 2.03 baseline | Market candidate and blocked-GLB fallback |
| --- | ---: | ---: |
| Blocked samples across corridor | 111/1,260 | 0/1,260 |
| Narrowest sampled walkable width | 0 m | 7.20 m |
| Median sampled walkable width | 6.75 m | 7.80 m |
| Continuous movement through south gap / along spine | Not claimed | 15.01 / 130.06 m |
| Grounded post locations verified | N/A | 16 of 16 |
| Paving probes hit | 42 | 42 |
| Center-lane umbrellas | 5 | 0 |

The phone-sized Chromium browser (393×852, forced low setting) covered EN day, RU night, and HE day with all market vendor downloads blocked; no runtime errors and all 26 counter sites still collision-solid. Tests separately cover deferred asset mount, failure/retry, traffic, crossings, night lights, and offline cache consistency. This is not a physical iPhone performance run. Added street geometry increases total scene calls at the broad entrance camera; nearby bakery camera renders fewer calls than the baseline. Before any release, test on a real phone and repeat the shared offline check once other candidate changes are merged.

## Owner review revision: larger vendor stalls and narrow linen awnings
The previous version was rejected as too small. This separate follow-up retains the 2.04 city controls and Fair fixes. Standard stall profiles are 1.06 × 0.92 × 1.02 instead of 0.88 × 0.84 × 0.88: about 20% wider and 16% deeper, with the counter still at approximately 0.95 m. Removed the old fabric-only triangles from the authored vendor models, using transformed heights rather than raw asset axes. The new stand-mounted narrow canopy has overlapping upright sleeves, tensioned fabric, a hem and angle braces; no centered umbrella or separate floor obstruction. A shared overhead batch covers loaded and fallback stands. Cable spans start physically at their pole/clip attachment instead of one half-section away.

Counter and post meshes remain visible to the geometry bake but their material is hidden from the renderer. Late real GLB swaps preserve the collision mesh identities. The browser probe now uses the real movement integrator for every service face, three runs through each intended vendor gap, a bypass around each of the 16 posts and connected rear access. It runs at mobile size with normal authored art and all vendor downloads blocked. The test intentionally does not walk through solid furniture. No physical iPhone performance or unrestricted traversal of the entire city is claimed. This is still a product review candidate, not publication approval.
