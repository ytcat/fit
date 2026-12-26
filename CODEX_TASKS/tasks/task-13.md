# Task 13: stop measuring the hidden button during the city walk

File: `modes-menu.js`. One line becomes four. New test: `tests/modes-menu-under-walk.test.cjs`.

## What is wrong now

Line 215 starts two timers, of 300 ms and 250 ms. They place the round button at the edge of the training screen. For that they
search the page and ask the browser for the position of the header, the training screen and everything the button could cross.

They also run during the city walk. The walk is a window (`dialog.free-walk`) that covers the whole screen, so the button can't be
seen there. About three times a second the browser measures the page for nothing, just when the city needs the phone's full speed.

## What must happen

While `dialog.free-walk[open]` is on the page, the two timers and the `resize` listener do nothing. The walk always ends with a
`resize` event (`adventure/free-walk/free-walk.js` line 2102). At that moment the button must be painted at once, not only placed,
so the player never sees an old state. On every other screen nothing changes.

## The change

Replace line 215

```js
    window.addEventListener('resize', place); setInterval(paint, 300); setInterval(paintRound, 250); paint();
```

with these four lines:

```js
    // The city walk covers the whole screen. Nothing under it needs measuring until it closes, and closing it sends a resize event.
    const covered = () => !!document.querySelector('dialog.free-walk[open]');
    window.addEventListener('resize', () => { if (!covered()) paint(); });
    setInterval(() => { if (!covered()) paint(); }, 300); setInterval(() => { if (!covered()) paintRound(); }, 250); paint();
```

## What the test does

| Step | Expected |
| --- | --- |
| Start | exactly two timers, 300 ms and 250 ms, as before |
| Timers run on the training screen | the button is measured, as before |
| Timers run 200 times under the city walk | 0 measurements |
| A fight starts and the walk closes with its `resize` event | measured and painted at once, with the fight state |
| Timers run after that | work as before |

## The test

The finished test is `CODEX_TASKS/checks/task-13.test.cjs`. Don't change it.

1. **Before** you change `modes-menu.js`, run:
   ```
   node CODEX_TASKS/checks/task-13.test.cjs
   ```
   It must fail with this line: `AssertionError [ERR_ASSERTION]: under the city walk nothing may be measured`
2. **After** the change, copy the test and run the copy:
   ```
   cp CODEX_TASKS/checks/task-13.test.cjs tests/modes-menu-under-walk.test.cjs
   node tests/modes-menu-under-walk.test.cjs
   ```
   It must print: `PASS nothing is measured under the city walk and the button is right as soon as the walk closes`

## Finish

1. Write the file `CODEX_TASKS/status/task-13.md` with this one line: `DONE task-13`
2. Run `node CODEX_TASKS/check.mjs 13`. It also runs 4 older tests of this file. The last line must be `PASS task-13`.
3. Save:
   ```
   git add modes-menu.js tests/modes-menu-under-walk.test.cjs CODEX_TASKS/status/task-13.md
   git commit -m "Codex task 13"
   git push -u origin codex/task-13
   ```

## Don't touch

Any other file. In `modes-menu.js`, any other line. Keep both timers and their times. Don't reformat, rename or tidy anything.

**Stop** when the push is done, or when START_HERE.md, "If something stops you", tells you to.
