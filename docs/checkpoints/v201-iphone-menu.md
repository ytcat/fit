# iPhone opening menu and Adventure saves

Base: public 2.00, ed957cd0. Owner requests edit name beneath the approved lion artwork and choose New Game or Continue in Adventure. The iPhone feedback also identified root Back and excessive scroll.

- Name editing goes through the existing profile transaction; profile ID, progress and offline storage are preserved.
- New Game makes a separate named local save, never deletes an older one. Continue opens the selected save. Settings remains available and nested views retain Back.
- Runtime version remains 2.00 on this development branch. Do not publish without the owner's release approval and repo checklist.
- Focused unit: career-progress, offline-version-match. Phone-sized Chromium path: `qa/v201-menu/phone.cjs` against a local HTTP server; test no root scroll, name edit/reload, separate save creation and original-save continue. Physical iPhone Safari not available for agent verification.
