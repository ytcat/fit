# Rhino referee v4 (GOTR-0172)

Human-based referee: MakeHuman CC0 body (heavy male), the v3 rhino head grafted on with Blender
`bridge_edge_loops`, collar made with Blender modifiers (Smooth, Displace, Solidify, Subdivision),
uniform painted per texel (pinstripe shirt, badge, belt, navy gloves, black trousers and shoes),
rigged to the game bone names with MakeHuman weights.

- `mhbody.py`: reads MakeHuman `base.obj`, targets, skeleton and weights (put them next to these scripts).
- `body4.py`: body shape, clothing offsets, straight trouser legs, shoes, region fields.
- `rig4.py`: MakeHuman joints and weights mapped to the game bones.
- `build.py`: the Blender (bpy) build: head graft, neck, collar, textures, armature, GLB export.
  `HEAD_SRC` = the v3 Hunyuan referee GLB the head is cut from.
- `make.sh <out.glb>`: the shipped settings.

Checks: `qa/referee-glb/shots.cjs`, `qa/referee-glb/joins.cjs` (seam close-ups), `qa/referee-glb/fight.cjs`.
