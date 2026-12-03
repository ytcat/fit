# Otto's purchase and the walk back to Bruno

Baseline runtime on main `63160423d1f6b32d887b79408c0a4ed6c3920c53` is DEV 2.20.1. PR #88 separately verified a natural purchase and first touch in phone Chromium with sampled rendering. That is historical evidence. White frames and arrival at Bruno remain open.

Replay from the repository root with Playwright on the module path. Use a fresh output directory for each invocation.

```sh
node qa/chapter-one-handoffs/otto.cjs chromium /tmp/otto-main
node qa/chapter-one-handoffs/otto.cjs chromium /tmp/otto-init-failure --fail-town
```

Supply GOTR_CHROMIUM_EXECUTABLE for system Chromium. The normal route uses a disposable pre-purchase save just outside Otto's shop, the normal Home → Adventure → Continue controls, the conversation's Continue/Buy taps and the authored ending. The failure variant throws once during the post-purchase street initialization. Check wallet, saved mission, active scene and walking record before retry. The normal route follows pedestrian waypoints with held touchscreen drags until Bruno's gym scene begins. Raw evidence belongs outside the repo.

| Commit | Engine | Last observed checkpoint | Outcome |
|---|---|---|---|
| PR #88 integrated candidate | Mobile Chromium | Purchase, natural ending, bag, first movement | Historical pass, sampled renderer |
| Current main | Mobile Chromium | Source inspected, no new browser observations yet | Pending |
