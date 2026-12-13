# wolf_game.glb: Fang, game-ready (2026-12-12)

Built in Blender to the owner's wolf sheet by `tools/wolf/` (see its README). 5.7 MB, about 65,000 triangles with everything
shown, 36 joints, 39 clips, 13 materials, 2048 px body atlas and 1024 px jacket atlas (colour, ORM, normal as JPEG).
Faces +Z, feet at y = 0, 2.11 m to the ear tips. Asset only: no game code loads it yet (the game's Fang is still the
code-built rig in `adventure/story/cast-market.js`).

## Parts (node names)
| Node | What | Show |
|---|---|---|
| `Wolf` | body, head, tank top, trousers, gloves, paws | always |
| `Wolf_Under` | arms, shoulders and back that the jacket covers | fight look only |
| `Wolf_FurUnder` | shoulder fur cards | fight look only |
| `Wolf_Jacket`, `Wolf_JacketMetal` | biker jacket, zips, snaps, buckle | jacket look only |
| `Wolf_Fur` | head, cheek and ruff fur cards (alpha mask) | always |
| `Wolf_Chain`, `Wolf_Buckle`, `Wolf_Claws` | gold chains, belt buckle, claws | always |
| `Wolf_TeethUp`, `Wolf_MouthLow` | upper teeth (Head bone), lower teeth and tongue (Jaw bone) | always |
| `Wolf_Bag` | Hazel's handbag, on the `Bag` bone under the right hand | hidden by default |

Some nodes hold several materials, so three.js makes them a group with child meshes: set `visible` on the named node.

```js
const look = (root, jacket) => root.traverse(o => {
  if (o.name === 'Wolf_Jacket' || o.name === 'Wolf_JacketMetal') o.visible = jacket;
  if (o.name === 'Wolf_Under' || o.name === 'Wolf_FurUnder') o.visible = !jacket;
});
root.getObjectByName('Wolf_Bag').visible = false;   // show from 0.5 s (frame 12 of 24 fps) of Snatch_Bag, and in Hold_Bag / Run_Bag
```

## Clips
- Story: `Talk`, `Roar`, `Laugh`, `Angry`, `Surprised`, `Sad`, `Nod_Yes`, `Shake_No`, `Idle_Stand`, `Walk`, `Run`, `Step`.
- Violence: `Shove` (two-hand push, for the lion), `Snatch_Bag` (reach, grab, pull in; ends in the carry pose),
  `Hold_Bag`, `Run_Bag` (runs off with the bag).
- Boxing: `Guard_Idle`, `Jab`, `Cross`, `Hook`, `Rear_Hook`, `Uppercut`, `Rear_Uppercut`, `Combo_One_Two`,
  `Combo_One_Two_Hook`, `Block`, `Slip_Left`, `Slip_Right`, `Hit_Body`, `Hit_Head`, `Dizzy`, `Tired`, `Faint`,
  `Knockout`, `Lying_Idle`, `Get_Up`, `Roll`, `Victory`, `Hands_Fist`.
- The mouth opens with the `Jaw` bone (Talk, Roar, Laugh use it); drive it directly for lip movement during speech.

## Checked
`node qa/wolf-glb/shots.cjs <dir>`: loads in the game's three.js r128 without page errors; both looks, 18 poses, 5 views each,
viewed (rest, idle, guard, jab, slip, hook, walk, run, victory, knockout, talk, roar, shove, snatch reach and pull, hold bag, run with bag).
Sheets: `assets/models/wolf/checks/fang_game_*.jpg`.

## Known limits
- No blink or eye morphs: the eyes are a painted squint.
- Jacket sleeves show the arm muscles more than the sheet's smooth bulky sleeves; under the armpit the jacket is one piece with the body side and stretches when the arms go up.
- Trousers end at mid-shin over the furred shins; fur is cards on head, cheeks, ruff and shoulders only, painted elsewhere.
- Colours are graded darker for the game's bright lights (`GRADE=0` in `d2_rig.py` turns that off).


## In the game (2026-12-12)

