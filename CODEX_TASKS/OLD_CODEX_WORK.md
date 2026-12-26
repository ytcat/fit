# Earlier Codex work: frozen on 26 December 2026

**Codex: nothing here is for you. Continue none of it, open none of these branches, merge nothing.**
This list is for the other team. Nothing was deleted, merged or changed.

How it was made: every branch of this repository whose last commit isn't signed by Claude, which isn't contained in `main`
(`f0cefe9`, version 2.22.70), and which no merged pull request released. Git shows the account, not the tool, so some of these
may have been made by hand. Parts of an old branch can have reached `main` in another way.
Work that exists only inside Codex or ChatGPT, and never reached Git, can't be seen from here.

## The last bug fixes, not in the public game

A scheduled ChatGPT job made these. It was stopped on 26 December 2026; its last commit is from 12:04 (UTC+2) that day.
The three branches build on each other, in this order. The descriptions are the job's own; nobody else has checked them.

**1. `wip/dev-22271-standalone`** (pull request 186, 6 fixes; its GitHub checks passed)
- A tap on a direction button is no longer carried into the Super Punch challenge.
- Name and saved careers stay up to date in Settings when the game is open in two tabs.
- Choosing another speed-bag drill starts its beat count again.
- The ring bell comes back once after the sound was interrupted.
- The close button of a case in the journal stays in reach while the answers scroll.
- The combination preview fits inside the Shop in all languages.

**2. `wip/private-next72-review`** (pull request 187, 6 fixes; its last GitHub checks passed)
- A rejected touch no longer drops a combination that was already accepted.
- Shadowboxing keeps separate clocks for watching and playing.
- Short names of the training stations fit their buttons.
- An outdated choice of fighter no longer overwrites the saved career.
- The training station is remembered after a fight and a visit to the main menu.
- The small window with the fighter's level isn't cut off on small screens.

**3. `wip/private-next73-review`** (pull request 188, 5 fixes; two of its GitHub checks failed: the one for the result buttons after a fight, and the general check of the game)
- Burst shows the right state while a Super Punch is running.
- A save that waits for an answer in Settings survives a change of language.
- Materials of a training station or ring that was closed are released from memory.
- The result buttons after a fight fit small screens.
- The row of small buttons in the Shop fits small screens.

## All 112 branches

