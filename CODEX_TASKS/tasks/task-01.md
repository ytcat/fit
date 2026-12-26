# Task 01: Buttons in a fight

**Goal:** one row for each of the 19 controls on the fight screen, copied from the code.
**Why:** all controls get a new design. The designers need the full list first, so that no button is forgotten.

## Read
First [CONTROL_ROWS.md](CONTROL_ROWS.md): it explains every field. Then, with `grep -n`, only the lines you need in:
- `fighter-pad.js`: the pad. Words in three languages: lines 65 to 67. Keys: line 97 and lines 281 to 291. What a press does:
  `function act(` and `function pressFinisher(`.
- `fighter-pad.css`: sizes and places. In a fight the pad has `data-split=true`. `--u` is a scale number; copy it as it stands.
- `burst-ui.js`, `burst.css`, `finisher-ui.js`, `finisher-ui.css`, `ring-camera.js`, `camera-director.js`, `camera.css`,
  `fight-ui.js`, `skip-visual.css`, `fight-pause.js`, `fight-hud.css`, `stage-hud.css`, `fighter-stats.js`, `fighter-stats.css`
- `ringfighter-controls.js`: only for the names of the combinations (`combo_chip`).

## Steps
1. Run `node CODEX_TASKS/check.mjs 01 --rows`. It prints the 19 rows and the line where each control is made.
2. Fill in the rows in that order. The four `dpad_` rows and the four `punch_` rows are made in one loop each, so their start
   line is the same; their labels, keys and places differ.
3. Save as `CODEX_TASKS/results/task-01/result.json`, with `"task": "01"`.

## Don't
Don't add other buttons, don't judge the design, don't suggest a new one, don't change any game file.

## Check
`node CODEX_TASKS/check.mjs 01` must end with `PASS task-01`. It compares every copied word and quote with the files.

## Stop
When it says PASS, save and stop as `CODEX_TASKS/START_HERE.md` says.
