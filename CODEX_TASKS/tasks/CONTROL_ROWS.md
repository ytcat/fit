# How to fill in one control (for tasks 01, 02 and 05)

Write `result.json` like this. The example is a real button that is **not** in any of your lists, so don't include it.

```json
{
 "task": "NN",
 "rows": [
  {
   "id": "EXAMPLE_map_retry",
   "label_en": "Retry city",
   "label_he": "לטעון שוב",
   "label_ru": "Загрузить снова",
   "finger": "tap",
   "key": "NONE",
   "shown_when": "The city could not be loaded.",
   "size_css": "min-height:44px || padding:5px 8px",
   "place_css": "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px",
   "calls": "R.resolveMapRecovery",
   "evidence": [
    {"file": "adventure/free-walk/free-walk.js", "line": 510, "quote": "mapRetry.onclick = () =>"},
    {"file": "adventure/free-walk/free-walk.css", "line": 34, "quote": ".fw-map-recovery button{min-height:44px"}
   ]
  }
 ]
}
```

| Field | What to write |
| --- | --- |
| `label_en`, `label_he`, `label_ru` | The words on the control. No words on it: its spoken label (`aria-label`). **Copy them exactly as they stand in the file**, codes such as `\u2068` included (in JSON a backslash is written twice). Several labels: join with ` \|\| `, five at most. No label at all: `NONE`. |
| `finger` | One of: `tap`, `hold`, `drag`, `tap and hold`, `tap and drag`, `drag and pinch`. |
| `key` | The keyboard key that does the same, for example `J`. None: `NONE`. |
| `shown_when` | One short sentence: when the player sees it. Always there: `Always on this screen.` |
| `size_css` | The CSS that sets its width and height, copied exactly. Several pieces: join with ` \|\| `. |
| `place_css` | The CSS that sets where it stands (left, right, top, bottom, grid, position), copied exactly. |
| `calls` | The function it calls when pressed, copied exactly from the code. |
| `evidence` | At least two quotes: one from the script, one from the CSS. `quote` is copied from **that one line**, 10 characters or more. No CSS for this control: script quotes only. |

- If phone portrait, phone landscape and computer have different CSS, use the normal rule, not the one inside `@media`.
- Set in CSS on a parent box: use the parent's rule.
- Nothing sets it: `NONE`. You can't tell: `UNKNOWN: file:line reason`.
