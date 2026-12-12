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
