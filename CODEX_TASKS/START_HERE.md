# Codex: start here

This folder holds six small repairs for you, numbered 11 to 16. Each one is one fault in one file, with the exact change and a
finished test. Another team builds the game and brings your repair into it. They need exactly this from you, and nothing else.

## The rules

1. Do **one** task per session: the one whose number you were given. No number given: do the first task that has no
   branch `codex/task-NN` on GitHub yet.
2. Do exactly what the task file says. Nothing extra, no improvements, no opinions, no fixes of other things you notice.
3. **Never guess.** If the file isn't as the task describes it, stop as written in "If something stops you".
4. Ask no questions.
5. Read only the task file and the lines it names. Don't read `docs/`, the feedback backlog, the PRDs, the release notes or
   other game files.
6. Change only the **three files** that the task names: the game file, the new test, and your status file.
   No design: nothing that the player sees or hears may change.
7. No installs, no downloads, no web, no paid services, no subagents, no browser, no full test suite.
8. No pull request, no merge, no version number, no release. **Never touch `main`** or any branch but your own.
9. All earlier Codex work is frozen. Don't continue it, open its branches, or copy from it.
   `OLD_CODEX_WORK.md` lists it for the other team; you don't need to read it.
10. This repository is public. Write no names, e-mail addresses or private links in it.

## How to do a task (NN is its number, for example 11)

1. Start from the branch `codex-tasks`:
   ```
   git fetch origin
   git ls-remote --heads origin codex/task-NN
   git switch -c codex/task-NN origin/codex-tasks
   ```
   - If the second command prints a line, the task was started before. Run `git switch codex/task-NN` in place of the third
     command and read `CODEX_TASKS/status/task-NN.md`. `DONE`: stop and say so. `STOPPED`: go on from there.
   - If there is no `origin` here, and the folder `CODEX_TASKS` is, run `git switch -c codex/task-NN`.
2. Open `CODEX_TASKS/tasks/task-NN.md` and do its steps in their order: test before, change, test after, status file, check, save.
3. The check is `node CODEX_TASKS/check.mjs NN`. Repair **your change** until its last line is `PASS task-NN`.
   Never change the check, the given tests or any older test.
4. After the push, run `git ls-remote --heads origin codex/task-NN`. It must print one line.
5. Say only this, and stop:
   `Task NN is DONE. Saved on branch codex/task-NN. Check: PASS.`

## If something stops you

In each of these cases don't look for another way.

- **The line or text isn't where the task says:** search for the quoted text in the same file with `grep -nF`. Found once: use it.
  Not found, or found more than once: stop.
- **The test before the change doesn't fail with the line that the task gives:** change nothing and stop.
- **The check still shows `PROBLEM` after three tries, or your budget is running out:** stop.
- **How to stop:** write `STOPPED task-NN` and one line with the reason, or the `PROBLEM` lines, in `CODEX_TASKS/status/task-NN.md`.
  Commit what you have and push it to `codex/task-NN`. Say `Task NN is STOPPED` and the reason.
- **You can't push:** keep the commit, and say `Task NN is finished but NOT PUSHED` with the exact error.

## The tasks

Do them in this order. They don't depend on each other.

| No. | Repair | What it gives |
| --- | --- | --- |
| 11 | [Release the hidden fighters of the Fight Academy](tasks/task-11.md) | up to 126 MB of memory back |
| 12 | [Save the training station when the page is hidden](tasks/task-12.md) | the last station isn't lost when the phone closes the game |
| 13 | [Stop measuring the hidden button in the city](tasks/task-13.md) | less work for the phone during the city walk |
| 14 | [Write the combination text only when it changes](tasks/task-14.md) | up to 1,000 needless page changes a minute gone |
| 15 | [Write the Super Punch caption only when it changes](tasks/task-15.md) | 2,500 needless page changes a minute gone, on every screen |
| 16 | [Write the 28-day plan buttons only when they change](tasks/task-16.md) | 360 needless page changes a minute gone, on every screen |
