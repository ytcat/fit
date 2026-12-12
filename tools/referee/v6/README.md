# Rhino referee v6 (REF12)

Before building another character read `docs/character-playbook.md` (route, order of work, mistakes to avoid).

Built to the owner's reference picture (rhino referee in a pinstripe polo). Body and clothes are Blender operations on a
MakeHuman base; the head is an AI mesh shaped from the head in that picture and coloured from it.

Stages (bpy 5.x as a Python module, numpy, scipy, trimesh, Pillow):

1. `s1_body.py` MakeHuman base + targets as shape keys (heavy, muscular arms, belly). `MH_TARGETS` = MPFB2 targets folder.
2. `s2_lower.py` trousers, shoes, belt.
3. `s3_upper.py` loose polo shirt, black cuffs, shield badge; body under the clothes removed.
4. Head: cut the head out of the reference picture (RGBA `front.png`, not in the repo), then
   `gen_shape.py hunyuan3d-dit-v2-0 20 380 shape.glb` (Hunyuan3D-2 single view, local, CPU, about 30 min; `WD` = folder of `front.png`,
   `HY3D` = Hunyuan3D-2 checkout), then
   `hproj.py shape.glb front.png out/rhead.npz 30 <eye x> <eye y> <x,y,r of dark spots to keep>`:
   finds the picture's camera by outline match, projects the picture's colours onto the visible side, mirrors them across the
   head's symmetry plane, fills the unseen back from neighbours, and turns the head to front = -y, up = z.
5. `s4_bust.py` scales and seats the head, Decimate + Smart UV, bakes colour and normal maps from the dense mesh (Cycles, selected
   to active), turns the ears upright and smooths them, removes stray fragments and validates the mesh, bakes AO into the colour,
   lofts the neck from the skull's rear edge along the skull's surface direction into the shirt, lays the skull edge on it
   (Shrinkwrap) and gives it the neck's normals, builds the fold-down polo collar, measures eye and ear landmarks.
6. `s5_final.py` shirt pinstripes and rhino hide (arms, neck) baked from shader nodes, weights, armature with the game bones
   (`hips spine head clavL/R upperL/R foreL/R handL/R thighL/R shinL/R footL/R` + face bones `eyeL/R earL/R`), GLB.

`./make.sh <name>` runs 1-3, 5, 6. Checks: `qa/referee-glb/{shots,joins,face,anim,fight}.cjs`.
