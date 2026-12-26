# Street people

The people of the walk town, near and far: `docker` (badger), `market` (calico cat), `kid` (young bear), `slim` (hound), `older` (mouse), `teen` (roe doe). Own designs; body nets from MakeHuman shapes (CC0), everything else by this project's own scripts (see `assets/street/LICENSES.md`).

- `<id>/rig.json`: bones, helper bones, faces, his own stand and sit. `<id>/hi/street.glb` up to 6 m, `<id>/lo/street.glb` to 12 m, `<id>/far/street.glb` to 30 m (one mesh, 24 bones, shade painted in).
- `cards/<id>.webp`: beyond 30 m, 8 x 6 cells of 96 x 192 (as `assets/town-crew/`), cell = pose * 5 + direction. In `far` the colour's alpha is 1 on cloth, 0 on coat.
- `moves.json`: walk, stand, talk, listen, sit as turns from the rest pose, for every body on this skeleton. The greeting is made in code from the stand.

Bring a person in (for example `teen`):

    python3 tools/street-people/bring_in.py <workshop>/characters/street-people teen
    MESHOPT=<folder of the npm package meshoptimizer> node tools/street-people/lighter.cjs assets/characters/street-people/teen/*/street.glb

then one line in `KINDS` and the name in `ROLE` (`adventure/free-walk/street-people.js`), a new `VER` there and in `scripts/build_offline_manifest.py`, and build the manifest. A long skirt needs `skirt` in rig.json (street-skirt.js).
