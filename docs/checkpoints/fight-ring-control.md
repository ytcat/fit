# Fight input, pursuit, and drills
Candidate branch wip/fight-ring-control, from 2.22.30; no live version assigned.
Do not merge over the separate forced-map and Fang audio release branches.
During a manual match, timed ground steps use the same planted-foot solver with
persistent ring-space positions, screen-relative direction, rope limits and
continuous opponent pursuit. No movement commands enter the punch queue.
Four visible fixed-colour punch targets: Jab teal, Cross violet, Hook orange,
Uppercut gold. Match arrows high/low guard. Regular training uses distinct hands.
Story calls teach single punches, then high/low cover, then combined attacks and
counters; mitt duck/slip, rope, speed bag and Academy controls are kept. An authored
incoming-strike defence tutorial beyond these guided calls is not yet verified.
Run the exact phone check: node qa/approved-city/fight-ring-control-native.cjs
Optional GOTR_FIGHT_PNG saves the actual phone-size ring view.

Follow-up: the camera-relative route now arcs around the other fighter without
switching the intended screen direction when the camera moves. Native Chromium
touch observed 1.03 m of reverse travel, 0.56 m rival follow, both guards, and
separate jab/cross on mitts. Burst is four faster jabs; three clean contacts
produce one short stagger. Super Punch uses its existing health and charge gate
plus 58% of scheduled fight time; no changes to its contact or KO choreography.

Latest visual revision: both the individual 2×2 circles and the enclosing
radial disc were rejected. Match the physical gamepad layout instead: direction
cross and strike diamond have exactly equal footprints, without a circular
frame; each strike keeps its distinct color, icon and label. The City controllers
are a separate treatment: thin round rim, a beveled thumb knob and four
decorative directional marks, inspired by the user’s City reference. Preserve
City gesture dimensions and sensitivity. Use actual in-game visual evidence.

## Current art direction
The December 6 reference supersedes the earlier rectangular punch mockups and
the owner's earlier objection to that circular enclosure: four separate round
punch faces without an enclosing outline, four faceted directions, equal
cluster footprints. Original Blender geometry and materials reproduce the
sculpted titanium, graphite and pigmented ceramic surfaces; the render script
is `scripts/authoring/fight-controller-blender.py`. Eight alpha WebPs total
27,496 bytes, with native touch regions, labels and input unchanged. No 3D
context is added to the HUD. City controllers are not changed by this pass.

The owner then asked for larger controls on both sides. The portrait hit
targets are about 60px on a 393px display (minimum 51px at 320px), with the
Blender art enlarged inside them and larger glyphs/labels. Portrait Burst and
Super use a separate central lane so they don't cover the left/right touch
targets. No City art or sensitivity change.

The owner asked that the controls feel like one set rather than isolated
buttons. Each cluster now has a matching shaped backplate, larger and
closer keys, and original action-specific pictograms: footwork, head/body
cover, and four different glove paths. Every key carries visible text.

Night QA: `fight-controls-layout-locales.cjs` executes the shipped pad JS,
styles, translated labels and decoded art, with a little match fixture to
separate native DOM from WebGL. Chromium passed EN/HE/RU in five viewports,
five pointer hit-test points per key, label fit and equal non-overlapping
groups. The largest measured within-cluster center span was 96 CSS px, not
an ergonomic guarantee. Real boxing input is covered separately by the
existing native full-game test. Linux WebKit is gated in hosted CI; local
Playwright's bundled engine was present but required missing host libraries.
