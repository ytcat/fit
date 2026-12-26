# Codex: start here

This folder holds seven small tasks for you. Each one is finished in one sitting and gives one new result.
Another team builds the game. They need these results, and nothing else, from you.

## The rules

1. Do **one** task per session: the one whose number you were given. No number given: do the first task that has no
   branch `codex/task-NN` on GitHub yet.
2. Do exactly what the task file says. Nothing extra, no improvements, no opinions, no fixes of things you notice.
3. **Never guess.** If the files don't show something clearly, write `UNKNOWN: file:line reason` and go on.
   More than a third UNKNOWN makes the check fail: then look again, or save as `PARTIAL`.
4. Ask no questions. If a step can't be done, follow "If something stops you" below.
5. Read only the files the task names. Search with `grep -n` first and read only the lines you need. Don't read `docs/`,
   the feedback backlog, the PRDs or the release notes.
6. Change **no existing file**. You may write in two places only:
   `CODEX_TASKS/results/task-NN/` and `CODEX_TASKS/status/task-NN.md`.
7. No installs, no downloads, no web, no paid services, no subagents, no browser, no full test suite.
8. No pull request, no merge, no version number, no release. **Never touch `main`** or any branch but your own.
9. All earlier Codex work is frozen. Don't continue it, open its branches, or copy from it.
   `OLD_CODEX_WORK.md` lists it for the other team; you don't need to read it.
10. This repository is public. Write no names, e-mail addresses or private links in it.

## How to do a task (NN is its number, for example 01)

1. Start from the branch `codex-tasks`:
   ```
   git fetch origin
   git ls-remote --heads origin codex/task-NN
   git switch -c codex/task-NN origin/codex-tasks
   ```
   - If the second command prints a line, the task was started before. Run `git switch codex/task-NN` in place of the third
     command and read `CODEX_TASKS/status/task-NN.md`. `DONE`: stop and say so. `PARTIAL`: go on from there.
   - If there is no `origin` here, and the folder `CODEX_TASKS` is, run `git switch -c codex/task-NN`.
2. Open `CODEX_TASKS/tasks/task-NN.md` and do its steps.
3. Run `node CODEX_TASKS/check.mjs NN`. Repair **your result** until the last line is `PASS task-NN`.
   Never change `check.mjs` or the lists.
4. Write `CODEX_TASKS/status/task-NN.md` with one line, for example: `DONE task-01 rows=19/19 unknown=2`
5. Save it:
   ```
   git add CODEX_TASKS/results/task-NN CODEX_TASKS/status/task-NN.md
   git commit -m "Codex task NN: result"
   git push -u origin codex/task-NN
   git ls-remote --heads origin codex/task-NN
   ```
6. Say only this, and stop:
   `Task NN is DONE. Saved on branch codex/task-NN. Check: PASS. UNKNOWN: <count>.`

## If something stops you

- **You are running out of budget:** save what you have now. Run `node CODEX_TASKS/check.mjs NN --partial`, write
  `PARTIAL task-NN` and what is still to do in the status file, then commit and push as above. The next session goes on from it.
- **You can't push:** keep the commit, and say `Task NN is finished but NOT PUSHED` with the exact error. Don't try another way.
- **A file or line isn't where the task says:** search for the quoted text in the same file. Still not there: `UNKNOWN`.
- **The check fails and you can't repair it in three tries:** save as `PARTIAL`, and copy its `PROBLEM` lines into the status file.

## The tasks

| No. | Task | What it gives |
| --- | --- | --- |
| 01 | [Buttons in a fight](tasks/task-01.md) | every control on the fight screen, for the new design of all controls |
| 02 | [Buttons and sticks on the street](tasks/task-02.md) | the same for the city walk |
| 03 | [Twelve funny sounds](tasks/task-03.md) | our own sounds for the jokes, free to use |
| 04 | [The clues of Chapter 1](tasks/task-04.md) | where each clue is and what it leads to |
| 05 | [Buttons in training](tasks/task-05.md) | the same as 01, for the training screen |
| 06 | [Tests that hold the old buttons](tasks/task-06.md) | which tests must change with the new controls |
| 07 | [Ten button sounds](tasks/task-07.md) | our own sounds for the new buttons and the journal |
