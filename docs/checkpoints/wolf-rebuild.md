# Wolf (Fang) rebuild to the owner's reference sheet (2026-12-12): asset ready

Owner: "start [on] the wolf, it's still not done", "cook until it matches the reference", "finish everything. do not leave
leftovers", "he is talking ... very violent ... steal a bag from Hazel ... push the lion ... run ... will be in many places".
Reference: the owner's wolf sheet (not in the repo). Route: `docs/character-playbook.md`, Blender and external tools only.
The first route (MakeHuman body + generated head) was dropped; the build starts from the existing sculpt `wolf_static.glb`.

## Result
`assets/models/wolf/wolf_game.glb`: see `assets/models/wolf/wolf_game.md` for parts, looks, clips and limits.
Built by `tools/wolf/make.sh` (steps a1 to d2, table in `tools/wolf/README.md`).

## What was decided on the way
- Fur reduced after the owner's "too furry": cards only on head, cheeks, ruff and shoulders; the rest is painted fur.
- Mouth: a real slit cut with a Boolean, dark red inside, teeth and tongue; closed at rest, opens with the `Jaw` bone.
- Jacket: shell from a voxel-remeshed, smoothed copy of the body (a decimated copy printed the muscles and tore at the edges).
- UV atlas by xatlas: Blender's Smart UV Project overlapped islands and put trouser colour on the gloves.
- Colours graded darker at export, because the game's lights made the fur pale grey and the trousers orange next to the sheet.
- Skin weights come from the old rig by Data Transfer, then small rules: arms follow only their own arm, torso sides and jacket
  front stay on the torso, glove weights smoothed (stray points made spikes at the fists), cuffs end at the forearm.
- New clips are keyed in Blender from poses of the old clips plus IK for the hands: Shove, Snatch_Bag, Hold_Bag, Run_Bag.
- The handbag is a new model (leather body, flap, gold clasp, two handles) on its own `Bag` bone under the right hand.

## Checks done
`node qa/wolf-glb/shots.cjs <dir>` (game's three.js r128): no page errors; fight and jacket looks; rest, idle, guard, jab, slip,
hook, walk, run, victory, knockout, talk, roar, shove, snatch reach, snatch pull, hold bag, run with bag; front, 3/4, side, back,
low. All viewed. A stretch test in Blender (edges more than 4x longer than at rest) was used to find and fix weight faults.

## Open
1. WIRED (2026-12-12, owner: "1 yes"): `adventure/story/fang-model.js` puts this model on Fang's game rig in the story films and the street fight (the old code-built body is hidden, `window.__fangModelOff = true` brings it back). The model follows the rig's joints: scale 1.14 to the game skeleton, collar bones onto the game's arm joints, two-bone solve for arms and legs, fists in the fight look, jaw from the film's talk call. Face and neck fur lifted to the body grey (owner: "face so dark ... same color like his body"). Checks: `qa/wolf-glb/film.cjs` (market robbery film, `TALK=1`, `CLOSE=1`), `qa/wolf-glb/fight.cjs` (`PAIR=1` shows the old Fang in the same frame), `FangModel.probe(rig)`; pictures `assets/models/wolf/checks/fang_in_game_*.jpg`; node tests story-cast-market, fang-head, dream-market-films, market-handbag-drop, dream-scenes, offline-version-match pass. Not checked: knockdown in the fight, other films with Fang, phones (the old body is still computed, so the frame cost went up). Version not bumped.
2. No blink or eye morphs.
3. Jacket sleeves show more arm muscle than the sheet; the jacket stretches under the armpit when both arms go up.
