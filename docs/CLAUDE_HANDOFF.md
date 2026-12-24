# Claude → ChatGPT/Codex handoff (always current)

**What this is:** the single place that shows what Claude has done and what is still open from Claude's side. Claude updates it at the start and end of every task and pushes it. ChatGPT/Codex: read it, together with `docs/glory-of-the-ring/FEEDBACK_BACKLOG.md`, before you plan any work.

**Owner, 2026-11-27:** "ChatGPT will continue … combine everything that is opened from your place and put this in git with clear instructions … ChatGPT has to have all the visibility what you are doing all the time."

**Snapshot:** 2026-11-30. Live: **v2.09**, [PR #63](https://github.com/ytcat/fit/pull/63), merge `3cbaa910`. Public game: https://ytcat.github.io/fit/.

- **Everything is pushed.** Every Claude branch is on GitHub. There is no local-only work; Claude's cloud container is temporary.
- **Fixes already on `main`:** GOTR-0128, GOTR-0130 and GOTR-0131 shipped in v1.99 and are included in v2.00.

---

## 1. Open work from Claude (do these)

Use v2.09 walking art and the v2.08 camera and HUD baseline. Keep the one original overhead map unchanged. The next separate candidate connects the two night Fair skill games and their earned-coin receipts; see [its verification plan](checkpoints/fair-arcade-integration.md). v2.02 shipped the owner-approved standalone phone menu revision (GOTR-0144); Adventure recovery, stockroom cartons and Bruno motion carried forward unchanged from v2.01. Exact validation and a byte-identical offline profile migration passed. See the [release ledger](glory-of-the-ring/RELEASES.md). The subsequent Fair correction is separate from playable booth work.

Bruno GOTR-0139 is shipped. Use the current game on `main`, not the earlier authoring branch, as the baseline for any approved future change. See the [release ledger](glory-of-the-ring/RELEASES.md) and [tracking issue #49](https://github.com/ytcat/fit/issues/49).

2026-11-29 05:20 UTC. Codex restored and verified the legacy [bag trial](checkpoints/v200-bag-clock-recovery.md) on private `wip/v200-bag-contact-proof` at `117c861`. [Rourke #13](checkpoints/v200-rourke-waist-recovery.md) passed the focused app bout on `0c10772`; matched idle/walk proof is saved privately. Otto #14 lower collar is isolated at `2654429` and passed the exact market route and 15 WebGL views. Fur-to-collar joins remain visible, so #14 stays open. That was an earlier private checkpoint; the historical v2.00 baseline was `ed957cd0`.

| # | Item | Where | State | Next step |
|---|---|---|---|---|
| 0 | **Real combinations (GOTR-0174)** | `claude/upbeat-darwin-u6qg1u` | Review videos ready; not in the game. | Owner watches at full speed and approves or corrects. |
| 1 | **Bruno’s TRELLIS.2 head (GOTR-0139)** | [PR #50](https://github.com/ytcat/fit/pull/50) · `ed957cd0` | **Released in v2.00.** Approved original authored head, gray pinstriped cap, blue towel with closed rear hem. | Do not reintegrate the historic `f0bcbc0` branch or restore its wardrobe. Browser/head/towel verification passed; exact physical-phone seam close-up remains optional follow-up, not part of the release gate. |
| 2 | **Street-fight camera (GOTR-0129)** | `agent/street-camera` @ `f876eff` | WIP, untested. Paused by the owner on 2026-11-25. | The ringless sets (street, docks, underground) declare a camera stage; `camera-director.js` keeps the camera inside it. Merge `origin/main`, finish `tests/ringless-camera.test.cjs`, then take 393x852 before/after screenshots. Handoff: `docs/checkpoints/street-camera.md` on the branch. |
| 3 | **Owner QA feedback on v1.97/v1.98 (GOTR-0132…0138)** | backlog | OPEN | Owner's order: 0133 joystick → 0134 speed, direction arrow and blocking objects → 0135 camera zooms into the hair → 0136 HUD, Run and go-to-destination buttons → 0132 cars in the market and box cars → 0138 rework the Fang robbery film → 0137 mopping replacement (proposal first; the owner chooses). **v1.99 may already cover parts of 0132–0136:** check the live build first. |
| 4 | **Avatar joins audit, open findings** | `qa/avatar-joins/AUDIT.md` | Open | #8 whiskers through the gloves/paws; #9 Rourke's teeth through his wrapped fists; #10 mane through the hood; #11 Brick head–neck; #12 tail root through the shorts/jeans/trousers (design); #13 Rourke's waist; #14 Otto's collar; #15 Fang/Hazel collar ring; #16 Fang's ragged jacket front edge; #17 the neck-base weight step on the lion body; #18 thin folds in the front armpit of thick clothes. Owner rule: every join is checked from every view, at rest and in motion (AGENTS.md). |

## 2. Parked (do not touch without the owner)

- **Brick (bulldog):** the historical provider-quota work is superseded. The recovered detailed head shipped in v2.05, verified on the active bout. Preserve the released face; do not replace it with the old geometric trials.
  - `agent/dream-1` and `agent/dream-1b` hold older code-head trials, which the owner rejected.
  - ChatGPT's art handoff is on `art/review-handoff-2026-11-25`.
- **Stale branches:** `agent/head` and `agent/story-flow` (2026-11-12) were superseded by later releases. Do not merge them.

## 3. Already merged (the backlog lines saying "not merged" are out of date)

These branches are all ancestors of `main`, so they are live:

- `agent/brick-bag-trial`, `agent/paws-portraits`, `agent/paws-v2`, `agent/cast-market`
- `agent/arrival-background`, `agent/bus-door-text`, `agent/walk-gait`, `agent/story-walk`, `agent/pc-smooth-start`, `agent/walk-town-look`, `agent/free-walk-city`
- `agent/hazel-trellis-head`, `fix/hazel-neck`
- `agent/avatar-joins`, `agent/armpit-fold`, `agent/arm-fixes`, `fix/otto-arm`
- `agent/lang-audit`, `agent/mop-night`, `agent/crowd-people`
- `agent/blender-props`, `agent/blender-props-2`, `agent/render-realism`
- `agent/punch-drive`, `agent/ch1-motion`, `agent/super-punch`, `agent/rourke-cast`
- `agent/dream-flow`

Checked with `git merge-base --is-ancestor` on 2026-11-28.

## 4. Tools and sources added by Claude

- `tools/trellis/`: the free Hugging Face pipeline (a FLUX reference picture, then a TRELLIS.2 GLB, then a Blender check render), with the owner's rules in its README. The token comes from the command environment only.
- `assets/characters/bruno/trellis/` and `qa/bruno-trellis/`: Bruno's TRELLIS source and the pictures the owner approved.
- `docs/checkpoints/pause-2026-11-25.md`: the owner's pause on 2026-11-25. Its "next" list is folded into section 1 above.

## 5. Owner rules Claude worked under

The full rules are in AGENTS.md:

- Short, accurate, evidence-based reports. Test before a release, and give links.
- **Joins rule** for avatars, as in AGENTS.md.
- **Languages:** EN/HE/RU everywhere; layout always left-to-right; never `dir="rtl"`.
- **Body geometry:** never call `setIndex` on a character body's geometry (it crashed an iPhone).
- **Real tap:** `tests/story-clean-gym.test.cjs` must keep a real touchscreen tap.
- **Releases:** go through a PR merged with the full 40-character head SHA, under the AGENTS.md publishing checklist.
- **No company material in this repo:** the Radiflow UI skills are never committed to this public repo.
- **No model names** in commits, PRs or code.

---

## 6. Claude work log (newest first)

Claude adds one line per task: date, what was done, branch@SHA, the checks run, and the status.

- **2026-12-24** — GOTR-0174: owner rejected moving joints. Reference player now bends only (proportions unchanged), head bows with punches. Branch `claude/upbeat-darwin-u6qg1u`. Combo test passed; stills only; no game file changed. Awaiting owner.
- **2026-12-24** — GOTR-0174: placement checked and corrected by Claude; arms keep real length (gloves stay on), eyes on the traced point, elbow nearest the video. Branch `claude/upbeat-darwin-u6qg1u`. Combo test passed; stills only; no game file changed. Awaiting owner.
- **2026-12-24** — GOTR-0174: joint editor page for the owner to correct joint placement (`tools/joint-editor/`, private artifact, clip not committed). Branch `claude/upbeat-darwin-u6qg1u`. Drag tested in a phone-size browser; saving not yet exercised. Awaiting owner corrections.
- **2026-12-23** — GOTR-0174: key frames of the reference clip traced by hand (punch level, shoulders, back curve, head and gaze, knees), review only. Branch `claude/upbeat-darwin-u6qg1u`. Tracing data not committed. Combo test passed; stills only; no game file changed.
- **2026-12-23** — GOTR-0174: fighter joints placed exactly on the reference clip (clip proportions, head from face fit), review only. Branch `claude/upbeat-darwin-u6qg1u`. Joint miss 0 px against the estimated skeleton; combo test passed; mane cut into chest, since fixed: head kept on its neck at rest length, lean limited to 25 degrees; no game file changed.
- **2026-12-23** — GOTR-0174: owner approved the video skeleton; the game skeleton now follows it (`combos/ref-player.js`), review only. Branch `claude/upbeat-darwin-u6qg1u`. Bone angles measured against the clip; combo test passed; joins not checked; no game file changed.
- **2026-12-23** — GOTR-0174: skeleton taken from the owner's reference clip, shown alone (`scripts/animation/skeleton-from-video.py`); fitting the game rig to the clip failed and was not kept. Branch `claude/upbeat-darwin-u6qg1u`. Checked on stills; no game file changed. Awaiting owner.
- **2026-12-23** — GOTR-0174: four whole combinations from the PR 164 take, one player for all fighters, review videos. Branch `claude/upbeat-darwin-u6qg1u` (tip commit). `combo-motion` and `offline-version-match` tests passed; full suite not run (no game file changed). Waiting for the owner's review; not merged. Handoff: `docs/checkpoints/real-combinations.md`.
- **2026-11-28** — Handoff to ChatGPT.
  - Merged `main` (v1.99) into `claude/ecstatic-clarke-9as2ak`.
  - Added GOTR-0132…0139 to the backlog; set GOTR-0128/0130/0131 to live in v1.99 and GOTR-0129 to WIP.
  - Added this file, `tools/trellis/`, Bruno's TRELLIS source and the AGENTS.md visibility rule.
  - Docs, tools and source assets only, with no game code change, merged to `main` by PR.
- **2026-11-26/27** — Bruno head rounds 1–5c on `agent/bruno-head` (latest `f0bcbc0`).
  - The owner said "terrible" on round 4, then asked to improve the head, then approved the look ("Good go").
  - The four Bruno tests pass on the branch; the full suite has not been run on it.
- **2026-11-25** — GOTR-0128, GOTR-0130 and GOTR-0131 fixed (now in v1.99). GOTR-0129 WIP. The owner paused development.

- **2026-12-09, Docks GOTR-0170:** Codex isolated the Docks slice of [PR #145](https://github.com/ytcat/fit/pull/145) on released 2.22.34. The next DEV candidate keeps the atlas scoped to active Docks sets and uses procedural workers when it fails. See [integration handoff](checkpoints/dock-crew.md). Other Claude changes were not included.
