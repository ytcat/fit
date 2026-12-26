# Task 05: Buttons in training

**Goal:** one row for each of the 14 controls of the training screen, copied from the code.
**Why:** training gets the same new control design as the fight and the street.

## Read
First [CONTROL_ROWS.md](CONTROL_ROWS.md): it explains every field. Then, with `grep -n`, only the lines you need in:
- `training-controls.js`: words on lines 3 to 18, the buttons from line 28, their text in `function paint()`.
- `ringfighter-controls.js`: words on lines 3 to 14, the buttons from line 24.
- `index.html`: the buttons on lines 280 to 375, their words near lines 395, 447 and 499, their actions near line 1406.
- CSS: `workout-experience.css`, `ringfighter-controls.css`, `ringside-layout.css`, `assets/app.css`, `fighter-pad.css`.
- `practice-layout.js`, `ringside-layout.js`: only if you need them for `shown_when`.
- `fighter-pad.js`: only `punch_straight` (lines 64 to 98, 171 to 178 and 458).

## Steps
1. Run `node CODEX_TASKS/check.mjs 05 --rows`. It prints the 14 rows and the line where each control is made.
2. Fill in the rows in that order. `technique_bar`, `page_buttons` and `move_buttons` are groups of buttons: one row for the group,
   with the first five labels at most.
3. A button in `index.html` can have its size in its `class`, for example `py-2`. Then copy the class text as `size_css`.
4. Save as `CODEX_TASKS/results/task-05/result.json`, with `"task": "05"`.

## Don't
Don't add the choices inside the windows that open, don't judge the design, don't change any game file.

## Check
`node CODEX_TASKS/check.mjs 05` must end with `PASS task-05`.

## Stop
When it says PASS, save and stop as `CODEX_TASKS/START_HERE.md` says.