| Last change | Branch | State | Last commit |
| --- | --- | --- | --- |
| 2026-12-26 | `wip/private-next73-review` | open PR #188 | Private next bug candidates: finisher controls, Settings save choice, retained material... |
| 2026-12-26 | `wip/private-next72-review` | open PR #187 | Private QA: hit-test live stat rows atomically across genuine panel repaint |
| 2026-12-26 | `wip/dev-22271-standalone` | open PR #186 | DEV 2.22.71: six isolated bug repair candidates and exact native A/B gates |
| 2026-12-24 | `review/bug-route-recovery-2252` | not in main | Retry advanced training inside Bruno's gym when the venue handoff fails |
| 2026-12-21 | `review/aryeh-boxing-motion` | open PR #164 | Stage Aryeh boxing animation previews for the next DEV release |
| 2026-12-18 | `release/2.22.49-market-journal` | open PR #163 | DEV 2.22.49: Market, Journal and city movement fixes |
| 2026-12-15 | `wip/first-brick-no-map-exit` | open PR #158 | Remove immediate map exit from first Brick bout |
| 2026-12-10 | `feature/city-mystery-journal` | open PR #148 | Polish localized clues and resolve twin poster contradiction |
| 2026-12-07 | `wip/webkit-facade-mask-readback-qa` | not in main | QA checkpoint: test readback hint on facade mask only |
| 2026-12-07 | `wip/webkit-facade-readback-experiment` | not in main | QA experiment: use readback-friendly facade canvases during map preparation |
| 2026-12-07 | `wip/controls-combined-after-story` | not in main | Prepare controls integration backup; visual approval and exact release checks still req... |
| 2026-12-07 | `wip/apple-transition-combined-gate` | not in main | Stage Apple City resource follow-up over corrected Brick handoff |
| 2026-12-07 | `wip/fight-controls-stacked-qa` | open PR #144 | QA only: retain verified native two-finger and touch cancellation coverage |
| 2026-12-07 | `wip/controls-brick-guard-selector` | not in main | QA only: select the live high guard arrow in Brick HUD |
| 2026-12-07 | `wip/controls-touch-cancel-qa` | not in main | QA only: exercise native concurrent touch and cancelled walk recovery |
| 2026-12-07 | `wip/controls-scoped-regression-qa` | not in main | QA only: align scoped regression fixtures with current fight controls |
| 2026-12-07 | `wip/brick-return-first-attempt-qa` | not in main | Keep the first Brick rematch street handoff on its normal path |
| 2026-12-07 | `wip/apple-market-lifecycle-proof` | not in main | QA only: exercise Apple City resource release throughout the Market chapter |
| 2026-12-07 | `wip/fight-qa-two-thumb` | not in main | Exercise independent movement and Jab touches in one bout |
| 2026-12-07 | `wip/fight-release-staging` | not in main | Check fight pad touch regions and legends in three languages and two engines |
| 2026-12-06 | `wip/fang-release-staging` | not in main | Stage the Fang crowd cue with the Chapter 1 continuity baseline |
| 2026-12-06 | `wip/fight-ring-control` | not in main | Verify real arrow target holds and the new matched gamepad at three screen sizes |
| 2026-12-06 | `wip/fang-ko-applause` | not in main | Checkpoint: Fang victory approved crowd audio |
| 2026-12-05 | `lion/bus-graphics-recovery-checkpoint` | not in main | Checkpoint: explicit opening recovery after persistent graphics loss |
| 2026-12-04 | `docs/release-ledger-22210-22211` | not in main | Record public verification for DEV 2.22.10 and 2.22.11 |
| 2026-12-04 | `wip/verify-public-market-22210` | not in main | Exercise exact deployed Market Retry in an isolated browser with screenshots |
| 2026-12-04 | `wip/verify-gym-hud-only` | not in main | Keep stale round details behind the same gym dialog gate |
| 2026-12-04 | `wip/verify-market-return-frames` | not in main | Trace native reward film exit and city build on the software browser |
| 2026-12-04 | `wip/verify-2228-public` | not in main | Verify canonical 2.22.8, all changed runtime bytes, and public gameplay |
| 2026-12-04 | `wip/verify-2227-served-bytes` | not in main | Verify exact tested tree and public 2.22.7 runtime bytes |
| 2026-12-04 | `wip/verify-2226-served-bytes` | not in main | Verify public 2.22.6 assets against release commit |
| 2026-12-03 | `wip/dev-2224-functional` | open PR #112 | DEV 2.22.4: mission skips and nearby map jumps with existing styling |
| 2026-12-03 | `wip/hazel-fang-film-clock` | open PR #110 | Verify a delivered camera touch on the street immediately after Fang |
| 2026-12-03 | `wip/dev-2224-story-qa-controls` | open PR #111 | Keep street read-only and test the real Night Shadow film handoff |
| 2026-12-03 | `wip/ch1-natural-handoffs` | open PR #90 | Keep the post-purchase walk at Otto and offer a local retry on initialization failure |
| 2026-12-03 | `wip/executable-source-policy` | open PR #95 | Restrict allowed game script and worker sources |
| 2026-12-02 | `wip/street-spatial-vegetation` | not in main | Cull street vegetation by bounded spatial batches with pixel parity |
| 2026-12-02 | `wip/player-dialogue-name-proof` | not in main | Record phone market dialogue proof and replay |
| 2026-12-02 | `wip/player-dialogue-name` | not in main | Show active player name as the dialogue speaker |
| 2026-12-02 | `wip/mobile-render-budget` | not in main | Compare durable walk coordinates apart from transient walking pose |
| 2026-12-02 | `wip/map-wayfinding-night` | not in main | Keep other pins browsable when reopening a committed route |
| 2026-12-02 | `wip/ch1-foot-contact-audio` | not in main | Play original boot audio when the solved foot reaches the street |
| 2026-12-02 | `wip/old-town-hillside-streets` | open PR #92 | Record exact map audit and mobile visual budgets |
| 2026-12-02 | `wip/ch1-ambient-audio` | not in main | Add original Gloryland street ambience and lifecycle checks |
| 2026-12-02 | `wip/verify-dev-2201-public-smoke` | not in main | QA only: verify the already-published DEV 2.20.1 |
| 2026-12-01 | `wip/town-loader-blender` | not in main | Animate leather atlas with two compositor transforms |
| 2026-12-01 | `wip/city-ground-trees-2171` | not in main | Connect eleven north residential fronts to their real sidewalks |
| 2026-12-01 | `wip/town-loader-gloves` | not in main | Replay reduced motion in a fresh viewport |
| 2026-12-01 | `wip/bruno-gym-continuity` | not in main | Hold the pre-fight curtain through the painted bout; isolate browser regressions |
| 2026-12-01 | `wip/bruno-wrist-lift` | not in main | WIP: refine and verify Bruno's gym-floor winner lift |
| 2026-12-01 | `wip/brick-fight-hud-qa-20261201` | not in main | Keep fight prompts and story objective in separate HUD lanes |
| 2026-12-01 | `wip/brick-body-qa-20261201` | not in main | Match Brick's released head to a heavyweight body and fitted neck |
| 2026-12-01 | `wip/dev-mission-qa-20261201` | not in main | Add DEV-only mission selection, scratch testing and explicit completion |
| 2026-12-01 | `wip/fair-paved-access-20261201` | not in main | Connect Fair exits to sidewalks and clear path obstructions |
| 2026-11-30 | `wip/fair-arcade-integration` | not in main | Verify full rendered arcade wins and gate night Fair entry |
| 2026-11-30 | `wip/fair-boxing-game` | not in main | Prototype confirm-first earned coin accounting for Fair skill games |
| 2026-11-30 | `wip/one-stick-follow` | not in main | Polish City Walk HUD and make held sprint just over twice normal pace |
| 2026-11-30 | `wip/park-tree-variety` | not in main | Add long-leaf willows to existing walk-only park detail slots |
| 2026-11-30 | `wip/city-surface-graphics` | not in main | Give Old Town square visible beveled limestone joints at walking height |
| 2026-11-30 | `wip/one-city-map` | not in main | Verify arbitrary street tap on the shared 3D map |
| 2026-11-30 | `wip/v205-fair-staffing-fix` | not in main | Staff the paid Fair maze in daylight and preserve walk release checks |
| 2026-11-30 | `wip/v205-integrated-r2` | not in main | Record the 2.05 exact local smoke rehearsal; not released |
| 2026-11-30 | `wip/v205-integration` | not in main | Checkpoint integrated DEV 2.05 features and release gates; not for publication yet |
| 2026-11-30 | `wip/v205-market-map` | not in main | Checkpoint only: staged 2.05 Market and Adventure map, pending required Brick |
| 2026-11-30 | `wip/street-camera-clearance` | not in main | WIP: reproduce street camera pinch and prototype low-obstacle rail (not release-ready) |
| 2026-11-30 | `wip/city-map-guidance` | not in main | Add city map route preview and in-walk guidance |
| 2026-11-30 | `wip/market-row-wider-stalls` | not in main | Review taller and wider Market stalls with validated foot access |
| 2026-11-30 | `wip/market-row-phone` | not in main | Stage Market Row design with phone-size review and fallback proof |
| 2026-11-30 | `wip/street-hud-run` | not in main | Compact the street HUD and make Run explicit |
| 2026-11-29 | `wip/delivery-rear-right` | not in main | Remove the decorative gloves and rail above the stockroom lockers |
| 2026-11-29 | `wip/joystick-live-camera` | not in main | Keep city touch steering aligned with the rendered camera |
| 2026-11-29 | `wip/fair-decoration-preview` | not in main | Build detailed fair game kiosks and restore roof tension |
| 2026-11-29 | `wip/dockside-bin-preview` | not in main | Preview a dockside litter bin outside the hangar |
| 2026-11-29 | `wip/fair-supported-light-preview` | not in main | Preview grounded string lights at the Midnight Fair |
| 2026-11-29 | `fix/home-menu-no-language` | not in main | Remove the home language shortcut, keep language in Settings |
| 2026-11-29 | `wip/menu-option-3-visual` | not in main | Extend the original gym image behind its title |
| 2026-11-29 | `wip/v201-integration` | not in main | Stage natural Bruno gym motion in the phone and stockroom review |
| 2026-11-29 | `wip/v201-adventure-recovery` | not in main | Stage tested Adventure same-tab recovery |
| 2026-11-29 | `wip/v201-iphone-adventure-menu` | not in main | Stage safe Adventure save choices and iPhone opening menu |
| 2026-11-28 | `fix/freewalk-touch-camera-20261128` | not in main | Record approved fountain as a next-release requirement |
| 2026-11-27 | `fix/oldtown-iphone-20261127` | not in main | Checkpoint matched Old Town lighting and moving traffic QA |
| 2026-11-27 | `wip/city-iphone-playtest-20261127` | not in main | Combine the approved City market playtest and verified touch-control fix |
| 2026-11-27 | `wip/approved-city-browser-qa-20261127` | not in main | Checkpoint verified touchscreen navigation and edge input |
| 2026-11-27 | `wip/approved-market-stalls-20261127` | not in main | Place five owner-approved stall variants within the existing Market Row |
| 2026-11-27 | `wip/approved-harbor-art-20261127` | not in main | Stage approved gantry and cargo ship at three distance levels |
| 2026-11-27 | `wip/city-offline-qa-20261127` | not in main | Run the optional pack assertion against each URL |
| 2026-11-27 | `wip/city-detail-plan-20261127` | not in main | Record city asset LOD plan and owner-approved container kit |
| 2026-11-27 | `wip/approved-city-review-20261127` | not in main | Stage approved City art for review; hold rejected harbor models |
| 2026-11-26 | `art/review-handoff-2026-11-25` | not in main | Consolidate Claude handoff: city sources, fairground models and review gates |
| 2026-11-23 | `review/chapter1-roam-locales-v192` | open PR #40 | Preserve club startup when the return location is unavailable |
| 2026-11-21 | `wip/city-street-frontage-glass-v180-review` | open PR #22 | Capture the loaded Foundry set from a controlled Back angle |
| 2026-11-21 | `wip/vehicle-glass-20261121` | open PR #23 | Keep bus kick panels solid and clear the review sightline |
| 2026-11-21 | `wip/downtown-neon-map-trees-v180-review` | open PR #21 | Review shade trees at Downtown square and Neon promenade |
| 2026-11-21 | `wip/gloryland-market-map-trees-v180-review` | open PR #20 | Review civic map and Market Row plantings on v1.80 |
| 2026-11-21 | `wip/gloryland-outdoor-trees-20261121` | open PR #18 | Prewarm the Market tree on the normal route and compare ready assets |
| 2026-11-21 | `wip/direct-gym-cleaning-review-20261121` | open PR #13 | Require one completed gym shift after the first Brick bout |
| 2026-11-21 | `ci/strict-browser-regressions` | open PR #8 | Disable renderer shadows for low-quality street films |
| 2026-11-21 | `wip/chapter1-gym-film-reconstruction` | open PR #9 | Verify mobile Skip hit target independently of CI rendering cadence |
| 2026-11-21 | `docs/codex-checkpoints` | not in main | Document Git checkpoints for interrupted Codex work |
| 2026-11-20 | `release/chapter-one-scenery` | not in main | Release v1.74: integrate Hazel’s fruit stall in Chapter 1 |
| 2026-11-14 | `qa/live-v170-playwright` | open PR #6 | QA: pin supported Ubuntu runner for Playwright Chromium |
| 2026-11-14 | `automation/release-quality-gate` | not in main | Automation: add safe pull-request release quality gate |
| 2026-11-14 | `art/character-brick-20261113` | not in main | qa(brick): record actual r128 anatomy before-after and facial bone evidence |
| 2026-11-14 | `art/city-components-20261113` | not in main | qa: document and render Hazel's stall from seven review views |
| 2026-11-14 | `audio/approved-sounds-staging-20261113` | open PR #5 | update approved sound inventory: English and Hebrew audio now committed |
| 2026-11-08 | `lion/foundation-safe-resume` | not in main | Verify station recovery and add proven app handoff to PRD chain |
| 2026-11-08 | `docs/fit-gameplay-feedback-20261108` | not in main | docs: add player feedback implementation brief for UX and combat controls |
| 2026-11-08 | `docs/fit-prd-v2-fight-iq-phase2-20261108` | not in main | docs: integrate Fight IQ educational play into phase two R2/M2 |
| 2026-11-08 | `docs/fit-prd-v2-share-20261108` | not in main | docs: add complete Fit Rise of the Champions PRD v2 for Codex |
| 2026-11-07 | `docs/fit-realism-codex-20261107` | not in main | docs: add standalone Codex boxing realism implementation brief |
| 2026-11-06 | `lion/r87-defence-combo-play` | not in main | fix: stabilize aimed elbow planes and prevent collapsed boxing arms |
| 2026-11-03 | `referee-glb-experiment` | not in main | Add isolated 3D viewer for evaluating replacement rhino GLB without touching live game |
