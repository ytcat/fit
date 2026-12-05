# Lion and wolf avatars, version 3 (2026-12-05)

Branch `claude/kind-wright-xjli0v`. Supersedes `lion-wolf-avatars-v2.md`; the owner rejected version 2 ("Did you actually looked at what you created?").

- Why: version 2 clothes and hands were approved from small contact sheets. At full size: tight muscle top, balloon trousers, spiky hands, lumpy wolf jacket.
- Changed: `assets/models/lion/pipeline/garment.py` (new: garments lofted around the convex outline of the body, sleeves skinned to the arms), `dress.py`, `hands.py` (shorter, thicker hands, blunt nails), rebuilt `lion_rigged.*`, `wolf_rigged.*`, READMEs. Face, clips, foot locking unchanged from version 2.
- Checks: every outfit recorded in the Docks scene and viewed at full size, rest and motion: `assets/models/lion/checks/v3_{casual,street,ring,bare,face}.mp4`, `v3_*.jpg`; `assets/models/wolf/checks/v3_{casual,street,bare}.mp4`, `v3_*.jpg`. Wolf ring video was not re-recorded (gloves and trunks unchanged).
- Status: improved, NOT accepted by the owner yet. Not merged, not published.
- Remains: clothes are plain and puffy (no pocket, zip, folds), hoodie collar open, baggy street trousers, flat-colour hands, tail through clothes. See README "Known weak spots".
- Rule: judge avatars only from full-size frames in the game scene.
- Rebuild: `cd lion/ai && python3 dress.py lion && python3 anim.py ../out/lion_rigged.glb` (same for wolf).
