# Task 11: release the two hidden fighters of the Fight Academy

File: `fight-iq-demo.js`. Three changes. New test: `tests/academy-demo-release.test.cjs`.

## What is wrong now

A question in the Fight Academy shows an example with one or two complete fighters of its own. They are built at lines 38 and 39
and kept in `c.coaches`. `close()` at line 59 gives the screen back, but nothing ever lets the fighters go.

One such fighter takes about 63 MB. Question 5 (`IQ-C05`) builds two, so about 126 MB stay in memory until the game is closed.
An iPhone closes a page that uses too much memory.

## What must happen

The fighters are kept for one minute after the example closes, because building one takes a second or two and the player often
opens the next question. If no example is opened in that minute, both are released. The next example builds them again.

## The change

**1.** Directly **above** line 32, which is

```js
 class Demo {
```

put these lines:

```js
 // The example fighters are large. Keep them for one minute after closing, for a quick return, then release them.
 const RELEASE_MS=60000;
 function release(c){
  c.timer=null;
  for(const [species,coach] of Object.entries(c.coaches)){
   c.scene.remove(coach.root);
   coach.root.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();});
   delete c.coaches[species];
  }
 }
```

**2.** Line 41 ends with `engine.fightIQDemo=this;`. Add to the end of that same line, with no space before it:

```js
clearTimeout(this.c.timer);this.c.timer=null;
```

**3.** Line 59 begins with

```js
  close(){if(this.closed)return;this.closed=true;const e=this.e;
```

Replace exactly that beginning with the text below. The rest of the line stays.

```js
  close(){if(this.closed)return;this.closed=true;const e=this.e,c=this.c;clearTimeout(c.timer);c.timer=setTimeout(()=>release(c),RELEASE_MS);
```

(The line numbers are those of the file before your first change.)

## What the test does

| Step | Expected |
| --- | --- |
| Open question 5 | 2 fighters built, no timer running |
| Close it | exactly 1 timer, of 60000 ms; nothing released yet |
| The minute passes | 4 shapes and 2 skeletons released, both fighters out of the scene |
| Open again within the minute | the timer is cancelled, the same 2 fighters are used, nothing is built |
| Open again after the minute | a new fighter is built and visible |
| Close the same example twice | still 1 timer |

## The test

The finished test is `CODEX_TASKS/checks/task-11.test.cjs`. Don't change it.

1. **Before** you change `fight-iq-demo.js`, run:
   ```
   node CODEX_TASKS/checks/task-11.test.cjs
   ```
   It must fail with this line: `AssertionError [ERR_ASSERTION]: closing the example must schedule exactly one release`
2. **After** the change, copy the test and run the copy:
   ```
   cp CODEX_TASKS/checks/task-11.test.cjs tests/academy-demo-release.test.cjs
   node tests/academy-demo-release.test.cjs
   ```
   It must print: `PASS academy example fighters are released after one minute and reused before it`

## Finish

1. Write the file `CODEX_TASKS/status/task-11.md` with this one line: `DONE task-11`
2. Run `node CODEX_TASKS/check.mjs 11`. It also runs 1 older test of this file. The last line must be `PASS task-11`.
3. Save:
   ```
   git add fight-iq-demo.js tests/academy-demo-release.test.cjs CODEX_TASKS/status/task-11.md
   git commit -m "Codex task 11"
   git push -u origin codex/task-11
   ```

## Don't touch

Any other file. In `fight-iq-demo.js`, any other line. Release no textures and no materials: the training screen uses some of them too. Don't reformat, rename or tidy anything.

**Stop** when the push is done, or when START_HERE.md, "If something stops you", tells you to.
