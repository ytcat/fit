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

- **2026-12-06** — Lion game builds fix pass: chin shell faded into the mane (colour, AO, normal, rim pulled onto the face) in all three; street fists closed with a fur shell (`Lion_Fist`), sleeve cuff cut back, mane edge tucked under the hood collar; blended finger weights; GLBs wraps 5.34 MB / street 5.85 MB / ring 5.56 MB. claude/kind-wright-xjli0v (this commit). Checks: `checks/game_*_{face_neutral,face_angryshout,armpit_cross,cross_close}.jpg` and the rest re-captured, viewed. Status: done; chin outline still visible as a soft oval in straight-on face close-ups.
- **2026-12-06** — Lion game builds, one-piece dressed lion (version 8): `assets/models/lion/lion_wraps_game.glb` (5.3 MB, 40.3k tris), `lion_street_game.glb` (5.7 MB, 35.7k), `lion_ring_game.glb` (5.6 MB, 36.2k); body generated in one piece by Hunyuan3D-2mv from SD-dressed front/back pictures, v7 head (mouth, 9 morphs + Jaw), tail and hands on the 35-bone rig with all 36 clips; 2.24 m tall, golden-tan fur. claude/kind-wright-xjli0v@17b2b185 (wraps 2e994e45, street 61406f0c). Checks: Docks-scene phone frames `checks/game_{wraps,street,ring}_*.jpg` (6 poses, joint close-ups, 4 expressions), all viewed. Status: done; known faults in the lion README (street bare fists, wraps hip creases).
- **2026-12-06** — Wolf in his jacket version 11: natural neck ruff (varied, clumped, rotated fur cards tucked under the collar), five-finger leather gloves (`glove5.py`: four separate fingers + thumb, knuckles, back seams; new bones Index1-3, Ring1-3, Pinky1-3 per side, Fingers1-3 = middle finger; 53 bones), relaxed curl cascades per finger, chain skinned to the chest surface (stays on the chest in punches). Checks `checks/v11_jacket_*` viewed. Faults in the checkpoint doc "Eighth pass".
- **2026-12-06** — Wolf game build: `assets/models/wolf/wolf_jacket_game.glb` (5.24 MB, 42.3k tris, 53 joints, 36 clips, 9 face morphs + Jaw bone, 2K/1K JPEG textures; `pipeline/jacket_body/game_build.py` decimates `anim.blend` and re-samples the shape keys onto the reduced mesh). Loaded in the real Docks fight (main, DEV 2.22.25) at 393x852 in the opponent slot; frames `checks/game_*.jpg` viewed. Integration note `assets/models/wolf/wolf_jacket_game.md`. No game code changed.
- **2026-12-06** — Wolf game palette pass (`game_tone.py`): charcoal grey wolf with lighter muzzle/cheeks/throat/chest, matte black leather with grain, matte trousers; game GLB now 5.78 MB. Re-captured `checks/game_guard`, `game_cross`, `game_talk_face`, `game_hook_close` (viewed). The wolf reads at phone size now; remaining faults are in the game note of the checkpoint STATUS line.
- **2026-12-06** — Wolf game close-up pass: ruff fur cards removed from the game GLB, head/neck colour de-mottled with a lighter muzzle, chest light softened under the lapels; GLB 5.14 MB, 35.9k tris. Re-captured `checks/game_talk_face`, `game_guard`, `game_hook_close` (viewed). Wolf done.
- **2026-12-06** — Wolf in his jacket version 10 (head, neck and gloves pass; `wolf_jacket_rigged.glb` + `.fbx`, `wolf_jacket_static.glb` now posed at Idle_Stand frame 1; `wolf_rigged.glb` untouched). Neck seam rebuilt (`neck10.py`: head and body edges buried along one crossing line, throat smoothed), head re-unwrapped onto its own 4096 atlas with 3D fur strokes, darker muzzle and glossy nose (`headtex10.py`), throat and chest V repainted as the same fur, about 300 fur cards over the seam as a ruff, relaxed clips half-curl the gloves, glove creases baked, both chain strands lifted clear, shoulder rim lines removed. Branch `claude/kind-wright-xjli0v` (checkpoint commit). Checks: `checks/v10_jacket_*` all viewed. Status: checkpoint, faults in the checkpoint doc "Seventh pass".
- **2026-12-06** — Wolf in his jacket version 9 (surface fix pass on the one-body jacket wolf; `wolf_jacket_rigged.glb` + `.fbx` + `wolf_jacket_static.glb`, `wolf_rigged.glb` untouched). Picture re-projected from the 2048 upscale with bicubic sampling; leather grain, wrinkles, seams and stitching baked into a normal map from the full-resolution mesh; v7 head transplanted at the neck and regraded to near-black fur; real gold curb-link chains; jointed gloves with finger bones (35 bones, fist clips work); forearm and fist pushed clear of the snout; paws grey; tail out from under the jacket hem. Branch `claude/kind-wright-xjli0v` (checkpoint commit). Checks: `checks/v9_jacket_*` all viewed. Status: checkpoint, faults in the checkpoint doc "Sixth pass".
- **2026-12-06** — Wolf in his jacket as one dressed body (`assets/models/wolf/wolf_jacket_rigged.glb` + `.fbx`, `wolf_rigged.glb` untouched). Hunyuan3D-2mv from the front picture only (no side view made), octree 512 (640 runs out of memory), picture projected and unseen areas filled by material, wolf skeleton without finger bones, v7 mouth, tail under the jacket hem. Branch `claude/kind-wright-xjli0v` (checkpoint `37ebb72a`, final in the commit after it). Checks: `checks/v8_jacket_*` all viewed (rest F/S/B/Q, poses, close-ups). Status: done, faults in the checkpoint doc "Fifth pass".
- **2026-12-06** — Realistic wolf version 7 (fourth pass, `assets/models/wolf`). Jeans made matte and one-colour (`fit.py` option `cap`), tail opening cut, jacket sleeves lengthened to the base of the thumb with less gloss and grain, fur tabs laid under the tank top. Frames `checks/v7_*`; faults in the wolf README "Known weak spots (version 7)".
- **2026-12-06** — Realistic lion version 7 (fourth pass, `assets/models/lion`). Tail openings cut in hoodie hem, jeans and shorts; track pants fitted to the hips; sneakers white and smaller; Roar lip flap removed; torso under the hoodie moved to `Lion_Arms`. Not fixed: hoodie sleeve still fused to the body under the arm (web in punches), ragged waistband edge on the shorts. Frames `checks/v7_*`; faults in the lion README "Known weak spots (version 7)".
- **2026-12-06** — Realistic lion version 6 (third pass, `assets/models/lion`). Hoodie, jeans, track pants and sneakers are generated garments (same route as the wolf, configs in `pipeline/garments/`); mouth rebuilt like the wolf's; new node `Lion_Arms` (show in every look except the hoodie look); boots, tail shaft and palm repainted. Branch `claude/kind-wright-xjli0v`. Checks: 84 single frames (3 looks x 7 poses x 4 views) and 4 mouth frames viewed at full size, in `checks/v6_*.jpg`. Status: exported, 35 bones, 36 clips; open faults listed in the lion README (hoodie web and fur patch in punches, tail through clothes, mouth below the alligator).
- **2026-12-06** — Realistic wolf version 6 (third pass). Jacket and jeans are now generated garments: pose guide rendered from the old hand-built garment -> reference picture with local Stable Diffusion 1.5 image-to-image (Canva image tool out of quota, Figma one not usable) -> mesh with local Hunyuan3D-2mv -> fitted, textured from the pictures, skinned (`assets/models/wolf/pipeline/garments/`). Mouth rebuilt (continuous lining, full tongue, nothing hanging at the corner). New `Wolf_Tail` on five new bones `Tail1`-`Tail5` (35 bones now, 36 clips kept). Casual look now hides `Wolf_Chain`. Open faults are listed in the wolf README, "Known weak spots (version 6)". Lion third pass follows.

