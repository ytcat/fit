# Character playbook: building a rigged 3D character from one reference picture

Written after the rhino referee (GOTR-0172, many builds, last cache tag REF12). Read this before starting any new
character. It records the route that worked, the order to do things in, and the mistakes that cost the most time.
Working scripts: `tools/referee/v6/`. Checks: `qa/referee-glb/`. History of each build: `docs/checkpoints/referee-glb.md`.

## 1. What the owner expects (learned the hard way)

- **The reference picture is the target.** Compare every build with it side by side, part by part, before reporting.
  "Checks pass" is not "matches the reference".
- **Do not stop with a list of known gaps.** If you can name a difference, fix it. Stop only when you cannot name one
  that is visible at game size, and then say exactly what is left.
- **Core work is done by Blender and other real tools**, not by hand-written geometry code. Own code is glue: calling
  Blender operators and modifiers, moving data between stages, measuring.
- **Local models only.** No paid API, no secrets. Hunyuan3D-2 runs on CPU here (about 30 min a shape).
- **Report in plain words, with pictures**: five views, close-ups of every join, in-game shots, a fight video.
- The owner's feedback on the rhino, in order, is a checklist for any character: taller; not skinny; neck not too
  long; elbows fold the right way; head not pushed forward; head must join the body through a real neck; face must
  move (blink, ears); muscular but with a belly; clothes as in the picture.

## 2. The route that worked

| Part | Tool | Why |
|---|---|---|
| Body | MakeHuman base mesh + MPFB2 targets as shape keys (`s1_body.py`) | Real anatomy, real joint positions, weights that deform well. Hand-built or AI bodies came out square and bent badly. |
| Trousers, shoes, belt | Blender: hulls + voxel remesh + smooth; box cage + Subdivision; Solidify, Bevel (`s2_lower.py`) | Clean cloth that hangs straight; shoes with a flat sole. |
| Shirt, cuffs, badge | Blender: body copy pushed out + smooth, Solidify trims, outline faces + Solidify + Bevel (`s3_upper.py`) | Follows the body, so sleeves and waist never open. |
| Head | Hunyuan3D-2 single view from a cut-out of the head in the picture, then the picture's colours projected onto it (`gen_shape.py`, `hproj.py`) | The only way the face looked like the picture. A sculpted or generic head never matched. |
| Head finish | Blender: Decimate, Smart UV, Cycles bake of colour, normal and AO from the dense mesh (`s4_bust.py`) | Keeps the picture's detail on a game-size mesh. |
| Neck, collar | Blender: lofted rings + Subdivision, Shrinkwrap, custom normals (`s4_bust.py`) | See section 4. |
| Skin, stripes | Shader nodes baked to textures (`common.hide_nodes`, `s5_final.py`) | One shared skin shader for every bare part gives one tone. |
| Rig, export | Armature with the game's bone names, weights from the body, GLB (`s5_final.py`) | The game drives bones by name. |

Build order: `s1 → s2 → s3 → (head: gen_shape, hproj) → s4 → s5`, see `tools/referee/v6/make.sh`. A full rebuild
without the head shape takes about 5 minutes; the head shape 30 minutes; the picture projection 7 minutes.

## 3. Steps for a new character

1. **Read the reference and write the part list**: species, head shape, skin, each garment with colours, badge, gloves,
   shoes, body build. This list is the acceptance checklist at the end.
2. **Body**: copy `s1_body.py`, change the `MODS` targets (weight, muscle, belly, arm and leg thickness, height). Render
   five views and compare the silhouette with the picture before making any clothes.
3. **Clothes**: adapt `s2_lower.py` and `s3_upper.py`. Take colours from the picture. Delete the body under the clothes.
4. **Head**: cut the head out of the picture (rembg, 1024 RGBA, do not commit it), run `gen_shape.py`, then `hproj.py`
   with the eye pixel and "keep" circles for dark features (eyes, nostrils). Look at the result from all sides first.
5. **Seat the head** (`s4_bust.py`): set head height, forward offset and height over the neck; build neck and collar.
6. **Rig and export** (`s5_final.py`): keep the game's bone names; add face bones (eyes, ears) from measured landmarks.
7. **Game hook**: asset under `assets/characters/<name>/`, loader with a cache tag in the URL, the same URL in
   `scripts/build_offline_manifest.py`, then `python3 scripts/build_offline_manifest.py`. Face motion in the pose code.
8. **Check** (section 5), **compare with the reference** (the part list from step 1), fix, repeat.
9. **Ship** (section 6).

## 4. Mistakes made and the rule that prevents each