WIRED (2026-12-12, owner: "1 yes"): `adventure/story/fang-model.js` puts this model on Fang's game rig in the story films and the street fight (the old code-built body is hidden, `window.__fangModelOff = true` brings it back). The model follows the rig's joints: scale 1.14 to the game skeleton, collar bones onto the game's arm joints, two-bone solve for arms and legs, fists in the fight look, jaw from the film's talk call. Face and neck fur lifted to the body grey (owner: "face so dark ... same color like his body"). Checks: `qa/wolf-glb/film.cjs` (market robbery film, `TALK=1`, `CLOSE=1`), `qa/wolf-glb/fight.cjs` (`PAIR=1` shows the old Fang in the same frame), `FangModel.probe(rig)`; pictures `assets/models/wolf/checks/fang_in_game_*.jpg`; node tests story-cast-market, fang-head, dream-market-films, market-handbag-drop, dream-scenes, offline-version-match pass. Not checked: knockdown in the fight, other films with Fang, phones (the old body is still computed, so the frame cost went up). Version not bumped.

## Shirt, boots, fists, swagger (2026-12-13)

Night of 2026-12-13 (owner: fix the shirt, add boots, hold the bag naturally, fists, fight the lion on the street, gangster movement; white dots in the hair; hands wrong):
- Shirt: a real modelled tank top (`Wolf_Tank`, `Wolf_TankUnder`), cut from the body surface in `tools/wolf/d15_dress.py`; the old painted shirt is graded to fur.
- Boots: modelled laced boots with a sole (`Wolf_Boots`); the bare feet under them are removed.
- Hands: each is a modelled closed fist in a leather glove with a round cuff (`Wolf_Gloves`). The whole glove is one stiff piece on the Hand bone. Do not blend the cuff between Hand and Forearm: the game rolls those two bones differently and the cuff gets wrung like a candy wrapper. The wrist under the cuff is tapered and painted fur.
- White dots: all fur cards (`Wolf_Fur`, `Wolf_FurUnder`) and the claws are removed.
- Elbow gashes were bad normal-map texels; the map is cleaned at build (`NRMFIX`).
- Game side (`adventure/story/fang-model.js`): the fist is kept on the line of the model's own forearm (`WRIST .9`, two passes); new swagger layer from the clips `Gang_Stand` (slow loop) and `Gang_Walk` (first key right leg in front, last key left leg in front), added on Spine, Chest, Neck, Head and both Shoulders, 30 % in a bout; free hands follow the shoulders, a hand holding a prop does not.
- Checked in the real game: `qa/wolf-glb/fight.cjs` (times or moments p/h/d/w; wrist and armpit close views), `qa/wolf-glb/film.cjs` (`HANDS=1`, `CLOSE=1`). Tests story-cast-market, fang-head, dream-market-films, market-handbag-drop, dream-scenes, offline-version-match pass.
- Limits: the market film is in shade, so he reads dark there; boots are plain from behind; swagger is a layer on the game's poses, not new walk cycles; armpit surface is lumpy in close-up; not tried on a real phone.
- Later the same day (owner: "Do blender shoes and the rest and finish"): boots get a level sole line with a welt, a buckled strap under the collar and laces; the skin under the jacket is relaxed (`smooth_under`), which removed the armpit lumps; the beaten crouch after a knockout was checked from three sides. Cache tag FANG14.
- Third pass (owner asked why I had stopped): boots get piping up the back seam and a heel that stands out from the sole; arm and under-jacket skin relaxed harder (`smooth_under`, torn flaps at the elbow gone); run checked as an eight-frame sequence in the market film (`assets/models/wolf/checks/game_run_sequence.jpg`). Cache tag FANG15. Still open: not tried on a real phone; swagger is a layer on the game's walk, not a new cycle.
- Fourth pass (owner: "Make a real gangster walk cycle in Blender"; "his shirt from the back ... not connected on his shoulders"): new clip `Gang_Walk_Cycle` (26 frames, made in `d2_rig.py` from `Walk`: hips sway, chest rolls, elbows out, toes out). `fang-model.js` plays it at walking pace with the phase taken from the distance covered; it is off in a bout and while a hand holds a prop (the game's run with the bag is kept). Shirt back: the fur at the nape is a thick roll hanging over the back, so the old straps were folded under it and tore when the arms came up. Now the back is one panel that runs up under the roll (`make_tank`: seam welded, cloth on the roll removed, hidden cloth trimmed, skin kept at cloth edges). Checked: Blender rest and `Guard_Idle` from the back, street fight back close-ups (`fight.cjs` views 12-14, `HIDE=` to hide meshes), market film (`GAIT=1`, `LIVE=1`), six tests pass. Pictures: `checks/tank_back.jpg`, `checks/game_fight_back.jpg`, `checks/gang_walk_cycle.jpg`. The ragged top edge in the guard pose is closed too: it was the roll's own hidden border swinging out, so the roll's lower lip now takes the weights of the back under it (`ROLLW0`, `d2_rig.py`) and its border behind the shirt is drawn in (`tuck_lip`). Open: see the fifth pass.
- Fifth pass (owner asked why items were left open): walk checked as video in the game at phone size (`qa/wolf-glb/walk-video.cjs`, stepped clock `window.__fangClock`, side and front follow cameras; `checks/game_walk_follow.jpg`). That check found and fixed two faults in `fang-model.js`: a phase of 1 or more threw and froze the frame (only reachable through the QA override, now wrapped), and the film walks him at about 2.2 m/s, where the cycle was only 40 % blended and stepped too fast. The walk band is now .25-2.6 m/s (fading out by 3.2) and above 1.25 m/s the stride lengthens instead of the steps speeding up. Cache tag FANG17. Open: not seen on a real phone (no device here); in `dream_market_robbery` he is in view walking for about one second before he reaches the stall.
- Sixth pass (owner: "what is happening to his legs?" and "make his eyes visible - he looks like his eyes are closed all the time"): legs: the walk had been made by turning the thigh bones on the `Walk` clip, so the knees folded inward and the legs twisted. `Gang_Walk_Cycle` is now solved in `d2_rig.py` (`ikwalk`): feet planted on the ground, two-bone leg solve with the knee over the toes, wide stance (`GAITA`, `GAITWID`, `GAITTOE`, `GAITDROP`). The leg weights now come from the MakeHuman base body, the same human base the referee was built on (`MHLEGS=1`, `MH_DIR` points at the folder with `base.obj`, `default_weights.mhw`, `rig4.py`, `mhbody.py`), so knees keep their volume in walk, run and knockout. `fang-model.js`: `STRIDE .57`, `CADENCE_V .75` to match the new step length. Eyes: the head had no eyes, only two painted smudges. `d2_rig.py` (`EYES=1`) now cuts an almond socket under each brow, puts a real eyeball in it (`Wolf_Eyes`: amber iris with a light glow, pupil, glint, on the Head bone) and paints a dark lid rim. The nose pad is one even black and the dark blot inside the ear is gone. Checks: `checks/gang_walk_cycle.jpg` (8 phases, front and side), `checks/game_walk_follow.jpg` (in the market film), `checks/eyes_blender.jpg`, `checks/eyes_game.jpg` (`FACE=1 node qa/wolf-glb/film.cjs`).
- Seventh pass (owner: the walk video is terrible; "find external tool that will help you to create a real human movement"): the hand-written walk is gone. `Gang_Walk_Cycle` and the new `Gang_Run_Cycle` are recorded human motion from the 100STYLE motion capture set (style Heavyset, walk and run; The 100STYLE Dataset, Ian Mason, CC BY 4.0, GLB copy `codepawl/100style-glb` on Hugging Face). `tools/wolf/mocap/extract.py` reads the skeleton clip in Blender, `loop.py` cuts one clean cycle (`*_loop.npz`), `mocap_cycle` in `d2_rig.py` puts it on Fang: pelvis, spine and head copy the performer's turn, arms copy limb directions, each ankle follows the performer's ankle path scaled to Fang's leg (step length x1.2 walk, x1.4 run). Measured planted-foot slip: about 4 mm a frame against 34 mm of travel (walk), 6 against 64 (run) (`tools/wolf/walkvid.py` prints it and renders the travelling video). `fang-model.js`: `GAITS` (walk up to 1.5-1.9 m/s, run above); the run also plays while he carries the bag, the holding arm stays the game's. In the market film he moves at 2.25 m/s, so the film shows the run. An earlier check missed all this because it looked at still frames, not at the frames in order. Checks: `checks/gang_walk_cycle.jpg`, `checks/gang_run_cycle.jpg`, `checks/game_walk_follow.jpg`.

Movements from the shared library (`tools/motion`): `Gang_Walk_Cycle`, `Gang_Run_Cycle` (loops) and the one-shots `Move_Snatch`, `Move_Pushed_Back`, `Move_Throw_Down`, `Move_Jacket_Off`, `Move_Come_On`, `Move_Point`. A film plays a one-shot with the key `act: 'move:<name in lower case>'`; a clip that travels needs the next key at start + its travel (printed by `tools/motion/retarget.py`, times 1.14 for his size in the game).
