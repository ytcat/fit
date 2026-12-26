# Task 14: write the combination text only when it changes

File: `training-controls.js`. One small helper and seven replacements. New test: `tests/training-text-writes.test.cjs`.

## What is wrong now

The timer at line 155 runs every 120 ms while the coach shows the moves. Each time it writes the two texts `#comboCodes` and
`#comboCues` again, also when nothing changed. That is up to 1,000 writes a minute. Every write makes the browser lay out the page
again, which takes time from the 3D picture.

## What must happen

The timer keeps its time and works out the same texts. It writes a text only when it differs from the one on the page.

## The change

**1.** Directly **above** line 155, which is

```js
  setInterval(()=>{
```

put these two lines:

```js
  // Write the text only when it changes. The same text again makes the browser lay out the page for nothing.
  const put=(id,text)=>{const node=document.getElementById(id);if(node.textContent!==text)node.textContent=text;};
```

**2.** Line 156, this part

```js
document.getElementById('comboCodes').textContent='VS';document.getElementById('comboCues').textContent=w().fight;
```

becomes

```js
put('comboCodes','VS');put('comboCues',w().fight);
```

**3.** Line 157, this part

```js
document.getElementById('comboCodes').textContent='↻';
```

becomes

```js
put('comboCodes','↻');
```

**4.** Line 157, this part

```js
document.getElementById('comboCues').textContent=drill.names[{en:0,he:1,ru:2}[app.lang]];
```

becomes

```js
put('comboCues',drill.names[{en:0,he:1,ru:2}[app.lang]]);
```

**5.** Line 160, this part

```js
document.getElementById('comboCodes').textContent='↔';
```

becomes

```js
put('comboCodes','↔');
```

**6.** Line 161, the whole line

```js
    document.getElementById('comboCues').textContent=exchange?w().lion+': '+(exchange.lion.move==='guard'?w().guard:name(exchange.lion.move))+' · '+w().rabbit+': '+(exchange.rabbit.move==='guard'?w().guard:name(exchange.rabbit.move)):w().random;return;
```

becomes

```js
    put('comboCues',exchange?w().lion+': '+(exchange.lion.move==='guard'?w().guard:name(exchange.lion.move))+' · '+w().rabbit+': '+(exchange.rabbit.move==='guard'?w().guard:name(exchange.rabbit.move)):w().random);return;
```

**7.** Line 164, this part

```js
document.getElementById('comboCodes').textContent='↻ '+((f.packet||0)+1);
```

becomes

```js
put('comboCodes','↻ '+((f.packet||0)+1));
```

**8.** Line 167, the whole line

```js
   document.getElementById('comboCues').textContent=f.rest?w().read:incoming+name(f.move)+(f.moves.length>1?' · '+w().next+': '+name(next):'');
```

becomes

```js
   put('comboCues',f.rest?w().read:incoming+name(f.move)+(f.moves.length>1?' · '+w().next+': '+name(next):''));
```

(The line numbers are those of the file before your first change. The other lines in this file that use `comboCodes` or `comboCues`
aren't in this timer and stay as they are.)

## What the test does

It runs the timer once after each change, then 500 times more (one minute).

| State | First text | Second text |
| --- | --- | --- |
| Fight | `VS` | `Fight text` |
| Speed bag | `↻` | `Alternating` |
| Random sparring | `↔` | `Lion: Jab · Rabbit: Guard` |
| Random, before the first exchange | `↔` | `Random text` |
| Free style | `↻ 1` | `Jab · Next: Cross` |
| The next move | `↻ 2` | `Cross · Next: Jab` |
| Rest | `↻ 2` | `Read` |

In every state: 1 or 2 writes at the change, then 0 in the 500 further runs. While the player boxes: 0 writes.

## The test

The finished test is `CODEX_TASKS/checks/task-14.test.cjs`. Don't change it.

1. **Before** you change `training-controls.js`, run:
   ```
   node CODEX_TASKS/checks/task-14.test.cjs
   ```
   It must fail with this line: `AssertionError [ERR_ASSERTION]: fight: the same text was written again 1000 times in one minute`
2. **After** the change, copy the test and run the copy:
   ```
   cp CODEX_TASKS/checks/task-14.test.cjs tests/training-text-writes.test.cjs
   node tests/training-text-writes.test.cjs
   ```
   It must print: `PASS the combination text is written only when it changes`

## Finish

1. Write the file `CODEX_TASKS/status/task-14.md` with this one line: `DONE task-14`
2. Run `node CODEX_TASKS/check.mjs 14`. It also runs 5 older tests of this file. The last line must be `PASS task-14`.
3. Save:
   ```
   git add training-controls.js tests/training-text-writes.test.cjs CODEX_TASKS/status/task-14.md
   git commit -m "Codex task 14"
   git push -u origin codex/task-14
   ```

## Don't touch

Any other file. In `training-controls.js`, any other line. Keep every word, sign and the 120 ms. Don't reformat, rename or tidy anything.

**Stop** when the push is done, or when START_HERE.md, "If something stops you", tells you to.
