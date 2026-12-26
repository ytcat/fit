# Task 15: write the Super Punch caption only when it changes

File: `sunday-punch.js`. One small helper and three lines. New test: `tests/super-punch-text-writes.test.cjs`.

## What is wrong now

The timer at line 614 runs every 120 ms for as long as the game is open, on every screen, also when there is no fight at all. Lines 619,
621 and 622 write the name, the closing line, the word Skip and two text directions again each time, although they are the same: 2,500
writes a minute, and each one makes the browser look at the page again.

## What must happen

The timer keeps its time and works out the same values. It writes a value only when it differs from the one that is there.

## The change

**1.** Directly **above** line 614, which is

```js
    setInterval(() => {
```

put these two lines:

```js
    // Write only a value that changed. The same text again makes the browser lay out the page for nothing.
    const put = (node, key, value) => { if (node[key] !== value) node[key] = value; };
```

**2.** Line 619

```js
      const recipe=m?.finisherLab?r?.finisher:null;title.textContent=names[recipe]?.[app.lang]||names[recipe]?.en||'Super Punch';title.dir='auto';
```

becomes

```js
      const recipe=m?.finisherLab?r?.finisher:null;put(title,'textContent',names[recipe]?.[app.lang]||names[recipe]?.en||'Super Punch');put(title,'dir','auto');
```

**3.** Line 621

```js
      const line = u >= F.black[2] && v?.sundayPunch?.film?.ending?.line; scene.textContent = line ? (line[app.lang] || line.en) : ''; scene.dir = document.documentElement.dir || 'ltr';
```

becomes

```js
      const line = u >= F.black[2] && v?.sundayPunch?.film?.ending?.line; put(scene, 'textContent', line ? (line[app.lang] || line.en) : ''); put(scene, 'dir', document.documentElement.dir || 'ltr');
```

**4.** Line 622

```js
      hint.hidden = !(seen && show); hint.textContent = SKIP[app.lang] || SKIP.en;
```

becomes

```js
      hint.hidden = !(seen && show); put(hint, 'textContent', SKIP[app.lang] || SKIP.en);
```

(The line numbers are those of the file before your first change. `hint.hidden = !(seen && show);` stays as it is: an older test looks for it.)

## What the test does

In every state it runs the timer 500 times (one minute) and expects 0 writes.

| State | Expected on the page |
| --- | --- |
| No fight | caption hidden, `Super Punch`, `Skip` hidden |
| Hebrew, then Russian | `דילוג` right to left, then `Пропустить` left to right |
| Super Punch `thunder_cross` in English | caption visible, `Thunder Cross`, `The crowd stops it` |
| The same in Russian | `Громовой кросс`, `Толпа` |
| After the fight | caption hidden, `Super Punch`, empty closing line |

## The test

The finished test is `CODEX_TASKS/checks/task-15.test.cjs`. Don't change it.

1. **Before** you change `sunday-punch.js`, run:
   ```
   node CODEX_TASKS/checks/task-15.test.cjs
   ```
   It must fail with this line: `AssertionError [ERR_ASSERTION]: no fight: the same text was written again 2500 times in one minute`
2. **After** the change, copy the test and run the copy:
   ```
   cp CODEX_TASKS/checks/task-15.test.cjs tests/super-punch-text-writes.test.cjs
   node tests/super-punch-text-writes.test.cjs
   ```
   It must print: `PASS the Super Punch caption is written only when it changes`

## Finish

1. Write the file `CODEX_TASKS/status/task-15.md` with this one line: `DONE task-15`
2. Run `node CODEX_TASKS/check.mjs 15`. It also runs 1 older test of this file. The last line must be `PASS task-15`.
3. Save:
   ```
   git add sunday-punch.js tests/super-punch-text-writes.test.cjs CODEX_TASKS/status/task-15.md
   git commit -m "Codex task 15"
   git push -u origin codex/task-15
   ```

## Don't touch

Any other file. In `sunday-punch.js`, any other line. Keep every word and the 120 ms. Don't reformat, rename or tidy anything.

**Stop** when the push is done, or when START_HERE.md, "If something stops you", tells you to.
