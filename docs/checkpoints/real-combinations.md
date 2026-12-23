# Whole combinations from the continuous take (GOTR-0174), review only

Branch `claude/upbeat-darwin-u6qg1u`. **Not in the game. Do not merge without the owner's approval.** `index.html` does not load it.

## What it is
- `combos/combo-take.json`: unedited frame ranges of `approved-lion.json` from pull request 164 (30 Hz), made by `scripts/animation/bake-combos.cjs`.
- `combos/combo-player.js`: sets all 19 joints and the heel bend. One code path for every fighter; no smoothing, retiming or per-fighter change.
- `combos/review.html` + `scripts/animation/render-combos.cjs`: render the videos in `qa/real-combinations/`.

| Video | Combination | Source frames |
|---|---|---|
| one_two | 1: jab, cross (slow) | 8–58 |
| one_two_fast | 1: jab, cross (fast pair) | 564–592 |
| slip_uppercut_hook | 2: jab, cross, slip, cross, lead uppercut, rear hook | 8–142 |
| roll_under | 3: jab, cross, roll under, cross | 268–324 |
| double_jab | 4: jab, jab, cross | 424–484 |

## Checks
- `node tests/combo-motion.test.cjs`: passed. Lion and Rabbit joint values identical on every frame; soles between 0.022 and 0.093; largest head or wrist step 0.20 per frame; `index.html` does not reference `combos/`.
- `node tests/offline-version-match.test.cjs`: passed. The full suite was not run: no game file changed.
- Frames inspected as still strips and close-ups. **Nobody has watched the videos at full speed yet**: Claude can only view still images.

## Open before release
- **Performer and licence of the take are not recorded in the project.**
- Join defects seen in the close-ups, also present in the game's own guard and cross: gap between boot shaft and shoe at the back; leg showing through the rear boot. Gloves overlap whiskers (AUDIT #8). Loose mane strands at the nape.
- Motion, to judge at full speed: deep knee bend throughout; the slow jab holds full extension about 0.4 s; the slip and roll are shallow (head moves about 18 cm sideways and 10 cm down); the lead uppercut finishes above head height.
- Not built: contact, targeting, distance, hit timing, hit reactions, use by the fight clock. Face and fist detail comes after the body.
