# Rules on this branch (`codex-tasks` and every `codex/task-NN`)

**Read [`CODEX_TASKS/START_HERE.md`](CODEX_TASKS/START_HERE.md) and follow only that.**

This branch holds small, separate repairs for Codex. Each repair stays on its own branch `codex/task-NN`; another team tests it
and brings it into the game. The game's own `AGENTS.md` on `main` still holds there. For these tasks you don't need it.

- One task per session. Do exactly what the task file says, nothing extra. Never guess, never improve.
- Change only the three files that the task names.
- No design: nothing that the player sees or hears may change. No layout, size, colour, picture, movement, camera, word or sound.
- No pull request, merge, version number or release. Never push to `main`.
- Don't read or work on the feedback backlog, the PRDs, `docs/CLAUDE_HANDOFF.md`, the release plan or earlier Codex branches.
- No installs, downloads, paid services, subagents, browser runs or full test suites.
- The repository is public: no names, addresses, private links or secrets.
- Say something is done only when the task's check printed `PASS`.
