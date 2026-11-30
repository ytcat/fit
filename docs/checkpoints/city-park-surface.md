# Free Walk pavement + Park Strip bays — staged
Based on `3213c61` (2.05 integration, including middle park pond).

- Free Walk road/sidewalk footprints are unchanged. The existing ground canvas uses deterministic charcoal aggregate pavement and lighter staggered-joint paving for generic sidewalks; Market-specific paving and plaza overlays remain later in paint order.
- Actual Park Strip lawns at (27,-1), (44,-1), (61,-1) gain turf detail, varied broad/upright crowns and sparse conifers. Two outer parks gain two side benches and litter bins each, centered at x=27/61, z=-3.7/+1.7. Koi pond remains unchanged. No planting over roads. No claim about other city gaps.
- Existing RNG and non-park installed transforms/colors verified unchanged. 1,360 bench/bin triangles in existing solid batch, no furniture draw call.
- `node --test tests/city-park-surface.test.cjs tests/market-park-pond.test.cjs tests/free-walk-height-raster.test.cjs` passes. CPU raster and shipped movement traverse both diagonals in both outer parks. Full city device visuals/FPS not checked. Not deployed.
