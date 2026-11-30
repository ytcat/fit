# Bruno’s Gym street camera

Target baseline: DEV 2.07 merge `89169b6e1b7234afdf2e4dc079e450f8f60fcd53`. The owner reported a red brick wall filling the frame during movement with the right stick neutral, near GLORYVISION and Bruno’s Gym. The phone recording is private and did not display a version label. [Tracking](https://github.com/ytcat/fit/issues/49#issuecomment-7280659834).

## Cause and scope

The procedural replacement set’s opaque `houses (map pieces)` were absent from the street camera’s only hard obstruction field. In the real 2.07 scene, exact triangle rays struck the brick façade as close as 0.12 m ahead of the lens while its boom still reported 11.5 m; the raster heights at the eye and hit both reported the 1.35 m pavement. A selected two-pitch, 16-bearing baseline sweep counted 1,406 near-lens camera hits on that omitted set.

Bake a bounded 25 cm camera-only roof/facade height layer for the authored procedural gym shell. Sight rays within reach query this additional layer and treat it as structural; they do not mistake the existing pedestrian raster result for a climbable slope. The field is not used by movement, pathing, placement, traffic, attractor zones, the original overview map, or art. Camera rays elsewhere skip the localized lookup entirely. No new per-frame ray or mesh traversal.

The original grid also let the lion cross the same visible closed brick face. The independent contact check follows the actual 11.8 m fascia segment with a 31 cm capsule radius; the wall starts at the walking surface and extends over the lion. No building bounding box or roof grid becomes a physical blocker. It does not change the existing street objective ring or cutscene entry 1.9 m in front of the façade.

## Reproduce

```sh
export NODE_PATH=/path/to/playwright/node_modules
export CHROME=/path/to/chrome-headless-shell
export GOTR_SNAPSHOT_ONLY=1
node qa/approved-city/bruno-frontage-camera.cjs /tmp/bruno-before --before
node qa/approved-city/bruno-frontage-camera.cjs /tmp/bruno-after
node qa/approved-city/bruno-frontage-camera.cjs /tmp/bruno-high --high --logic-only
node qa/approved-city/bruno-frontage-entry.cjs
node qa/approved-city/bruno-frontage-entry.cjs --high
node --test tests/free-walk*.test.cjs
```

The harness uses the actual local game, mapped scene, camera and Chromium touch events at 393×852. Test-only starts make the close frontage reproducible, and explicit sampled frames render in WebGL. Snapshot-only mode suppresses background warmup/drawing, not the rendered snapshots or input path. It is not physical iPhone/Safari testing.


## Observed release-baseline comparison

Five held-touch routes; the right stick remained neutral. The low-tier real WebGL baseline reproduced 44 near-plane clipped frames and 80 frames with a city mesh within 1.8 m of the lens, out of 249 frames. Both fell to zero. On the four ordinary pavement routes, both head/chest rays were blocked on 126/194 frames before and 0/194 after. The deliberate wall approach stopped at local z=9.825 m instead of z=8.917 m (the plane is z=9.50 m), without a camera collapse. Low-tier pedestrian raster digest remained `1668093417`; no new contact sample on the 220 pavement / 6 side-alley points.

High tier retained the same severe obstruction protection in the five native-touch routes. Three TV-side frames have a distant sign/trim between the eye and both body locations (not the red house). At deliberate wall pressure the pitch can approach vertical, and nearby signage can still partially cover the model. On the low-tier TV route the boom shortened by up to 1.225 m in one frame but stayed at or beyond 8.495 m. This is not a universal guarantee that every prop or any possible camera pitch keeps all of the lion visible.

Both real Home → Adventure → Continue tests (low and high tiers) restored a disposable save 5.0 m from the unmodified ring. A native touch walked into it and launched the existing Bruno story film; the door target remained traversable and outside the new contact.


## With the DEV 2.08 automatic follow camera

The default chase is tested using `--follow`; `--manual` holds a second finger at the neutral right stick, preserving the manual pinned-bearing acceptance. An isolated combination initially shortened the boom to 3.586 m during the default yaw sweep past the gym entrance (1.458 m single-frame drop) despite fixing the original brick clip. Bruno-only yaw-arc preflight now anticipates the solid wing at the same movement threshold as follow, using two short future yaw samples; it can defer one turning step on a clear rail while the camera rises. It does not change the chosen travel bearing, other districts, or right-stick view.

Rendered touch replay: all five routes stayed above 11.23 m (minimum 11.238 m at the gym entry, worst one-frame drop 0.262 m), zero near-plane clips and zero complete brick occlusion, with no travel-direction difference. Maximum sampled camera yaw and pitch changes were 3.25° and 2.01° per step. The known sign/trim occlusion at the TV stop and steep pitch when pressing the closed wall were not part of the original brick-layer fault and may still occur.
