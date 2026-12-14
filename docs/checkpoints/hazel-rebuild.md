# Hazel rebuild (GOTR-0174)

Branch `claude/kind-wright-xjli0v`. Not released; version not bumped.

## What changed
- `assets/models/hazel/hazel_game.glb`: Blender-built doe, 79k triangles, 8.7 MB, 38 bones with the wolf's names, 16 clips (Idle, Walk_Cycle, `Move_Lady_*`, Hands_Grip, Hands_Cup, Blink, Talk, Ear_Flick), handbag and pear on their own bones.
- `tools/hazel/`: build scripts (`make.sh` static model, `make_game.sh` rig, bake, export). The head shape source mesh is not in the repo.
- `tools/motion/`: `lady_*` clips and `characters/hazel.json`; `box_*` boxing clips for Fang (not yet on his model; no recorded hit reactions exist in the source).
- `adventure/story/cast-model.js`: generic layer that puts a modelled body on a game rig from a config. Fang uses it only with `window.__castShared` or localStorage `gotr.cast.shared` = 1; his default path is unchanged.
- `adventure/story/hazel-model.js`: Hazel's config (scale 1.275, crown 2.05 m; Fang 2.37 m, Fighter 2.26 m).
- `adventure/story/market-core.js`, `dream-scenes.js`, `market-sets.js`: robbery re-cut (film 26.99 s, later beats +1.28 s), handbag held between two hands during the tug (`carry ... tug`), `moveAt` can follow a named point, keys can carry `show`.
- `tests/hazel-model.test.cjs` new; `tests/market-handbag-drop.test.cjs` follows the last carry time.

## Checks run
- Seven tests exit 0: market-handbag-drop, dream-market-films, story-cast-market, fang-head, dream-scenes, offline-version-match, hazel-model.
- Robbery recorded from the film camera (0 to 10.4 s, 24 fps); frame sheets viewed. Tug: bag within 0.25 m of both hands except one frame at 6.958 s (0.254 m).
- Fang old path vs shared layer: trace comparison is not usable, two runs of the same code differ by up to 10 cm.
- Not done: phone check, full test suite, frame-by-frame comparison of Fang against his previous film.

## Known gaps
- Tug shot is 3/4, not true profile; the bag is small in it.
- Skirt front lifts when a knee rises high (tug, startle).
- Faint raised outline of the tag letters in very close shots.
- `hazel_game.glb` is not in the offline manifest (the script's model list is hard-coded).
- The old Hazel head file is still loaded, then hidden.

## Next
- Owner review of the film (review media: `zips/hazel-film-v4.mp4`, gitignored, sent to the owner).
- Owner asked next: recorded boxing movement for Fang in the street fight, using the `box_*` clips.
