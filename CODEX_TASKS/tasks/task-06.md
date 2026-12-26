# Task 06: Tests that hold the old buttons

**Goal:** one row for each of the 28 test files that name a fight or street control.
**Why:** when the controls change, these tests will fail. This table says in advance which ones, and why.

## Read
Don't read the test files whole. For each one run:
```
grep -nE "fp-(btn|arrow|dpad|finisher|chip|zone|label)|fighterPad|fw-(pad|stick|knob|look-pad|run|exit|options|zoom|story|otto-door)|burstControl" tests/FILE
```
Then read its first 12 lines, and up to 6 lines around each hit.

## Steps
1. Run `node CODEX_TASKS/check.mjs 06 --rows`. It prints the 28 files and the line of the first hit in each.
2. Fill in the rows in that order, with these fields:

| Field | What to write |
| --- | --- |
| `names_used` | The control names in the file, copied exactly, each once, joined with ` \|\| `. |
| `checks` | One short sentence: what the test makes sure of. |
| `needs_browser` | `yes` if it loads `playwright` or starts a browser, else `no`. |
| `breaks_if` | `name changes` if it only finds the control by its name. `size or place changes` if it measures it. `both`. `neither` if the name stands only in a comment. |
| `evidence` | At least one quote from the hits, 10 characters or more: `{"file": "...", "line": 0, "quote": "copied from that one line"}`. |

3. Save as `CODEX_TASKS/results/task-06/result.json`:

```json
{
 "task": "06",
 "rows": [
  {"id": "EXAMPLE_ONLY", "names_used": "fp-finisher || fighterPad", "checks": "An invented example.",
   "needs_browser": "yes", "breaks_if": "name changes",
   "evidence": [{"file": "tests/example.cjs", "line": 1, "quote": "an invented quote"}]}
 ]
}
```
The example is invented. Don't include it.

## Don't
Don't run the tests, don't repair them, don't write new ones.

## Check
`node CODEX_TASKS/check.mjs 06` must end with `PASS task-06`.

## Stop
When it says PASS, save and stop as `CODEX_TASKS/START_HERE.md` says.
