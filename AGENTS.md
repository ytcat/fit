# Rules on this branch (`codex-tasks` and every `codex/task-NN`)

**Read [`CODEX_TASKS/START_HERE.md`](CODEX_TASKS/START_HERE.md) and follow only that.**

This branch holds small, separate tasks for Codex. It is never merged into `main`. The game's own rules are in `AGENTS.md`
on `main` and still hold there; no task here changes the game, so you don't need them.

- One task per session. Do exactly what the task file says, nothing extra. Never guess: write `UNKNOWN` with the file and line.
- Write only in `CODEX_TASKS/results/task-NN/` and `CODEX_TASKS/status/task-NN.md`. Change no existing file.
- No pull request, merge, version number or release. Never push to `main`.
- Don't read or work on the feedback backlog, the PRDs, `docs/CLAUDE_HANDOFF.md`, the release plan or earlier Codex branches.
- No installs, downloads, paid services, subagents, browser runs or full test suites.
- The repository is public: no names, addresses, private links or secrets.
- Say something is done only when the task's check printed `PASS`.
