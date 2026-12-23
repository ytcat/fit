# Aryeh boxing motion for the next DEV release

Integration base is DEV 2.22.48. Regular URLs keep the original renderer.
Use the following review parameters separately.

* `?aryeh=reference` replays the 641-sample take at 30 Hz on the solo Lion.
* `?aryeh=contact` tests the Lion one-two against Rabbit in Fight. Contact targets and game timing take priority. The cross rises higher and recovery is abrupt. Keep this opt-in.
* `?aryeh=shared` previews the shared pose adapter across the roster. Mirrored moves are derived from the opposite hand.

The game ships baked joint transforms. No reference recordings or authoring footage are included.
The solo motion is checked against local joint transforms. Clothing, gloves, tail and materials use the game rig.
Run node tests/one-two-motion.test.cjs with --reference, --contact and without arguments. Also run node tests/offline-version-match.test.cjs.
Before default activation, review transitions at phone size in the real Fight camera. Verify the release version, cache upgrade and full integrated CI separately.
