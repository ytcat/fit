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
| 1 | **Bruno’s TRELLIS.2 head (GOTR-0139)** | [PR #50](https://github.com/ytcat/fit/pull/50) · `ed957cd0` | **Released in v2.00.** Approved original authored head, gray pinstriped cap, blue towel with closed rear hem. | Do not reintegrate the historic `f0bcbc0` branch or restore its wardrobe. Browser/head/towel verification passed; exact physical-phone seam close-up remains optional follow-up, not part of the release gate. |
| 2 | **Street-fight camera (GOTR-0129)** | `agent/street-camera` @ `f876eff` | WIP, untested. Paused by the owner on 2026-11-25. | The ringless sets (street, docks, underground) declare a camera stage; `camera-director.js` keeps the camera inside it. Merge `origin/main`, finish `tests/ringless-camera.test.cjs`, then take 393x852 before/after screenshots. Handoff: `docs/checkpoints/street-camera.md` on the branch. |
| 3 | **Owner QA feedback on v1.97/v1.98 (GOTR-0132…0138)** | backlog | OPEN | Owner's order: 0133 joystick → 0134 speed, direction arrow and blocking objects → 0135 camera zooms into the hair → 0136 HUD, Run and go-to-destination buttons → 0132 cars in the market and box cars → 0138 rework the Fang robbery film → 0137 mopping replacement (proposal first; the owner chooses). **v1.99 may already cover parts of 0132–0136:** check the live build first. |
| 4 | **Avatar joins audit, open findings** | `qa/avatar-joins/AUDIT.md` | Open | #8 whiskers through the gloves/paws; #9 Rourke's teeth through his wrapped fists; #10 mane through the hood; #11 Brick head–neck; #12 tail root through the shorts/jeans/trousers (design); #13 Rourke's waist; #14 Otto's collar; #15 Fang/Hazel collar ring; #16 Fang's ragged jacket front edge; #17 the neck-base weight step on the lion body; #18 thin folds in the front armpit of thick clothes. Owner rule: every join is checked from every view, at rest and in motion (AGENTS.md). |
| 7 | **Rhino referee v6.2 (GOTR-0172)** | `claude/rhino-referee` (own PR, rhino only) | READY: Blender-built rigged GLB shipped; joins viewed, real fight passes | Merge the rhino PR; see [checkpoint](checkpoints/referee-glb.md). Next: the DEV release |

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

- **2026-12-12** — Rhino referee v5 fixes (owner: taller, too skinny, neck too long, elbow folds forward, head too far forward): heavier torso and belly targets, shorter neck target and neckline lowered 3 cm, head moved back over the shoulders and pitched up (HY .07, HPITCH -8, HS .70), game height 2.05 -> 2.2, arm IK pole now points the elbow out and back; `?v=20261211REF9`. claude/kind-wright-xjli0v (this commit). Checks: shots, `joins.cjs` rest/raise/reach/step, fight.cjs seed 7 (bone error 0, no errors), anim.cjs, 12 node tests. Status: READY.
- **2026-12-12** — Rhino referee moved to its own branch and PR (`claude/rhino-referee`, from main DEV 2.22.37): only the referee model, its loader in `fight-referee.js`, the walk hook in `sunday-punch.js`, tools, checks and the [character playbook](character-playbook.md). Model loads on demand (not in the offline manifest); offline play keeps the built-in referee.
- **2026-12-12** — Rhino referee v6.2: shading continuous across the skull-neck join, nape tone lifted to the head's, ears smoothed, head mesh validated (no exporter warning). `?v=20261212REF12`. Checks: shots, joins x4, face, anim clean; fight seed 7 PASS and 12 node tests PASS on this build.
- **2026-12-12** — Rhino referee v6.1 (owner: fix the three open gaps, match the reference): back of head and neck now one hide surface, horn colour and ear shading fixed, black trousers and lace-up sneakers, red crest on the badge, arms and neck in the head's tone. `?v=20261212REF11`. Build scripts in `tools/referee/v6/`; details in the [checkpoint](checkpoints/referee-glb.md).
- **2026-12-12** — Rhino referee v6 (owner: no neck, static face, more muscular with belly, match the reference): head rebuilt from the reference picture (Hunyuan3D-2 local shape, picture colours projected, Blender bake), lofted neck, rhino hide on arms and neck, loose polo with fold-down collar and shield badge, thicker arms, face bones (blink, ear flick). `?v=20261212REF10`, `tools/referee/v6/`. fight.cjs PASS, 12 node tests PASS.
- **2026-12-12** — Rhino referee v5 (GOTR-0172, owner: flat back, women's legs, heels, no shoes, no neck; "core is always blender"): rebuilt with Blender operations only (MakeHuman targets as shape keys for a round back, thick neck and male hips; trousers by convex hull + Remesh + Shrinkwrap; dress shoes from a subdivided cage; shirt by Bisect/Displace/Solidify with a black inner shell; neck by `bridge_edge_loops`; pinstripes baked by Cycles); `tools/referee/v5/`, `?v=20261211REF8`. claude/kind-wright-xjli0v (this commit). Checks: shots, `joins.cjs` rest/raise/reach/step, fight.cjs seed 7 (bone error 0, no errors), anim.cjs, 12 node tests PASS. Status: READY.
  Limit: stripes fan slightly at the shoulder cap.
- **2026-12-11** — Rhino referee v4 rebuild (GOTR-0172, owner: "terrible body", reference picture, "So use artist tool"): new human-based body (MakeHuman CC0 heavy male) with the rhino head grafted by Blender bridge, modifier-built collar, light blue-grey pinstripe short-sleeve shirt with black collar/trims and badge, grey forearms, navy gloves, black trousers, belt and shoes; `tools/referee/v4/`, `?v=20261211REF7`. claude/kind-wright-xjli0v (this commit). Checks: shots 4 poses x 5 views, `qa/referee-glb/joins.cjs` seam close-ups (neck, armpit, elbow, wrist, waist, knee, ankle) at rest/raise/reach/step, fight.cjs seed 7 (bone error 0, no errors), anim.cjs, 12 node tests. Status: READY.
- **2026-12-11** — Rhino referee finish pass (GOTR-0172, owner: "cook until you finish completely"): tapered arms with elbow, clean sleeves/head/neck, real bow tie, even trousers and polished shoes, shoulder lift when the arm goes overhead (`fight-referee.js`), `?v=20261211REF6`. claude/kind-wright-xjli0v (this commit). Checks: shots + joint close-ups, fight.cjs seed 7 (bone error 0, no errors), 12 node tests. Status: DONE, ready for the next DEV release.
- **2026-12-11** — Rhino referee shape (GOTR-0172, owner: "He looks very square"): trunk widened and rounded, shoulders sloped, back rounded (`tools/referee/ref3_reshape.py`), rig trunk .27, `?v=20261211REF5`. claude/kind-wright-xjli0v (this commit). Checks: before/after + join close-ups, fight.cjs seed 7 (bone error 0, no errors), 12 node tests. Status: READY.
- **2026-12-11** — Rhino referee polish (GOTR-0172, owner: "Yes and I want to see how he now looks in animation"): clean white shirt, collar band, drawn bow tie, head-side white capped; asset `?v=20261211REF4`; new `qa/referee-glb/anim.cjs` clip renderer and fight video option. claude/kind-wright-xjli0v (this commit). Checks: shots before/after, fight.cjs seed 7 (bone error 0, no errors), 12 node tests. Status: READY.
- **2026-12-11** — Rhino referee v3 (GOTR-0172, owner: "redesign completely the judge", "more realistic", "proportional", "Finish"): design finished first (heavy one-piece body, photo rhino head, collar, spread arms), then Hunyuan3D build, rigged with new `APOSE_TRUNK`/`APOSE_ELMID`, trouser-colour fix, game rest hand fixed; `assets/characters/referee/rhino-referee.glb` on. claude/kind-wright-xjli0v (this commit). Checks: shots.cjs 5x5 + join close-ups, fight.cjs seed 7 (bone error 0, no errors), 13 node tests. Status: READY; limits: collar band, shoulder patches.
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
