# Wolf avatar (first version)

Built from one front reference picture (no-jacket look: black tank top, brown leather pants, gold chain, fingerless gloves, bare feet). 2.0 m tall, 20 bones, about 63k triangles.

| File | What |
|---|---|
| `wolf_rigged.glb` | Game file: skinned model, 34 clips + `Blink` morph |
| `wolf_rigged.fbx` | Same, for Blender / Unity |
| `wolf_static.glb` | Unrigged textured sculpt |
| `checks/` | Join close-ups, clip overview, mouth, Docks-scene video |
| `pipeline/` | Build scripts; clips come from `../lion/pipeline/clips.py` |

Clips are the same set as the lion (fight, walk/run, talk and reactions, knockout/faint/get up). Bone `Jaw` opens the mouth (teeth, tongue); morph `Blink` closes the eyes.

## Known weak spots

- Back and sides are guessed from the front picture: flat colour, faint darker strip on the upper back, no tail.
- Hands are open with no finger bones, so punches land with open hands and the guard covers the face.
- Eyes are small and dark; fur detail is soft.
- No leather jacket part yet.
- One lower fang tip shows when the mouth is closed.
