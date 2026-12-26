# Task 02: Buttons and sticks on the street

**Goal:** one row for each of the 15 controls of the city walk, copied from the code.
**Why:** the walk gets the same new control design as the fight.

## Read
First [CONTROL_ROWS.md](CONTROL_ROWS.md): it explains every field. Then, with `grep -n`, only the lines you need in:
- `adventure/free-walk/free-walk.js`: the controls are made between lines 415 and 612. What the sticks do: `function bindMovement`
  (about lines 190 to 295). Keys: lines 751 to 762.
- `adventure/free-walk/free-walk-core.js`: the words in three languages, lines 19 to 112. `t('runButton')` in the first file
  means the entry `runButton:` here.
- `adventure/free-walk/free-walk.css`: sizes and places. A control can have two rules, for example `.fw-view-tools button` and
  `.free-walk .fw-view-tools button`; the one that begins with `.free-walk` wins, use that one.
- `adventure/free-walk/city-mystery.js`: only `journal_button` and `clue_nearby` (lines 283 to 300 and 442 to 465).
- `journal-book.css`: only `journal_button`. `main-menu.js`: only the word for `options_button` (lines 3 to 5).

## Steps
1. Run `node CODEX_TASKS/check.mjs 02 --rows`. It prints the 15 rows and the line where each control is made.
2. Fill in the rows in that order. `drag_on_street` is not a button: it is a finger on the picture itself, so its labels and CSS
   can be `NONE`.
3. Save as `CODEX_TASKS/results/task-02/result.json`, with `"task": "02"`.

## Don't
Don't add the map's own buttons, the menus, the developer skip button or the fair games. Don't change any game file.

## Check
`node CODEX_TASKS/check.mjs 02` must end with `PASS task-02`.

## Stop
When it says PASS, save and stop as `CODEX_TASKS/START_HERE.md` says.