- **2026-12-05** — Second pass on the realistic wolf and lion (versions 5.1). Wolf: symmetric jacket with clean hem, worn jeans instead of striped patches, relaxed and repainted chest and back of neck, shorter chain. Lion: clean gloves with white cuff, crisp waistband, navy boots, shin band removed, hoodie pocket and drawstrings, jeans seam, pants stripe. Branch `claude/kind-wright-xjli0v`. Checks: `assets/models/wolf/checks/`, `assets/models/lion/checks/v51_*.jpg`, viewed at full size, punches at full extension (Jab). Status: still open are both open mouths, the wolf's collar, the lion's tail through clothes and poke-through at the hoodie back; see both READMEs.
- **2026-12-05** — Realistic lion version 5 (`assets/models/lion`): ring shorts rebuilt with their own texture and rolled hems (photo smear and fur patches gone), open-mouth tan slab replaced by dark lip lining, fur-textured hands. 35 bones and 36 clips unchanged. Branch `claude/kind-wright-xjli0v`. Checks: `assets/models/lion/checks/v5_*.jpg`, all viewed at full size. Status: partial. Street and wraps clothes are still plain tubes, boots still black, pants have no stripe; listed in the lion README and in `docs/checkpoints/realistic-lion-wolf-finish.md`.
- **2026-12-05** — Realistic wolf version 5 (`assets/models/wolf`): mouth rebuilt alligator-style, fur regraded to game Fang greys, painted chain replaced by a real linked chain, and Fang's clothes built as separate skinned garments (top, ripped jeans with seams and belt, shoes, generated biker jacket, fur hands; `Wolf_Arms` swaps with `Wolf_Jacket`). 30 bones and 36 clips unchanged. Branch `claude/kind-wright-xjli0v`. Checks: full-size frames in `assets/models/wolf/checks/` (rest, mouth, chain, cuffs, guard, jab, walk in both looks), all viewed. Status: improved but still below the alligator (lumpy back of head and shoulders, no tail, boxy open mouth, weak hands); faults listed in the wolf README. Lion not yet redone. Checkpoint: `docs/checkpoints/realistic-lion-wolf-finish.md`.
- **2026-12-05** — Owner rejected the new realistic lion/wolf avatars (versions 1 to 4, `assets/models/lion`, `assets/models/wolf`) and redirected: keep the game's own lion and Fang (body, clothes, boxer skeleton, moves) and only raise graphical quality, with Blender pictures as the reference. Done: the game rigs are exported from the running game with their own 20 sampled clips (`assets/models/game-upgrade/pipeline/exp.cjs`), upgraded in Blender (real fur, hair strands in place of flat mane/tuft cards; `up.py`) and rendered (`shot.py`). Branch `claude/kind-wright-xjli0v`. Checks: before/after pictures and clip videos in `assets/models/game-upgrade/`, each viewed at full size. Status: reference renders only, game code unchanged; open: real-time version of the fur look for the game, Fang's jaw morph missing in the export. The rejected avatars stay in the repo but should not be wired in.
- **2026-12-05** — Lion and wolf avatars, version 4 after the owner told Claude to actually watch the videos: recorder fixed (crowd no longer crosses the camera, face centred), hoodie V neckline, base face no longer worried, stronger Smile, more upright Walk (0.78 m/s). Branch `claude/kind-wright-xjli0v`. Checks: whole videos sampled start to end (`assets/models/*/checks/v4_*`). Status: improved, not accepted; open: stiff walk/run, rough open mouth (both), plain clothes, street/ring/bare videos not re-recorded.
- **2026-12-05** — Lion and wolf avatars, version 3 after the owner rejected version 2 (clothes and hands looked wrong at full size; version 2 had been approved from small contact sheets only): clothes rebuilt as cut garments (`assets/models/lion/pipeline/garment.py`: hoodie, jeans, street trousers, wolf jacket), hands made shorter and thicker with blunt nails, sleeves skinned to the arms. Branch `claude/kind-wright-xjli0v`. Checks: full-size game-scene frames and videos per outfit, rest and motion (`assets/models/*/checks/v3_*`). Status: improved, not yet accepted by the owner; clothes are still plain (see each README, Known weak spots). Rule learned: judge avatars only from full-size frames in the game scene, never from contact sheets.
- **2026-12-05** — Lion and wolf avatars, version 2 after owner feedback (too realistic/scary, faded colours, bad talking face, sliding feet, no hand states or outfits): friendlier faces with larger amber eyes, orange lion / dark-grey wolf, softened muscles, hands with finger bones (open/fist), outfit nodes (ring gloves, street bands, casual hoodie+jeans / jacket), 9 face morphs with a face track in every clip plus `expressions.json` (19 presets mapped to game situations), feet locked in standing clips (drift <= 1.5 mm measured) and Walk/Run with planted stance at 0.94 / 2.92 m/s. Branch `claude/kind-wright-xjli0v`; checked by `checks/v2_*.jpg` sheets and Docks-scene videos `checks/v2_*.mp4`; asset only, not wired into the game. Weak: fist is half-closed, eyelids are flat caps, hoodie has a visible panel step, lion tail passes through trousers, wolf chain lost its gold. Details in each `README.md`.
- **2026-12-05** — Wolf avatar, first version, added in `assets/models/wolf/` (rigged GLB/FBX, lion clip set + Blink, talking mouth) on `claude/kind-wright-xjli0v`; checked by join close-ups, clip overview and a Docks-scene video (`checks/`); asset only. Weak: back guessed from one front picture, open hands without fingers, no jacket, no tail.
- **2026-12-05** — Lion main-character avatar added in `assets/models/lion/` (rigged GLB/FBX, 34 clips + Blink, ring and street outfits switched by node visibility) on `claude/kind-wright-xjli0v`; checked by join close-ups at rest and in motion and two Docks-scene videos (`checks/`); asset only, not wired into the game. Weak: hand bands are a mitt shape, plain top, ragged shorts hem.
- **2026-12-04** — Alligator: fists now wrapped in white hand bands (material `wraps` with band texture), finger ends in skin, on `claude/kind-wright-xjli0v`; checked by close-up renders and Docks-scene frames; asset only.
- **2026-12-04** — Alligator: greener skin grade, texture repairs (wrap-white on arms, pale patches on joggers, red smear on crown), wrist cut capped, guard fists kept clear of the snout, on `claude/kind-wright-xjli0v`; checked by renders and Docks-scene frames; asset only.
- **2026-12-04** — Alligator: fists remodelled (curled fingers, knuckles, thumb, scaly skin material `hands`), wrist locked straight in boxing clips, on `claude/kind-wright-xjli0v`; checked by close-up renders and Docks-scene frames; asset only.
- **2026-12-04** — Alligator: hands replaced by wrapped fist meshes (material `wraps`), colour map sharpened, README notes for lighting/anisotropy/shadow, on `claude/kind-wright-xjli0v`; checked by close-up renders and Docks-scene frames; asset only.
- **2026-12-04** — Alligator boxing clips rebuilt from the lion's own solver motion (16 clips retargeted from `LionCoach.update`, feet and hands IK-placed on the lion's positions) on `claude/kind-wright-xjli0v`; checked by pose renders, foot-travel printout and a Docks-scene playback video; asset only, not wired into the fight.
- **2026-12-04** — Alligator boxer character assets added in `assets/models/alligator/` on `claude/kind-wright-xjli0v` (rigged GLB + FBX, static GLB, pose sheet, build scripts; see its README).
  - Checks: GLB parsed (10 animations, 26 joints, `Blink` morph, 61k triangles); poses rendered. Not imported into the game or an engine; no game code changed.
  - Status: assets only, for the owner to try with ChatGPT. Known limits are listed in the README.
  - Update, same day: mouth rebuilt after owner feedback (lip-line cut, hollow interior, tongue, 71 teeth, jaw + head-lift opening). Checked by parsing the GLB and by close-up renders (`mouth.jpg`).
- **2026-11-28** — Handoff to ChatGPT.
  - Merged `main` (v1.99) into `claude/ecstatic-clarke-9as2ak`.
  - Added GOTR-0132…0139 to the backlog; set GOTR-0128/0130/0131 to live in v1.99 and GOTR-0129 to WIP.
  - Added this file, `tools/trellis/`, Bruno's TRELLIS source and the AGENTS.md visibility rule.
  - Docs, tools and source assets only, with no game code change, merged to `main` by PR.
- **2026-11-26/27** — Bruno head rounds 1–5c on `agent/bruno-head` (latest `f0bcbc0`).
  - The owner said "terrible" on round 4, then asked to improve the head, then approved the look ("Good go").
  - The four Bruno tests pass on the branch; the full suite has not been run on it.
- **2026-11-25** — GOTR-0128, GOTR-0130 and GOTR-0131 fixed (now in v1.99). GOTR-0129 WIP. The owner paused development.
