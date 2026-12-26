# Task 03: Twelve funny sounds

**Goal:** twelve short comic sounds, computed by one script.
**Why:** every scene gets a joke. The jokes need our own sounds that are free to use in a public game.

## Read
Only [SOUNDS.md](SOUNDS.md). No game file is needed.

## Steps
1. Write `CODEX_TASKS/results/task-03/make.mjs` by the rules in SOUNDS.md.
2. Make these twelve files in the same folder:

| File | Seconds | How it is built |
| --- | --- | --- |
| `boing.wav` | 0.70 | sine 180→320 Hz, wobble 14 Hz by 0.35, fades over 0.22 (1) + the same at double pitch (0.3) |
| `splat.wav` | 0.45 | noise, low-pass 900, fades over 0.05 (1) + noise, low-pass 300, starts at 0.04 s, fades over 0.12 (0.7) + sine 160→60 Hz, fades over 0.08 (0.5) |
| `squeak.wav` | 0.35 | triangle 900→1500 Hz in 0.15 s, then 1500→1100 Hz, wobble 30 Hz by 0.04, volume rises in 0.02 s and falls evenly to 0 at the end |
| `whistle-down.wav` | 0.90 | sine 1600→350 Hz, wobble 6 Hz by 0.015, even volume (1) + noise, high-pass 3000 (0.04) |
| `whistle-up.wav` | 0.60 | sine 400→1700 Hz, wobble 6 Hz by 0.015, even volume (1) + noise, high-pass 3000 (0.04) |
| `pop.wav` | 0.12 | sine 300→900 Hz in 0.05 s, then 900 Hz, fades over 0.025 |
| `bonk.wav` | 0.40 | sine 420 Hz, fades over 0.07 (1) + sine 1130 Hz, fades over 0.03 (0.5) + noise, low-pass 2000, fades over 0.005 (0.6) |
| `cloth-rip.wav` | 0.50 | noise, high-pass 1500, multiplied by a pulse train: 60 pulses a second at the start, 140 at the end, each pulse fades over 0.004 |
| `cake-fall.wav` | 1.60 | `whistle-down` recipe stretched to the first 1.10 s, 0.08 s of silence, then the `splat` recipe for the rest |
| `tiny-horn.wav` | 0.50 | saw 440 Hz, low-pass 2500 (1) + saw 446 Hz, low-pass 2500 (0.8); two blasts: 0 to 0.18 s and 0.26 to 0.50 s, silence between |
| `plate-wobble.wav` | 1.80 | sine 1250 Hz (1) + sine 1873 Hz (0.6) + sine 2710 Hz (0.3); volume × `abs(sin)` of a phase that runs from 5 Hz at the start to 22 Hz at the end; the whole fades over 0.9 |
| `sad-horn.wav` | 1.60 | saw, low-pass 1200, four notes of 0.32, 0.32, 0.32 and 0.64 s: 294, 277, 262 and 247 Hz; the last note slides 247→220 Hz with wobble 5 Hz by 0.02; each note rises in 0.03 s and falls in its last 0.05 s |

3. Run the script once, then the check.

## Don't
No voices, no melodies from songs, no other sounds, no change of a recipe because you would like it better. Don't put the sounds
into the game.

## Check
`node CODEX_TASKS/check.mjs 03` must end with `PASS task-03`. It runs your script again and measures length, loudness and clicks.

## Stop
When it says PASS, save and stop as `CODEX_TASKS/START_HERE.md` says.
