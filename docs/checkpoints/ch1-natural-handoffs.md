# Chapter One cinematic handoffs

Branch `wip/ch1-natural-handoffs` starts at `63160423d1f6b32d887b79408c0a4ed6c3920c53` (DEV 2.20.1). Keep each route independently resumable. Root URL, disposable touch profiles, natural films. Raw local artifacts live under /workspace/handoff-evidence/. Record observations before runtime edits.

| Source | Route | Checkpoint | Outcome |
|---|---|---|---|
| Public release 36614641, phone Chromium 393×852, [published run](https://github.com/ytcat/fit/actions/runs/46939314284/job/143669249676) | Home → Adventure → New Game → bus → street | At bus stop, real touch moved fighter | Historical pass |
| PR #88 candidate, phone Chromium | Otto purchase → street | Heavy bag, Bruno objective, first movement | Historical pass, sampled rendering only. Bruno arrival and white flash unverified |
| Current main | Otto / Bruno | Seed before purchase, enter via Adventure → Continue; allow film to finish, walk using touch | Pending. See handoff-otto.md |
| Current main | Hazel / Fang | Seed before market, enter via Adventure → Continue; allow film to finish, use fight control | Pending. See handoff-market.md |
| Current main | Bus regression | Fresh Home → Adventure → New Game, natural bus | Pending |
| Current main | Initialization failure | Retry the same target and compare wallet/mission/save | Pending |

Bus replay from repo root: serve the root on localhost:8670, then run
`node .agents/skills/gotr-qa/scripts/probe.cjs --url http://127.0.0.1:8670/ --engine chromium --executable /usr/bin/chromium --width 393 --height 852 --arrival natural --sha "$(git rev-parse HEAD)" --out /workspace/handoff-evidence/bus-baseline`.
Separate commands and outcomes for the other routes live in the sibling ledgers. No publication planned.

Physical iPhone Safari: use a disposable Chapter One save before Otto, record the screen, buy the bag and wait for the film to end. Drag the stick immediately, check bag/Bruno objective, and walk into Bruno’s marker. From a separate pre-market save, walk into Hazel’s marker, wait through the film and tap a punch once Fang is active. Note version, phone/iOS, timestamps of any blank frame, repeated loader, Home or ignored touch, and wallet/mission on Continue after an interruption.

First deterministic repro, before runtime edits: `node tests/otto-walk-retry.test.cjs` fails against the main runtime at 846140069d98bc0d6b5c12eb79631a6d2c665671. After one purchase and one unsuccessful town initialization the observed actions are buy_heavy_bag, arrived:bag_drill. Expected only the purchase. This is a forced initialization fault at the shop callback boundary, not a naturally occurring white frame.
