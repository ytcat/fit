# Rhino referee v5 (GOTR-0172)

Every stage is a Blender (bpy) script; the shapes come from Blender operations, not hand-placed vertices.

- `s1_body.py`: MakeHuman CC0 base mesh with MakeHuman targets as shape keys (heavy young male, round back,
  thick neck, narrow male hips), mix applied. `MH_TARGETS` = MPFB2 `src/mpfb/data/targets`.
- `s2_lower.py`: straight trousers (convex hull per leg, Remesh, Corrective Smooth, Bisect, Shrinkwrap, Solidify),
  men's dress shoes (subdivided cage + bevelled sole), belt band and buckle.
- `s3_upper.py`: short-sleeve shirt from the torso surface (Bisect at sleeves and neck, Displace, Shrinkwrap,
  Solidify with a black inner shell), black sleeve trims, badge on the left chest.
- `s4_head.py`: rhino head (`HEAD_SRC` = the v3 Hunyuan referee GLB) cut, rounded at the nape (Cast), joined
  to the body neck with `bridge_edge_loops`; black knit collar lofted around the neck.
- `s5_final.py`: materials; pinstripes from shader nodes baked by Cycles; navy gloves cut at the wrist;
  weights from MakeHuman (Data Transfer + Smooth Vertex Weights); armature with the game bone names; Decimate; GLB.
- `common.py`, `mhbody.py`, `rig4.py`: MakeHuman readers (put `base.obj`, `default.mhskel`,
  `default_weights.mhw` next to them). `preview.py`: Cycles preview of any stage.
- `make.sh <name>`: runs all stages with the shipped settings -> `out/<name>.glb`.

Checks: `qa/referee-glb/shots.cjs`, `qa/referee-glb/joins.cjs` (seam close-ups), `qa/referee-glb/fight.cjs`, `qa/referee-glb/anim.cjs`.
