# Task 07: Ten button sounds

**Goal:** ten short, clean sounds for buttons and the journal, computed by one script.
**Why:** the newly designed controls and the journal get one family of sounds.

## Read
Only [SOUNDS.md](SOUNDS.md). No game file is needed.

## Steps
1. Write `CODEX_TASKS/results/task-07/make.mjs` by the rules in SOUNDS.md.
2. Make these ten files in the same folder:

| File | Seconds | How it is built |
| --- | --- | --- |
| `ui-tap.wav` | 0.06 | sine 620 Hz, fades over 0.012 (1) + noise, low-pass 3000, fades over 0.003 (0.3) |
| `ui-back.wav` | 0.12 | sine 620→410 Hz, fades over 0.035 |
| `ui-locked.wav` | 0.18 | triangle 170 Hz, two knocks at 0 and 0.09 s, each fades over 0.02 |
| `ui-ready.wav` | 0.50 | sine 523 Hz from 0 s (1) + sine 784 Hz from 0.09 s (1), each fades over 0.14 from its own start |
| `ui-combo-1.wav` | 0.16 | sine 523 Hz (1) + sine 1046 Hz (0.25), both fade over 0.045 |
| `ui-combo-2.wav` | 0.16 | sine 659 Hz (1) + sine 1318 Hz (0.25), both fade over 0.045 |
| `ui-combo-3.wav` | 0.30 | sine 784 Hz (1) + sine 1568 Hz (0.35) + sine 1175 Hz (0.4), all fade over 0.09 |
| `ui-page.wav` | 0.35 | noise, high-pass 1800, volume rises evenly to its top at 0.12 s and falls evenly to 0 at the end (1) + noise, low-pass 500, from 0.28 s, fades over 0.02 (0.5) |
| `ui-clue.wav` | 0.90 | sine 440 Hz from 0 s + sine 554 Hz from 0.12 s + sine 659 Hz from 0.24 s (1 each), each fades over 0.25 from its own start |
| `ui-map.wav` | 0.25 | noise, high-pass 1200, two short strokes at 0 and 0.10 s, each fades over 0.03 |

3. Run the script once, then the check.

## Don't
No other sounds, no change of a recipe. Don't put the sounds into the game.

## Check
`node CODEX_TASKS/check.mjs 07` must end with `PASS task-07`.

## Stop
When it says PASS, save and stop as `CODEX_TASKS/START_HERE.md` says.
