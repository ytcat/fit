# Task 04: The clues of Chapter 1

**Goal:** one row for each of the 15 clues in the public game: where it is, what it needs, what it leads to.
**Why:** scenes will change. With this table the clues can change with them and still fit together.

## Read
With `grep -n`, only the lines you need in:
- `adventure/free-walk/city-mystery.js`: the clues are on lines 5 to 277. Lines 273 to 279 hold the lists `notebookOnly`,
  `retiredTrail`, `gates` and `trophyTrail`. Lines 306 to 325 say when a clue opens and which ones the story adds.
- For `other_places_in_code` search the clue's id **in quotes** (`grep -n "'medal'"` and `grep -n '"medal"'`) in the other files
  of the list: `adventure/free-walk/free-walk.js`, `adventure/story-flow.js`, `adventure/story/dream-core.js`,
  `adventure/story/market-core.js`, `adventure/story/docks-core.js`, `index.html`.

## Steps
1. Run `node CODEX_TASKS/check.mjs 04 --rows`. It prints the 15 clues and the line where each begins.
2. Fill in the rows in that order, with these fields:

| Field | What to write |
| --- | --- |
| `title_en`, `title_he`, `title_ru` | The clue's `title`, copied exactly. |
| `place` | The clue's `location`, copied exactly, for example `market_stall`. |
| `opens_after` | The story step in `gates` for this clue, and for the three `trophyTrail` clues also: `after the player may enter Otto's shop`. Neither: `NONE`. |
| `needs_clues` | The ids in `requires`, with commas. None: `NONE`. |
| `leads_to` | The id or place in `next`. `null`: `NONE`. |
| `speaker` | The clue's `speaker`, copied exactly. None: `NONE`. |
| `in_the_game` | `retired` if the id is in `retiredTrail`. Else `added by the story` if it is in `notebookOnly`. Else `found on the street`. |
| `how_found` | One short sentence of your own, only from the clue's `trigger`, `action` and `gate`. |
| `has_question` | `yes` if the clue has a `puzzle`, else `no`. **Never write down the question or its answer.** |
| `other_places_in_code` | `file:line` of each other place that names the id, with commas. None: `NONE`. |
| `evidence` | At least one quote of 10 characters or more: `{"file": "...", "line": 0, "quote": "copied from that one line"}`. |

3. Save as `CODEX_TASKS/results/task-04/result.json`:

```json
{
 "task": "04",
 "rows": [
  {"id": "EXAMPLE_ONLY", "title_en": "A made-up clue", "title_he": "…", "title_ru": "…", "place": "somewhere",
   "opens_after": "NONE", "needs_clues": "photo", "leads_to": "NONE", "speaker": "NONE",
   "in_the_game": "found on the street", "how_found": "The player looks at the table.", "has_question": "no",
   "other_places_in_code": "NONE",
   "evidence": [{"file": "adventure/free-walk/city-mystery.js", "line": 7, "quote": "\"location\": \"bruno\""}]}
 ]
}
```
The example is invented. Don't include it.

## Don't
Don't write new clues, don't judge the story, don't copy the letter's text, don't change any game file.

## Check
`node CODEX_TASKS/check.mjs 04` must end with `PASS task-04`.

## Stop
When it says PASS, save and stop as `CODEX_TASKS/START_HERE.md` says.
