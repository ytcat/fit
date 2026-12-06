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
