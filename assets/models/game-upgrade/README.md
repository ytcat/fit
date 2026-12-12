# Game lion and Fang: quality upgrade (Blender reference renders)

Owner's direction (2026-12-05): stop building new characters. Take the lion and the wolf (Fang) exactly as they are in the
game - same body, same clothes, same boxer skeleton and moves - and raise the graphical quality. Render pictures in Blender
as the reference for that quality.

Nothing in the game code is changed by this folder. The game still draws the old look. These are reference renders and the
scripts that make them.

## What is here

| Folder | Contents |
|---|---|
| `before/` | The characters as the game draws them today (three.js, captured by `pipeline/cap.cjs`) |
| `pictures/` | The same characters, same poses from the game's own moves, rendered in Blender (Cycles) |
| `videos/` | Short clips of the game's own moves rendered the same way |
| `pipeline/` | Scripts (paths point at the build container; adjust before reuse) |

## How it is made

1. `pipeline/exp.cjs` boots the game in a headless browser, builds the game's own rig (`LionCoach` for the lion,
   `StoryCast.rig('fang')` for Fang), and exports it with three.js `GLTFExporter`: the skinned body, every rigid part, the
   19-joint game skeleton, and 20 clips sampled from the game's own code:
   - boxing, from the game solver (`rig.update`): `Guard_Idle`, `Jab`, `Cross`, `Hook`, `Rear_Hook`, `Uppercut`,
     `Rear_Uppercut`, `Slip_Left`, `Slip_Right`, `Roll`, `Step`, `Block`, `Hit_Head`, `Hit_Body`, `Combo_One_Two`,
     `Combo_One_Two_Hook`;
   - everyday, from `DreamPose.civil`: `Idle_Stand`, `Talk`, `Walk`, `Shrug`.
   Variants: `lion_kit` (ring: shorts, gloves, boots), `lion_street` (hoodie, jeans, sneakers), `lion_wraps` (street fight:
   hand wraps, track pants, bare torso), `fang` (jacket, chain, jeans), `fang_fight` (jacket off).
2. `pipeline/up.py` opens the export in Blender and upgrades the look without changing shape, colours or motion:
   - the game's flat stubble cards are replaced by real short fur that follows the skin (particle hair), masked away
     from clothes, eyes and nose, and limited to fur-coloured areas;
   - every flat mane / tuft card becomes a lock of hair strands along the card's own direction and colour
     (lion mane, Fang's tail and forearm fur);
   - Fang's leather gets a gloss; his authored head is kept as it is.
3. `pipeline/shot.py` renders stills or frame sequences of any clip (Cycles, four area lights, shadow catcher,
   gradient backdrop). `pipeline/batch.sh` is the list that produced `pictures/` and `videos/`.

The exports (about 40 MB each) and the `.blend` files (about 30 MB each) are not committed; steps 1 and 2 rebuild them.

## Known limits

- This is offline rendering. Real fur and hair strands do not run in the game's three.js renderer as they are; bringing
  this look into the game needs a real-time version (shell fur or denser hair cards plus better lighting).
- The game's body shaders (muscle and shoulder correctives) run on the GPU and are not in the export, so shoulders and
  the shorts hem can differ slightly from the game in extreme poses.
- The lion's mouth opens the way the game does it (a small dark inner mouth and a moving lip). No jaw, teeth or tongue.
- Fang's jaw and blink morphs did not come through the export, so his mouth does not move in `Talk`.
- Fur hides part of the lion's painted muscle shading; he reads softer than in the game.
- No run clip: the game's everyday poser has a walk only.