**Shape and proportion**
- Square body, skinny arms, long neck, forward head: all came from building the body by hand or accepting an AI body.
  Rule: start from the anatomy base and change it with its own targets.
- Head simply placed on the shoulders ("no neck at all"). Rule: a head always gets a modelled neck that goes into the
  collar, and the collar is built around that neck.
- Glossy dress shoes when the picture showed sneakers. Rule: read the picture for material, not only for shape.

**Head from one picture**
- The generated head arrives in its own pose, not the picture's. Rule: find the camera by matching the outline before
  projecting colours (`hproj.py` does this).
- Dark pixels (ear hollows, collar shadow) smear over the skin when projected. Rule: reject dark pixels except inside
  "keep" circles for eyes and nostrils.
- The head was mounted backwards twice. Rule: after orienting, render the front view and look at it before going on.
- The unseen side was a flat filled tone. Rule: blend the shared skin shader into unseen areas with a smoothed weight.
- A part seen from one side only (the horn) showed colour bands. Rule: interpolate between samples and smooth; never
  assign colour by bins.
- Generated shapes carry stray fragments and invalid geometry. Rule: keep the largest connected piece and run
  `mesh.validate()`. Without it Blender crashed (segmentation fault) when writing custom normals, and the exporter
  warned "mesh not valid".

**Joins**
- A recessed neck looked like a hood; a neck starting at the skull edge looked like a cape. What worked: the neck
  leaves the skull along the skull's own surface direction (Hermite loft), the skull edge is laid on it with Shrinkwrap,
  and the skull edge takes the neck's normals so shading runs across.
- The collar broke every time the neck shape changed, because its outline was measured from the neck. Rule: a part
  built by measuring another part gets its own simple guide shape, so tuning one does not break the other.
- Skin parts had different tones (head from the picture, arms and neck from a shader). Rule: take the shader's tones
  from the picture's colours, and compare parts in the game's lighting, not only in the Blender render.
- A material index was hard-coded and broke when a material was added. Rule: look materials up by name.

**Process**
- A failed stage went unnoticed and the next stage rendered the old file; time was spent judging stale pictures.
  Rule: check the exit code of every stage and stop the chain on failure; do not filter a stage's output down to one
  expected line.
- Changing one stage's script while a build was running mixed old and new files. Rule: no edits during a build.
- Rendering the whole figure to judge shoes or the back of the head hid the problem. Rule: render a close-up of the
  part being worked on (`preview.py` with `SIZE`, z range and view list).
- Reporting "done" with open gaps made the owner ask twice. Rule: section 1.
- The branch fell 11 commits behind main and the pull request stopped merging. Rule: merge `origin/main` into the
  branch before saying it is ready; where main already took the same work in another form, keep main's version.

## 5. Checks before saying "done"

Run all of these on the exact file that ships, and look at the pictures they write:

- `node qa/referee-glb/shots.cjs <out>`: loads in the game, five views.
- `node qa/referee-glb/joins.cjs <out> <glb> rest|raise|reach|step`: every join from five views in four poses.
- `node qa/referee-glb/face.cjs <out> <glb>`: blink, ears, alert.
- `node qa/referee-glb/anim.cjs <out>`: the game's poses.
- `node qa/referee-glb/fight.cjs <out> 7 1`: a real fight with video; must print `bone error 0.0000 PASS`, `errors []`.
- Node tests: at least the twelve that touch the ring and referee; the whole `tests/` folder after merging main.
- Side by side with the reference: go down the part list from step 1 of section 3.

A join nobody looked at is a failed check (owner rule in `AGENTS.md`).

## 6. Shipping

- Push only to the working branch; never to main. ChatGPT/Codex merges and bumps the game version.
- Bump the cache tag in the asset URL (two places: the loader and `scripts/build_offline_manifest.py`), rebuild the
  offline manifest. Do not touch `version.js`.
- Copy the stage scripts into `tools/<character>/` without absolute paths; write a README with the build order.
- Update `docs/CLAUDE_HANDOFF.md` (log line and "Open work" row), the checkpoint file and the feedback backlog.
- Send the owner: five views, head and neck close-up, feet, in-game shots, fight video.
- Never commit the owner's reference picture or cut-outs from it.

## 7. What is still weak (start here next time)

- Ears and other thin parts from a single-view shape are rough on the unseen side. A second generated view, or
  modelling ears separately in Blender, would be better.
- The GLB is 8.5 MB, mostly the head's 2048 colour map. Try 1024 or WebP textures.
- Hands are the base mesh's; gloves are a recolour, not modelled gloves.
- The collar and neck are built for a head that sits upright; a head that looks far down needs a check of the nape.
