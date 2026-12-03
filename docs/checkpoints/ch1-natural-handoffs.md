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

## Resume on DEV 2.20.11

Read PR #90 (head 764646fd5b5549e4825099c2ebd9ccad35a5180d) and main 3ca5891afa347a12cda1d8d1a0bc9c12dda28e9d. The tests-only merge ab38652039ceef8dec9dbae0fd1535869daee6b8 still failed the post-Buy regression: one buy, then a false arrived:bag_drill on city startup failure. PR #98 covers a separate entry (already-paid save → Continue) and explicitly left this cinematic callback alone. The 2.20.9 Docks, advanced practice and shadowboxing paths are outside this fix.

On the historical tests-only head 764646f, the [Chromium Otto job](https://github.com/ytcat/fit/actions/runs/46958833593/job/143740717532) completed the natural shop ending, first movement and Bruno arrival. The earlier local bus run reached film time 12.9 and timed out on the slow software GPU; the published opening smoke remains the bus guard. Do not replay Chapter One to recover the next segment.

Resume with the independent Otto and market commands. For the in-film report, compare authored film time, renderer frames, acknowledgement/Buy state and delivered touch. A stationary film clock at an acknowledgement alone is insufficient to claim a renderer freeze. A physical iPhone remains required for the reported Safari behavior.
