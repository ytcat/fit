# Task 12: save the last training station when the page is hidden

File: `game-resume-ui.js`. One line becomes four. New test: `tests/station-saved-on-hide.test.cjs`.

## What is wrong now

The game offers "Return to station" for the last training station. Line 23 saves it only on the event `pagehide`.

When the player goes to another app on an iPhone, the page is only hidden: the browser sends `visibilitychange`, not `pagehide`.
If the iPhone then closes the hidden game to free memory, `pagehide` may never come. The station is lost, and the older one is offered.

## What must happen

The station is also saved at the moment the page becomes hidden. `captureIfChanged` already does the right thing: it saves only a
station that changed, never the starting values and never a fight. So call it, and write nothing new.

## The change

Replace line 23

```js
  window.addEventListener('pagehide',captureIfChanged);return {capture,captureIfChanged,observe,render,checkpoints};
```

with these four lines:

```js
  window.addEventListener('pagehide',captureIfChanged);
  // iPhone can end a hidden page without a pagehide event, so save when the page is hidden too.
  document.addEventListener('visibilitychange',()=>{if(document.hidden)captureIfChanged();});
  return {capture,captureIfChanged,observe,render,checkpoints};
```

## What the test does

| Step | Expected |
| --- | --- |
| Change to the heavy bag with technique `combo`, hide the page | saved once: `heavy`, `combo` |
| The page then closes | not written a second time |
| Change the station, show the page | nothing saved |
| Hide the page without any change | nothing saved |
| Hide the page during a fight | nothing saved |
| Change to the rope, close the page | saved: `rope` |

## The test

The finished test is `CODEX_TASKS/checks/task-12.test.cjs`. Don't change it.

1. **Before** you change `game-resume-ui.js`, run:
   ```
   node CODEX_TASKS/checks/task-12.test.cjs
   ```
   It must fail with this line: `AssertionError [ERR_ASSERTION]: hiding the page must save the changed station once`
2. **After** the change, copy the test and run the copy:
   ```
   cp CODEX_TASKS/checks/task-12.test.cjs tests/station-saved-on-hide.test.cjs
   node tests/station-saved-on-hide.test.cjs
   ```
   It must print: `PASS the training station is saved when the page is hidden and when it is closed`

## Finish

1. Write the file `CODEX_TASKS/status/task-12.md` with this one line: `DONE task-12`
2. Run `node CODEX_TASKS/check.mjs 12`. It also runs 1 older test of this file. The last line must be `PASS task-12`.
3. Save:
   ```
   git add game-resume-ui.js tests/station-saved-on-hide.test.cjs CODEX_TASKS/status/task-12.md
   git commit -m "Codex task 12"
   git push -u origin codex/task-12
   ```

## Don't touch

Any other file. In `game-resume-ui.js`, any other line. Don't reformat, rename or tidy anything.

**Stop** when the push is done, or when START_HERE.md, "If something stops you", tells you to.
