# Midnight Fair decoration preview

Extends the isolated supported-festoon preview on 2.02. The owner asked for a noticeable decoration pass of the fair itself, not another single prop. Staging only; do not merge or deploy while the owner is testing.

- Redesigned the entrance as a plum-and-brass marquee with a shaped crown, columns, two readable faces using the existing game localization, and attached bulbs.
- Tied the palette together using cloth pennants attached to the established grounded cables, a bordered pavement runner with inlaid motifs, and bench/planter bays by the entrance and carousel.
- The treatment uses procedural geometry and existing batches/lighting/ground atlas. It adds no asset downloads or point lights. It does not alter the wheel, carousel, games, saves, or the player's current version.
- Run `node qa/free-walk-city/fair-rebuild.cjs OUTPUT day` and `... OUTPUT night` to check the main approach, carousel circulation, supported lights and ride motion. The version consistency test passed.
- Treat this branch as the successor to the standalone festoon preview, not an independent patch to apply on top of it a second time. See [roadmap #49](https://github.com/ytcat/fit/issues/49).

Owner visual follow-up: the flat cream runner looked painted. Replaced the stars and bright bands with staggered neutral stone pavers, slender mortar joints, irregular tone and height, and beveled edges cut along the same route. The detail remains in the existing non-colliding paving batch, with no external texture or extra draw call. Build key: `20261129fairstone`.

Owner scale follow-up: canvas pavilions use roughly 2.5–2.7 m sidewalls, 4–5 m peaks and 2.16 m entrance height. Nine service booths have a ~1.09 m worktop, ~2.8 m frontage and more head clearance. The revised booth collider matches its wider footprint; the stone route and all ride geometry remain unchanged. Cache key `20261129fairscale`.

The nine booths sit clear of the wheel boarding platform. Phone QA compares each roof footprint against the authored concrete foundation and checks the nearby walking aisle.

Owner art follow-up: nine kiosks now depict five planned game types (rings, duck targets, ball toss, boxing and high striker), with translated signs, fitted roof cloth, trim, prizes or distinct equipment. These are set dressing only; no new game interaction, rewards or payments. Canvas crowns were corrected from an over-deep .46 map-unit sag to .065, with a more legible peak and seam, reinforced edges, stake/rope hardware and flap ties. No change to the stone route or rides. Cache key `20261129fairgamesart`.
