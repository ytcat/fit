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
