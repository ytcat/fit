# Wolf rebuild to the owner's reference sheet (started 2026-12-12)

Owner: "start [on] the wolf, it's still not done". Route: `docs/character-playbook.md` (the rhino referee route).
Reference: the owner's wolf sheet (not in the repo): dark charcoal wolf, fierce face, biker leather jacket with zips and
epaulettes, black tank top, two gold chains, fingerless black leather gloves, brown leather trousers with a belt ending
at the calf, furred shins, large bare paws with claws; second look without the jacket (furred muscular arms and back).

## Gaps of the current `assets/models/wolf/wolf_jacket_game.glb` against the sheet
- Head: light grey, friendly; the sheet is dark, narrow-muzzled, heavy brow, shaggy cheeks.
- Jacket: puffy; the sheet is a fitted biker jacket with lapels, zips, epaulettes, belted hem.
- Build: squat; the sheet is tall with broad shoulders and long legs.
- Trousers: baggy to the ankle; the sheet is fitted, belt, ends at the calf over furred shins.
- Feet: pale mittens; the sheet has large dark paws with claws. Gloves, chains and the no-jacket look are off too.

## Done
- Work folder `/home/user/dockcrew/wolf2` (container only; scripts get copied to `tools/wolf/` when they work).
- Body: MakeHuman base + targets (V shape, pectoral, dorsi, shoulder width, arm and leg muscle; `mods.json`), 1.73 m, viewed from four sides.
- Head: head cut out of the sheet (Real-ESRGAN x4 upscale, rembg), Hunyuan3D-2 shape generating.

## Next
1. `hproj.py` on the head shape (front view, so both sides are seen; fill only the back).
2. Seat the head, furred neck; tank top, trousers with belt, jacket as a second look; gloves, chains; paws with claws; fur on arms and shins.
3. Rig: decide with the owner whether the wolf stays an asset (53-joint rig with 36 clips, as the old build) or enters a game slot.
4. Checks as in the playbook section 5; compare with the sheet part by part.
