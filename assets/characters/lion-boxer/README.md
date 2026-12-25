# Lion boxer: approved body and head

Status: the owner approved the body (phase 1) and the head (phase 2) on 25 December 2026. Nothing in the game loads these files yet.
Not included yet: mane, body hair, clothes, gloves, boots, skeleton and moves.

## Files
- `painted/`: full-quality layers for looking at: body, claws, tail, head, eyes, mouth, whiskers, ear_hair. Shared scale and place; use them together.
- `rig/`: the same layers at 2.0 m to the top of the skull, soles at y = 0, facing +z, his left is +x, colour pictures up to 1024.
  `body_open.glb` and `claws_open.glb` are the same points in the same order with the arms 45 degrees out. `rig.json` has joints, neck ring and sizes.
- Shape sliders, all 0 at rest: body and claws `fist`, `flat`, `tight`; head `jaw_open`, `blink_L`, `blink_R`, `smile`, `brow_up`; mouth `jaw_open`; whiskers `jaw_open`, `smile`.
- The points of the approved layers must not change; other layers are fitted to them.

## Known limits
- With the knee at 90 degrees, the hip at 60, or the elbow fully bent or straight, the skin overlaps slightly in the fold. The skeleton has to handle this. The ankle bend is not tested.
- Whisker and ear hairs are open at the root, inside the skin.

## Licences
Design: a character drawing supplied by the owner, who states it is theirs. The drawing is not in this repository.

| Used for | Tool | Licence |
|---|---|---|
| First rough shape, used only as the sculpture to copy | [TripoSG code](https://github.com/VAST-AI-Research/TripoSG/blob/main/LICENSE) | MIT (parts Apache 2.0) |
| | [TripoSG model](https://huggingface.co/VAST-AI/TripoSG) | MIT, by the tag on the model page; no separate licence file there |
| | [DINOv2 large](https://huggingface.co/facebook/dinov2-large) | Apache 2.0 |
| Layers, shape sliders and painting | Own Python code with NumPy, SciPy and Pillow | BSD / BSD / HPND |
| Export and pictures | Blender (tool only, no Blender code included) | GPL, does not cover the output |

Not used: RMBG-1.4, Hunyuan3D, Stable Diffusion, or any earlier lion model.
