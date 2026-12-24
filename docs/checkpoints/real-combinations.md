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

## 2026-12-23: owner says the take is not natural enough; reference study
Reference for quality: three clips the owner uploaded (not committed). Two are Instagram ads that state generative AI was used. Real footage: 98 clips from the Kinetics-400 validation set (classes "punching bag", "punching person"), mostly amateur; not committed.

| Measure (torso lengths per second unless noted) | Take, combination 2 | Owner's clips and 2 real clips |
|---|---|---|
| Fast-hand speed (97th percentile) | 6.8 | 10–16 |
| Time with the body nearly still | 20% | 0–2% |
| Feet (median speed) | 0.08 | 0.28–3.2 |
| Head (median speed) | 0.66 | 0.77–1.24 |
| Shoulder turn (degrees) | 112 | 99–169 |

Caveat: the take is measured from its joint data, the videos with MediaPipe Pose from one camera, so treat differences as approximate. Conclusion: the turn is adequate; hand speed, footwork, weight travel and the frozen holds are the gap, and they are in the take itself.

## 2026-12-23: trial with movement taken from the owner's lion clip
`scripts/animation/extract-motion.py` reads body landmarks from a video; `combos/ref-player.js` puts them on the 19 joints (IK for legs, segment directions for arms). Same path for every fighter. The source video and the extracted data are **not committed** (public repo; who made the clip is not yet recorded).

Measured with the same detector on the source clip and on the render: hips 0.45/0.40, feet 0.28/0.32, head 0.77/0.79, shoulder turn 99/103 degrees, fast-hand speed 11.6/12.0. Soles stay on the floor.

Open: it is the clip's three punches, not the requested combination; fist rotation and fingers are not measured; depth is estimated from one camera; close-up join check not done; nobody has watched it at full speed (Claude sees stills only).

## 2026-12-23: skeleton first (owner)
Owner: the character render does not imitate the clip; "fix the skeleton". Fitting the game rig to the clip (2D targets plus guessed depth) failed: the fighters squatted and knelt. Now `scripts/animation/skeleton-from-video.py` builds the skeleton alone: joint x,y are the joint's place in each frame, depth is solved for constant bone lengths (change: median 2.8%, 95th percentile 12.5%). Front view follows the clip (checked on stills every 5th frame). Side and top views are estimates. Fists, fingers and wrist rotation are not captured. Next, after the owner approves the skeleton: drive the game joints from it.

### Game skeleton now follows the video skeleton
`combos/ref-player.js` takes each bone's direction from `ref.json` (written by `skeleton-from-video.py`), using each fighter's own lengths. On-screen angle difference from the clip (median / 95th percentile, degrees): arms, legs and spine 0/0 to 0/3; shoulder line 5/16; hip line 9/21 (the rig's chest and pelvis stay square to the spine). Positions differ with body proportions. Head turn, fist rotation and fingers are not copied. Joins not checked.

### Exact placement (owner: legs, shoulders, head still not accurate)
`scripts/animation/match-targets.py` adds target positions to `ref.json`; `ref-player.js` then moves each joint there, so the fighters take the clip's body proportions; head turn comes from a face fit (PnP). Straight-on camera over the source: shoulders, elbows, wrists, hips, knees and ankles miss by 0 px from the estimated skeleton (the skeleton itself is a detector estimate). Not for the game yet: changed proportions deform the mesh (elbow creases in tight guard). Depth, fists and fingers remain estimates or not copied.

### Hand-traced key frames (owner: punch height, shoulders, back, head and gaze, legs)
18 key frames of the clip traced by eye (fists, elbows, shoulders, head centre, nose, upper and mid back, knees); the tracker supplies the motion between them. `ref-player.js` now bends the back through the traced points, moves the shoulder blades with the shoulders and sets head turn from the traced gaze. The tracing is derived from the owner's clip and is kept out of the repository (it would be lost with the session container). Overlay checked on stills, front-on camera only; joins not checked.

### Joint editor (owner corrects the placement)
`tools/joint-editor/index.html` is the page; its `data.js` and `frames.js` hold the owner's clip and are not committed. The live copy is the owner's private artifact "Punch joint editor" (https://claude.ai/artifact/CZSRSH2nF7qFxVfUvSetNt). Corrections are saved in its database, collection `frames`, one document per edited frame `f<n>`: `{c:{joint:[dx,dy]}}` in source pixels, relative to the tracked points. Next: read them, rebuild `ref.exact`, render.

### Claude checked and corrected the placement (owner: "you do")
Skeleton drawn over 24 in-between frames and 7 points corrected (not committed, with the tracing). Eyes are now placed on the traced point (measured miss: 3 px median, 4 worst, sampled every 4th frame). Arms keep their real length, with any extra reach taken at the shoulder, so gloves no longer separate from forearms; the elbow takes the reachable position nearest the video's (19 px median, 33 at the 95th percentile). Shoulders, wrists, hips, knees, ankles: 0 px from the traced skeleton. Joins still unchecked; boot gap at the back of the ankle remains.

### Bend only, no proportion changes (owner: "bend the head, do not change proportion")
The placement above that moved joints (head, spine, shoulders) is replaced. `combos/ref-player.js` now only rotates bones; the hips alone translate. Measured over 85 frames: bone length change 0.000 m; on-screen direction of upper arm/forearm 0°, thigh/shin at most 2° (95th percentile). Upper back, neck and head curl forward 0.3 to 0.7 rad, more as a punch extends; that amount was set by eye. Joins unchecked, including mane against chest when bowed.
