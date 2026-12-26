# Street people

Finished bodies for the people near the camera in the walk town: `docker` (badger), `market` (calico cat), `kid` (young bear), `slim` (hound). Own designs; body nets from MakeHuman shapes (CC0), everything else by this project's own scripts (see `assets/street/LICENSES.md`).

- `<id>/rig.json`: bones, helper bones, faces, his own stand and sit. `<id>/hi/street.glb` up to 6 m, `<id>/lo/street.glb` from 6 to 15 m.
- `moves.json`: walk, stand, talk, listen, sit as turns from the rest pose, for every body on this skeleton. The greeting is made in code from the stand.

Bring a person in (for example `older`):

    python3 tools/street-people/bring_in.py <workshop>/characters/street-people older
    MESHOPT=<folder of the npm package meshoptimizer> node tools/street-people/lighter.cjs assets/characters/street-people/older/*/street.glb

then one line in `KINDS` and the name in `ROLE` (`adventure/free-walk/street-people.js`), a new `VER` there and in `scripts/build_offline_manifest.py`, and build the manifest. A long skirt needs `skirt` in rig.json (street-skirt.js).
