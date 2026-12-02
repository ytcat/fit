---
name: gotr-qa
description: Independently explore, play and test Glory of the Ring, especially iPhone Safari/WebKit, touch controls, 3D visuals, story continuity, loading, UI and regressions. Use for QA requests, player recordings, release reviews and suspected gameplay blockers.
---

# Independent GOTR QA

## Contract
Act as a skeptical player and QA engineer, not a developer demonstrating a happy path. Discover the game by playing it. Do not fix, merge, deploy, change production saves or approve a release as part of a QA-only task. Apply AGENTS.md and quality-first-routing. Read the current handoff, feedback backlog, relevant PRD and release/checkpoint notes. Record exact candidate SHA and runtime APP_VERSION separately. Treat backlog reports as hypotheses and old tests as potentially stale.

## Setup
- Read references/player-oracle.md and inspect current story-flow, menus, walking, input and existing qa/tests; refresh assumptions against the selected candidate.
- Prefer local candidate served using existing qa/free-walk-city/serve.cjs; public smoke only with an isolated disposable browser context.
- Use Microsoft's Playwright CLI for interactive investigation. Check `playwright-cli --help` and subcommand help; if missing use `npx --package @playwright/cli playwright-cli --help` or install the official skill with `playwright-cli install --skills` when allowed. See https://playwright.dev/docs/getting-started-cli. Never assume flags exist. Use unique session, open URL, snapshot, screenshot, inspect, act, snapshot again. Close only your own session. For touch, video, traces and WebKit profiles use Playwright Node API where CLI lacks capabilities.
- Run `node .agents/skills/gotr-qa/scripts/probe.cjs --url http://localhost:PORT/ --engine webkit --out /tmp/gotr-qa/run1` from repo root with Playwright installed (existing /opt/node-tools fallback supported). Use chromium separately for CDP touch gestures and comparison. Install browsers via official Playwright installation if missing; report blocked, never silently substitute.
- Phone-first: WebKit with touch and mobile viewport 402x874 (approximate modern iPhone), 393x852, compact 375x667 and reduced-height 393x650; desktop secondary. Verify EN/HE/RU, always LTR containers. Real device is a distinct coverage tier; emulation cannot certify Safari GPU/memory, browser chrome, thermal or multi-touch behavior.

## Observe → decide → act → verify loop
1. Record starting screen, screenshot, accessibility/DOM state, visible canvas, current objective and save summary if safely readable. Establish intended transition from source/approved requirements; never invent a missing oracle.
2. Choose next action by visible affordances and objective. Use ordinary touchscreen tap, gesture or control; prefer semantic locator, then visually grounded coordinates. Read actual screenshots for canvas interactions; DOM snapshots alone miss Three.js. Use fresh refs after screen changes. Do not blindly click all controls.
3. Record selector/coordinate, gesture duration, pre/post screenshots, elapsed time, errors, network failures, current objective and resulting screen. Observe intermediate frames for cinematics and loading. Wait on actual conditions with bounded timeout, not arbitrary long sleeps.
4. Verify both outcome and continuity: right destination, player can move, UI responds, camera follows, correct objective, wallet/save unchanged except intended actions. Measure actual motion with visual or verified read-only state. Changing pixels alone does not establish progress. Never use internal game commands, localStorage injection, skip flags, teleport or forced wins to claim end-to-end coverage. Explicitly label seeded diagnostic tests separately.
5. Maintain visited screen/edge map and action journal; select uncovered transitions, alternate branches and high-risk history. If blocked, preserve evidence, retry once in fresh isolated context, investigate using read-only code, then mark blocked and continue independent routes. Never loop indefinitely. Respect user time budget, default 20 minutes, max 100 decisions/run.
6. Inspect screenshots/video yourself: clipping, occlusion, cut-off labels, overlapping HUD, floating/buried items, broken geometry, visual flicker, animation/prop contact. For character joins apply AGENTS.md multi-view pose checks. A screenshot captured but not reviewed is NOT a visual pass.
7. Update references via reviewable commits only for stable, verified discoveries; label observations with version/SHA, evidence, confidence and reproduction. Keep raw captures outside public repo unless approved and sanitized. Add smallest permanent regression test to existing test conventions for confirmed defects; do not duplicate tests.

## Required suites
Quick: Home, Adventure submenu, Options/back, settings/languages, responsive buttons, fresh profile entry.
Story: play from fresh profile; arrival → city → Bruno → Brick → gym delivery → night training → apology → Hazel/Fang → Otto purchase → carrying bag walk → new bag/drill → fight prep → docks and onward as supported. Read authoritative current order from story-flow.js; check natural film completion AND user skip as separate paths. Record reached vs unreached steps.
Explore: city routes, map/go/back/next mission, shops, Fair, NPCs, training, combat, reload/continue and pause/resume. Test boundaries, repeated taps, accidental multi-touch, losing/retrying, insufficient coins. Avoid unsupported destructive actions on actual saves.
Transition: instrument before/during/after film, fight, map and walking; flag blank frames, repeated spinner, unexpected Home, stalled next objective, nonresponsive controls. Distinguish legitimate film fades and slow test GPU from defect. Capture duration and actual user impact; no fixed threshold is a product requirement unless documented.
Release: existing scripts/run-tests.sh and repo-specific gates on exact candidate. Keep QA skill results additive, never replace existing integrated CI. Mark PASS only when assertions and evidence exist; FAIL confirmed mismatch; SUSPECTED insufficient proof; BLOCKED missing capability or earlier blocker; NOT RUN otherwise.

## Reporting
Use references/report-template.md. Include runtime version, commit, engine/viewport/touch, actual device vs emulation, clean vs seeded profile, evidence paths, attempted/reached/skipped coverage, findings sorted by severity, exact replay and next regression. P0 blocks progress/no recovery; P1 major broken route or controls; P2 significant UI/visual; P3 polish. Report failures independently from infrastructure errors. Never claim full game tested when only menus or a subset were reached. For iPhone owner give short actionable summary with artifact links and what needs real-device verification.
