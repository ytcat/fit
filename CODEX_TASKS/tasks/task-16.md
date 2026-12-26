# Task 16: write the 28-day plan buttons only when they change

File: `workout-experience.js`. One line becomes three. New test: `tests/plan-text-writes.test.cjs`.

## What is wrong now

The timer at line 42 calls `paint()` twice a second for as long as the game is open. `paint()` at line 19 writes the text of the two buttons
"28-day plan" and "Focus view", and the mark `aria-pressed`, every time, although nothing changed: 360 writes a minute, and each one
makes the browser look at the page again.

## What must happen

What the two buttons show depends on three values only: the language, the number of completed days, and focus view on or off.
`paint()` remembers these three values and returns at once when they are the same as last time.

## The change

Replace line 19

```js
    const paint=()=>{plan.textContent=`${w().plan} · ${state.done.length}/28`;focusButton.textContent=focus?w().controls:w().focus;focusButton.setAttribute('aria-pressed',String(focus));};
```

with these three lines:

```js
    // Everything these two buttons show depends on these three values. Nothing changed means nothing to write.
    let painted='';
    const paint=()=>{const key=[app.lang,state.done.length,focus].join('|');if(key===painted)return;painted=key;plan.textContent=`${w().plan} · ${state.done.length}/28`;focusButton.textContent=focus?w().controls:w().focus;focusButton.setAttribute('aria-pressed',String(focus));};
```

## What the test does

It starts with 2 completed days. In every state it runs the timer 120 times (one minute) and expects 0 writes.

| Step | Expected at once |
| --- | --- |
| Start | `28-day plan · 2/28`, `Focus view`, not pressed |
| Press Focus view | `Show controls`, pressed |
| A workout is completed | `28-day plan · 3/28` |
| Change to Russian | `План на 28 дней · 3/28`, `Показать управление` |
| Change to English, press again | `28-day plan · 3/28`, `Focus view`, not pressed |

## The test

The finished test is `CODEX_TASKS/checks/task-16.test.cjs`. Don't change it.

1. **Before** you change `workout-experience.js`, run:
   ```
   node CODEX_TASKS/checks/task-16.test.cjs
   ```
   It must fail with this line: `AssertionError [ERR_ASSERTION]: at rest: the same text was written again 360 times in one minute`
2. **After** the change, copy the test and run the copy:
   ```
   cp CODEX_TASKS/checks/task-16.test.cjs tests/plan-text-writes.test.cjs
   node tests/plan-text-writes.test.cjs
   ```
   It must print: `PASS the 28-day plan buttons are written only when they change`

## Finish

1. Write the file `CODEX_TASKS/status/task-16.md` with this one line: `DONE task-16`
2. Run `node CODEX_TASKS/check.mjs 16`. It also runs 2 older tests of this file. The last line must be `PASS task-16`.
3. Save:
   ```
   git add workout-experience.js tests/plan-text-writes.test.cjs CODEX_TASKS/status/task-16.md
   git commit -m "Codex task 16"
   git push -u origin codex/task-16
   ```

## Don't touch

Any other file. In `workout-experience.js`, any other line. Don't reformat, rename or tidy anything.

**Stop** when the push is done, or when START_HERE.md, "If something stops you", tells you to.
