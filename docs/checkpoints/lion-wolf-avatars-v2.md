# Lion and wolf avatars v2 (Claude, 2026-12-05)

Branch `claude/kind-wright-xjli0v`. Asset work only; nothing is wired into the game and nothing was published.

- Changed: `assets/models/lion/`, `assets/models/wolf/` (rigged GLB/FBX, `expressions.json`, `README.md`, `checks/v2_*`, `pipeline/`).
- Why: owner feedback - soften the look, stronger colours, usable talking face, feet that do not slide, open/closed hands, three outfits each.
- Checks run: foot drift printed by `pipeline/anim_extra.py` (standing clips <= 1.5 mm; Walk 0.94 m/s, Run 2.92 m/s), picture sheets per outfit/face/hands/fight/walk, Docks-scene videos per outfit. No automated game tests apply (asset only).
- Remaining: tighter fist, modelled eyelids, hoodie panel seam, tail hole in trousers, wolf gold chain, wolf back view; wiring outfits and face presets into the game.
- Next file to open: `assets/models/lion/README.md` (node names per outfit, movement speeds, face presets).
