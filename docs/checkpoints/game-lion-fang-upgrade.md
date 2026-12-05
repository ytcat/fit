# Checkpoint: game lion and Fang quality upgrade

Date: 2026-12-05. Branch: `claude/kind-wright-xjli0v`.

## Decision by the owner
- The new realistic avatars (lion and wolf, versions 1 to 4) are rejected: stickers-like colour patches, unreal mouth, bad movement.
- Use what the game already has: the same lion and wolf (Fang), their body and clothes, the boxer skeleton and its moves.
- Only improve graphical quality as far as possible. Blender pictures are the reference.
- No paid API, no extra tools from the owner.

## State
- Works: export of the game's own rigs with their own clips, Blender upgrade (fur, hair), stills and videos. See
  `assets/models/game-upgrade/README.md`.
- Not done: bringing the look into the game (real-time fur), Fang's jaw morph in the export, a run clip.

## Rules learned
- Do not build new characters for this game unless asked; start from the game's own rigs.
- Judge at full size, whole videos, not contact sheets.
- Vertex colours from the game export are already linear; do not gamma-correct them. A sheen layer on the skin washes
  out dark clothes painted on the body.
- Blender particle hair: `hair_length` is the normal velocity times 4; `object_align_factor` must be on the same scale,
  or strands become metres long.
